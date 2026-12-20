import './actions.mjs'
import { address, createSolanaRpc } from '@solana/kit'
import { readMemo } from '../../../services/publisher/reader.ts'
const publisher = address('7gWvbfwKSx111HiSi4645ZCTLAzUC7MgTS3KxsYZrs2V')
const signatures = Array.from(document.querySelectorAll<HTMLAnchorElement>('a[data-tx]'),
  link => new URL(link.href).pathname.split('/').pop() ?? '')
async function verifyDraw() {
  if (signatures.length !== 2) return 'unavailable'
  const rpc = createSolanaRpc('https://api.devnet.solana.com')
  const [draw, repair] = await Promise.all(signatures.map(id => readMemo(rpc, publisher, id)))
  if (draw === 'mismatch' || repair === 'mismatch') return 'mismatch'
  if (!draw || !repair) return 'unavailable'
  const [, handle, version, , root] = draw.record.split(':')
  const [, repairHandle, repairVersion, previous, next] = repair.record.split(':')
  if (version !== '00000001' || repairVersion !== '00000002' || handle !== repairHandle ||
      root !== previous || root === next) return 'mismatch'
  return { draw: root, repair: next, previous, version: Number(version), repairVersion: Number(repairVersion) }
}
const button = document.querySelector<HTMLButtonElement>('#verify')!
const status = document.querySelector<HTMLElement>('#status')!
const roots = document.querySelectorAll('code')
button.hidden = false
button.addEventListener('click', async () => {
  if (button.getAttribute('aria-disabled') === 'true') return
  button.setAttribute('aria-disabled', 'true')
  status.textContent = 'Reading both transactions on Solana Devnet…'
  roots.forEach(root => { root.textContent = '' })
  let timer: number | undefined
  try {
    const data = await Promise.race([
      verifyDraw(),
      new Promise<never>((_, reject) => { timer = window.setTimeout(reject, 15000) }),
    ])
    if (data === 'unavailable') throw new Error()
    if (data === 'mismatch') {
      status.textContent = 'These records failed the publisher or linkage check. Inspect both transactions below.'
      return
    }
    roots[0].textContent = 'v' + data.version + ' root = ' + data.draw
    roots[1].textContent = 'v' + data.repairVersion + ' previous = ' + data.previous
    roots[2].textContent = 'v' + data.repairVersion + ' root = ' + data.repair
    status.textContent = 'Both receipts are final and signed by the same publisher. The previous root in v2 matches the root in v1.'
  } catch {
    status.textContent = 'Couldn’t verify both records. Try again or open each transaction in Explorer.'
  } finally {
    window.clearTimeout(timer)
    button.removeAttribute('aria-disabled')
    button.textContent = 'Check again'
  }
})
