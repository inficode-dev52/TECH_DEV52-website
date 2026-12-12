import { useEffect, useState } from "react";
import { useAuth } from "../../hooks/useAuth";
import { fetchOnce } from "../../services/database";
import { ref, set } from "firebase/database";
import { getFirebaseDatabase } from "../../lib/firebase";
import { writeAuditLog } from "../../services/admin";
import { Alert, Button, Card, Field, SkeletonCard, TextArea, TextInput } from "../../components/ui";
import { slugify } from "../../lib/slug";

interface SiteContent {
  homeIntro?: string;
  aboutIntro?: string;
  founderBio?: string;
  contactEmail?: string;
  location?: string;
  processSteps?: { id: string; title: string; body: string }[];
  socialLinks?: { id: string; label: string; url: string }[];
}

export default function AdminContentPage() {
  const { user } = useAuth();
  const [content, setContent] = useState<SiteContent>({});
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [processSteps, setProcessSteps] = useState("Learn|Understand the problem.\nBuild|Develop in increments.\nDeploy|Ship and support.");
  const [socials, setSocials] = useState("");

  useEffect(() => {
    let active = true;
    fetchOnce<SiteContent>("siteSettings/public")
      .then((c) => {
        if (!active) return;
        setContent(c ?? {});
        if (c?.processSteps?.length) {
          setProcessSteps(c.processSteps.map((s) => `${s.title}|${s.body}`).join("\n"));
        }
        if (c?.socialLinks?.length) {
          setSocials(c.socialLinks.map((s) => `${s.label}|${s.url}`).join("\n"));
        }
      })
      .catch(() => undefined)
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, []);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!user) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const steps = processSteps
        .split("\n")
        .map((line) => line.trim())
        .filter(Boolean)
        .map((line, i) => {
          const [title, ...rest] = line.split("|");
          return { id: slugify(title) || `step-${i + 1}`, title: title.trim(), body: rest.join("|").trim() };
        });
      const links = socials
        .split("\n")
        .map((line) => line.trim())
        .filter(Boolean)
        .map((line, i) => {
          const [label, ...rest] = line.split("|");
          return { id: slugify(label) || `link-${i + 1}`, label: label.trim(), url: rest.join("|").trim() };
        });
      const payload: SiteContent = {
        ...content,
        processSteps: steps,
        socialLinks: links
      };
      await set(ref(getFirebaseDatabase(), "siteSettings/public"), payload);
      await writeAuditLog({
        actorUid: user.uid,
        actorEmail: user.email ?? "",
        action: "siteSettings.update",
        target: "public"
      });
      setNotice("Site content saved. Public pages read these values on their next load.");
    } catch {
      setError("Save failed. Only owner/administrator/content roles may write site settings.");
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <SkeletonCard />;

  return (
    <div className="stack">
      <h2 className="mb-0" style={{ fontSize: "1.3rem" }}>Site content</h2>
      <p className="small muted mb-0">
        Homepage, About and Founder copy, contact details and social links. These values feed the public pages.
      </p>
      {notice ? <Alert tone="success">{notice}</Alert> : null}
      {error ? <Alert tone="danger">{error}</Alert> : null}
      <Card>
        <form onSubmit={save}>
          <Field label="Homepage introduction">
            <TextArea value={content.homeIntro ?? ""} onChange={(e) => setContent((c) => ({ ...c, homeIntro: e.target.value }))} maxLength={500} />
          </Field>
          <Field label="About introduction">
            <TextArea value={content.aboutIntro ?? ""} onChange={(e) => setContent((c) => ({ ...c, aboutIntro: e.target.value }))} maxLength={500} />
          </Field>
          <Field label="Founder bio">
            <TextArea value={content.founderBio ?? ""} onChange={(e) => setContent((c) => ({ ...c, founderBio: e.target.value }))} maxLength={800} />
          </Field>
          <div className="grid grid-2">
            <Field label="Contact email">
              <TextInput type="email" value={content.contactEmail ?? ""} onChange={(e) => setContent((c) => ({ ...c, contactEmail: e.target.value }))} />
            </Field>
            <Field label="Location">
              <TextInput value={content.location ?? ""} onChange={(e) => setContent((c) => ({ ...c, location: e.target.value }))} />
            </Field>
          </div>
          <Field label="Process steps" hint="One per line: Title|Description">
            <TextArea value={processSteps} onChange={(e) => setProcessSteps(e.target.value)} />
          </Field>
          <Field label="Social links" hint="One per line: Label|https://URL">
            <TextArea value={socials} onChange={(e) => setSocials(e.target.value)} />
          </Field>
          <Button type="submit" disabled={busy}>{busy ? "Saving…" : "Save site content"}</Button>
        </form>
      </Card>
    </div>
  );
}
