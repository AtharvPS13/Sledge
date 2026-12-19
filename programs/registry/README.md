# Local registry prototype

This isolated Anchor program exercises [proposal §16](../../specs/proposal.md#16-solana-and-trust).
It has no application entry point. The release still uses its existing settlement path.
The program address and publisher are synthetic constants. Never use these fixtures for a real deployment.

## Check

From the repository root on x86-64 Linux with Node 24, npm, a C toolchain, curl, tar,
bzip2 and sha256sum, run `bash programs/registry/test.sh`. The script verifies the
Anza platform tools v1.59 and Agave test validator v2.3.13 archives, builds the
locked sBPF program and installs the isolated npm lockfile with scripts disabled.
Set `SLEDGE_ARCHIVES` to an existing absolute cache directory to reuse downloads.
The validator uses a temporary genesis ledger with the binary preloaded, binds to
loopback (RPC 18899, WebSocket 18900, faucet 19900) and shuts down on exit.

Tests compare the entire program-owned account payload in LiteSVM with unsigned
local validator simulations. LiteSVM keeps state across instructions for rollback
and replay checks. Both test signer privileges, with signature verification disabled.
No user wallet, signing request, broadcast, public RPC, Devnet or deployment is needed.
These checks do not establish live finality, publisher custody or draw fairness.

## Initialization

`initialize(handle16, root32)` requires a paying signer and the pinned publisher
signer. It atomically creates the canonical open head (95 bytes, including the
discriminator) and v1 record (109 bytes) with zero predecessor. The head seeds
are `sledge`, publisher and opaque handle. Record seeds are `revision`, head key
and little-endian u32 version. Tests use the public synthetic §15 example and
reject wrong or missing authority, substituted accounts, zero roots and duplicates.

## Transitions

`advance(expected_version, previous, new_root)` compares the signed open head
against both the expected version and predecessor. A fresh revision and the
head move together. The new root must be nonzero and different from its parent.
`finalize(expected_version, root)` marks only that exact head final. No instruction
can reopen, delete or rotate it. A replay fails without changing existing data.

The conflict regression preflights two different successors against the same v1
snapshot, then executes both possible orders of writes to the shared writable
account. Exactly one succeeds per order. This tests the program's behavior under
serialized writes, without relying on network timing. The validator also simulates
initialization through finalization and rejects an additional advance.

## Independent local reader

`reader.mjs` exports `checkRegistryReceipt(rpc, checkpoint, receipt)`. Use a trusted
Solana Kit RPC adapter. The tests supply only a synthetic transport. The reader
pins this prototype's program and publisher and derives every address itself.

- Supply an independent checkpoint with `handle` (16-byte lowercase hex), `head`
  (address), `version`, `root` (32-byte lowercase hex) and `minContextSlot` (bigint).
  Never let the receipt choose these values or the RPC.
- Supply the receipt's `record` address, `version` and `root`. Require
  `result.current === true` for a current claim. A valid earlier receipt returns
  `current: false`. Invalid, inconsistent or unavailable evidence throws.
- One finalized request reads the head and the complete ordered history at the
  same slot. This prototype rejects more than 99 revisions so all accounts fit
  in one snapshot. It never falls back to a lower commitment or partial history.

`final` reports the program's terminal status. It is separate from RPC commitment.
The result depends on the checkpoint and RPC provider. It cannot prove the
provider is honest or the draw was fair. No running app imports the reader.

After the isolated install, run `node --test tests/reader.test.mjs` from this
directory for the reader alone. The regular registry command includes these tests.

## V15 rehearsal and fallback

[Decision for #169](https://github.com/LightCreator1007/Sledge/issues/169#issuecomment-7865859390)
on 19 December 2026 — AtharvPS13 / D3 authorized the loopback rehearsal only.
The live decision is **no-go**. Budget is zero. There is no cluster deployment,
signing, broadcast, upgrade, wallet or change to release admission.

1. Run `bash programs/registry/test.sh`. The V15 test simulates initialization
   and then initialization plus advance from an empty ledger. It feeds the
   returned account bytes to the independent reader with synthetic slots.
   Verify v1 at its checkpoint, v2 at the next and v1 as history only at v2.
   This does not establish public chain finality.
2. A competing root must fail the pinned checkpoint. A duplicate write must
   fail without partial accounts. An unavailable or stale read must keep the
   room pending. Retry only the independent read against the same checkpoint.
   Do not promote an ambiguous result or send a replacement transaction.
3. Keep registry admission off. The current API rejects registry mode.
   With [local dependencies](../../infra/local/README.md) and DynamoDB Local
   running, use `node --test --test-name-pattern=V15 services/api/rooms/anchor.test.ts`
   from the root. The B8 test uses the supported Memo mode with an unresolved
   synthetic job to exercise the pending fence. A distinct server-only room
   can draw and open. Check that the original cannot open or issue receipts
   and that its entire stored state and publication job remain unchanged.

Keep evidence to test names, pass counts, commit and CI links. Never copy account
payloads, identities, private assignments or signer material into the handoff.
A later Devnet exercise requires a fresh decision naming the operator, program,
cluster, spending cap, stop conditions and separate permissions for deployment,
signing and broadcast. Never use mainnet or change a pending room's receipt mode.
