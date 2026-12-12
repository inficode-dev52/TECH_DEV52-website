import { useEffect, useState } from "react";
import { Alert, Badge, Card, SkeletonCard } from "../../components/ui";
import { getAccountSummaries } from "../../services/admin";
import { getSecurityEvents } from "../../services/security";
import { formatTimestamp } from "../../lib/format";
import type { SecurityEvent } from "../../types";
import { useSeo } from "../../hooks/useSeo";

interface AccountEvents {
  uid: string;
  email?: string;
  events: (SecurityEvent & { id: string })[];
}

export default function AdminSecurityPage() {
  useSeo({ title: "Admin Security", description: "Security monitoring overview.", path: "/admin/security", noIndex: true });

  const [loading, setLoading] = useState(true);
  const [accounts, setAccounts] = useState<AccountEvents[]>([]);

  useEffect(() => {
    let active = true;
    (async () => {
      const summaries = await getAccountSummaries();
      const entries = Object.entries(summaries).slice(0, 50);
      const loaded: AccountEvents[] = [];
      for (const [uid, summary] of entries) {
        const events = await getSecurityEvents(uid).catch(() => []);
        if (!active) return;
        loaded.push({ uid, email: summary.email, events });
      }
      if (active) {
        setAccounts(loaded.filter((a) => a.events.length > 0));
        setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="stack">
      <Alert tone="info">
        Lockout enforcement (5 consecutive failures → 3-hour lock, keyed to account and IP) runs in Cloudflare Pages
        Functions and survives refresh and restart. Users cannot read or modify their own lockout records, and browser
        data is never the source of truth. Firebase Authentication also applies its own rate-limiting protections on
        top of this.
      </Alert>

      {loading ? (
        <SkeletonCard />
      ) : accounts.length === 0 ? (
        <Card>
          <p className="muted mb-0">No security events recorded yet.</p>
        </Card>
      ) : (
        accounts.map((account) => (
          <Card key={account.uid} className="stack">
            <div className="row-between">
              <h2 className="mb-0" style={{ fontSize: "1.05rem" }}>{account.email ?? account.uid}</h2>
              <Badge tone="neutral">{account.events.length} events</Badge>
            </div>
            <div style={{ overflowX: "auto" }}>
              <table>
                <thead>
                  <tr>
                    <th scope="col">Event</th>
                    <th scope="col">Time</th>
                    <th scope="col">Detail</th>
                  </tr>
                </thead>
                <tbody>
                  {account.events.slice(0, 20).map((event) => (
                    <tr key={event.id}>
                      <td>{event.type}</td>
                      <td>{formatTimestamp(event.at ?? null)}</td>
                      <td>{event.detail ?? "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        ))
      )}

      <Card className="stack">
        <h2>Disclosure</h2>
        <ul className="prose">
          <li>Security events are written only by backend functions with server timestamps. The browser cannot create, edit, or delete them through database rules.</li>
          <li>Event records never contain passwords, tokens, OTP values, or session identifiers.</li>
          <li>IP addresses are captured only from the trusted <code>CF-Connecting-IP</code> context inside Pages Functions and are visible only to authorized security roles, per the Privacy Policy.</li>
          <li>Security vulnerabilities can be reported through the contact channel documented on the public Security page.</li>
        </ul>
      </Card>
    </div>
  );
}
