import {
  fixDecoderSize, getAddressDecoder, getAddressEncoder, getBase16Decoder,
  getBase16Encoder, getBase64Decoder, getBase64Encoder, getProgramDerivedAddress,
  getStructDecoder, getU32Decoder, getU32Encoder, getU8Decoder,
} from '@solana/kit'

// Local pins, independent of both the writer and the supplied receipt.
const programAddress = '3EKkiwNLWqoUbzFkPrmKbtUB4EweE6f4STzevYUmezeL'
const publisher = '6Ckm2BrnXxsSjyG5b17kQQRjoECVrts92RKXVGT8XeqS'
const zero = '00'.repeat(32)
const hex = size => fixDecoderSize(getBase16Decoder(), size)
const headLayout = getStructDecoder([
  ['tag', hex(8)], ['schema', getU8Decoder()], ['bump', getU8Decoder()], ['handle', hex(16)],
  ['authority', getAddressDecoder()], ['version', getU32Decoder()], ['root', hex(32)], ['status', getU8Decoder()],
])
const recordLayout = getStructDecoder([
  ['tag', hex(8)], ['bump', getU8Decoder()], ['head', getAddressDecoder()],
  ['version', getU32Decoder()], ['previous', hex(32)], ['root', hex(32)],
])

function check(condition, reason) {
  if (!condition) throw new Error('Invalid registry ' + reason)
}

function decode(account, layout) {
  check(account?.owner === programAddress && account.executable === false &&
    typeof account.lamports === 'bigint' && account.lamports > 0n &&
    account.space === BigInt(layout.fixedSize), 'account')
  const data = account.data
  check(Array.isArray(data) && data.length === 2 && data[1] === 'base64' &&
    typeof data[0] === 'string' && data[0].length === 4 * Math.ceil(layout.fixedSize / 3), 'encoding')
  const bytes = getBase64Encoder().encode(data[0])
  check(bytes.length === layout.fixedSize && getBase64Decoder().decode(bytes) === data[0], 'bytes')
  return layout.decode(bytes)
}

const derive = (...seeds) => getProgramDerivedAddress({ programAddress, seeds })
const addressBytes = getAddressEncoder()
const versionBytes = getU32Encoder()

/**
 * Use an independently trusted checkpoint and Kit RPC, never pins from the receipt.
 * Returns current: false only for a valid older receipt. Invalid/unavailable evidence throws.
 */
export async function checkRegistryReceipt(rpc, checkpoint, receipt) {
  const { handle, head, version, root, minContextSlot } = checkpoint
  const { version: claimed, record, root: claimedRoot } = receipt
  // Bound work before deriving addresses. Read one head and at most 99 revisions together.
  check(Number.isInteger(version) && version >= 1 && version <= 99, 'history size')
  check(Number.isInteger(claimed) && claimed >= 1 && claimed <= version, 'receipt version')
  check(typeof handle === 'string' && /^[0-9a-f]{32}$/.test(handle), 'handle')
  check(typeof minContextSlot === 'bigint' && minContextSlot >= 0n, 'minimum slot')
  const [canonical, bump] = await derive('sledge', addressBytes.encode(publisher), getBase16Encoder().encode(handle))
  check(head === canonical, 'head address')
  const revisions = await Promise.all(Array.from({ length: version }, (_, i) =>
    derive('revision', addressBytes.encode(head), versionBytes.encode(i + 1))))
  check(record === revisions[claimed - 1][0], 'receipt address')

  const addresses = [head, ...revisions.map(([address]) => address)]
  const snapshot = await rpc.getMultipleAccounts(addresses, {
    commitment: 'finalized', encoding: 'base64', minContextSlot,
  }).send()
  const slot = snapshot?.context?.slot
  check(typeof slot === 'bigint' && slot >= minContextSlot, 'snapshot slot')
  const accounts = snapshot.value
  check(Array.isArray(accounts) && accounts.length === addresses.length, 'snapshot size')
  const state = decode(accounts[0], headLayout)
  check(state.tag === '214ea8694f0659d3' && state.schema === 1 && state.bump === bump &&
    state.authority === publisher && state.handle === handle && state.status <= 1, 'head')
  check(state.version === version && state.root === root, 'checkpoint')

  let previous = zero
  for (let i = 1; i <= version; i++) {
    const entry = decode(accounts[i], recordLayout)
    check(entry.tag === 'fee975fc4ca6928b' && entry.bump === revisions[i - 1][1] &&
      entry.head === head && entry.version === i, 'record identity')
    check(entry.previous === previous && entry.root !== zero && entry.root !== previous, 'history link')
    if (i === claimed) check(entry.root === claimedRoot, 'receipt root')
    previous = entry.root
  }
  check(previous === state.root, 'latest root')
  return { current: claimed === version, version, final: state.status === 1, slot }
}
