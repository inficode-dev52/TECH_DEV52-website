import { useEffect, useState } from "react";
import { useAuth } from "../../hooks/useAuth";
import {
  getConsentHistory,
  getConsentState,
  loadLocalCookiePrefs,
  saveCookieConsent,
  updateMarketingConsent
} from "../../services/consent";
import type { ConsentRecord, ConsentState, CookiePreferences } from "../../types";
import { Alert, Button, Card, SkeletonCard } from "../../components/ui";
import { formatTimestamp } from "../../lib/format";
import { openCookiePreferences } from "../privacy/cookieBus";

export default function DashboardPrivacy() {
  const { user } = useAuth();
  const [history, setHistory] = useState<(ConsentRecord & { id: string })[]>([]);
  const [state, setState] = useState<ConsentState>({});
  const [cookiePrefs, setCookiePrefs] = useState<CookiePreferences | null>(null);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState<string | null>(null);

  const load = () => {
    if (!user) return;
    setLoading(true);
    Promise.all([getConsentHistory(user.uid), getConsentState(user.uid)])
      .then(([h, s]) => {
        setHistory(h);
        setState(s);
      })
      .catch(() => undefined)
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
    setCookiePrefs(loadLocalCookiePrefs());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  async function toggleMarketing(granted: boolean) {
    if (!user) return;
    await updateMarketingConsent(user.uid, granted);
    setNotice(granted ? "Marketing emails enabled." : "Marketing emails disabled. The withdrawal has been recorded.");
    load();
  }

  async function savePrefs(prefs: CookiePreferences) {
    await saveCookieConsent(user?.uid ?? null, prefs);
    setCookiePrefs(prefs);
    setNotice("Cookie preferences saved.");
    if (user) load();
  }

  if (loading) return <SkeletonCard />;

  return (
    <div className="stack">
      {notice ? <Alert tone="success">{notice}</Alert> : null}
      <Card>
        <h3>Marketing consent</h3>
        <p className="muted small">
          Status: <strong>{state.marketing ? "Opted in" : "Opted out"}</strong>
          {state.marketingAt ? ` · last change ${formatTimestamp(state.marketingAt)}` : ""}
        </p>
        <div className="row">
          <Button className="btn-sm" variant={state.marketing ? "secondary" : "primary"} onClick={() => void toggleMarketing(true)} disabled={state.marketing}>
            Opt in
          </Button>
          <Button className="btn-sm" variant={state.marketing ? "danger" : "secondary"} onClick={() => void toggleMarketing(false)} disabled={!state.marketing}>
            Withdraw
          </Button>
        </div>
      </Card>

      <Card>
        <h3>Cookie preferences</h3>
        <p className="muted small">
          Current preferences: analytics {cookiePrefs?.analytics ? "on" : "off"}, marketing{" "}
          {cookiePrefs?.marketing ? "on" : "off"}, preferences {cookiePrefs?.preferences ? "on" : "off"}. Essential
          cookies are always active because the site cannot function without them.
        </p>
        <div className="row">
          <Button className="btn-sm" variant="secondary" onClick={() => openCookiePreferences()}>
            Open cookie settings
          </Button>
          <Button
            className="btn-sm"
            variant="ghost"
            onClick={() => void savePrefs({ essential: true, analytics: false, marketing: false, preferences: false })}
          >
            Reject all optional
          </Button>
          <Button
            className="btn-sm"
            variant="ghost"
            onClick={() => void savePrefs({ essential: true, analytics: true, marketing: true, preferences: true })}
          >
            Accept all
          </Button>
        </div>
      </Card>

      <Card>
        <h3>Consent history</h3>
        {history.length === 0 ? (
          <p className="muted small">No consent records yet.</p>
        ) : (
          <div className="table-wrap">
            <table className="data">
              <thead>
                <tr>
                  <th>Category</th>
                  <th>Status</th>
                  <th>Policy version</th>
                  <th>Recorded</th>
                </tr>
              </thead>
              <tbody>
                {history
                  .slice()
                  .sort((a, b) => (b.at ?? 0) - (a.at ?? 0))
                  .map((c) => (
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
    </div>
  );
}
