import { Link, createFileRoute } from '@tanstack/react-router'
import { LegalPage } from '~/features/legal/legal-page'
import { OPERATOR, PRIVACY_POLICY_DATE } from '~/features/legal/operator'

/*
 * The privacy policy. Keep it in step with what the app really does: when a new service
 * (analytics, payments, another email provider, ...) or a new kind of data is added,
 * update this page and PRIVACY_POLICY_DATE in the same PR.
 */
export const Route = createFileRoute('/datenschutz')({
  head: () => ({ meta: [{ title: 'Datenschutzerklärung · Issues' }] }),
  component: PrivacyPage,
})

function PrivacyPage() {
  return (
    <LegalPage
      title="Datenschutzerklärung"
      lang="de"
      translation={<Link to="/privacy">English version</Link>}
    >
      <p>
        Hier steht, welche Daten Issues über dich speichert, wofür, wer sie zu sehen bekommt und
        welche Rechte du hast. Kurz gesagt: Wir speichern nur, was die App zum Funktionieren
        braucht. Es gibt keine Werbung, kein Tracking und keine Analyse-Tools.
      </p>

      <section>
        <h2>1. Verantwortlicher</h2>
        <p>
          {OPERATOR.name}, {OPERATOR.street}, {OPERATOR.city}, {OPERATOR.country}
          <br />
          E-Mail: <a href={`mailto:${OPERATOR.email}`}>{OPERATOR.email}</a>
        </p>
      </section>

      <section>
        <h2>2. Welche Daten wir verarbeiten</h2>
        <ul>
          <li>
            <strong>Konto:</strong> E-Mail-Adresse, Name, Passwort (nur verschlüsselt als Hash
            gespeichert) und, falls du dich mit Google oder Apple anmeldest, die Angaben, die du
            dort freigibst (E-Mail-Adresse, Name, ggf. Profilbild).
          </li>
          <li>
            <strong>Inhalte:</strong> deine Magazine, Mitgliedschaften, gestalteten Doppelseiten
            (mit den letzten 20 gespeicherten Versionen), Titel sowie hochgeladene Bilder und
            Schriften.
          </li>
          <li>
            <strong>Technische Daten:</strong> Beim Aufruf der App verarbeiten unsere
            Hosting-Anbieter automatisch IP-Adresse, Zeitpunkt, aufgerufene Adresse und
            Browser-Angaben, um die Seiten auszuliefern und vor Missbrauch zu schützen.
          </li>
        </ul>
      </section>

      <section>
        <h2>3. Zwecke und Rechtsgrundlagen</h2>
        <ul>
          <li>
            Konto, Inhalte und E-Mails zur Anmeldung (Bestätigungs- und Login-Links): um dir die App
            bereitzustellen, Art. 6 Abs. 1 lit. b DSGVO (Vertrag).
          </li>
          <li>
            Technische Daten und Server-Logs: für einen sicheren, stabilen Betrieb, Art. 6 Abs. 1
            lit. f DSGVO (berechtigtes Interesse).
          </li>
          <li>
            Anmeldung mit Google oder Apple: nur wenn du diese Option wählst, Art. 6 Abs. 1 lit. b
            DSGVO.
          </li>
        </ul>
      </section>

      <section>
        <h2>4. Cookies und Speicher im Browser</h2>
        <p>
          Issues setzt nur Cookies, die für die Anmeldung technisch notwendig sind: Sie merken sich,
          dass du eingeloggt bist (Sitzung). Dafür brauchen wir keine Einwilligung (§ 25 Abs. 2 Nr.
          2 TDDDG). Es gibt keine Tracking-, Werbe- oder Analyse-Cookies. Schriften liefern wir
          selbst aus, dein Browser lädt also nichts von Google Fonts oder anderen Drittanbietern.
        </p>
      </section>

      <section>
        <h2>5. Wer deine Inhalte sieht</h2>
        <ul>
          <li>
            Deine Doppelseiten siehst nur du, solange die Ausgabe nicht veröffentlicht ist. Das ist
            in der Datenbank abgesichert, nicht nur in der Oberfläche.
          </li>
          <li>
            Nach der Veröffentlichung sehen die Mitglieder des Magazins die Ausgabe. Bei
            öffentlichen Magazinen sehen sie alle angemeldeten Nutzer.
          </li>
          <li>
            Dein Name ist für die anderen Mitglieder deiner Magazine sichtbar und steht im
            Inhaltsverzeichnis neben deinen Seiten.
          </li>
        </ul>
      </section>

      <section>
        <h2>6. Dienstleister (Auftragsverarbeiter)</h2>
        <p>
          Wir nutzen diese Anbieter. Sie verarbeiten Daten nur in unserem Auftrag und nach unseren
          Weisungen, auf Grundlage eines Vertrags zur Auftragsverarbeitung (Art. 28 DSGVO).
        </p>
        <ul>
          <li>
            <strong>Supabase</strong> (Supabase, Inc., USA): Datenbank und Anmeldung. Die Daten
            liegen auf Servern in Frankfurt am Main.
          </li>
          <li>
            <strong>Cloudflare</strong> (Cloudflare, Inc., USA): Hosting der App und Speicher für
            hochgeladene Bilder und Schriften. Die Dateien liegen in der EU. Anfragen an die App
            laufen über das weltweite Netz von Cloudflare.
          </li>
          <li>
            <strong>Resend</strong> (USA): Versand der E-Mails zur Anmeldung, über Server in Irland.
          </li>
        </ul>
        <p>
          Weil diese Unternehmen ihren Sitz in den USA haben, ist ein Zugriff aus den USA nicht
          ausgeschlossen. Die Übermittlung stützt sich auf das EU-US Data Privacy Framework bzw. auf
          die Standardvertragsklauseln der EU-Kommission (Art. 45, 46 DSGVO).
        </p>
        <p>
          Wenn du dich mit Google oder Apple anmeldest, sind Google Ireland Limited bzw. Apple
          Distribution International Ltd. (beide Irland) für ihre Seite der Anmeldung selbst
          verantwortlich; es gelten deren Datenschutzerklärungen.
        </p>
      </section>

      <section>
        <h2>7. Wie lange wir Daten speichern</h2>
        <p>
          Wir speichern deine Daten, solange du ein Konto hast. Von jeder Doppelseite behalten wir
          nur die letzten 20 gespeicherten Versionen. Wenn du dein Konto löschst, löschen wir
          sofort:
        </p>
        <ul>
          <li>dein Konto, dein Profil und deine Mitgliedschaften,</li>
          <li>
            alle deine Doppelseiten in noch offenen Ausgaben und, wenn du nichts anderes wählst,
            auch in bereits veröffentlichten Ausgaben (die übrigen Seiten rücken nach, dein Name
            verschwindet aus dem Inhaltsverzeichnis),
          </li>
          <li>deine hochgeladenen Bilder und Schriften,</li>
          <li>
            Magazine, die dir allein gehören. Gruppen-Magazine mit weiteren Mitgliedern gehen an das
            Mitglied über, das am längsten dabei ist.
          </li>
        </ul>
        <p>
          Beim Löschen kannst du selbst wählen, deine Seiten in bereits veröffentlichten Ausgaben zu
          behalten, damit die Magazine deiner Freunde vollständig bleiben. Dann bleiben diese Seiten
          (nur in ihrer letzten Fassung) und die darauf verwendeten Bilder und Schriften für die
          Leser der Ausgabe sichtbar, ohne Verbindung zu deinem Konto. Statt deines Namens steht
          dort „Former member“. Beachte, dass die Seiten selbst trotzdem persönliche Inhalte wie
          Fotos oder Texte über dich enthalten können. Wenn du sie später doch entfernt haben
          möchtest, schreib uns an <a href={`mailto:${OPERATOR.email}`}>{OPERATOR.email}</a>.
        </p>
        <p>
          Sicherungskopien und Server-Logs unserer Dienstleister werden nach deren
          Aufbewahrungsfristen automatisch überschrieben.
        </p>
      </section>

      <section>
        <h2>8. Deine Rechte</h2>
        <p>Du hast das Recht auf</p>
        <ul>
          <li>Auskunft über deine Daten (Art. 15 DSGVO),</li>
          <li>Berichtigung (Art. 16 DSGVO),</li>
          <li>Löschung (Art. 17 DSGVO),</li>
          <li>Einschränkung der Verarbeitung (Art. 18 DSGVO),</li>
          <li>Datenübertragbarkeit (Art. 20 DSGVO),</li>
          <li>
            Widerspruch gegen Verarbeitungen, die auf berechtigtem Interesse beruhen (Art. 21
            DSGVO).
          </li>
        </ul>
        <p>
          Einen Download deiner Daten und die Löschung deines Kontos findest du jederzeit selbst
          unter <Link to="/account">Account</Link>. Für alles andere schreib uns an{' '}
          <a href={`mailto:${OPERATOR.email}`}>{OPERATOR.email}</a>.
        </p>
        <p>
          Du kannst dich außerdem bei einer Datenschutz-Aufsichtsbehörde beschweren, zum Beispiel
          bei der Behörde deines Wohnorts (Art. 77 DSGVO).
        </p>
      </section>

      <section>
        <h2>9. Pflicht zur Angabe, automatisierte Entscheidungen</h2>
        <p>
          Ohne E-Mail-Adresse und Namen kannst du kein Konto anlegen. Wir treffen keine
          automatisierten Entscheidungen und erstellen keine Profile über dich.
        </p>
      </section>

      <p className="text-muted-foreground">Stand: {PRIVACY_POLICY_DATE}</p>
    </LegalPage>
  )
}
