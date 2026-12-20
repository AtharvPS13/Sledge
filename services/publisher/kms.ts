import { createPublicKey } from 'node:crypto'
import { GetPublicKeyCommand, SignCommand, type KMSClient } from '@aws-sdk/client-kms'
import { address, getBase58Decoder, signatureBytes, type TransactionPartialSigner } from '@solana/kit'

const algorithm = 'ED25519_SHA_512'

// Require a stable key ARN so an alias rotation cannot change the funded publisher.
export async function kmsSigner(client: Pick<KMSClient, 'send'>, keyArn: string): Promise<TransactionPartialSigner> {
  if (!/^arn:aws:kms:[a-z0-9-]+:\d{12}:key\/[a-f0-9-]{36}$/.test(keyArn)) throw new Error('Invalid publisher key ARN')
  const metadata = await client.send(new GetPublicKeyCommand({ KeyId: keyArn }))
  if (metadata.KeyId !== keyArn || metadata.KeySpec !== 'ECC_NIST_EDWARDS25519' ||
      metadata.KeyUsage !== 'SIGN_VERIFY' || !metadata.SigningAlgorithms?.includes(algorithm) || !metadata.PublicKey) {
    throw new Error('Invalid publisher key')
  }
  const key = createPublicKey({ key: Buffer.from(metadata.PublicKey), type: 'spki', format: 'der' })
  const jwk = key.export({ format: 'jwk' })
  if (jwk.kty !== 'OKP' || jwk.crv !== 'Ed25519' || !jwk.x) throw new Error('Invalid publisher public key')
  const publisher = address(getBase58Decoder().decode(Buffer.from(jwk.x, 'base64url')))
  return {
    address: publisher,
    async signTransactions(transactions, { abortSignal } = {}) {
      abortSignal?.throwIfAborted()
      return Promise.all(transactions.map(async ({ messageBytes }) => {
        const output = await client.send(new SignCommand({
          KeyId: keyArn, SigningAlgorithm: algorithm, MessageType: 'RAW', Message: Uint8Array.from(messageBytes),
        }), { abortSignal })
        if (output.KeyId !== keyArn || output.SigningAlgorithm !== algorithm || !output.Signature) {
          throw new Error('Invalid publisher signing response')
        }
        return { [publisher]: signatureBytes(output.Signature) }
      }))
    },
  }
}
