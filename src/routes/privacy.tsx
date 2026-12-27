import { Link, createFileRoute } from '@tanstack/react-router'
import { LegalPage } from '~/features/legal/legal-page'
import { OPERATOR, PRIVACY_POLICY_DATE } from '~/features/legal/operator'

/*
 * The privacy policy. Keep it in step with what the app really does: when a new service
 * (analytics, payments, another email provider, ...) or a new kind of data is added,
 * update this page and PRIVACY_POLICY_DATE in the same PR.
 */
export const Route = createFileRoute('/privacy')({
  head: () => ({ meta: [{ title: 'Privacy policy · Issues' }] }),
  component: PrivacyPage,
})

function PrivacyPage() {
  return (
    <LegalPage title="Privacy policy">
      <p>
        This page explains what data Issues stores about you, why, who gets to see it and what your
        rights are. In short: we only store what the app needs to work. There are no ads, no
        tracking and no analytics tools.
      </p>

      <section>
        <h2>1. Controller</h2>
        <p>
          {OPERATOR.name}, {OPERATOR.street}, {OPERATOR.city}, {OPERATOR.country}
          <br />
          Email: <a href={`mailto:${OPERATOR.email}`}>{OPERATOR.email}</a>
        </p>
      </section>

      <section>
        <h2>2. What data we process</h2>
        <ul>
          <li>
            <strong>Account:</strong> email address, name, password (stored only as a secure hash)
            and the invite you signed up with.
          </li>
          <li>
            <strong>Invite requests:</strong> if you ask for an invite on the start page, your name,
            email address and optional message.
          </li>
          <li>
            <strong>Invites you create:</strong> the link, the note you add (for example who it is
            for) and how often it was used.
          </li>
          <li>
            <strong>Content:</strong> your magazines, memberships, designed double pages (with the
            last 20 saved versions), titles, uploaded images and fonts, and the comments and emoji
            reactions you write in an issue&apos;s discussion.
          </li>
          <li>
            <strong>Technical data:</strong> when you use the app, our hosting providers
            automatically process your IP address, the time, the address requested and browser
            details, to deliver the pages and protect against abuse.
          </li>
        </ul>
      </section>

      <section>
        <h2>3. Purposes and legal bases</h2>
        <ul>
          <li>
            Account, content and sign-in emails (confirmation and login links): to provide the app
            to you, Art. 6(1)(b) GDPR (contract).
          </li>
          <li>
            Technical data and server logs: for secure and stable operation, Art. 6(1)(f) GDPR
            (legitimate interest).
          </li>
          <li>
            Invite requests: to answer your request, Art. 6(1)(b) GDPR (steps before a contract at
            your request).
          </li>
        </ul>
      </section>

      <section>
        <h2>4. Cookies and browser storage</h2>
        <p>
          Issues only sets cookies that are technically necessary to sign you in: they remember that
          you are logged in (session). They need no consent (§ 25(2) no. 2 TDDDG). There are no
          tracking, advertising or analytics cookies. We serve fonts ourselves, so your browser
          loads nothing from Google Fonts or other third parties.
        </p>
        <p>
          If you switch off the page-turn sound in the reader or switch between light and dark, your
          browser remembers that choice in its local storage. It stays on your device and is never
          sent to us.
        </p>
      </section>

      <section>
        <h2>5. Who sees your content</h2>
        <ul>
          <li>
            Only you see your double pages until the issue is published. This is enforced in the
            database, not just in the interface.
          </li>
          <li>
            Once published, the magazine&apos;s members see the issue. For public magazines, all
            signed-in users see it.
          </li>
          <li>
            Your name is visible to the other members of your magazines and appears next to your
            pages in the table of contents.
          </li>
          <li>
            Comments and reactions in an issue&apos;s discussion are visible to the members of that
            magazine, with your name, also after the issue is published. They are never public, not
            even for public magazines. The magazine&apos;s owner can delete comments.
          </li>
        </ul>
      </section>

      <section>
        <h2>6. Service providers (processors)</h2>
        <p>
          We use these providers. They process data only on our behalf and on our instructions,
          under a data processing agreement (Art. 28 GDPR).
        </p>
        <ul>
          <li>
            <strong>Supabase</strong> (Supabase, Inc., USA): database and sign-in. The data is
            stored on servers in Frankfurt am Main, Germany.
          </li>
          <li>
            <strong>Cloudflare</strong> (Cloudflare, Inc., USA): hosting of the app and storage for
            uploaded images and fonts. The files are stored in the EU. Requests to the app run
            through Cloudflare&apos;s global network.
          </li>
          <li>
            <strong>Resend</strong> (USA): sending the sign-in emails and invite emails, via servers
            in Ireland.
          </li>
        </ul>
        <p>
          Because these companies are based in the USA, access from the USA cannot be ruled out.
          Transfers are based on the EU-US Data Privacy Framework or the European Commission&apos;s
          Standard Contractual Clauses (Art. 45, 46 GDPR).
        </p>
      </section>

      <section>
        <h2>7. How long we keep data</h2>
        <p>
          We keep your data as long as you have an account. For each double page we keep only the
          last 20 saved versions. When you delete your account, we immediately delete:
        </p>
        <ul>
          <li>your account, your profile and your memberships,</li>
          <li>
            all your double pages in issues that are still open and, unless you choose otherwise,
            also in published issues (the remaining pages move up and your name disappears from the
            table of contents),
          </li>
          <li>your uploaded images and fonts,</li>
          <li>the invite links you created,</li>
          <li>
            your comments and reactions (where others replied to a comment, only a &ldquo;Comment
            deleted&rdquo; note stays, without text or name),
          </li>
          <li>
            magazines that only you belong to. Group magazines with other members pass to the member
            who joined first.
          </li>
        </ul>
        <p>
          When deleting, you can choose to keep your pages in published issues so that your
          friends&apos; magazines stay complete. These pages (only their latest version) and the
          images and fonts on them then stay visible to the issue&apos;s readers, with no link to
          your account. Your comments then also stay, without your name. Instead of your name they
          show &ldquo;Former member&rdquo;. Note that the pages themselves may still contain
          personal content such as photos or texts about you. If you later want them removed, email
          us at <a href={`mailto:${OPERATOR.email}`}>{OPERATOR.email}</a>.
        </p>
        <p>
          Invite requests are deleted as soon as they are answered. If yours is accepted, only your
          name stays as the note of the invite link we send you. Invite links you created are
          deleted with your account.
        </p>
        <p>
          Backups and server logs at our service providers are overwritten automatically according
          to their retention periods.
        </p>
      </section>

      <section>
        <h2>8. Your rights</h2>
        <p>You have the right to</p>
        <ul>
          <li>access your data (Art. 15 GDPR),</li>
          <li>rectification (Art. 16 GDPR),</li>
          <li>erasure (Art. 17 GDPR),</li>
          <li>restriction of processing (Art. 18 GDPR),</li>
          <li>data portability (Art. 20 GDPR),</li>
          <li>object to processing based on legitimate interest (Art. 21 GDPR).</li>
        </ul>
        <p>
          You can download your data and delete your account yourself at any time under{' '}
          <Link to="/account">Account</Link>. For anything else, email us at{' '}
          <a href={`mailto:${OPERATOR.email}`}>{OPERATOR.email}</a>.
        </p>
        <p>
          You can also lodge a complaint with a data protection supervisory authority, for example
          the one where you live (Art. 77 GDPR).
        </p>
      </section>

      <section>
        <h2>9. Required information, automated decisions</h2>
        <p>
          You cannot create an account without an email address and a name. We make no automated
          decisions and do not build profiles about you.
        </p>
      </section>

      <p className="text-muted-foreground">Last updated: {PRIVACY_POLICY_DATE}</p>
    </LegalPage>
  )
}
