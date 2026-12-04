// Security regression suite: every planted attack must be blocked.
// On tag v0-vulnerable these tests FAIL (each failure is a finding); on main they must pass.
import { describe, expect, it } from 'vitest'
import { exploits } from '../audit/exploits/index.ts'

describe('Clientdesk attacks are blocked', () => {
  exploits.forEach((exploit, i) => {
    it(`F${i + 1}`, async (ctx) => {
      const finding = await exploit()
      if (finding.exploited === null) ctx.skip()
      expect(finding.exploited, `${finding.id} ${finding.title}: ${finding.evidence}`).toBe(false)
    })
  })
})
