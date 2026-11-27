import { Link, createFileRoute } from '@tanstack/react-router'
import { LegalPage } from '~/features/legal/legal-page'
import { OPERATOR } from '~/features/legal/operator'

export const Route = createFileRoute('/impressum')({
  head: () => ({ meta: [{ title: 'Impressum · Issues' }] }),
  component: ImpressumPage,
})

function ImpressumPage() {
  return (
    <LegalPage
      title="Impressum"
      lang="de"
      translation={<Link to="/legal-notice">English version</Link>}
    >
      <section>
        <h2>Angaben gemäß § 5 DDG</h2>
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
        <h2>Kontakt</h2>
        <p>
          E-Mail: <a href={`mailto:${OPERATOR.email}`}>{OPERATOR.email}</a>
        </p>
      </section>

      <section>
        <h2>Verantwortlich für den Inhalt nach § 18 Abs. 2 MStV</h2>
        <p>
          {OPERATOR.name}, Anschrift wie oben.
          <br />
          Die Seiten der Magazine gestalten die Mitglieder selbst. Für ihre Inhalte sind sie selbst
          verantwortlich.
        </p>
      </section>

      <section>
        <h2>Inhalte melden</h2>
        <p>
          Wenn dir ein Inhalt auffällt, der gegen Gesetze oder Rechte anderer verstößt, schreib uns
          bitte an <a href={`mailto:${OPERATOR.email}`}>{OPERATOR.email}</a>. Wir prüfen jeden
          Hinweis und entfernen rechtswidrige Inhalte.
        </p>
      </section>
    </LegalPage>
  )
}
