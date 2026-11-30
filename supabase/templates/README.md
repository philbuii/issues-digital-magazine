# Auth email templates

Supabase sends these through Resend (custom SMTP). They are not applied automatically:
copy each file into **Supabase → Authentication → Emails → Templates**, with the subject
from the comment at the top.

| File                  | Template in Supabase |
| --------------------- | -------------------- |
| `confirm-signup.html` | Confirm signup       |
| `magic-link.html`     | Magic link           |
| `invite.html`         | Invite user          |
| `reset-password.html` | Reset password       |

The links point to `/auth/confirm` on our own domain instead of the Supabase project URL,
so the link domain matches the sender (`noreply@issuesmag.app`). That route verifies the
token with `verifyOtp` and forwards to the page in `next`.

The invite emails for friends (and the note to the admin about a new invite request) are
not Supabase templates: the app sends them itself through Resend's API, see
`src/features/invites/emails.ts`.

Styling is deliberately plain until the app's visual design is set.
