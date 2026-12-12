import { useState, type FormEvent } from "react";
import { Alert, Button, Card, Field, TextInput } from "../../components/ui";
import { provisionOwner, sendTestEmail } from "../../services/admin";
import { useSeo } from "../../hooks/useSeo";

export default function AdminSettingsPage() {
  useSeo({ title: "Admin Settings", description: "Studio administration settings.", path: "/admin/settings", noIndex: true });

  const [setupSecret, setSetupSecret] = useState("");
  const [ownerEmail, setOwnerEmail] = useState("");
  const [provisionMessage, setProvisionMessage] = useState<{ tone: "success" | "danger"; text: string } | null>(null);
  const [provisioning, setProvisioning] = useState(false);
  const [emailMessage, setEmailMessage] = useState<{ tone: "success" | "danger"; text: string } | null>(null);
  const [testingEmail, setTestingEmail] = useState(false);

  async function handleProvision(event: FormEvent) {
    event.preventDefault();
    setProvisionMessage(null);
    setProvisioning(true);
    const result = await provisionOwner(setupSecret, ownerEmail);
    setProvisioning(false);
    setProvisionMessage({
      tone: result.ok ? "success" : "danger",
      text: result.ok ? result.message : result.message || "Provisioning failed."
    });
    if (result.ok) {
      setSetupSecret("");
      setOwnerEmail("");
    }
  }

  async function handleTestEmail() {
    setEmailMessage(null);
    setTestingEmail(true);
    const result = await sendTestEmail();
    setTestingEmail(false);
    setEmailMessage({
      tone: result.ok ? "success" : "danger",
      text: result.ok ? result.message : result.message || "Test email failed."
    });
  }

  return (
    <div className="stack">
      <Alert tone="warning">
        This page performs privileged operations that are verified server-side. The setup secret is stored only as a
        Cloudflare secret and is never part of this frontend bundle.
      </Alert>

      <Card className="stack">
        <h2>Owner provisioning</h2>
        <p className="muted small mb-0">
          Public signup never grants admin access. The first owner account must be provisioned here, or by calling the
          <code> POST /api/admin/setup </code> endpoint with the <code>SETUP_SECRET</code> value configured in Cloudflare.
          The target account must already exist (signup first), and the granted claim takes effect after the owner signs
          out and signs in again.
        </p>
        <form className="stack" onSubmit={handleProvision}>
          <Field label="Setup secret">
            <TextInput
              id="setup-secret"
              type="password"
              autoComplete="off"
              value={setupSecret}
              onChange={(e) => setSetupSecret(e.target.value)}
              required
            />
          </Field>
          <Field label="Existing account email">
            <TextInput
              id="owner-email"
              type="email"
              value={ownerEmail}
              onChange={(e) => setOwnerEmail(e.target.value)}
              required
            />
          </Field>
          <div>
            <Button type="submit" disabled={provisioning}>
              {provisioning ? "Provisioning…" : "Grant owner claim"}
            </Button>
          </div>
          {provisionMessage ? (
            <Alert tone={provisionMessage.tone}>
              {provisionMessage.text}
            </Alert>
          ) : null}
        </form>
      </Card>

      <Card className="stack">
        <h2>Email delivery</h2>
        <p className="muted small mb-0">
          Transactional email is sent through a provider configured in Cloudflare secrets
          (<code>RESEND_API_KEY</code>, <code>EMAIL_FROM</code>). If no provider is configured, the backend responds with
          a clear setup requirement instead of pretending an email was delivered.
        </p>
        <div>
          <Button variant="secondary" onClick={handleTestEmail} disabled={testingEmail}>
            {testingEmail ? "Sending…" : "Send test email to my account address"}
          </Button>
        </div>
        {emailMessage ? (
          <Alert tone={emailMessage.tone}>
            {emailMessage.text}
          </Alert>
        ) : null}
      </Card>

      <Card className="stack">
        <h2>Deployment checklist</h2>
        <ul className="prose">
          <li>Enable Email/Password sign-in in the Firebase Authentication console.</li>
          <li>Deploy <code>database.rules.json</code> and <code>storage.rules</code> before going live.</li>
          <li>Configure Cloudflare secrets: <code>SETUP_SECRET</code>, <code>SERVICE_ACCOUNT_EMAIL</code>, <code>SERVICE_ACCOUNT_KEY</code>, <code>RESEND_API_KEY</code>, <code>EMAIL_FROM</code>.</li>
          <li>Add the production domain to Firebase Authentication → Authorized domains.</li>
          <li>Enable App Check for the web app and review enforcement.</li>
          <li>Publish the draft legal documents before launch.</li>
          <li>Set <code>VITE_SUPPORT_ATTACHMENTS_ENABLED=true</code> only after Storage rules are deployed.</li>
        </ul>
      </Card>
    </div>
  );
}
