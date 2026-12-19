import {test,before,after} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {PutItemCommand,GetItemCommand,DeleteTableCommand} from '@aws-sdk/client-dynamodb';
import {init,localStore} from '../../../infra/local/store.ts';
import {createRoomService,encodeRoom,type RoomState,type CreateRoom} from './rooms.ts';
import {createDrawService} from './draw.ts';
import {createProgressService,isLocked} from './progress.ts';
const store=localStore({FIXTURE_NAMESPACE:'b5-'+randomUUID().slice(0,8)});
const {client,TableName}=store,now=Date.now(),clock=()=>now,day=86_400_000,k=randomUUID;
const rooms=createRoomService(client,TableName,{clock}),draws=createDrawService(client,TableName,clock),progress=createProgressService(client,TableName,clock);
const req:CreateRoom={title:'Protection',budgetINR:500,plays:false,giftMode:'bought',settlement:'server-only',
  joinBy:new Date(now+day).toISOString(),sendBy:new Date(now+2*day).toISOString(),openAt:new Date(now+3*day).toISOString()};
async function actor(){
 const subject=k();
 await client.send(new PutItemCommand({TableName,Item:{PK:{S:'U#'+subject},SK:{S:'PROFILE'},disabled:{BOOL:false},sessionCutoff:{N:'0'}}}));
 return{subject,issuedAt:Math.floor(now/1000)};
}
async function raw(rid:string){
 const out=await client.send(new GetItemCommand({TableName,Key:{PK:{S:'R#'+rid},SK:{S:'STATE'}},ConsistentRead:true}));
 return JSON.parse(out.Item!.state.S!) as RoomState;
}
async function write(state:RoomState){await client.send(new PutItemCommand({TableName,Item:encodeRoom(state)}));}
async function fixture(giftMode:CreateRoom['giftMode']='bought'){
 const host=await actor(),people=await Promise.all(Array.from({length:4},actor));
 const room=await rooms.create(host,k(),{...req,giftMode}),rid=room.data.id,state=await raw(rid);
 state.seats=people.map((p,i)=>({seat:k(),subject:p.subject,display:'Seat'+i,active:true,readyEpoch:1,wish:[],avoidSeatIds:[]}));
 state.epoch=1;state.phase='active';state.activeVersion=1;state.revision++;
 state.edges=state.seats.map((s,i)=>({giver:s.seat,receiver:state.seats[(i+1)%4].seat,assignmentId:k(),incomingRef:k(),version:1,status:'unseen',openedVersion:null,ackVersion:null}));
 await write(state);
 return {host,people,rid,state,body:{version:1,assignmentId:state.edges[0].assignmentId}};
}
const err=(message:string)=>({message});
before(()=>init(store));
after(async()=>{await client.send(new DeleteTableCommand({TableName}));client.destroy();});
test('stale/wrong assignment and ordering denied; durable reserve, duplicate send, recipient-only receipt',async()=>{
 const f=await fixture(),[giver,receiver,other]=f.people,{rid,body}=f;
 await assert.rejects(progress.reserve(giver,rid,k(),f.state.revision,body),err('PAUSED'));
 let r=await draws.open(giver,rid,k(),f.state.revision,{version:1});
 await assert.rejects(progress.ack(giver,rid,k(),r.revision,{...body,assignmentId:'not-mine'}),err('STALE'));
 await assert.rejects(progress.ack(giver,rid,k(),r.revision,{...body,version:2}),err('STALE'));
 await assert.rejects(progress.ack(giver,rid,k(),r.revision-1,body),err('STALE'));
 await assert.rejects(progress.reserve(giver,rid,k(),r.revision,body),err('PAUSED'));
 r=await progress.ack(giver,rid,k(),r.revision,body);
 await assert.rejects(progress.bought(giver,rid,k(),r.revision,body),err('LOCKED'));
 await assert.rejects(progress.sent(giver,rid,k(),r.revision,body),err('LOCKED'));
 r=await progress.reserve(giver,rid,k(),r.revision,body);
 assert.equal((await raw(rid)).edges![0].status,'reserved');
 assert.ok(isLocked((await raw(rid)).edges![0]));
 await assert.rejects(progress.sent(giver,rid,k(),r.revision,body),err('LOCKED'));
 r=await progress.bought(giver,rid,k(),r.revision,body);
 const send=k(),rev=r.revision;
 r=await progress.sent(giver,rid,send,rev,body);
 assert.equal((await progress.sent(giver,rid,send,rev,body)).revision,r.revision);
 const repeated=await progress.sent(giver,rid,k(),r.revision,body);
 const ref=await progress.incoming(receiver,rid);
 assert.deepEqual(ref,{version:1,incomingRef:f.state.edges![0].incomingRef});
 const view=await rooms.read(receiver,rid);
  assert.equal(view.data.role,'participant');
 assert.ok(!('closeReason' in view.data));
 assert.equal('incoming' in view.data,true);
 assert.ok(!JSON.stringify(view).includes(giver.subject));
 await assert.rejects(progress.incoming(other,rid),err('UNAVAILABLE'));
 await assert.rejects(progress.received(other,rid,k(),repeated.revision,ref),err('UNAVAILABLE'));
 await assert.rejects(progress.received(giver,rid,k(),repeated.revision,ref),err('UNAVAILABLE'));
 await progress.received(receiver,rid,k(),repeated.revision,ref);
 assert.equal((await raw(rid)).edges![0].status,'received');
});
test('handmade may dispatch from reserved; paused and stale-version writes remain denied',async()=>{
 const f=await fixture('handmade'),p=f.people[0],{rid,body}=f;
 let r=await draws.open(p,rid,k(),f.state.revision,{version:1});
 r=await progress.ack(p,rid,k(),r.revision,body);
 r=await progress.reserve(p,rid,k(),r.revision,body);
 r=await progress.sent(p,rid,k(),r.revision,body);
 assert.equal((await raw(rid)).edges![0].status,'sent');
 const state=await raw(rid);state.phase='hold';state.revision++;await write(state);
 await assert.rejects(progress.bought(p,rid,k(),state.revision,body),err('PAUSED'));
 assert.equal((await raw(rid)).edges![0].status,'sent');
});
test('incomplete close requires owner consent; locks preserved, no reveal after close',async()=>{
 const f=await fixture(),p=f.people[0],{rid,body}=f;
 let r=await draws.open(p,rid,k(),f.state.revision,{version:1});
 r=await progress.ack(p,rid,k(),r.revision,body);
 r=await progress.reserve(p,rid,k(),r.revision,body);
 await assert.rejects(progress.close(p,rid,k(),r.revision,{reason:'incomplete',confirmIncomplete:true}),err('UNAVAILABLE'));
 await assert.rejects(progress.close(f.host,rid,k(),r.revision,{reason:'incomplete',confirmIncomplete:false}),err('INVALID'));
 await assert.rejects(progress.close(f.host,rid,k(),r.revision,{reason:'complete',confirmIncomplete:true}),err('INVALID'));
 const closed=await progress.close(f.host,rid,k(),r.revision,{reason:'incomplete',confirmIncomplete:true});
 assert.equal(closed.data.phase,'closed');
 for(const data of [closed.data,(await rooms.read(p,rid)).data]){
   assert.equal('closeReason' in data && data.closeReason,'incomplete');
   assert.deepEqual(data.can,['report']);
   assert.doesNotMatch(JSON.stringify(data),/assignmentId|incomingRef|recipient|edges|reserved/);
 }
 assert.equal((await raw(rid)).edges![0].status,'reserved');
 await assert.rejects(draws.open(p,rid,k(),closed.revision,{version:1}),err('PAUSED'));
});
test('last receiver closes complete exchange atomically without releasing protected records',async()=>{
 const f=await fixture(),state=await raw(f.rid);
 for(const e of state.edges!) {e.status='received';e.openedVersion=1;e.ackVersion=1;}
 state.edges![0].status='sent';state.revision++;await write(state);
 const ref=await progress.incoming(f.people[1],f.rid),cmd=k();
 const out=await progress.received(f.people[1],f.rid,cmd,state.revision,ref);
 assert.equal(out.data.phase,'closed');
 for(const data of [out.data,(await rooms.read(f.host,f.rid)).data]){
   assert.equal('closeReason' in data && data.closeReason,'complete');
   assert.deepEqual(data.can,['report']);
   assert.doesNotMatch(JSON.stringify(data),/assignmentId|incomingRef|recipient|edges|received/);
 }
 assert.equal((await progress.received(f.people[1],f.rid,cmd,state.revision,ref)).revision,out.revision);
 const after=await raw(f.rid);
 assert.equal(after.closeReason,'complete');assert.ok(after.edges?.every(isLocked));
});
