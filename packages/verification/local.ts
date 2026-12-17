import { readFileSync } from 'node:fs'
import { verifyReceipt, type Verdict } from './verify.ts'

async function run(): Promise<Verdict> {
  const [, , bindingPath, memoPath] = process.argv
  try {
    const binding = JSON.parse(readFileSync(bindingPath, 'utf8'))
    const value = JSON.parse(readFileSync(0, 'utf8'))
    return await verifyReceipt(value, binding, async () => JSON.parse(readFileSync(memoPath, 'utf8')))
  } catch {
    return 'mismatch'
  }
}

const verdict = await run()
console.log(verdict)
process.exitCode = verdict === 'included' ? 0 : 1
