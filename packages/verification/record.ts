// Shared by the Node codec and browser reader without importing Node crypto.
export function isRecord(value: string) {
  if (typeof value !== 'string' || value.length !== 179 ||
      !/^SLEDGE1:[0-9a-f]{32}:[0-9a-f]{8}:[0-9a-f]{64}:[0-9a-f]{64}$/.test(value)) return false
  const [, , version, previous] = value.split(':')
  return version !== '00000000' && (version === '00000001') === (previous === '0'.repeat(64))
}
