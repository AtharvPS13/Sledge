import { address, createSolanaRpc } from '@solana/kit'
import { readMemo } from '../../../services/publisher/reader.ts'

const rpc = createSolanaRpc('https://api.devnet.solana.com')

export function checkMemo(publisher: string, signature: string) {
  return readMemo(rpc, address(publisher), signature)
}
