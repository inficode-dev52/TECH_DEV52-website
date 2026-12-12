import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../../hooks/useAuth";
import { getProfile } from "../../services/auth";
import { getSecurityEvents } from "../../services/security";
import { getUserTickets } from "../../services/tickets";
import type { SecurityEvent, TicketRecord, UserProfile } from "../../types";
import { Alert, Card, SkeletonCard } from "../../components/ui";
import { formatDate, formatTimestamp } from "../../lib/format";

export default function DashboardOverview() {
  const { user } = useAuth();
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [tickets, setTickets] = useState<(TicketRecord & { id: string })[]>([]);
  const [events, setEvents] = useState<(SecurityEvent & { id: string })[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    let active = true;
    Promise.all([getProfile(user.uid), getUserTickets(user.uid), getSecurityEvents(user.uid)])
      .then(([p, t, e]) => {
        if (!active) return;
        setProfile(p as UserProfile | null);
        setTickets(t.slice(0, 3));
        setEvents(e.slice(0, 3));
      })
      .catch(() => undefined)
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [user]);

  if (loading) return <SkeletonCard />;

  return (
    <div className="stack">
      {!user?.emailVerified ? (
        <Alert tone="warning">
          Your email is not verified yet. Check your inbox for the verification link — verification reminders appear
          until the address is confirmed. <Link to="/dashboard/profile">Resend the email</Link>.
        </Alert>
      ) : null}
      <div className="grid grid-3">
        <Card>
          <p className="stat-label mb-0">Member since</p>
          <p className="stat-value" style={{ fontSize: "1.3rem" }}>{formatDate(profile?.createdAt)}</p>
        </Card>
        <Card>
          <p className="stat-label mb-0">Open tickets</p>
          <p className="stat-value" style={{ fontSize: "1.3rem" }}>{tickets.filter((t) => !["resolved", "closed"].includes(t.status)).length}</p>
        </Card>
        <Card>
          <p className="stat-label mb-0">Account status</p>
          <p className="stat-value" style={{ fontSize: "1.3rem" }}>{profile?.accountStatus ?? "active"}</p>
        </Card>
      </div>

      <div className="grid grid-2">
        <Card>
          <h3>Recent tickets</h3>
          {tickets.length === 0 ? (
            <p className="muted small">No tickets yet. <Link to="/dashboard/tickets/new">Open one</Link>.</p>
          ) : (
            <ul className="small" style={{ paddingLeft: "1.1rem" }}>
              {tickets.map((t) => (
                <li key={t.id}>
                  <Link to={`/dashboard/tickets/${t.id}`}>{t.subject}</Link>
                  <span className="muted"> · {t.status}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card>
          <h3>Recent security activity</h3>
          {events.length === 0 ? (
            <p className="muted small">No security events recorded yet.</p>
          ) : (
            <ul className="small" style={{ paddingLeft: "1.1rem" }}>
              {events.map((e) => (
                <li key={e.id}>
                  {e.type.replace(/-/g, " ")} <span className="muted">· {formatTimestamp(e.at)}</span>
                </li>
              ))}
            </ul>
          )}
          <Link to="/dashboard/security" className="small bold">Security settings →</Link>
        </Card>
      </div>

      <Card>
        <h3>Client portal</h3>
        <p className="muted small">If the studio is building something for you, assigned projects, milestones and deliverables appear in the client portal.</p>
        <Link to="/client" className="btn btn-secondary btn-sm">Open client portal</Link>
      </Card>
    </div>
  );
}
