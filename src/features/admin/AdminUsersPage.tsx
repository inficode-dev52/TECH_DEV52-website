import { useEffect, useMemo, useState } from "react";
import { useAuth } from "../../hooks/useAuth";
import { getAccountSummaries, setUserRole, suspendUser, writeAuditLog } from "../../services/admin";
import { getSecurityEvents, getSessions } from "../../services/security";
import type { SecurityEvent, SessionRecord, UserRole } from "../../types";
import { Alert, Badge, Button, EmptyState, Field, Modal, Select, SkeletonCard } from "../../components/ui";
import { formatTimestamp } from "../../lib/format";

interface AccountSummary {
  uid: string;
  displayName?: string;
  email?: string;
  createdAt?: number | null;
  accountStatus?: string;
}

export default function AdminUsersPage() {
  const { user, isAdmin } = useAuth();
  const [users, setUsers] = useState<AccountSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [selected, setSelected] = useState<AccountSummary | null>(null);
  const [detail, setDetail] = useState<{ events: (SecurityEvent & { id: string })[]; sessions: (SessionRecord & { id: string })[] }>({ events: [], sessions: [] });
  const [actionMsg, setActionMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = () => {
    setLoading(true);
    getAccountSummaries()
      .then((map) => {
        setUsers(
          Object.entries(map).map(([uid, value]) => ({
            uid,
            displayName: value.displayName,
            email: value.email,
            createdAt: value.createdAt,
            accountStatus: value.accountStatus
          }))
        );
      })
      .catch(() => undefined)
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return users.filter((u) => {
      const matchesSearch =
        !q || u.email?.toLowerCase().includes(q) || u.displayName?.toLowerCase().includes(q) || u.uid.toLowerCase().includes(q);
      const matchesStatus = statusFilter === "all" || (u.accountStatus ?? "active") === statusFilter;
      return matchesSearch && matchesStatus;
    });
  }, [users, search, statusFilter]);

  async function openDetail(u: AccountSummary) {
    setSelected(u);
    const [events, sessions] = await Promise.all([getSecurityEvents(u.uid).catch(() => []), getSessions(u.uid).catch(() => [])]);
    setDetail({ events, sessions });
  }

  async function changeRole(uid: string, role: string) {
    if (!isAdmin || !user || !role) return;
    setBusy(true);
    setActionMsg(null);
    const result = await setUserRole(uid, role as UserRole | "none");
    setBusy(false);
    if (result.ok) {
      await writeAuditLog({
        actorUid: user.uid,
        actorEmail: user.email ?? "",
        action: "user.role",
        target: uid,
        detail: role
      });
      setActionMsg(`Role request sent for ${uid}. The backend sets the custom claim; the user must re-authenticate to receive it.`);
    } else {
      setActionMsg(result.message ?? "Role change failed.");
    }
  }

  async function toggleSuspend(u: AccountSummary) {
    if (!isAdmin || !user) return;
    setBusy(true);
    setActionMsg(null);
    const suspended = (u.accountStatus ?? "active") !== "suspended";
    const result = await suspendUser(u.uid, suspended);
    setBusy(false);
    if (result.ok) {
      await writeAuditLog({
        actorUid: user.uid,
        actorEmail: user.email ?? "",
        action: suspended ? "user.suspend" : "user.unsuspend",
        target: u.uid
      });
      setActionMsg(suspended ? "User suspended and sessions revoked server-side." : "User reactivated.");
      load();
    } else {
      setActionMsg(result.message ?? "Action failed.");
    }
  }

  if (loading) return <SkeletonCard />;

  return (
    <div className="stack">
      <div className="row-between">
        <h2 className="mb-0" style={{ fontSize: "1.3rem" }}>Users</h2>
        <div className="row">
          <div className="search-bar">
            <input type="search" placeholder="Search name, email or UID…" value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Search users" />
          </div>
          <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} aria-label="Filter by status" style={{ maxWidth: 160 }}>
            <option value="all">All</option>
            <option value="active">Active</option>
            <option value="suspended">Suspended</option>
          </Select>
        </div>
      </div>
      {actionMsg ? <Alert tone="info">{actionMsg}</Alert> : null}

      {filtered.length === 0 ? (
        <EmptyState title="No matching users" body="Adjust the search or filter. Users appear here after they register." />
      ) : (
        <div className="table-wrap">
          <table className="data">
            <thead>
              <tr>
                <th>User</th>
                <th>UID</th>
                <th>Registered</th>
                <th>Status</th>
                <th className="right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((u) => (
                <tr key={u.uid}>
                  <td>
                    <strong>{u.displayName ?? "(no name)"}</strong>
                    <div className="small muted">{u.email}</div>
                  </td>
                  <td className="mono small">{u.uid.slice(0, 12)}…</td>
                  <td className="small">{formatTimestamp(u.createdAt ?? null)}</td>
                  <td>
                    <Badge tone={u.accountStatus === "suspended" ? "danger" : "success"}>{u.accountStatus ?? "active"}</Badge>
                  </td>
                  <td className="right nowrap">
                    <Button variant="secondary" className="btn-sm" onClick={() => void openDetail(u)}>View</Button>{" "}
                    {isAdmin ? (
                      <Button variant="ghost" className="btn-sm" disabled={busy} onClick={() => void toggleSuspend(u)}>
                        {(u.accountStatus ?? "active") === "suspended" ? "Unblock" : "Suspend"}
                      </Button>
                    ) : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modal open={selected !== null} onClose={() => setSelected(null)} title="Account details">
        {selected ? (
          <div className="stack">
            <p className="mb-0">
              <strong>{selected.displayName ?? "(no name)"}</strong> · {selected.email}
            </p>
            <p className="mono small muted mb-0">{selected.uid}</p>
            {isAdmin ? (
              <Field label="Role (owner/administrator only)">
                <Select defaultValue="" onChange={(e) => void changeRole(selected.uid, e.target.value)}>
                  <option value="" disabled>Set role…</option>
                  <option value="none">No role (ordinary user)</option>
                  <option value="content">Content manager</option>
                  <option value="support">Support staff</option>
                  <option value="administrator">Administrator</option>
                  <option value="owner">Owner</option>
                </Select>
              </Field>
            ) : (
              <Alert tone="info">Role management is restricted to owner/administrator roles.</Alert>
            )}
            <div>
              <h3>Security events</h3>
              {detail.events.length === 0 ? (
                <p className="muted small">None recorded.</p>
              ) : (
                <ul className="small">
                  {detail.events.slice(0, 10).map((e) => (
                    <li key={e.id}>{e.type.replace(/-/g, " ")} · {formatTimestamp(e.at)} {e.ip ? `· ${e.ip}` : ""}</li>
                  ))}
                </ul>
              )}
            </div>
            <div>
              <h3>Sessions</h3>
              {detail.sessions.length === 0 ? (
                <p className="muted small">None recorded.</p>
              ) : (
                <ul className="small">
                  {detail.sessions.map((s) => (
                    <li key={s.id}>{s.device} · last seen {formatTimestamp(s.lastSeen ?? s.createdAt)} {s.ip ? `· ${s.ip}` : ""}</li>
                  ))}
                </ul>
              )}
            </div>
            <div className="alert alert-info" role="status">
              Private authentication metadata (passwords, tokens) is never displayed — it is not stored in the
              studio's database and is not readable from Firebase Authentication by any admin view here.
            </div>
          </div>
        ) : null}
      </Modal>
    </div>
  );
}
