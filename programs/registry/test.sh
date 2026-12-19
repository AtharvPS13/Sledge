#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
tmp=$(mktemp -d)
cleanup() {
  if [[ -n ${pid:-} ]]; then
    kill "$pid" 2>/dev/null || true
    wait "$pid" 2>/dev/null || true
  fi
  rm -rf "$tmp"
}
trap cleanup EXIT

# Optional archive directory for repeat local runs. Always check the release digests.
archive() {
  local path="${SLEDGE_ARCHIVES:-$tmp}/$1"
  if [[ ! -f "$path" ]]; then
    curl --fail --silent --show-error --location --retry 3 "$2" -o "$path"
  fi
  echo "$3  $path" | sha256sum --check
  shift 3
  tar -xjf "$path" -C "$tmp" "$@"
}

archive platform.tar.bz2 \
  https://github.com/anza-xyz/platform-tools/releases/download/v1.59/platform-tools-linux-x86_64.tar.bz2 \
  638ec41a63206a612885bfa8622c75f175f02a39d18f37e765b77b19f3bd7e0a
archive validator.tar.bz2 \
  https://github.com/anza-xyz/agave/releases/download/v2.3.13/solana-release-x86_64-unknown-linux-gnu.tar.bz2 \
  c43539ebdf6942472e8b87635d6ea55f428a51e3d0219f7b6f720fc6b19fade0 \
  solana-release/bin/solana-test-validator

export PATH="$tmp/rust/bin:$PATH"
export CC="$tmp/llvm/bin/clang" AR="$tmp/llvm/bin/llvm-ar"
cargo build --release --locked --target sbpf-solana-solana
npm ci --workspaces=false --ignore-scripts --no-audit --no-fund

HOME="$tmp" "$tmp/solana-release/bin/solana-test-validator" \
  --quiet --bind-address 127.0.0.1 --url localhost --rpc-port 18899 --faucet-port 19900 \
  --ledger "$tmp/ledger" --mint 4vJ9JU1bJJE96FWSJKvHsmmFADCg4gpZQff4P3bkLKi \
  --bpf-program 3EKkiwNLWqoUbzFkPrmKbtUB4EweE6f4STzevYUmezeL \
  target/sbpf-solana-solana/release/sledge_registry.so &
pid=$!
for attempt in {1..60}; do
  kill -0 "$pid" 2>/dev/null || break
  # Slot zero can report healthy before the validator can simulate transactions.
  if curl --noproxy '*' -fs --max-time 2 http://127.0.0.1:18899 \
    -H 'Content-Type: application/json' \
    -d '{"jsonrpc":"2.0","id":1,"method":"getSlot","params":[{"commitment":"processed"}]}' \
    | grep -Eq '"result":[1-9]'; then
    npm test
    exit 0
  fi
  sleep 1
done
echo "Local validator failed to start" >&2
tail -30 "$tmp/ledger/validator.log" >&2
exit 1
