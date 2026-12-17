# Devnet Memo adapter

## Checks

Run in `services/publisher` with Node 24. The tests use ephemeral keys, synthetic jobs and an in-memory Kit transport. They never contact a cluster.

```sh
npm ci --prefix ../../packages/contracts --ignore-scripts
npm ci --prefix ../../packages/verification --ignore-scripts
npm ci --ignore-scripts
npm run check
npm test
../../packages/verification/node_modules/.bin/esbuild reader.ts --bundle --platform=browser --format=esm --outfile="$TMPDIR/reader.mjs"
```

## One authorized attempt

Use a dedicated, low-balance Devnet publisher and a trusted RPC configured outside the job. The public address is both fee payer and required Memo signer. Supply a Kit partial signer through the server's signing boundary. Keep keys, signed bytes and credential-bearing URLs out of source control, chat, logs and CI.

1. Load the committed `PublicJob` by job key from the pending store. Verify the caller holds the lease. Never accept text or instructions from a client. Use synthetic data for the first rehearsal. The handle, version, roots, publisher and timing are public and linkable.
2. Call `simulateMemo(rpc, job, publisher, maxFee)` with an approved positive bigint limit in lamports. It requires no signer. Review the quoted fee, Devnet genesis and exact record. The worker uses the §16 v0 fallback for a single Memo until v1 support is verified end to end. It explicitly selects the program pinned in C1.
3. With separate live approval, call `publishOnce(rpc, job, { publisher, signer, maxFee, saveAttempt })`. It repeats the simulation before signing and verifies that the signed bytes match. The mandatory `saveAttempt` callback must durably and conditionally journal the attempt under that job before resolving. Reject lost leases and competing attempts. Treat the signed wire as sensitive. V7 supplies this storage and recovery logic.
4. Poll `checkPublication(rpc, publisher, job, signature)` from the journal. Only `verified` matches the exact finalized tuple. Hold on `mismatch`. On `pending`, an RPC exception or an ambiguous send, reconcile the saved signature before considering a retry. Preserve the same public job. Submission alone never activates a draw.

## Independent reader

Import `readMemo` from `reader.ts` for the [browser verifier](../../packages/verification/README.md#browser). Use a separate read-only RPC with a bounded transport timeout and the independently pinned publisher. Only the signature is supplied by the receipt. The reader checks Devnet, history and finalized metadata, reconstructs the entire expected wire and verifies the Ed25519 signature. It returns an observation for V5 to compare with the receipt, null for pending or unsupported evidence, or `mismatch` for invalid evidence. Transport errors propagate. A trusted RPC is still required for finality and freshness.
