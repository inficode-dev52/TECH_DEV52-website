import { useState } from "react";
import { Link } from "react-router-dom";
import { useSeo } from "../../hooks/useSeo";
import { mapAuthError, requestPasswordReset } from "../../services/auth";
import { PageHeader } from "../../components/PageHeader";
import { Alert, Button, Card, Field, TextInput } from "../../components/ui";
import { isValidEmail } from "../../lib/validation";

export default function ForgotPasswordPage() {
  useSeo({
    title: "Reset password",
    description: "Request a password reset email for your TECH_DEV52 account.",
    path: "/forgot-password",
    noIndex: true
  });

  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!isValidEmail(email)) {
      setError("Please enter a valid email address.");
      return;
    }
    setBusy(true);
    try {
      await requestPasswordReset(email);
      setSent(true);
    } catch (err) {
      setError(mapAuthError((err as { code?: string }).code ?? "unknown"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <PageHeader
        eyebrow="Account"
        title="Reset your password"
        lede="We will email you a secure reset link. The link expires — request a new one if it has lapsed."
        breadcrumbs={[{ label: "Forgot password" }]}
      />
      <section className="section-tight">
        <div className="container" style={{ maxWidth: 440 }}>
          <Card>
            {sent ? (
              <>
                <Alert tone="success">
                  If an account exists for {email}, a reset link has been sent. Check your inbox and spam folder.
                </Alert>
                <p className="small muted">
                  Requesting a reset also clears the failed-attempt counter for that account, so you can sign in
                  immediately after resetting.
                </p>
                <Link to="/login" className="btn btn-secondary btn-sm">Back to sign in</Link>
              </>
            ) : (
              <form onSubmit={submit} noValidate>
                {error ? <Alert tone="danger">{error}</Alert> : null}
                <Field label="Email address" required>
                  <TextInput type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required />
                </Field>
                <Button type="submit" disabled={busy} className="w-full">
                  {busy ? "Sending…" : "Send reset link"}
                </Button>
                <p className="small muted mt-1 mb-0">
                  Remembered it? <Link to="/login">Sign in</Link>.
                </p>
              </form>
            )}
          </Card>
        </div>
      </section>
    </>
  );
}
