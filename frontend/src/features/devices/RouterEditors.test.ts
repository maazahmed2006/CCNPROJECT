import { describe, expect, it } from 'vitest'
import { formatRules, parseRules } from './RouterEditors'

describe('ACL rule text', () => {
  it('round-trips rules with descriptions', () => {
    const text = 'permit ip 10.20.20.0/24 any # rescue\ndeny icmp any 10.10.50.10'
    const { rules, error } = parseRules(text)
    expect(error).toBeNull()
    expect(rules[1]).toEqual({ action: 'deny', protocol: 'icmp', source: 'any', destination: '10.10.50.10', description: '' })
    expect(formatRules(rules)).toBe(text)
  })

  it('reports bad lines', () => {
    expect(parseRules('allow ip any any').error).toMatch(/Line 1/)
    expect(parseRules('permit tcp any any').error).toMatch(/protocol/)
  })
})
