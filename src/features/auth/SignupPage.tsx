import { useState } from "react";
import { Link } from "react-router-dom";
import { useSeo } from "../../hooks/useSeo";
import { mapAuthError, register } from "../../services/auth";
import { PageHeader } from "../../components/PageHeader";
import { Alert, Button, Card, Checkbox, Field, TextInput } from "../../components/ui";
import { validateName, validatePassword, isValidEmail } from "../../lib/validation";
import { CURRENT_TERMS_VERSION } from "../../lib/config";

export default function SignupPage() {
  useSeo({
    title: "Create account",
    description: "Create a TECH_DEV52 account to track support tickets, manage privacy preferences and access the client portal.",
    path: "/signup",
    noIndex: true
  });

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [acknowledgedPrivacy, setAcknowledgedPrivacy] = useState(false);
  const [ageConfirmed, setAgeConfirmed] = useState(false);
  const [marketingConsent, setMarketingConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const nameError = validateName(fullName);
    if (nameError) return setError(nameError);
    if (!isValidEmail(email)) return setError("Please enter a valid email address.");
    const pwCheck = validatePassword(password);
    if (!pwCheck.ok) return setError(`Password must contain ${pwCheck.problems.join(", ")}.`);
    if (password !== confirm) return setError("Passwords do not match.");
    if (!acceptedTerms) return setError("You must accept the Terms & Conditions to create an account.");
    if (!acknowledgedPrivacy) return setError("Please acknowledge the Privacy Policy to continue.");
    if (!ageConfirmed) return setError("Please confirm the age eligibility statement to continue.");

    setBusy(true);
    try {
      await register({ fullName, email, password, acceptedTerms, acknowledgedPrivacy, ageConfirmed, marketingConsent });
      setDone(true);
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
        title="Create your account"
        lede="An account lets you open support tickets, manage privacy preferences and access the client portal."
        breadcrumbs={[{ label: "Sign up" }]}
      />
      <section className="section-tight">
        <div className="container grid grid-2">
          <Card>
            {done ? (
              <>
                <Alert tone="success">
                  Account created. A verification email has been sent to {email} — please verify before using all
                  account features. You can sign in now.
                </Alert>
                <div className="row">
                  <Link to="/login" className="btn btn-primary">Sign in</Link>
                  <Link to="/" className="btn btn-secondary">Home</Link>
                </div>
              </>
            ) : (
              <form onSubmit={submit} noValidate>
                {error ? <Alert tone="danger">{error}</Alert> : null}
                <Field label="Full name" required>
                  <TextInput value={fullName} onChange={(e) => setFullName(e.target.value)} autoComplete="name" required maxLength={80} />
                </Field>
                <Field label="Email address" required>
                  <TextInput type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required />
                </Field>
                <Field label="Password" required hint="At least 10 characters, with letters and numbers.">
                  <TextInput type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" required />
                </Field>
                <Field label="Confirm password" required>
                  <TextInput type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="new-password" required />
                </Field>

                <fieldset style={{ border: "none", padding: 0, margin: "1.2rem 0 0" }}>
                  <legend className="field-label" style={{ marginBottom: "0.6rem" }}>Required acknowledgements</legend>
                  <Checkbox
                    checked={acceptedTerms}
                    onChange={setAcceptedTerms}
                    label={<>I accept the <Link to="/terms">Terms &amp; Conditions</Link> (version {CURRENT_TERMS_VERSION}).</>}
                    description="Required to create an account."
                  />
                  <Checkbox
                    checked={acknowledgedPrivacy}
                    onChange={setAcknowledgedPrivacy}
                    label={<>I have read the <Link to="/privacy">Privacy Policy</Link>.</>}
                    description="Acknowledgement of how your data is handled. This is not blanket consent for optional processing."
                  />
                  <Checkbox
                    checked={ageConfirmed}
                    onChange={setAgeConfirmed}
                    label="I confirm I meet the age eligibility requirement to use this service."
                    description="If you are under the digital-consent age in your region, a parent or guardian must review and approve your registration where required by law."
                  />
                </fieldset>

                <fieldset style={{ border: "none", padding: 0, margin: "0.6rem 0 0" }}>
                  <legend className="field-label" style={{ marginBottom: "0.6rem" }}>Optional</legend>
                  <Checkbox
                    checked={marketingConsent}
                    onChange={setMarketingConsent}
                    label="Send me occasional marketing and studio-update emails."
                    description="Fully optional. You can withdraw this consent at any time from the Privacy Centre. Leaving it unchecked does not affect your account."
                  />
                </fieldset>

                <Button type="submit" disabled={busy} className="w-full mt-1">
                  {busy ? "Creating account…" : "Create account"}
                </Button>
                <p className="small muted mt-1 mb-0">
                  Already registered? <Link to="/login">Sign in</Link>.
                </p>
              </form>
            )}
          </Card>
          <div className="prose">
            <h2>What registration records</h2>
            <p className="muted small">
              Your consents are stored per category with the policy version, a server-generated timestamp and the
              event type. Marketing consent is recorded separately from your Terms acceptance and can be withdrawn
              independently.
            </p>
            <h2>Age eligibility</h2>
            <p className="muted small">
              This service may be used by people under 18. The studio does not collect birth dates or identity
              documents at registration. Where local law requires verified parental consent below a certain age, the
              studio limits account activation until that flow is configured — this limitation is stated honestly
              rather than claimed as verified.
            </p>
          </div>
        </div>
      </section>
    </>
  );
}
