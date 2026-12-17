import type { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { z } from 'zod';
import { incoming as incomingSchema } from '../../../packages/contracts/index.ts';
import type { Principal } from '../auth/principal.ts';
import { createRoomCommands } from './commands.ts';
import { currentEdge, openedAssignment } from './draw.ts';
import { RoomError, type RoomState, type Edge } from './rooms.ts';

const version = z.int().min(1).max(0xffffffff), opaque = z.string().regex(/^[A-Za-z0-9_-]{1,128}$/);
const edgeBody = z.strictObject({ version, assignmentId: opaque });
const closeBody = z.strictObject({ reason: z.enum(['complete','incomplete']), confirmIncomplete: z.boolean() });
const order: Edge['status'][] = ['unseen','opened','acknowledged','reserved','bought','sent','received'];
export const isLocked = (edge: Edge) => order.indexOf(edge.status) >= order.indexOf('reserved');
function parse<T>(schema: z.ZodType<T>, value: unknown): T {
  const r = schema.safeParse(value);
  if (!r.success) throw new RoomError('INVALID');
  return r.data;
}
export function close(state: RoomState, now: number, reason: 'complete'|'incomplete') {
  state.phase = 'closed'; state.closeReason = reason;
  state.expiresAt = new Date(Math.min(Date.parse(state.expiresAt),now+7*86_400_000)).toISOString();
  // Never drop or release a protected edge on close.
}
function incomingFor(state: RoomState,p: Principal,now:number,ref?:string) {
  const seat=state.seats.find(s=>s.active&&s.subject===p.subject);
  if (!seat) throw new RoomError('UNAVAILABLE');
  if (Date.parse(state.expiresAt)<=now) throw new RoomError('EXPIRED');
  if (state.phase!=='active'||state.terms.settlement!=='server-only') throw new RoomError('PAUSED');
  const edge=state.edges?.find(e=>e.receiver===seat.seat&&e.version===state.activeVersion&&
    (ref===undefined||e.incomingRef===ref));
  if (!edge || !['sent','received'].includes(edge.status)) throw new RoomError('UNAVAILABLE');
  return edge;
}
export function createProgressService(client:DynamoDBClient,TableName:string,clock:()=>number=Date.now) {
  const { command,load }=createRoomCommands(client,TableName,clock);
  async function advance(p:Principal,rid:string,k:string,revision:number,input:unknown,action:'ack'|'reserve'|'bought'|'sent') {
    const body=parse(edgeBody,input);
    await command(p,rid,k,revision,action,body,async(state,now)=>{
      const edge=currentEdge(state,p,body.version,now);
      if (state.terms.settlement!=='server-only') throw new RoomError('PAUSED');
      if (edge.assignmentId!==body.assignmentId) throw new RoomError('STALE');
      if (edge.openedVersion!==body.version || edge.status==='unseen') throw new RoomError('PAUSED');
      if (action==='ack') {
        edge.ackVersion=body.version;
        const seat=state.seats.find(s=>s.seat===edge.giver);
        if(seat?.notice?.version===body.version)delete seat.notice;
        if(edge.status==='opened')edge.status='acknowledged';
      } else {
        if (edge.ackVersion!==body.version) throw new RoomError('PAUSED');
        const target = action==='reserve' ? 'reserved' : action;
        if (order.indexOf(edge.status)<order.indexOf(target)) {
          const prior=action==='reserve'?'acknowledged':action==='bought'?'reserved':'bought';
          if (edge.status!==prior&&!(action==='sent'&&edge.status==='reserved'&&state.terms.giftMode==='handmade')) {
            throw new RoomError('LOCKED');
          }
          edge.status=target;
        }
      }
      return {extra:[],value:null};
    });
    // The reply is always the current permitted private assignment, never stale cached bytes.
    return openedAssignment(await load(p,rid),p,body.version,clock());
  }
  return {
    ack:(p:Principal,rid:string,k:string,rev:number,body:unknown)=>advance(p,rid,k,rev,body,'ack'),
    reserve:(p:Principal,rid:string,k:string,rev:number,body:unknown)=>advance(p,rid,k,rev,body,'reserve'),
    bought:(p:Principal,rid:string,k:string,rev:number,body:unknown)=>advance(p,rid,k,rev,body,'bought'),
    sent:(p:Principal,rid:string,k:string,rev:number,body:unknown)=>advance(p,rid,k,rev,body,'sent'),
    async incoming(p:Principal,rid:string) {
      const edge=incomingFor(await load(p,rid),p,clock());
      if(edge.status!=='sent')throw new RoomError('UNAVAILABLE');
      return incomingSchema.parse({version:edge.version,incomingRef:edge.incomingRef});
    },
    async received(p:Principal,rid:string,k:string,revision:number,input:unknown) {
      const body=parse(incomingSchema,input);
      return (await command(p,rid,k,revision,'received',body,async(state,now)=>{
        const edge=incomingFor(state,p,now,body.incomingRef);
        if(edge.version!==body.version)throw new RoomError('STALE');
        edge.status='received';
        if(state.edges?.every(e=>e.status==='received'))close(state,now,'complete');
        return {extra:[],value:null};
      })).room;
    },
    async close(p:Principal,rid:string,k:string,revision:number,input:unknown) {
      const body=parse(closeBody,input);
      return (await command(p,rid,k,revision,'close',body,async(state,now)=>{
        if(state.owner!==p.subject||(state.terms.plays&&!state.seats.some(s=>s.active&&s.subject===p.subject)))throw new RoomError('UNAVAILABLE');
        if(Date.parse(state.expiresAt)<=now)throw new RoomError('EXPIRED');
        if(!['open','confirming','active','hold'].includes(state.phase))throw new RoomError('PAUSED');
        const complete=!!state.edges?.length&&state.edges.every(e=>e.status==='received');
        if(complete?body.reason!=='complete':body.reason!=='incomplete'||!body.confirmIncomplete)throw new RoomError('INVALID');
        const extra=(state.invites??[]).map(i=>({Delete:{TableName,Key:{PK:{S:'R#'+rid},SK:{S:'INV#'+i.digest}}}}));
        state.invites=[];
        close(state,now,body.reason);
        return {extra,value:null};
      })).room;
    },
  };
}
