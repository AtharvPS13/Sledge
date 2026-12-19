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
