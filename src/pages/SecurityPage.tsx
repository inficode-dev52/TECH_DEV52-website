import { Link } from "react-router-dom";
import { useSeo } from "../hooks/useSeo";
import { PageHeader } from "../components/PageHeader";
import { Card } from "../components/ui";
import { SUPPORT_EMAIL } from "../lib/config";

export default function SecurityPage() {
  useSeo({
    title: "Security",
    description:
      "How TECH_DEV52 protects accounts and data: authentication, least-privilege rules, login lockout, session management and responsible disclosure.",
    path: "/security"
  });

  return (
    <>
      <PageHeader
        eyebrow="Security"
        title="Security at TECH_DEV52"
        lede="An honest description of what protects this platform — and what its limits are."
        breadcrumbs={[{ label: "Security" }]}
      />
      <section className="section">
        <div className="container-narrow prose">
          <h2>Account protection</h2>
          <ul>
            <li>
              Passwords are handled exclusively by Firebase Authentication. Passwords are never stored in the studio's
              own databases.
            </li>
            <li>
              Five consecutive failed sign-in attempts from the same network trigger a three-hour lockout, enforced on
              a trusted backend. Firebase Authentication also applies its own abuse protections; the custom lockout is
              an additional layer, not a replacement.
            </li>
            <li>
              Security events (signups, logins, password changes, lockouts) are recorded with server timestamps and,
              where available, the network address observed by the server. IP addresses are never accepted from the
              browser as fact.
            </li>
            <li>Email verification is required for full account features; reminders appear in your dashboard.</li>
          </ul>

          <h2>Authorization</h2>
          <ul>
            <li>
              Administrative rights are granted through signed, server-controlled custom claims. Editing browser
              storage or database values cannot grant admin access.
            </li>
            <li>
              Database security rules deny by default. Users can read only their own private records; published
              content is public; everything else requires verified staff claims.
            </li>
            <li>Support staff see tickets, not private authentication metadata. Only owner/administrator roles can manage roles.</li>
          </ul>

          <h2>Sessions</h2>
          <p>
            Sign-in uses Firebase's browser SDK session: a short-lived ID token refreshed roughly hourly from a stored
            refresh token. This is not an HttpOnly cookie session, and the studio does not claim otherwise. Session
            records shown in your dashboard describe recent activity; removing a record there does not by itself
            revoke Firebase's refresh token. Changing your password revokes existing refresh tokens and is the
            fastest way to end other browser sessions.
          </p>

          <h2>Responsible disclosure</h2>
          <p>
            Found a vulnerability? Email{" "}
            <a href={`mailto:${SUPPORT_EMAIL}?subject=Security%20report`}>{SUPPORT_EMAIL}</a> with reproduction steps.
            Please do not test against other users' accounts or exfiltrate data. Reports receive a response and credit
            where appropriate. There is no paid bounty programme.
          </p>

          <h2>What this page is not</h2>
          <p>
            The studio publishes no compliance certifications (SOC 2, ISO 27001 and similar) because none are held.
            Security controls described here are implemented in code and Firebase rules, and their configuration is
            documented in the project repository.
          </p>
          <div className="legal-note">
            This page requires review by the owner before production launch to confirm the deployed configuration
            matches what is described.
          </div>
        </div>
      </section>
      <section className="section-tight">
        <div className="container grid grid-3">
          <Card><h3 className="mt-0">Locked out?</h3><p className="muted small mb-0">Lockouts expire after three hours. <Link to="/support">Contact admin</Link> if you believe it is an error.</p></Card>
          <Card><h3 className="mt-0">Suspicious activity?</h3><p className="muted small mb-0">Change your password immediately — it revokes other sessions — then <Link to="/support">report it</Link>.</p></Card>
          <Card><h3 className="mt-0">Data requests</h3><p className="muted small mb-0">Export, correction and deletion requests are handled via the <Link to="/privacy-centre">Privacy centre</Link>.</p></Card>
        </div>
      </section>
    </>
  );
}
