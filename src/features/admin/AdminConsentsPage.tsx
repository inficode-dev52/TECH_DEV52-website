import { useEffect, useState } from "react";
import { getAccountSummaries } from "../../services/admin";
import { getConsentHistory } from "../../services/consent";
import type { ConsentRecord } from "../../types";
import { Alert, EmptyState, SkeletonCard } from "../../components/ui";
import { formatTimestamp } from "../../lib/format";

async function fetchAllConsents(): Promise<{ uid: string; records: (ConsentRecord & { id: string })[] }[]> {
  const map = await getAccountSummaries();
  const results: { uid: string; records: (ConsentRecord & { id: string })[] }[] = [];
  for (const uid of Object.keys(map)) {
    const records = await getConsentHistory(uid).catch(() => []);
    if (records.length > 0) results.push({ uid, records });
  }
  return results;
}

export default function AdminConsentsPage() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [users, setUsers] = useState<Record<string, { email?: string }>>({});
  const [consents, setConsents] = useState<{ uid: string; records: (ConsentRecord & { id: string })[] }[]>([]);

  useEffect(() => {
    let active = true;
    Promise.all([getAccountSummaries(), fetchAllConsents()])
      .then(([userMap, allConsents]) => {
        if (!active) return;
        setUsers(userMap as Record<string, { email?: string }>);
        setConsents(allConsents);
      })
      .catch(() => active && setError("Could not load consent records. Owner/administrator access is required."))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, []);

  if (loading) return <SkeletonCard />;
  if (error) return <Alert tone="danger">{error}</Alert>;

  return (
    <div className="stack">
      <h2 className="mb-0" style={{ fontSize: "1.3rem" }}>Consent records</h2>
      <p className="small muted mb-0">
        Per-user consent events with category, policy version and server timestamps. Withdrawals are recorded as
        separate events — history is never rewritten.
      </p>
      {consents.length === 0 ? (
        <EmptyState title="No consent records" body="Consent events will appear here as users register and manage preferences." />
      ) : (
        consents.map((entry) => (
          <div key={entry.uid} className="card">
            <h3 className="mb-2">{users[entry.uid]?.email ?? entry.uid}</h3>
            <div className="table-wrap">
              <table className="data">
                <thead>
                  <tr><th>Category</th><th>Status</th><th>Version</th><th>Recorded</th></tr>
                </thead>
                <tbody>
                  {entry.records
                    .slice()
                    .sort((a, b) => (b.at ?? 0) - (a.at ?? 0))
                    .map((c) => (
                      <tr key={c.id}>
                        <td>{c.category}</td>
                        <td>{c.status}</td>
                        <td className="mono small">{c.policyVersion}</td>
                        <td className="small">{formatTimestamp(c.at)}</td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </div>
        ))
      )}
    </div>
  );
}
