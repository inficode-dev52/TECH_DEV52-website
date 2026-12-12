import { useEffect, useState } from "react";
import { useSeo } from "../hooks/useSeo";
import { getPublishedAnnouncements } from "../services/database";
import type { AnnouncementRecord } from "../types";
import { PageHeader } from "../components/PageHeader";
import { Badge, Card, EmptyState, SkeletonCard } from "../components/ui";
import { formatTimestamp } from "../lib/format";

const kindTone: Record<string, "neutral" | "success" | "warning" | "danger" | "info"> = {
  announcement: "info",
  maintenance: "warning",
  incident: "danger"
};

export default function StatusPage() {
  useSeo({
    title: "Announcements & Status",
    description: "Website announcements, maintenance notices and incident history for TECH_DEV52.",
    path: "/status"
  });

  const [loading, setLoading] = useState(true);
  const [items, setItems] = useState<(AnnouncementRecord & { id: string })[]>([]);

  useEffect(() => {
    let active = true;
    getPublishedAnnouncements()
      .then((a) => active && setItems(a))
      .catch(() => undefined)
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, []);

  return (
    <>
      <PageHeader
        eyebrow="Status"
        title="Announcements, maintenance & incidents"
        lede="Only real, admin-published notices appear here. This page does not display invented uptime or availability figures."
        breadcrumbs={[{ label: "Announcements & status" }]}
      />
      <section className="section">
        <div className="container-narrow">
          {loading ? (
            <div className="stack">
              <SkeletonCard />
              <SkeletonCard />
            </div>
          ) : items.length === 0 ? (
            <EmptyState
              title="No current notices"
              body="There are no published announcements, maintenance windows or incidents right now."
            />
          ) : (
            <div className="stack">
              {items.map((item) => (
                <Card key={item.id}>
                  <div className="row-between mb-2">
                    <Badge tone={kindTone[item.kind] ?? "neutral"}>{item.kind}</Badge>
                    <span className="small muted">{formatTimestamp(item.createdAt)}</span>
                  </div>
                  <h3 style={{ marginBottom: "0.3rem" }}>{item.title}</h3>
                  <p className="muted mb-0">{item.body}</p>
                  {item.scheduledFor ? (
                    <p className="small muted mt-1 mb-0">Scheduled for: {item.scheduledFor}</p>
                  ) : null}
                </Card>
              ))}
            </div>
          )}
        </div>
      </section>
    </>
  );
}
