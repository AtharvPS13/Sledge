# SLEDGE1 tree codec

Run the [verification checks](../../AGENTS.md#ci-ownership) on Node 24. Tests use the [§15 vectors](../../specs/proposal.md#15-commitments-and-browser-checks) and the shared receipt parser. Only tests replace the random source.

For a Devnet Memo room, call `buildTree({ handle, version, previousRoot, edges })` on the server with a validated draw or repair. Supply 4–12 pairs of frozen opaque seat IDs in giver, receiver order. IDs and handle encode 16 bytes each as unpadded base64url. Use the committed 32-byte root from the previous version in that encoding, or 32 zero bytes for version 1.

- B8 persists the returned witnesses privately with the pending draw and stores only `job` in the public work item. Reuse the stored result on retries. Rebuilding generates new salts.
- V6 receives only `job` (handle, version, previousRoot, root). `encodeRecord(job)` builds the exact ASCII Memo. `decodeRecord(record)` checks its canonical encoding. Neither verifies a transaction.
- After verified finality and activation, the server can attach the signature to one authorized giver's witness under the [C1 access rules](../contracts/README.md). Never send the full result to a client or logger. V5 must independently bind the index to the unsigned byte order of the frozen roster and check the receipt, public pins and finalized record.
