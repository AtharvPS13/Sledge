import {
  blockhash, compileTransaction, createNoopSigner, getBase64Encoder,
  getBase64EncodedWireTransaction, getCompiledTransactionMessageDecoder,
  getPublicKeyFromAddress, getSignatureFromTransaction, getTransactionDecoder,
  isSignature, verifySignature, type Address, type Rpc, type SolanaRpcApi,
} from '@solana/kit'
import { isRecord } from '../../packages/verification/record.ts'
import type { FinalizedMemo } from '../../packages/verification/verify.ts'
import { genesis, memoMessage, program } from './message.ts'

export async function readMemo(
  rpc: Rpc<SolanaRpcApi>, publisher: Address, id: string,
): Promise<FinalizedMemo | 'mismatch' | null> {
  const result = await inspectMemo(rpc, publisher, id, false)
  return result === 'absent' ? null : result
}

// Only an explicit miss from both history reads can permit replacement after expiry.
export async function inspectMemo(
  rpc: Rpc<SolanaRpcApi>, publisher: Address, id: string, probeMissing = true,
): Promise<FinalizedMemo | 'mismatch' | 'absent' | null> {
  if (!isSignature(id) || await rpc.getGenesisHash().send() !== genesis) return 'mismatch'
  const { value: [status] } = await rpc.getSignatureStatuses([id], { searchTransactionHistory: true }).send()
  if (!status && !probeMissing) return null
  if (status !== null && status?.confirmationStatus !== 'finalized') return null
  if (status && status.err !== null) return 'mismatch'
  const result = await rpc.getTransaction(id, {
    commitment: 'finalized', encoding: 'base64', maxSupportedTransactionVersion: 0,
  }).send()
  if (status === null && result === null) return 'absent'
  if (!result || !status) return null
  if (result.meta?.err !== null || result.transaction[1] !== 'base64') return 'mismatch'
  if (result.version !== 0) return null

  const record = await verifyWire(publisher, id, result.transaction[0])
  if (record === 'mismatch') return 'mismatch'
  return { network: 'devnet', genesis, publisher, program, signature: id, record, finalized: true, success: true }
}

export async function verifyWire(publisher: Address, id: string, wire: string) {
  try {
    const tx = getTransactionDecoder().decode(getBase64Encoder().encode(wire))
    const message = getCompiledTransactionMessageDecoder().decode(tx.messageBytes)
    if (message.version !== 0 || message.instructions.length !== 1 ||
        getSignatureFromTransaction(tx) !== id) return 'mismatch'
    const signature = tx.signatures[publisher]
    if (!signature) return 'mismatch'
    const record = new TextDecoder().decode(message.instructions[0].data)
    if (!isRecord(record)) return 'mismatch'

    // Rebuild to compare every account, signer bit, instruction and byte of the wire.
    const expected = compileTransaction(memoMessage(createNoopSigner(publisher), record, {
      blockhash: blockhash(message.lifetimeToken), lastValidBlockHeight: 0n,
    }))
    const canonical = getBase64EncodedWireTransaction({ ...expected, signatures: { [publisher]: signature } })
    if (canonical !== wire ||
        !await verifySignature(await getPublicKeyFromAddress(publisher), signature, expected.messageBytes)) {
      return 'mismatch'
    }
    return record
  } catch {
    return 'mismatch'
  }
}
