import { createFileRoute } from '@tanstack/react-router'
import { LegalPage } from '~/features/legal/legal-page'
import { OPERATOR } from '~/features/legal/operator'

/** The legal notice (Impressum, § 5 DDG). */
export const Route = createFileRoute('/legal-notice')({
  head: () => ({ meta: [{ title: 'Legal notice · Issues' }] }),
  component: LegalNoticePage,
})

function LegalNoticePage() {
  return (
    <LegalPage title="Legal notice">
      <section>
        <h2>Information according to § 5 DDG (German Digital Services Act)</h2>
        <p>
          {OPERATOR.name}
          <br />
          {OPERATOR.street}
          <br />
          {OPERATOR.city}
          <br />
          {OPERATOR.country}
        </p>
      </section>

      <section>
        <h2>Contact</h2>
        <p>
          Email: <a href={`mailto:${OPERATOR.email}`}>{OPERATOR.email}</a>
        </p>
      </section>

      <section>
        <h2>Responsible for content according to § 18 (2) MStV</h2>
        <p>
          {OPERATOR.name}, address as above.
          <br />
          The magazine pages are designed by their members, who are responsible for their own
          content.
        </p>
      </section>

      <section>
        <h2>Reporting content</h2>
        <p>
          If you come across content that breaks the law or someone else&apos;s rights, please email{' '}
          <a href={`mailto:${OPERATOR.email}`}>{OPERATOR.email}</a>. We review every report and
          remove unlawful content.
        </p>
      </section>

      <section>
        <h2>Open-source software</h2>
        <p>
          Issues is built with open-source software. Page turns in the 3D reader are powered by{' '}
          <a href="https://github.com/dmtrbrl/leafthrough">leafthrough</a> by Dmytro Barylo. See{' '}
          <a href="/licenses.txt">all licenses</a>.
        </p>
      </section>
    </LegalPage>
  )
}
