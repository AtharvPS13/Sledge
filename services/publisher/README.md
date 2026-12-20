# Devnet Memo adapter

## Checks

Run in `services/publisher` with Node 24 and Docker. Start `npm --prefix ../../infra/local run db:local` in another terminal. Tests use a random DynamoDB Local table, ephemeral keys, synthetic jobs and an in-memory Kit transport. They never contact a cluster.

```sh
npm ci --workspaces=false --prefix ../../packages/contracts --ignore-scripts
npm ci --workspaces=false --prefix ../../packages/verification --ignore-scripts
npm ci --workspaces=false --prefix ../../infra/local --ignore-scripts
npm ci --workspaces=false --ignore-scripts
npm run check
npm test
../../packages/verification/node_modules/.bin/esbuild reader.ts --bundle --platform=browser --format=esm --outfile="$TMPDIR/reader.mjs"
```

## One authorized attempt

Use a dedicated, low-balance Devnet publisher and a trusted RPC configured outside the job. The public address is both fee payer and required Memo signer. Supply a Kit partial signer through the server's signing boundary. Keep keys, signed bytes and credential-bearing URLs out of source control, chat, logs and CI.

1. Load the committed `PublicJob` by job key from the pending store. Verify the caller holds the lease. Never accept text or instructions from a client. Use synthetic data for the first rehearsal. The handle, version, roots, publisher and timing are public and linkable.
2. Call `simulateMemo(rpc, job, publisher, maxFee)` with an approved positive bigint limit in lamports. It requires no signer. Review the quoted fee, Devnet genesis and exact record. The worker uses the §16 v0 fallback for a single Memo until v1 support is verified end to end. It explicitly selects the program pinned in C1.
3. With separate live approval, call `publishOnce(rpc, job, { publisher, signer, maxFee, saveAttempt })`. It repeats the simulation before signing and verifies that the signed bytes match. The mandatory `saveAttempt` callback must durably and conditionally journal the attempt under that job before resolving. Reject lost leases and competing attempts. Treat the signed wire as sensitive.
4. Poll `checkPublication(rpc, publisher, job, signature)` from the journal. Only `verified` matches the exact finalized tuple. Hold on `mismatch`. On `pending`, an RPC exception or an ambiguous send, reconcile the saved signature before considering a retry. Preserve the same public job. Submission alone never activates a draw.

## AWS signer

Use `kmsSigner` with the exact ARN of an `ECC_NIST_EDWARDS25519` signing key. It returns a Solana Kit signer with the public address derived from the KMS key. Pin that address separately in the publisher and room configuration. Use this adapter only for the dedicated Devnet wallet. The Memo adapter checks the network, fee and exact signed transaction and writes the journal before submission.

Give the publisher role `kms:GetPublicKey` and `kms:Sign` on that one key. Keep signing access out of the API, browser and room maintenance. The existing independently scoped publisher journal policy remains required. The scheduler runs once a minute with no EventBridge retries. Its 25-second invocation is shorter than the 30-second job lease. Duplicate invocations use the journal fence to avoid competing sends. This uses the account’s shared Lambda concurrency. Verify the first draw and repair with the live reader before enabling new anchored exchanges.

## Stop publication and retire the signer

1. Fence new exchange creation at the API and leave the receipt reader available. Keep the previous deployment settings and the pinned publisher address.
2. Let existing anchored exchanges settle, including queued repairs. For an emergency, pause the publisher schedule immediately and keep affected rooms fenced. Do not change their settlement mode. Keep normal room maintenance separate.
3. Before restarting or retiring, inspect every saved attempt and reconcile its signature on Devnet. Retain the journal and room records under the retention policy. Resume the same signed attempt only if the worker's retry conditions allow it.
4. When all anchored exchanges are terminal and no further repair can be requested, disable the schedule and remove the publisher Lambda and its signing grant. Disable the KMS key first. For permanent retirement, schedule its deletion only after approval and retain the public address and transaction references. Keep the site's receipt reader independent so historical receipts can still be checked.
5. Review the bill after teardown for remaining logs, backup storage and key charges. Devnet records already published remain public.

## Durable worker

Use [settlement.ts](settlement.ts) for jobs authorized for retries. A one-send approval does not cover this worker. All times below are Unix milliseconds.

1. B8 includes `{ Put: publicationPut(TableName, job, publisher, now, expires) }` in its pending draw transaction. A second write to the same handle and version fails. Keep private witnesses in the room store. Restrict access to the journal and never log signed bytes.
2. On wake, call `settle({ client, TableName }, key, { rpc, publisher, signer, maxFee })`. Pass only the job's DynamoDB key. Each invocation conditionally leases a due row for 30 seconds, increments its fencing counter and rechecks the saved publisher and tuple. A lost race returns `idle` or `stale`.
3. Each minute, iterate `duePublications(store, Date.now())` and process returned keys the same way. A crash leaves the job indexed for takeover. Pending jobs back off for 5, 15, 45, 120 and then 300 seconds plus up to 20% jitter. Surface `needsReview` to an operator after ten minutes or on integrity hold.
4. The worker checks every saved signature. It sends identical signed bytes at most three times per blockhash. A fresh signature requires a finalized height beyond expiry and explicit misses from status history and the finalized transaction lookup. A known signature with a missing record stays pending. After three expired attempts the job goes on hold. Duplicate Memos for the same tuple remain possible.
5. B8 must strongly read the terminal job, verify the exact tuple, check expiry and queued exits, and conditionally activate against its own pending reference. Only `verified` is eligible. The publisher has no room activation authority. Scheduler deployment, operator notifications and retention cleanup are separate integration work.

## Independent reader

Import `readMemo` from `reader.ts` for the [browser verifier](../../packages/verification/README.md#browser). Use a separate read-only RPC with a bounded transport timeout and the independently pinned publisher. Only the signature is supplied by the receipt. The reader checks Devnet, history and finalized metadata, reconstructs the entire expected wire and verifies the Ed25519 signature. It returns an observation for V5 to compare with the receipt, null for pending or unsupported evidence, or `mismatch` for invalid evidence. Transport errors propagate. A trusted RPC is still required for finality and freshness.

## Two-version rehearsal

Run `node --test --test-name-pattern V8 publisher.test.ts` here for the offline §14 check. CI runs it with the full suite. It uses ephemeral keys and simulated RPC. No live credentials or sends are needed.

For an authorized capture, create one private `rehearsal()` pair. Preserve it outside Git, send only each public job through the one-attempt procedure above, and verify v1 before proceeding to v2. Use a separate reader to fetch both finalized observations, then call `verifyRehearsal(pair, pins, observations)`. Pin the original handle and configured publisher independently. Share only public transaction references and aggregate results. A historical receipt authenticates an earlier letter. It cannot satisfy the current version check or authorize a reservation. Keep a failed anchored room fenced and use a separate server-only room for any fallback.
