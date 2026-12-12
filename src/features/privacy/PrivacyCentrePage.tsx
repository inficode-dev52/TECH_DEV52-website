import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../../hooks/useAuth";
import { useSeo } from "../../hooks/useSeo";
import { createPrivacyRequest, getPrivacyRequests } from "../../services/admin";
import { getConsentHistory, getConsentState, updateMarketingConsent } from "../../services/consent";
import type { ConsentRecord, ConsentState, PrivacyRequestRecord } from "../../types";
import { Alert, Button, Card, Field, Select, SkeletonCard, TextArea } from "../../components/ui";
import { formatDate, formatTimestamp } from "../../lib/format";
import { openCookiePreferences } from "./cookieBus";
import { SUPPORT_EMAIL } from "../../lib/config";

export default function PrivacyCentrePage() {
  useSeo({
    title: "Privacy Centre",
    description: "Manage your privacy: consents, cookie preferences, and data export, correction and deletion requests.",
    path: "/dashboard/privacy-centre",
    noIndex: true
  });

  const { user } = useAuth();
  const [history, setHistory] = useState<(ConsentRecord & { id: string })[]>([]);
  const [state, setState] = useState<ConsentState>({});
  const [requests, setRequests] = useState<(PrivacyRequestRecord & { id: string })[]>([]);
  const [loading, setLoading] = useState(true);
  const [type, setType] = useState<"data-export" | "correction" | "deletion">("data-export");
  const [detail, setDetail] = useState("");
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = () => {
    if (!user) return;
    setLoading(true);
    Promise.all([getConsentHistory(user.uid), getConsentState(user.uid), getPrivacyRequests(user.uid)])
      .then(([h, s, r]) => {
        setHistory(h);
        setState(s);
        setRequests(r.filter((req) => req.uid === user.uid));
      })
      .catch(() => undefined)
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  async function submitRequest(e: React.FormEvent) {
    e.preventDefault();
    if (!user) return;
    setError(null);
    if (detail.trim().length < 10) {
      setError("Please describe your request in at least 10 characters.");
      return;
    }
    await createPrivacyRequest(user.uid, user.email ?? "", type, detail);
    setDetail("");
    setNotice("Request submitted. The studio will respond and the status will appear below.");
    load();
  }

  if (loading) return <SkeletonCard />;

  return (
    <div className="stack">
      <h2 className="mb-0" style={{ fontSize: "1.3rem" }}>Privacy centre</h2>
      <p className="muted small">
        Your accepted policy versions: Terms {state.termsVersion ?? "—"} ({formatDate(state.termsAt ?? null)}),
        Privacy {state.privacyVersion ?? "—"} ({formatDate(state.privacyAt ?? null)}). Marketing email consent:{" "}
        <strong>{state.marketing ? "opted in" : "opted out"}</strong>.
      </p>

      <Card>
        <h3>Quick controls</h3>
        <div className="row">
          <Button className="btn-sm" variant="secondary" onClick={() => void updateMarketingConsent(user!.uid, !state.marketing)}>
            {state.marketing ? "Withdraw marketing consent" : "Grant marketing consent"}
          </Button>
          <Button className="btn-sm" variant="secondary" onClick={() => openCookiePreferences()}>
            Cookie settings
          </Button>
        </div>
      </Card>

      <Card>
        <h3>Request your data</h3>
        {notice ? <Alert tone="success">{notice}</Alert> : null}
        {error ? <Alert tone="danger">{error}</Alert> : null}
        <form onSubmit={submitRequest}>
          <Field label="Request type" required>
            <Select value={type} onChange={(e) => setType(e.target.value as typeof type)}>
              <option value="data-export">Data export — get a copy of my data</option>
              <option value="correction">Correction — fix inaccurate data</option>
              <option value="deletion">Deletion — delete my account data</option>
            </Select>
          </Field>
          <Field label="Details" required hint="What exactly you need. For corrections, describe the change.">
            <TextArea value={detail} onChange={(e) => setDetail(e.target.value)} maxLength={2000} required />
          </Field>
          <Button type="submit" className="btn-sm">Submit request</Button>
        </form>
        {requests.length > 0 ? (
          <div className="table-wrap mt-2">
            <table className="data">
              <thead>
                <tr><th>Type</th><th>Status</th><th>Submitted</th></tr>
              </thead>
              <tbody>
                {requests.map((r) => (
                  <tr key={r.id}>
                    <td>{r.type}</td>
                    <td>{r.status}</td>
                    <td className="small">{formatTimestamp(r.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null}
      </Card>

      <Card>
        <h3>Consent history</h3>
        {history.length === 0 ? (
          <p className="muted small">No consent records yet.</p>
        ) : (
          <div className="table-wrap">
            <table className="data">
              <thead>
                <tr><th>Category</th><th>Status</th><th>Version</th><th>Recorded</th></tr>
              </thead>
              <tbody>
                {history.slice().sort((a, b) => (b.at ?? 0) - (a.at ?? 0)).map((c) => (
                  <tr key={c.id}>
                    <td>{c.category}</td>
                    <td>{c.status}</td>
                    <td className="mono small">{c.policyVersion}</td>
                    <td>{formatTimestamp(c.at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <p className="small muted">
        Privacy support: <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a> · Read the{" "}
        <Link to="/privacy">Privacy Policy</Link> and <Link to="/cookies">Cookie Policy</Link>.
      </p>
    </div>
  );
}
