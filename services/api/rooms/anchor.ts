import { receiptResponse } from '../../../packages/contracts/index.ts';
import { buildTree, encodeRecord } from '../../../packages/verification/index.ts';
import { publicationKey, publicationPut } from '../../publisher/job.ts';
import { RoomError, str, type RoomState, type Edge, type Item } from './rooms.ts';
import type { TransactWriteItem } from '@aws-sdk/client-dynamodb';

export const nextVersion = (state: RoomState) => (state.settledHead?.version ?? 0) + 1;

// Only this private aggregate contains edges/witnesses. The job transaction carries public bytes only.
export function preparePending(TableName: string, state: RoomState, edges: Edge[], now: number): TransactWriteItem {
  if (state.terms.settlement !== 'solana-devnet-memo' || !state.pins || state.pending || nextVersion(state) > 0xffffffff) throw new RoomError('PAUSED');
  const { job, witnesses } = buildTree({ handle: state.pins.handle, version: nextVersion(state),
    previousRoot: state.settledHead?.root ?? 'A'.repeat(43), edges: edges.map(e => [e.giver, e.receiver]) });
  if (edges.some(e => e.version !== job.version)) throw new RoomError('PAUSED');
  state.pending = { job, edges, witnesses };
  state.phase = 'pending';
  state.nextActionAt = new Date(now).toISOString();
  delete state.exitQueue; // this candidate already excludes those departures
  return { Put: publicationPut(TableName, job, state.pins.publisher, now, Date.parse(state.expiresAt)) };
}

export function activeEvidence(state: RoomState) {
  if (state.terms.settlement === 'server-only') return;
  if (!state.anchor || state.anchor.job.version !== state.activeVersion ||
      state.anchor.job.handle !== state.pins?.handle ||
      state.settledHead?.version !== state.activeVersion || state.settledHead.root !== state.anchor.job.root) {
    throw new RoomError('PAUSED');
  }
  return state.anchor;
}

export function privateReceipt(state: RoomState, edge: Edge, now: number) {
  const anchor = activeEvidence(state);
  if (!anchor || edge.openedVersion !== state.activeVersion) throw new RoomError('UNAVAILABLE');
  const witness = anchor.witnesses.find(w => w.giver === edge.giver && w.receiver === edge.receiver);
  if (!witness || witness.version !== anchor.job.version || witness.root !== anchor.job.root ||
      witness.previousRoot !== anchor.job.previousRoot || witness.handle !== anchor.job.handle) throw new RoomError('PAUSED');
  return receiptResponse.parse({ revision: state.revision, activeVersion: state.activeVersion,
    serverTime: new Date(now).toISOString(), roster: anchor.witnesses.map(w => w.giver),
    data: { ...witness, signature: anchor.signature } });
}

export function resultFor(state: RoomState, row: Item | undefined, now: number) {
  const pending = state.pending;
  if (!pending || !state.pins || !row || pending.job.handle !== state.pins.handle ||
      pending.job.version !== nextVersion(state) || pending.job.previousRoot !== (state.settledHead?.root ?? 'A'.repeat(43)) ||
      row.record?.S !== encodeRecord(pending.job) || row.publisher?.S !== state.pins.publisher ||
      row.mode?.S !== 'solana-devnet-memo' || row.expiresAt?.S !== state.expiresAt ||
      Date.parse(row.expiresAt.S) <= now) return { kind: 'hold' } as const;
  if (row.status?.S === 'pending') return { kind: 'wait' } as const;
  const signature = row.signature?.S;
  if (row.status?.S !== 'verified' || !signature || !/^[1-9A-HJ-NP-Za-km-z]{64,88}$/.test(signature) ||
      !row.signatures?.L?.some(s => s.S === signature)) return { kind: 'hold' } as const;
  return { kind: 'verified', signature } as const;
}

// Re-check the exact verified journal row in the same transaction as room CAS.
export function verifiedCondition(TableName: string, state: RoomState, signature: string): TransactWriteItem {
  const job = state.pending!.job;
  return { ConditionCheck: { TableName, Key: publicationKey(job),
    ConditionExpression: '#status = :verified AND #record = :record AND publisher = :publisher AND #mode = :mode AND signature = :signature AND expiresAt = :expires AND contains(signatures, :signature)',
    ExpressionAttributeNames: { '#status': 'status', '#record': 'record', '#mode': 'mode' },
    ExpressionAttributeValues: { ':verified': str('verified'), ':record': str(encodeRecord(job)),
      ':publisher': str(state.pins!.publisher), ':mode': str('solana-devnet-memo'),
      ':signature': str(signature), ':expires': str(state.expiresAt) } } };
}
