import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useSeo } from "../../hooks/useSeo";
import { checkLockout, login } from "../../services/auth";
import { PageHeader } from "../../components/PageHeader";
import { Alert, Button, Card, Field, TextInput } from "../../components/ui";
import { formatCountdown } from "../../lib/format";
import { isValidEmail } from "../../lib/validation";

export default function LoginPage({ redirectTo, embedded }: { redirectTo?: string; embedded?: boolean }) {
  useSeo({
    title: "Sign in",
    description: "Sign in to your TECH_DEV52 account to access your dashboard, tickets and client portal.",
    path: embedded ? (redirectTo ?? "/dashboard") : "/login",
    noIndex: true
  });
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lockedUntil, setLockedUntil] = useState<number | null>(null);
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    if (!lockedUntil) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [lockedUntil]);

  useEffect(() => {
    if (!email || !isValidEmail(email)) return;
    checkLockout(email).then((status) => {
      if (status.locked && status.until) {
        setLockedUntil(status.until);
        setNow(Date.now());
      }
    }).catch(() => undefined);
  }, [email]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    const outcome = await login(email, password);
    setBusy(false);
    if (outcome.locked && outcome.lockedUntil) {
      setLockedUntil(outcome.lockedUntil);
      setNow(Date.now());
      setError(outcome.message ?? "Account temporarily locked.");
      return;
    }
    if (!outcome.ok) {
      setError(outcome.message ?? "Sign-in failed.");
      return;
    }
    navigate(redirectTo && redirectTo !== "/login" ? redirectTo : "/dashboard", { replace: true });
  }

  const isLocked = lockedUntil !== null && lockedUntil > now;

  const form = (
    <Card>
      <form onSubmit={submit} noValidate>
        {error ? <Alert tone="danger">{error}</Alert> : null}
        {isLocked && lockedUntil ? (
          <Alert tone="warning">
            This account is locked after repeated failed sign-in attempts. Try again in{" "}
            <strong>{formatCountdown(lockedUntil - now)}</strong>. The lockout is enforced on the trusted backend and
            survives page refreshes and browser restarts: it gates access to this website's account features and
            direct sign-in attempts are re-checked there. It cannot block requests made directly to Firebase's
            authentication service — Firebase applies its own rate-limiting protections for that.
          </Alert>
        ) : null}
        <Field label="Email" required>
          <TextInput
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoComplete="email"
            required
            disabled={isLocked}
          />
        </Field>
        <Field label="Password" required>
          <TextInput
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="current-password"
            required
            disabled={isLocked}
          />
        </Field>
        <Button type="submit" disabled={busy || isLocked} className="w-full">
          {busy ? "Signing in…" : "Sign in"}
        </Button>
        <p className="small muted mt-1 mb-0">
          <Link to="/forgot-password">Forgot your password?</Link> · New here? <Link to="/signup">Create an account</Link>
        </p>
      </form>
    </Card>
  );

  if (embedded) {
    return (
      <div className="container section">
        <h1>Sign in required</h1>
        <p className="muted">Sign in to continue to this page.</p>
        <div style={{ maxWidth: 420 }}>{form}</div>
      </div>
    );
  }

  return (
    <>
      <PageHeader eyebrow="Account" title="Sign in" breadcrumbs={[{ label: "Sign in" }]} />
      <section className="section-tight">
        <div className="container" style={{ maxWidth: 420 }}>
          {form}
        </div>
      </section>
    </>
  );
}
