import { useEffect, useState } from "react";
import { getPrivacyRequests, setPrivacyRequestStatus, writeAuditLog } from "../../services/admin";
import { useAuth } from "../../hooks/useAuth";
import type { PrivacyRequestRecord } from "../../types";
import { Alert, EmptyState, Select, SkeletonCard } from "../../components/ui";
import { formatTimestamp } from "../../lib/format";

export default function AdminPrivacyRequestsPage() {
  const { user } = useAuth();
  const [requests, setRequests] = useState<(PrivacyRequestRecord & { id: string })[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  const load = () => {
    setLoading(true);
    getPrivacyRequests()
      .then(setRequests)
      .catch(() => setError(true))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function updateStatus(id: string, status: PrivacyRequestRecord["status"]) {
    await setPrivacyRequestStatus(id, status);
    if (user) {
      await writeAuditLog({
        actorUid: user.uid,
        actorEmail: user.email ?? "",
        action: "privacyRequest.status",
        target: id,
        detail: status
      });
    }
    load();
  }

  if (loading) return <SkeletonCard />;
  if (error) return <Alert tone="danger">Could not load privacy requests. Owner/administrator access is required.</Alert>;

  return (
    <div className="stack">
      <h2 className="mb-0" style={{ fontSize: "1.3rem" }}>Privacy requests</h2>
      <p className="small muted mb-0">Data export, correction and deletion requests submitted from the privacy centre.</p>
      {requests.length === 0 ? (
        <EmptyState title="No privacy requests" body="Requests submitted by users will appear here with their status." />
      ) : (
        <div className="table-wrap">
          <table className="data">
            <thead>
              <tr><th>User</th><th>Type</th><th>Detail</th><th>Submitted</th><th>Status</th><th>Set status</th></tr>
            </thead>
            <tbody>
              {requests.map((r) => (
                <tr key={r.id}>
                  <td className="small">{r.email}<div className="mono">{r.uid.slice(0, 10)}…</div></td>
                  <td>{r.type}</td>
                  <td className="small muted" style={{ maxWidth: 280 }}>{r.detail}</td>
                  <td className="small">{formatTimestamp(r.createdAt)}</td>
                  <td>{r.status}</td>
                  <td>
                    <Select value={r.status} onChange={(e) => void updateStatus(r.id, e.target.value as PrivacyRequestRecord["status"])} aria-label="Update status">
                      <option value="received">Received</option>
                      <option value="in-progress">In progress</option>
                      <option value="completed">Completed</option>
                      <option value="rejected">Rejected</option>
                    </Select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
