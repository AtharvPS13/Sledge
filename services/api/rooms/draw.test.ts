import { test,before,after } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID, randomBytes } from 'node:crypto';
import { PutItemCommand,GetItemCommand,DeleteTableCommand } from '@aws-sdk/client-dynamodb';
import { init,localStore } from '../../../infra/local/store.ts';
import { createRoomService,encodeRoom,type RoomState,type CreateRoom } from './rooms.ts';
import { createSeatService } from './seats.ts';
import { createDrawService, openedAssignment } from './draw.ts';
const store=localStore({FIXTURE_NAMESPACE:'b4-'+randomUUID().slice(0,8)});
const {client,TableName}=store;
const now=Date.now(), clock=()=>now, day=86_400_000, k=randomUUID;
const rooms=createRoomService(client,TableName,{clock}), seats=createSeatService(client,TableName,{clock,emailMacKey:randomBytes(32)});
const draws=createDrawService(client,TableName,clock);
const request:CreateRoom={title:'Draw',budgetINR:500,plays:false,giftMode:'either',settlement:'server-only',
  joinBy:new Date(now+day).toISOString(),sendBy:new Date(now+day*2).toISOString(),openAt:new Date(now+day*3).toISOString()};
async function actor(){
  const subject=k();
  await client.send(new PutItemCommand({TableName,Item:{PK:{S:'U#'+subject},SK:{S:'PROFILE'},disabled:{BOOL:false},sessionCutoff:{N:'0'}}}));
  return {subject,issuedAt:Math.floor(now/1000)};
}
async function raw(rid:string){
  const row=(await client.send(new GetItemCommand({TableName,Key:{PK:{S:'R#'+rid},SK:{S:'STATE'}},ConsistentRead:true}))).Item!;
  return JSON.parse(row.state.S!) as RoomState;
}
async function write(state:RoomState){await client.send(new PutItemCommand({TableName,Item:encodeRoom(state)}));}
async function fixture(n=4, shape:'normal'|'forced'|'impossible'='normal'){
  const host=await actor(), people=await Promise.all(Array.from({length:n},actor));
  const room=await rooms.create(host,k(),request), rid=room.data.id, state=await raw(rid);
  for(const [i,p] of people.entries()) state.seats.push({seat:k(),subject:p.subject,display:'Seat '+i,
    active:true,readyEpoch:0,wish:['private-wish-'+i],avoidSeatIds:[]});
  if(shape!=='normal')state.seats[0].avoidSeatIds=state.seats.slice(shape==='forced'?2:1).map(s=>s.seat);
  state.revision++; await write(state);
  return {host,people,rid,revision:state.revision,epoch:state.epoch};
}
async function freezeReady(f:Awaited<ReturnType<typeof fixture>>){
  let room=await draws.freeze(f.host,f.rid,k(),f.revision,{epoch:f.epoch});
  assert.equal(room.data.summary.ready,0);
  for(const p of f.people)room=await seats.ready(p,f.rid,k(),room.revision,{rosterEpoch:room.data.epoch,consent:true});
  return room;
}
const err=(message:string)=>({message});
before(()=>init(store));
after(async()=>{await client.send(new DeleteTableCommand({TableName}));client.destroy();});
test('freeze invalidates readiness; simultaneous draws commit one version, replay safe and no full map',async()=>{
  const f=await fixture();
  let room=await draws.freeze(f.host,f.rid,k(),f.revision,{epoch:f.epoch});
  assert.equal(room.data.phase,'confirming');assert.equal(room.data.epoch,f.epoch+1);assert.equal(room.data.summary.ready,0);
  const firstPass = new Date(now + 7_200_000).toISOString();
  assert.equal(room.data.confirmBy, firstPass);
  assert.equal((await rooms.read(f.people[0], f.rid)).data.confirmBy, firstPass);
  await assert.rejects(draws.draw(f.host,f.rid,k(),room.revision,{epoch:room.data.epoch}),err('PAUSED'));
  for(const p of f.people)room=await seats.ready(p,f.rid,k(),room.revision,{rosterEpoch:room.data.epoch,consent:true});
  const keys=[k(),k()],revision=room.revision,body={epoch:room.data.epoch};
  const race=await Promise.allSettled(keys.map(ck=>draws.draw(f.host,f.rid,ck,revision,body)));
  assert.equal(race.filter(r=>r.status==='fulfilled').length,1);
  const winner=race.findIndex(r=>r.status==='fulfilled');
  const result=await draws.draw(f.host,f.rid,keys[winner],revision,body);
  assert.equal(result.activeVersion,1);assert.equal(result.data.phase,'active');
  assert.ok(!('confirmBy' in result.data));
  const state=await raw(f.rid);
  assert.equal(state.revision,revision+1);
  assert.equal(state.edges?.length,4);assert.equal(new Set(state.edges?.map(e=>e.receiver)).size,4);
  assert.ok(state.edges?.every(e=>e.giver!==e.receiver&&e.status==='unseen'&&e.openedVersion===null));
  assert.ok(!JSON.stringify(result).includes('private-wish'));
  assert.ok(!JSON.stringify(result).includes('assignmentId'));
  await assert.rejects(draws.draw(f.host,f.rid,k(),state.revision,body),err('PAUSED'));
});
test('impossible, forced and three-player cases have one neutral failure and stay confirming',async()=>{
  for(const [n,shape] of [[4,'impossible'],[4,'forced'],[3,'normal']] as const){
    const f=await fixture(n,shape),room=await freezeReady(f);
    await assert.rejects(draws.draw(f.host,f.rid,k(),room.revision,{epoch:room.data.epoch}),err('INFEASIBLE'));
    const state=await raw(f.rid);
    assert.equal(state.phase,'confirming');assert.equal(state.activeVersion,null);assert.equal(state.edges,undefined);
  }
});
test('only deliberate current-seat open reveals one private recipient; host, outsider and forged giver denied',async()=>{
  const f=await fixture(5),room=await freezeReady(f),drawn=await draws.draw(f.host,f.rid,k(),room.revision,{epoch:room.data.epoch});
  const p=f.people[0], before=await raw(f.rid);
  assert.throws(()=>openedAssignment(before,p,1,now),err('UNAVAILABLE'));
  await assert.rejects(draws.open(f.host,f.rid,k(),drawn.revision,{version:1}),err('UNAVAILABLE'));
  await assert.rejects(draws.open(await actor(),f.rid,k(),drawn.revision,{version:1}),err('UNAVAILABLE'));
  await assert.rejects(draws.open(p,f.rid,k(),drawn.revision,{version:2}),err('STALE'));
  await assert.rejects(draws.open(p,f.rid,k(),drawn.revision,{version:1,giver:before.seats[1].seat}),err('INVALID'));
  const command=k(),opened=await draws.open(p,f.rid,command,drawn.revision,{version:1});
  assert.equal(opened.data.kind,'open');
  if(opened.data.kind!=='open')throw Error('expected open');
  const me=before.seats.find(s=>s.subject===p.subject)!;
  const edge=before.edges!.find(e=>e.giver===me.seat)!;
  assert.equal(opened.data.recipient.seat,edge.receiver);
  assert.equal(opened.data.assignmentId,edge.assignmentId);
  assert.equal(opened.data.needsAck,true);
  assert.deepEqual((await draws.open(p,f.rid,command,drawn.revision,{version:1})).data,opened.data);
  const after=await raw(f.rid);
  assert.equal(after.edges!.filter(e=>e.openedVersion===1).length,1);
  const other=f.people[1];
  assert.throws(()=>openedAssignment(after,other,1,now),err('UNAVAILABLE'));
  const serialized=JSON.stringify(await rooms.read(other,f.rid));
  assert.ok(!serialized.includes('private-wish'));
  assert.ok(!serialized.includes('assignmentId'));
});
