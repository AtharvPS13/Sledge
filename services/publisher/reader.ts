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
  if (!isSignature(id) || await rpc.getGenesisHash().send() !== genesis) return 'mismatch'
  const { value: [status] } = await rpc.getSignatureStatuses([id], { searchTransactionHistory: true }).send()
  if (!status || status.confirmationStatus !== 'finalized') return null
  if (status.err !== null) return 'mismatch'
  const result = await rpc.getTransaction(id, {
    commitment: 'finalized', encoding: 'base64', maxSupportedTransactionVersion: 0,
  }).send()
  if (!result) return null
  if (result.meta?.err !== null || result.transaction[1] !== 'base64') return 'mismatch'
  if (result.version !== 0) return null

  try {
    const wire = result.transaction[0]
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
    return { network: 'devnet', genesis, publisher, program, signature: id, record, finalized: true, success: true }
  } catch {
    return 'mismatch'
  }
}
