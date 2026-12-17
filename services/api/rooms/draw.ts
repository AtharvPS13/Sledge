import type { DynamoDBClient, TransactWriteItem } from '@aws-sdk/client-dynamodb';
import { z } from 'zod';
import { draw } from '../../../packages/matching/draw.ts';
import { assignmentResponse } from '../../../packages/contracts/index.ts';
import type { Principal } from '../auth/principal.ts';
import { createRoomCommands } from './commands.ts';
import { activeEvidence, preparePending, privateReceipt } from './anchor.ts';
import { id, key, RoomError, type RoomState, type Edge } from './rooms.ts';

const epochBody = z.strictObject({ epoch: z.int().nonnegative() });
const versionBody = z.strictObject({ version: z.int().min(1).max(0xffffffff) });
function parse<T>(schema: z.ZodType<T>, value: unknown) {
  const r = schema.safeParse(value);
  if (!r.success) throw new RoomError('INVALID');
  return r.data;
}
function owner(state: RoomState, p: Principal, now: number) {
  if (state.owner !== p.subject || (state.terms.plays && !state.seats.some(s=>s.active&&s.subject===p.subject))) {
    throw new RoomError('UNAVAILABLE');
  }
  if (Date.parse(state.expiresAt) <= now) throw new RoomError('EXPIRED');
}
export function currentEdge(state: RoomState, p: Principal, version: number, now: number): Edge {
  const seat = state.seats.find(s => s.active && s.subject === p.subject);
  if (!seat) throw new RoomError('UNAVAILABLE');
  if (Date.parse(state.expiresAt) <= now) throw new RoomError('EXPIRED');
  if (state.phase !== 'active') throw new RoomError('PAUSED');
  if (state.activeVersion !== version) throw new RoomError('STALE');
  const edge = state.edges?.find(e => e.giver === seat.seat && e.version === version);
  if (!edge) throw new RoomError('UNAVAILABLE');
  return edge;
}
export function openedAssignment(state: RoomState, p: Principal, version: number, now: number) {
  const edge = currentEdge(state,p,version,now);
  const anchor = activeEvidence(state);
  if (edge.openedVersion !== version || edge.status === 'unseen') throw new RoomError('UNAVAILABLE');
  const recipient = state.seats.find(s=>s.active&&s.seat===edge.receiver);
  if (!recipient) throw new RoomError('PAUSED');
  const needsAck = edge.ackVersion !== version;
  return assignmentResponse.parse({
    revision: state.revision, activeVersion: version, serverTime: new Date(now).toISOString(),
    data: { kind:'open', version, assignmentId:edge.assignmentId,
      recipient:{seat:recipient.seat,display:recipient.display,wish:recipient.wish},
      progress:edge.status, needsAck, verification: anchor ? 'checking' : 'serverOnly',
      can: ['hide', ...(anchor ? ['check'] : []), ...(needsAck ? ['ack'] : edge.status === 'acknowledged' && !anchor ? ['reserve']
        : edge.status === 'reserved' ? ['bought', ...(state.terms.giftMode === 'handmade' ? ['sent'] : [])]
        : edge.status === 'bought' ? ['sent'] : [])] },
  });
}

export function createDrawService(client: DynamoDBClient, TableName: string, clock: () => number = Date.now) {
  const { command, load } = createRoomCommands(client, TableName, clock);
  return {
    async freeze(p: Principal, rid: string, k: string, revision: number, input: unknown) {
      const body = parse(epochBody,input);
      return (await command(p,rid,k,revision,'freeze',body,async (state,now)=>{
        owner(state,p,now);
        if (state.phase !== 'open') throw new RoomError('PAUSED');
        if (state.epoch !== body.epoch) throw new RoomError('STALE');
        if (now + 7_200_000 > Date.parse(state.terms.sendBy)) throw new RoomError('PAUSED');
        const extra: TransactWriteItem[] = (state.invites ?? []).map(inv => ({ Delete: {
          TableName, Key:key('R#'+rid,'INV#'+inv.digest),
        }}));
        state.invites = []; state.phase = 'confirming'; state.epoch++;
        state.confirmBy = new Date(now+7_200_000).toISOString();
        return {extra,value:null};
      })).room;
    },
    async draw(p: Principal, rid: string, k: string, revision: number, input: unknown) {
      const body = parse(epochBody,input);
      return (await command(p,rid,k,revision,'draw',body,async (state,now)=>{
        owner(state,p,now);
        if (state.phase !== 'confirming' || state.activeVersion !== null)
          throw new RoomError('PAUSED');
        if (state.epoch !== body.epoch) throw new RoomError('STALE');
        const active=state.seats.filter(s=>s.active);
        if (active.some(s=>s.readyEpoch!==state.epoch)) throw new RoomError('PAUSED');
        const ids = new Set(active.map(s=>s.seat));
        const exclusions = active.flatMap(s=>s.avoidSeatIds.filter(v=>ids.has(v)).map(v=>[s.seat,v] as const));
        const result=draw([...ids],exclusions);
        if (result.kind !== 'draw') throw new RoomError('INFEASIBLE');
        // The solver supplies only a private mapping. Persist a single version; never return its edges.
        const edges: Edge[]=result.edges.map(([giver,receiver])=>({giver,receiver,assignmentId:id(),incomingRef:id(),
          version:1,status:'unseen',openedVersion:null,ackVersion:null}));
        if(state.terms.settlement==='solana-devnet-memo') return {extra:[preparePending(TableName,state,edges,now)],value:null};
        state.edges=edges; state.phase='active'; state.activeVersion=1;
        return {extra:[],value:null};
      })).room;
    },
    async receipt(p: Principal, rid: string) {
      const state=await load(p,rid), now=clock();
      return privateReceipt(state,currentEdge(state,p,state.activeVersion ?? 0,now),now);
    },
    async open(p: Principal, rid: string, k: string, revision: number, input: unknown) {
      const body=parse(versionBody,input);
      await command(p,rid,k,revision,'open',body,async(state,now)=>{
        const edge=currentEdge(state,p,body.version,now);
        activeEvidence(state);
        edge.openedVersion=body.version;
        if(edge.status==='unseen') edge.status='opened';
        return {extra:[],value:null};
      });
      // Re-read after durable open and check the currently active version and seat.
      return openedAssignment(await load(p,rid),p,body.version,clock());
    },
  };
}
