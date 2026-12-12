import { useEffect, useMemo, useState } from "react";
import { useAuth } from "../../hooks/useAuth";
import {
  createEntity,
  deleteEntity,
  fetchList,
  findFreeSlug,
  updateEntity,
  type EntityRecord
} from "../../services/database";
import { writeAuditLog } from "../../services/admin";
import { RESOURCE_CONFIGS } from "./resourceConfigs";
import { Alert, Badge, Button, Checkbox, EmptyState, Field, Modal, SkeletonCard, TextInput, TextArea, Select } from "../../components/ui";
import { formatTimestamp } from "../../lib/format";
import { slugify } from "../../lib/slug";
import { isValidHttpUrl } from "../../lib/validation";

type FormValues = Record<string, unknown>;

function emptyForm(config: typeof RESOURCE_CONFIGS[string]): FormValues {
  const values: FormValues = { ...config.defaults };
  for (const field of config.fields) {
    if (values[field.key] === undefined) {
      values[field.key] = field.type === "checkbox" ? false : field.type === "tags" ? [] : field.type === "number" ? 0 : "";
    }
  }
  return values;
}

export default function AdminResourcePage({ resource }: { resource: string }) {
  const config = RESOURCE_CONFIGS[resource];
  const { user } = useAuth();
  const [items, setItems] = useState<(EntityRecord & { id: string })[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [editing, setEditing] = useState<(EntityRecord & { id: string }) | null>(null);
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState<FormValues>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<(EntityRecord & { id: string }) | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    fetchList<EntityRecord>(config.node)
      .then((list) => active && setItems(list))
      .catch(() => active && setItems([]))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [config.node]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items
      .filter((item) => {
        const title = String((item as unknown as Record<string, unknown>)[config.titleField] ?? "");
        const matchesSearch = !q || title.toLowerCase().includes(q);
        const status = (item as unknown as { status?: string }).status ?? "published";
        const matchesStatus = statusFilter === "all" || status === statusFilter;
        return matchesSearch && matchesStatus;
      })
      .sort((a, b) => {
        const sa = (a as unknown as Record<string, unknown>).sortOrder as number | undefined;
        const sb = (b as unknown as Record<string, unknown>).sortOrder as number | undefined;
        return (sa ?? 0) - (sb ?? 0);
      });
  }, [items, search, statusFilter, config.titleField]);

  function openCreate() {
    setForm(emptyForm(config));
    setCreating(true);
    setEditing(null);
    setFormError(null);
  }

  function openEdit(item: EntityRecord & { id: string }) {
    setForm({ ...emptyForm(config), ...(item as unknown as FormValues) });
    setEditing(item);
    setCreating(false);
    setFormError(null);
  }

  function setField(key: string, value: unknown) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!user) return;
    setFormError(null);
    setBusy(true);
    try {
      const values: FormValues = { ...form };
      for (const field of config.fields) {
        if (field.type === "tags") {
          const raw = values[field.key];
          values[field.key] = Array.isArray(raw)
            ? raw
            : String(raw ?? "")
                .split(",")
                .map((s) => s.trim())
                .filter(Boolean);
        }
        if (field.type === "url" && typeof values[field.key] === "string" && values[field.key] !== "") {
          if (!isValidHttpUrl(String(values[field.key]))) {
            setFormError(`${field.label} must be a valid http(s) URL.`);
            setBusy(false);
            return;
          }
        }
        if (field.type === "text" || field.type === "textarea") {
          values[field.key] = String(values[field.key] ?? "").trim();
          if (field.required && !values[field.key]) {
            setFormError(`${field.label} is required.`);
            setBusy(false);
            return;
          }
        }
      }

      const title = String(values[config.titleField] ?? "");
      if (config.slugIndex && !values.slug) {
        values.slug = await findFreeSlug(config.slugIndex, title, editing?.id);
      } else if (config.slugIndex && typeof values.slug === "string") {
        values.slug = slugify(values.slug);
        if (!values.slug) {
          setFormError("Slug cannot be empty.");
          setBusy(false);
          return;
        }
      }

      if (creating) {
        const id = await createEntity(config.node, values as unknown as EntityRecord);
        await writeAuditLog({
          actorUid: user.uid,
          actorEmail: user.email ?? "",
          action: `${config.key}.create`,
          target: id,
          detail: title
        });
        setNotice(`${config.title}: created "${title}".`);
      } else if (editing) {
        await updateEntity(config.node, editing.id, values as unknown as Partial<EntityRecord>);
        await writeAuditLog({
          actorUid: user.uid,
          actorEmail: user.email ?? "",
          action: `${config.key}.update`,
          target: editing.id,
          detail: title
        });
        setNotice(`${config.title}: updated "${title}".`);
      }
      setCreating(false);
      setEditing(null);
      const list = await fetchList<EntityRecord>(config.node);
      setItems(list);
    } catch {
      setFormError("Save failed. Check that you have permission for this operation (database rules verify your role).");
    } finally {
      setBusy(false);
    }
  }

  async function togglePublish(item: EntityRecord & { id: string }) {
    if (!user) return;
    const current = (item as unknown as { status?: string }).status ?? "published";
    const next = current === "published" ? "draft" : "published";
    await updateEntity(config.node, item.id, { status: next } as Partial<EntityRecord>);
    await writeAuditLog({
      actorUid: user.uid,
      actorEmail: user.email ?? "",
      action: `${config.key}.${next}`,
      target: item.id
    });
    const list = await fetchList<EntityRecord>(config.node);
    setItems(list);
  }

  async function confirmDelete() {
    if (!user || !deleteTarget) return;
    const slug = (deleteTarget as unknown as { slug?: string }).slug;
    await deleteEntity(config.node, deleteTarget.id, slug);
    await writeAuditLog({
      actorUid: user.uid,
      actorEmail: user.email ?? "",
      action: `${config.key}.delete`,
      target: deleteTarget.id
    });
    setDeleteTarget(null);
    const list = await fetchList<EntityRecord>(config.node);
    setItems(list);
  }

  if (loading) return <SkeletonCard />;

  return (
    <div className="stack">
      <div className="row-between">
        <div>
          <h2 className="mb-0" style={{ fontSize: "1.3rem" }}>{config.title}</h2>
          <p className="small muted mb-0">{config.description}</p>
        </div>
        <Button className="btn-sm" onClick={openCreate}>New record</Button>
      </div>

      {notice ? <Alert tone="success">{notice}</Alert> : null}

      <div className="row">
        <div className="search-bar" style={{ flex: 1, minWidth: 200 }}>
          <input
            type="search"
            placeholder={`Search ${config.title.toLowerCase()}…`}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label={`Search ${config.title}`}
          />
        </div>
        <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} style={{ maxWidth: 160 }} aria-label="Filter by status">
          <option value="all">All statuses</option>
          <option value="draft">Draft</option>
          <option value="published">Published</option>
          <option value="archived">Archived</option>
        </Select>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title={search || statusFilter !== "all" ? "No matching records" : "No records yet"}
          body={search || statusFilter !== "all" ? "Adjust the search or filter." : `Create the first ${config.title.toLowerCase()} record.`}
          action={<Button variant="secondary" className="btn-sm" onClick={openCreate}>New record</Button>}
        />
      ) : (
        <div className="table-wrap">
          <table className="data">
            <thead>
              <tr>
                <th>Title</th>
                <th>Status</th>
                <th>Updated</th>
                <th className="right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((item) => {
                const values = item as unknown as Record<string, unknown>;
                return (
                  <tr key={item.id}>
                    <td>
                      <strong>{String(values[config.titleField] ?? "(untitled)")}</strong>
                      {values.slug ? <div className="mono small muted">/{String(values.slug)}</div> : null}
                    </td>
                    <td>
                      <Badge tone={values.status === "published" ? "success" : values.status === "archived" ? "danger" : "warning"}>
                        {String(values.status ?? "published")}
                      </Badge>
                      {values.featured ? <span className="badge badge-info" style={{ marginLeft: 6 }}>featured</span> : null}
                    </td>
                    <td className="small">{formatTimestamp((item as unknown as { updatedAt?: number }).updatedAt ?? null)}</td>
                    <td className="right nowrap">
                      <Button variant="secondary" className="btn-sm" onClick={() => openEdit(item)}>Edit</Button>{" "}
                      <Button variant="ghost" className="btn-sm" onClick={() => void togglePublish(item)}>
                        {values.status === "published" ? "Unpublish" : "Publish"}
                      </Button>{" "}
                      <Button variant="ghost" className="btn-sm" onClick={() => setDeleteTarget(item)}>Delete</Button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <Modal open={creating || editing !== null} onClose={() => { setCreating(false); setEditing(null); }} title={creating ? `New ${config.title} record` : `Edit ${config.title} record`}>
        <form onSubmit={save}>
          {formError ? <Alert tone="danger">{formError}</Alert> : null}
          {config.fields.map((field) => {
            const value = form[field.key];
            if (field.type === "checkbox") {
              return (
                <Checkbox
                  key={field.key}
                  checked={Boolean(value)}
                  onChange={(v) => setField(field.key, v)}
                  label={field.label}
                  description={field.hint}
                />
              );
            }
            if (field.type === "select") {
              return (
                <Field key={field.key} label={field.label} required={field.required} hint={field.hint}>
                  <Select value={String(value ?? "")} onChange={(e) => setField(field.key, e.target.value)}>
                    {(field.options ?? []).map((o) => (
                      <option key={o.value} value={o.value}>{o.label}</option>
                    ))}
                  </Select>
                </Field>
              );
            }
            if (field.type === "textarea") {
              return (
                <Field key={field.key} label={field.label} required={field.required} hint={field.hint}>
                  <TextArea value={String(value ?? "")} onChange={(e) => setField(field.key, e.target.value)} />
                </Field>
              );
            }
            if (field.type === "tags") {
              const asText = Array.isArray(value) ? (value as string[]).join(", ") : String(value ?? "");
              return (
                <Field key={field.key} label={field.label} hint={field.hint}>
                  <TextInput value={asText} onChange={(e) => setField(field.key, e.target.value)} />
                </Field>
              );
            }
            return (
              <Field key={field.key} label={field.label} required={field.required} hint={field.hint}>
                <TextInput
                  type={field.type === "number" ? "number" : "text"}
                  value={String(value ?? "")}
                  onChange={(e) => setField(field.key, field.type === "number" ? Number(e.target.value) : e.target.value)}
                />
              </Field>
            );
          })}
          <div className="row">
            <Button type="submit" disabled={busy}>{busy ? "Saving…" : "Save"}</Button>
            <Button type="button" variant="ghost" onClick={() => { setCreating(false); setEditing(null); }}>Cancel</Button>
          </div>
        </form>
      </Modal>

      <Modal open={deleteTarget !== null} onClose={() => setDeleteTarget(null)} title="Delete record?">
        <p>
          This permanently removes <strong>{String((deleteTarget as unknown as Record<string, unknown>)?.[config.titleField] ?? "")}</strong>{" "}
          and its slug index entry. This action is recorded in the audit log.
        </p>
        <div className="row">
          <Button variant="danger" onClick={() => void confirmDelete()}>Delete permanently</Button>
          <Button variant="ghost" onClick={() => setDeleteTarget(null)}>Cancel</Button>
        </div>
      </Modal>
    </div>
  );
}
