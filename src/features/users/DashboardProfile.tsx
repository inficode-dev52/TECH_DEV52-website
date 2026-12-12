import { useEffect, useState } from "react";
import { useAuth } from "../../hooks/useAuth";
import { changePassword, mapAuthError, resendVerificationEmail, updateProfileName } from "../../services/auth";
import { getProfile } from "../../services/auth";
import type { UserProfile } from "../../types";
import { Alert, Button, Card, Field, TextInput } from "../../components/ui";
import { formatTimestamp } from "../../lib/format";
import { validateName, validatePassword } from "../../lib/validation";

export default function DashboardProfile() {
  const { user } = useAuth();
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [name, setName] = useState("");
  const [nameSaved, setNameSaved] = useState(false);
  const [nameError, setNameError] = useState<string | null>(null);

  const [currentPw, setCurrentPw] = useState("");
  const [newPw, setNewPw] = useState("");
  const [pwMessage, setPwMessage] = useState<{ tone: "success" | "danger"; text: string } | null>(null);
  const [pwBusy, setPwBusy] = useState(false);

  const [verifyMsg, setVerifyMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    getProfile(user.uid).then((p) => {
      setProfile(p as UserProfile | null);
      setName((p as UserProfile | null)?.displayName ?? "");
    }).catch(() => undefined);
  }, [user]);

  async function saveName(e: React.FormEvent) {
    e.preventDefault();
    setNameError(null);
    const err = validateName(name);
    if (err) return setNameError(err);
    try {
      await updateProfileName(name.trim());
      setNameSaved(true);
      setTimeout(() => setNameSaved(false), 2500);
    } catch {
      setNameError("Could not save your name. Please try again.");
    }
  }

  async function submitPassword(e: React.FormEvent) {
    e.preventDefault();
    setPwMessage(null);
    const check = validatePassword(newPw);
    if (!check.ok) {
      setPwMessage({ tone: "danger", text: `New password must contain ${check.problems.join(", ")}.` });
      return;
    }
    setPwBusy(true);
    try {
      await changePassword(currentPw, newPw);
      setPwMessage({ tone: "success", text: "Password changed. Other browser sessions have been signed out (their refresh tokens were revoked)." });
      setCurrentPw("");
      setNewPw("");
    } catch (err) {
      setPwMessage({ tone: "danger", text: mapAuthError((err as { code?: string }).code ?? "unknown") });
    } finally {
      setPwBusy(false);
    }
  }

  async function resend() {
    setVerifyMsg(null);
    try {
      await resendVerificationEmail();
      setVerifyMsg("Verification email sent. Check your inbox and spam folder.");
    } catch {
      setVerifyMsg("Could not send the email right now — wait a moment before trying again.");
    }
  }

  return (
    <div className="stack">
      <Card>
        <h3>Email verification</h3>
        <p className="muted small">
          Status: <strong>{user?.emailVerified ? "Verified" : "Not verified"}</strong> · {user?.email}
        </p>
        {!user?.emailVerified ? (
          <>
            <Button variant="secondary" className="btn-sm" onClick={() => void resend()}>Resend verification email</Button>
            {verifyMsg ? <Alert tone="info">{verifyMsg}</Alert> : null}
          </>
        ) : null}
      </Card>

      <Card>
        <h3>Profile</h3>
        <form onSubmit={saveName} noValidate>
          <Field label="Display name" error={nameError}>
            <TextInput value={name} onChange={(e) => setName(e.target.value)} maxLength={80} />
          </Field>
          <Button type="submit" variant="secondary" className="btn-sm">{nameSaved ? "Saved ✓" : "Save name"}</Button>
        </form>
        <p className="small muted mt-2 mb-0">
          Email: {user?.email} · Account created: {formatTimestamp(profile?.createdAt ?? null)}
        </p>
      </Card>

      <Card>
        <h3>Change password</h3>
        <p className="muted small">
          Changing your password signs out other browser sessions because Firebase revokes existing refresh tokens.
        </p>
        {pwMessage ? <Alert tone={pwMessage.tone}>{pwMessage.text}</Alert> : null}
        <form onSubmit={submitPassword} noValidate>
          <Field label="Current password" required>
            <TextInput type="password" value={currentPw} onChange={(e) => setCurrentPw(e.target.value)} autoComplete="current-password" required />
          </Field>
          <Field label="New password" required hint="At least 10 characters, with letters and numbers.">
            <TextInput type="password" value={newPw} onChange={(e) => setNewPw(e.target.value)} autoComplete="new-password" required />
          </Field>
          <Button type="submit" disabled={pwBusy} className="btn-sm">{pwBusy ? "Updating…" : "Change password"}</Button>
        </form>
      </Card>
    </div>
  );
}
