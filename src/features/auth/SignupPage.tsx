import { useState } from "react";
import { Link } from "react-router-dom";
import { useSeo } from "../../hooks/useSeo";
import { mapAuthError, register, type AgeBand, type RegisterResult } from "../../services/auth";
import { PageHeader } from "../../components/PageHeader";
import { Alert, Button, Card, Checkbox, Field, Select, TextInput } from "../../components/ui";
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
  const [ageBand, setAgeBand] = useState<AgeBand>("18-plus");
  const [guardianName, setGuardianName] = useState("");
  const [guardianEmail, setGuardianEmail] = useState("");
  const [marketingConsent, setMarketingConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<RegisterResult | null>(null);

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
    if (ageBand === "under-18") {
      if (!guardianName.trim()) return setError("A parent or guardian name is required for registration under 18.");
      if (!isValidEmail(guardianEmail)) return setError("A valid parent or guardian email address is required.");
      if (guardianEmail.trim().toLowerCase() === email.trim().toLowerCase()) {
        return setError("The guardian email must belong to a parent or guardian, not the account holder.");
      }
    }

    setBusy(true);
    try {
      const registration = await register({
        fullName,
        email,
        password,
        acceptedTerms,
        acknowledgedPrivacy,
        ageBand,
        guardianName: ageBand === "under-18" ? guardianName.trim() : undefined,
        guardianEmail: ageBand === "under-18" ? guardianEmail.trim() : undefined,
        marketingConsent: ageBand === "under-18" ? false : marketingConsent
      });
      setResult(registration);
    } catch (err) {
      const code = (err as { code?: string }).code ?? "unknown";
      setError(code === "guardian-required" ? "Guardian details are required for registration under 18." : mapAuthError(code));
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
            {result && result.pendingGuardianConsent ? (
              <>
                <Alert tone="warning">
                  Account created, but it is waiting for guardian consent. It cannot be used to sign in yet.
                </Alert>
                <p className="small">
                  A consent request with a single-use confirmation link was sent to the guardian email you provided.
                  The account status is{" "}<strong>pending guardian consent</strong> and sign-in stays disabled until
                  the guardian confirms consent through that verified link (or through the studio's documented contact
                  channel if email delivery is unavailable).
                </p>
                <p className="small muted">
                  Guardian email delivery:{" "}
                  {result.guardianEmailStatus === "sent"
                    ? "a consent request email was accepted by the email provider."
                    : result.guardianEmailStatus === "unconfigured"
                      ? "the email provider is not configured, so no email was sent. A guardian must contact the studio directly to confirm consent."
                      : "the consent email could not be sent. A guardian must contact the studio directly to confirm consent."}
                  {" "}No parental consent has been verified yet — a registration checkbox is not verified consent.
                </p>
                <div className="row">
                  <Link to="/support" className="btn btn-primary">Contact support</Link>
                  <Link to="/" className="btn btn-secondary">Home</Link>
                </div>
              </>
            ) : result ? (
              <>
                <Alert tone="success">
                  Account created. A verification email has been sent to {email} — verify your email address before
                  using protected account features. You can sign in now.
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
                  <Field label="Age band" required>
                    <Select value={ageBand} onChange={(e) => setAgeBand(e.target.value as AgeBand)}>
                      <option value="18-plus">I am 18 years old or older.</option>
                      <option value="under-18">I am under 18 years old.</option>
                    </Select>
                  </Field>
                  {ageBand === "under-18" ? (
                    <Alert tone="warning">
                      Under-18 registrations require a parent or guardian to consent through a verified single-use confirmation link before the account can be used.
                      The account is created but stays disabled until guardian consent is confirmed by the studio.
                      Marketing consent is not available for under-18 accounts.
                    </Alert>
                  ) : null}
                  {ageBand === "under-18" ? (
                    <>
                      <Field label="Parent or guardian full name" required>
                        <TextInput value={guardianName} onChange={(e) => setGuardianName(e.target.value)} autoComplete="name" required maxLength={80} />
                      </Field>
                      <Field
                        label="Parent or guardian email address"
                        required
                        hint="A consent request is sent here. The account stays pending until consent is confirmed."
                      >
                        <TextInput type="email" value={guardianEmail} onChange={(e) => setGuardianEmail(e.target.value)} autoComplete="email" required />
                      </Field>
                    </>
                  ) : null}
                </fieldset>

                <fieldset style={{ border: "none", padding: 0, margin: "0.6rem 0 0" }}>
                  <legend className="field-label" style={{ marginBottom: "0.6rem" }}>Optional</legend>
                  <Checkbox
                    checked={marketingConsent}
                    onChange={setMarketingConsent}
                    disabled={ageBand === "under-18"}
                    label={
                      ageBand === "under-18"
                        ? "Marketing emails are not available for under-18 accounts."
                        : "Send me occasional marketing and studio-update emails."
                    }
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
            <h2>Age eligibility and guardian consent</h2>
            <p className="muted small">
              This service may be used by people under 18. The studio does not collect birth dates or identity
              documents at registration. If you select the under-18 age band, a parent or guardian must consent before
              the account is activated: the account is created in a disabled "pending guardian consent" state and a
              consent request with a single-use confirmation link is emailed to the guardian. A checkbox on this form is
              never treated as verified parental consent — only the guardian's confirmed decision through the trusted
              backend activates the account.
            </p>
          </div>
        </div>
      </section>
    </>
  );
}
