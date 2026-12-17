import {
  compileTransaction, createNoopSigner, getBase64Decoder, getBase64EncodedWireTransaction,
  getPublicKeyFromAddress, getSignatureFromTransaction, signTransactionMessageWithSigners,
  verifySignature, type Address, type Base64EncodedWireTransaction, type Rpc, type Signature,
  type SolanaRpcApi, type TransactionMessageBytesBase64, type TransactionPartialSigner,
} from '@solana/kit'
import { encodeRecord, type PublicJob } from '../../packages/verification/index.ts'
import { genesis, memoMessage } from './message.ts'
import { readMemo } from './reader.ts'

export class IntegrityError extends Error {}

export type Attempt = {
  signature: Signature
  wire: Base64EncodedWireTransaction
  record: string
  lastValidBlockHeight: bigint
}

type Options = {
  publisher: Address
  signer: TransactionPartialSigner
  maxFee: bigint
  saveAttempt: (attempt: Attempt) => Promise<void>
}

export async function simulateMemo(rpc: Rpc<SolanaRpcApi>, job: PublicJob, publisher: Address, maxFee: bigint) {
  const record = encodeRecord(job)
  if (typeof maxFee !== 'bigint' || maxFee <= 0n) throw new Error('Invalid fee limit')
  if (await rpc.getGenesisHash().send() !== genesis) throw new IntegrityError('Wrong cluster')
  const { value: lifetime } = await rpc.getLatestBlockhash({ commitment: 'confirmed' }).send()
  if (typeof lifetime.lastValidBlockHeight !== 'bigint') throw new Error('Missing expiry height')
  const tx = compileTransaction(memoMessage(createNoopSigner(publisher), record, lifetime))
  const message = getBase64Decoder().decode(tx.messageBytes) as TransactionMessageBytesBase64
  const { value: fee } = await rpc.getFeeForMessage(message, { commitment: 'confirmed' }).send()
  if (typeof fee !== 'bigint' || fee <= 0n || fee > maxFee) throw new Error('Fee unavailable or over limit')
  const { value } = await rpc.simulateTransaction(getBase64EncodedWireTransaction(tx), {
    encoding: 'base64', commitment: 'confirmed', sigVerify: false,
  }).send()
  if (value.err !== null) throw new Error('Memo simulation failed')
  const height = await rpc.getBlockHeight({ commitment: 'confirmed' }).send()
  if (typeof height !== 'bigint' || height > lifetime.lastValidBlockHeight) {
    throw new Error('Cannot establish a valid blockhash lifetime')
  }
  return { record, lifetime, fee, message }
}

export async function publishOnce(rpc: Rpc<SolanaRpcApi>, job: PublicJob, options: Options) {
  const { publisher, signer, maxFee, saveAttempt } = options
  if (signer.address !== publisher) throw new IntegrityError('Wrong publisher')
  const { record, lifetime, message } = await simulateMemo(rpc, job, publisher, maxFee)
  const tx = await signTransactionMessageWithSigners(memoMessage(signer, record, lifetime))
  const bytes = tx.signatures[publisher]
  if (!bytes || getBase64Decoder().decode(tx.messageBytes) !== message ||
      !await verifySignature(await getPublicKeyFromAddress(publisher), bytes, tx.messageBytes)) {
    throw new IntegrityError('Invalid signed attempt')
  }
  const wire = getBase64EncodedWireTransaction(tx)
  const signature = getSignatureFromTransaction(tx)
  await saveAttempt({ record, wire, signature, lastValidBlockHeight: lifetime.lastValidBlockHeight })
  return submit(rpc, wire, signature)
}

export async function submit(rpc: Rpc<SolanaRpcApi>, wire: Base64EncodedWireTransaction, signature: Signature) {
  const submitted = await rpc.sendTransaction(wire, {
    encoding: 'base64', preflightCommitment: 'confirmed', skipPreflight: false, maxRetries: 0n,
  }).send()
  if (submitted !== signature) throw new IntegrityError('Unexpected submission signature')
  return signature
}

// One observation per poll. The settlement worker owns scheduling and retries.
export async function checkPublication(rpc: Rpc<SolanaRpcApi>, publisher: Address, job: PublicJob, id: string) {
  const record = encodeRecord(job)
  const memo = await readMemo(rpc, publisher, id)
  if (!memo) return 'pending'
  return memo !== 'mismatch' && memo.record === record ? 'verified' : 'mismatch'
}
