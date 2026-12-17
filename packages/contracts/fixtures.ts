// Development only. Import one JSON view at a time, never a room history.
import { z } from 'zod'
import { assignment, hostRoom, playerRoom, type Intent } from './index.ts'

export const view = z.strictObject({
  screen: z.enum(['home', 'sign-in', 'waiting', 'sealed', 'letter', 'progress', 'receipt', 'withdrawn',
    'stale', 'hold', 'closed', 'preview', 'blocked', 'wish', 'incoming', 'expired']),
  notice: z.string().min(1),
  room: z.union([hostRoom, playerRoom]).optional(),
  letter: assignment.optional(),
  // These outcomes clear the private letter and cannot be open-letter verification tags.
  verification: z.enum(['historical', 'mismatch']).optional(),
}).refine(({ screen, room, letter, verification }) => {
  if (room?.role === 'participant') {
    if ((room.ownDraft || room.roster) && screen !== 'wish') return false
    if (room.incoming && screen !== 'incoming') return false
  }
  if (screen === 'sealed') return letter?.kind === 'sealed' && room?.phase === 'active' && !verification
  if (verification && (letter?.kind !== 'stale' && letter?.kind !== 'paused')) return false
  if (letter?.kind !== 'open') return true
  return (screen === 'letter' || screen === 'progress' || screen === 'receipt') &&
    room?.role === 'participant' && room.phase === 'active' && room.activeVersion === letter.version &&
    (room.mode === 'server-only') === (letter.verification === 'serverOnly')
})

export type View = z.infer<typeof view>

export function createDriver(render: (next: View) => void, reply: (action: Intent, signal: AbortSignal) => unknown) {
  let pending: AbortController | undefined

  function show(value: unknown) {
    pending?.abort()
    pending = undefined
    render(view.parse(value))
  }

  async function onIntent(action: Intent) {
    pending?.abort()
    const request = new AbortController()
    pending = request
    try {
      const value = await reply(action, request.signal)
      if (!request.signal.aborted) render(view.parse(value))
    } catch (error) {
      if (!request.signal.aborted) throw error
    } finally {
      if (pending === request) pending = undefined
    }
  }

  return { show, onIntent }
}
