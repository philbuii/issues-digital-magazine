import { describe, expect, it } from 'vitest'
import { escapeHtml, inviteEmail, inviteRequestNotification } from './emails'

describe('emails', () => {
  it('escapes what people typed', () => {
    expect(escapeHtml('<b>"Tom" & \'Jo\'</b>')).toBe(
      '&lt;b&gt;&quot;Tom&quot; &amp; &#39;Jo&#39;&lt;/b&gt;',
    )
    const mail = inviteRequestNotification(
      { name: '<script>', email: 'a@b.de', message: 'hi <img>' },
      'https://issuesmag.app/invites',
    )
    expect(mail.html).not.toContain('<script>')
    expect(mail.html).not.toContain('<img>')
    expect(mail.text).toContain('https://issuesmag.app/invites')
  })
  it('puts the link in the invite', () => {
    const mail = inviteEmail('Kim', 'https://issuesmag.app/invite/abc')
    expect(mail.html).toContain('https://issuesmag.app/invite/abc')
    expect(mail.text).toContain('Hi Kim,')
  })
})
