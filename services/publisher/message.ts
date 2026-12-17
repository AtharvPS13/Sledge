import {
  address, appendTransactionMessageInstruction, createTransactionMessage, pipe,
  setTransactionMessageFeePayerSigner, setTransactionMessageLifetimeUsingBlockhash,
  type Blockhash, type TransactionPartialSigner,
} from '@solana/kit'
import { getAddMemoInstruction } from '@solana-program/memo'

export const genesis = 'EtWTRABZaYq6iMfeYKouRu166VU2xqa1wcaWoxPkrZBG'
export const program = address('MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr')

export function memoMessage(
  payer: TransactionPartialSigner, record: string,
  lifetime: { blockhash: Blockhash, lastValidBlockHeight: bigint },
) {
  // The SDK default is a different program from the one pinned in SLEDGE1.
  const memo = getAddMemoInstruction({ memo: record, signers: [payer] }, { programAddress: program })
  return pipe(createTransactionMessage({ version: 0 }),
    m => setTransactionMessageFeePayerSigner(payer, m),
    m => setTransactionMessageLifetimeUsingBlockhash(lifetime, m),
    m => appendTransactionMessageInstruction(memo, m))
}
