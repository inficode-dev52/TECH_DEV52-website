import { useEffect, useMemo, useState } from "react";
import { useSeo } from "../../hooks/useSeo";
import { getPublishedProjects } from "../../services/database";
import type { ProjectCollection, ProjectRecord } from "../../types";
import { PageHeader } from "../../components/PageHeader";
import { Button, EmptyState, SkeletonCard } from "../../components/ui";
import { SearchIcon } from "../../components/Icons";
import ProjectCard from "./ProjectCard";

const collectionMeta: Record<ProjectCollection, { title: string; lede: string; path: string; empty: string }> = {
  project: {
    title: "Projects",
    lede: "Studio projects — designed, built and shipped by TECH_DEV52.",
    path: "/projects",
    empty: "No published projects yet. They will appear here as they are released."
  },
  client: {
    title: "Client work",
    lede: "Selected client engagements. Only work the client has authorized for publication is shown.",
    path: "/client-work",
    empty: "No published client work yet. Client projects are only shown with the client's authorization."
  },
  "case-study": {
    title: "Case studies",
    lede: "Deep dives into how specific problems were analysed and solved.",
    path: "/case-studies",
    empty: "No published case studies yet."
  },
  experiment: {
    title: "Experiments",
    lede: "Experimental builds and prototypes — published to learn in public.",
    path: "/experiments",
    empty: "No published experiments yet."
  }
};

export default function CollectionPage({ collection }: { collection: ProjectCollection }) {
  const meta = collectionMeta[collection];
  useSeo({
    title: meta.title,
    description: `${meta.lede} TECH_DEV52 — LEARN. BUILD. DEPLOY.`,
    path: meta.path
  });

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [projects, setProjects] = useState<(ProjectRecord & { id: string })[]>([]);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("all");

  useEffect(() => {
    let active = true;
    setLoading(true);
    getPublishedProjects(collection)
      .then((p) => active && setProjects(p))
      .catch(() => active && setError(true))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [collection]);

  const categories = useMemo(
    () => ["all", ...Array.from(new Set(projects.map((p) => p.category).filter(Boolean)))],
    [projects]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return projects.filter((p) => {
      const matchesCategory = category === "all" || p.category === category;
      const matchesSearch =
        q.length === 0 ||
        p.title.toLowerCase().includes(q) ||
        p.shortDescription.toLowerCase().includes(q) ||
        (p.techStack ?? []).some((t) => t.toLowerCase().includes(q));
      return matchesCategory && matchesSearch;
    });
  }, [projects, search, category]);

  return (
    <>
      <PageHeader eyebrow="Portfolio" title={meta.title} lede={meta.lede} breadcrumbs={[{ label: meta.title }]} />
      <section className="section">
        <div className="container">
          <div className="row mb-2">
            <div className="search-bar" style={{ flex: 1, minWidth: 220 }}>
              <SearchIcon width={16} height={16} />
              <input
                type="search"
                placeholder="Search…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                aria-label={`Search ${meta.title.toLowerCase()}`}
              />
            </div>
          </div>
          {categories.length > 1 ? (
            <div className="row mb-2" role="group" aria-label="Filter by category">
              {categories.map((c) => (
                <button
                  key={c}
                  className={`btn btn-sm ${category === c ? "btn-primary" : "btn-secondary"}`}
                  onClick={() => setCategory(c)}
                >
                  {c === "all" ? "All" : c}
                </button>
              ))}
            </div>
          ) : null}
          {loading ? (
            <div className="grid grid-3">
              <SkeletonCard />
              <SkeletonCard />
              <SkeletonCard />
            </div>
          ) : error ? (
            <EmptyState
              title="Could not load projects"
              body="Something went wrong while fetching the list. Please try again shortly."
              action={
                <Button variant="secondary" onClick={() => window.location.reload()}>
                  Try again
                </Button>
              }
            />
          ) : filtered.length === 0 ? (
            <EmptyState title={search || category !== "all" ? "No matching results" : "Nothing published yet"} body={search || category !== "all" ? "Try different search terms or filters." : meta.empty} />
          ) : (
            <div className="grid grid-3">
              {filtered.map((p) => (
                <ProjectCard key={p.id} project={p} />
              ))}
            </div>
          )}
        </div>
      </section>
    </>
  );
}
