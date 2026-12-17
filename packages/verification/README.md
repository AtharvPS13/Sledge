# SLEDGE1 tree codec and receipt verifier

## Checks

Run in `packages/verification` on Node 24. Tests use the [§15 vectors](../../specs/proposal.md#15-commitments-and-browser-checks) and the shared receipt parser. Only tests replace the random source.

```sh
npm ci --prefix ../contracts --ignore-scripts
npm ci --ignore-scripts
npm run check
export PLAYWRIGHT_BROWSERS_PATH=0
npx --no-install playwright install --only-shell chromium
npm test
```

## Server

For a Devnet Memo room, call `buildTree({ handle, version, previousRoot, edges })` on the server with a validated draw or repair. Supply 4–12 pairs of frozen opaque seat IDs in giver, receiver order. IDs and handle encode 16 bytes each as unpadded base64url. Use the committed 32-byte root from the previous version in that encoding, or 32 zero bytes for version 1.

- B8 persists the returned witnesses privately with the pending draw and stores only `job` in the public work item. Reuse the stored result on retries. Rebuilding generates new salts.
- V6 receives only `job` (handle, version, previousRoot, root). `encodeRecord(job)` builds the exact ASCII Memo. `decodeRecord(record)` checks its canonical encoding. Neither verifies a transaction.
- After verified finality and activation, the server can attach the signature to one authorized giver's witness under the [C1 access rules](../contracts/README.md). Never send the full result to a client or logger.

## Browser

Import `verifyReceipt` from `@sledge/verification/verify` in a secure context. Call `await verifyReceipt(receipt, binding, readMemo)`. The [types](verify.ts) describe the two independent inputs.

- Build `Binding` outside the receipt. Pin the room handle, Devnet genesis, publisher and Memo program separately. Supply the authenticated self seat, the seat behind the displayed recipient, and the frozen seat IDs for `version`. Supply the latest trusted `currentVersion` separately and compare any known root and previous root. Never infer identity from an alias.
- Configure the read-only V6 reader independently. It receives only the transaction signature. It must verify the transaction signature, required signer, exact instruction and successful finality on its pinned RPC. Return the observation, return null for missing evidence or throw on transport failure or timeout. Report a known invalid transaction as unsuccessful.

Only `included` establishes inclusion for the supplied current version. Recheck the room version before acting on an asynchronous result. `historical` is an older valid opening. Retry `unavailable` and hide the recipient on `mismatch`. None of these results grants purchase authority. Server-only rooms skip this verifier.

## Standalone offline check

Use a trusted checkout and independently obtained binding and verified Memo files matching `Binding` and `FinalizedMemo`. Keep the binding and receipt private. Never paste them into a public site, shell arguments or logs.

```sh
node local.ts binding.json memo.json < receipt.json
```

This prints one verdict and exits zero only for `included`. It checks the supplied observation offline. It cannot authenticate the files, establish global freshness, or check chain finality on its own.
