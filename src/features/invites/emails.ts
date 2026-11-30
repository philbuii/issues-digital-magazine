/** The two emails the invite flow sends through Resend. Plain until the visual design is set. */
export interface Email {
  subject: string
  html: string
  text: string
}

export function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
}

function layout(paragraphs: string[], button?: { href: string; label: string }): string {
  const body = paragraphs.map((p) => `<p style="margin:0 0 16px">${p}</p>`).join('')
  const link = button
    ? `<p style="margin:0 0 24px"><a href="${escapeHtml(button.href)}" style="display:inline-block;padding:10px 18px;background:#111;color:#fff;text-decoration:none;border-radius:6px">${escapeHtml(button.label)}</a></p>`
    : ''
  return `<!doctype html><html lang="en"><body style="margin:0;padding:24px;font-family:Helvetica,Arial,sans-serif;color:#111;line-height:1.5"><p style="font-size:20px;font-weight:bold;margin:0 0 16px">Issues</p>${body}${link}<p style="margin:0;font-size:13px;color:#555">Issues · issuesmag.app</p></body></html>`
}

/** To the admin: someone asked for an invite on the landing page. */
export function inviteRequestNotification(
  request: { name: string; email: string; message?: string },
  invitesPageUrl: string,
): Email {
  const lines = [
    `${request.name} (${request.email}) would like an invite to Issues.`,
    ...(request.message ? [`Message: “${request.message}”`] : []),
  ]
  return {
    subject: `Invite request from ${request.name}`,
    html: layout(lines.map(escapeHtml), { href: invitesPageUrl, label: 'Answer the request' }),
    text: [...lines, '', `Answer it here: ${invitesPageUrl}`].join('\n'),
  }
}

/** To the person whose request was approved. */
export function inviteEmail(name: string, link: string): Email {
  const lines = [
    `Hi ${name},`,
    'you’re invited to Issues, where friends make magazines together. Create your account with this link. It works once and for 30 days.',
  ]
  return {
    subject: 'You’re invited to Issues',
    html: layout(lines.map(escapeHtml), { href: link, label: 'Create your account' }),
    text: [...lines, '', link].join('\n'),
  }
}
