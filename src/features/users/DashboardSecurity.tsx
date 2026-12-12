import { useEffect, useState } from "react";
import { useAuth } from "../../hooks/useAuth";
import { currentSessionId } from "../../services/auth";
import { endOtherSessions, endSession, getSecurityEvents, getSessions } from "../../services/security";
import type { SecurityEvent, SessionRecord } from "../../types";
import { Alert, Button, Card, SkeletonCard } from "../../components/ui";
import { formatTimestamp } from "../../lib/format";

export default function DashboardSecurity() {
  const { user } = useAuth();
  const [events, setEvents] = useState<(SecurityEvent & { id: string })[]>([]);
  const [sessions, setSessions] = useState<(SessionRecord & { id: string })[]>([]);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState<string | null>(null);
  const current = currentSessionId();

  const load = () => {
    if (!user) return;
    setLoading(true);
    Promise.all([getSecurityEvents(user.uid), getSessions(user.uid)])
      .then(([e, s]) => {
        setEvents(e);
        setSessions(s);
      })
      .catch(() => undefined)
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  async function revoke(id: string) {
    if (!user) return;
    const result = await endSession(user.uid, id);
    setNotice(result.semantics);
    load();
  }

  async function revokeOthers() {
    if (!user) return;
    const result = await endOtherSessions(user.uid, current);
    setNotice(result.semantics);
    load();
  }

  if (loading) return <SkeletonCard />;

  return (
    <div className="stack">
      {notice ? <Alert tone="info">{notice}</Alert> : null}
      <Card>
        <div className="row-between">
          <h3 className="mb-0">Active sessions</h3>
          <Button variant="secondary" className="btn-sm" onClick={() => void revokeOthers()}>
            Revoke all tokens &amp; other sessions
          </Button>
        </div>
        <p className="muted small mt-1">
          Session records are managed by the trusted backend. Sign-in itself uses Firebase's browser session
          (short-lived tokens refreshed roughly hourly) — this is not an HttpOnly cookie session. "Revoke" removes the
          trusted record for that device; it does not by itself terminate Firebase authentication there. "Revoke all
          tokens &amp; other sessions" performs a real account-wide refresh-token revocation on the Firebase identity
          service, so every device is signed out within one hour, and also removes the other session records.
        </p>
        {sessions.length === 0 ? (
          <p className="muted small">No session records. They are created by the backend when you sign in.</p>
        ) : (
          <div className="table-wrap">
            <table className="data">
              <thead>
                <tr>
                  <th>Device</th>
                  <th>Network</th>
                  <th>Last activity</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {sessions.map((s) => (
                  <tr key={s.id}>
                    <td>{s.device} {s.id === current ? <span className="badge badge-success">This device</span> : null}</td>
                    <td className="mono small">{s.ip ?? "—"}</td>
                    <td>{formatTimestamp(s.lastSeen ?? s.createdAt)}</td>
                    <td className="right">
                      {s.id !== current ? (
                        <Button variant="ghost" className="btn-sm" onClick={() => void revoke(s.id)}>Revoke</Button>
                      ) : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Card>
        <h3>Security event history</h3>
        <p className="muted small">
          Events are recorded with server timestamps by the trusted backend. IPs come from the server request context
          and are never taken from the browser.
        </p>
        {events.length === 0 ? (
          <p className="muted small">No security events recorded yet.</p>
        ) : (
          <div className="table-wrap">
            <table className="data">
              <thead>
                <tr>
                  <th>Event</th>
                  <th>When</th>
                  <th>Network</th>
                  <th>Detail</th>
                </tr>
              </thead>
              <tbody>
                {events.map((e) => (
                  <tr key={e.id}>
                    <td className="nowrap">{e.type.replace(/-/g, " ")}</td>
                    <td>{formatTimestamp(e.at)}</td>
                    <td className="mono small">{e.ip ?? "—"}</td>
                    <td className="small muted">{e.detail ?? "—"}</td>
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
