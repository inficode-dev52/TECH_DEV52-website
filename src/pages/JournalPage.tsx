import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useSeo } from "../hooks/useSeo";
import { getPublishedArticles } from "../services/database";
import type { ArticleRecord } from "../types";
import { PageHeader } from "../components/PageHeader";
import { EmptyState, SkeletonCard } from "../components/ui";
import { SearchIcon } from "../components/Icons";
import { formatDate } from "../lib/format";

export default function JournalPage() {
  useSeo({
    title: "Journal",
    description: "Articles, notes and updates from TECH_DEV52 — on building software, the studio's process and lessons learned.",
    path: "/journal"
  });

  const [loading, setLoading] = useState(true);
  const [articles, setArticles] = useState<(ArticleRecord & { id: string })[]>([]);
  const [search, setSearch] = useState("");

  useEffect(() => {
    let active = true;
    getPublishedArticles()
      .then((a) => active && setArticles(a))
      .catch(() => undefined)
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return articles;
    return articles.filter(
      (a) => a.title.toLowerCase().includes(q) || a.excerpt.toLowerCase().includes(q) || (a.tags ?? []).some((t) => t.toLowerCase().includes(q))
    );
  }, [articles, search]);

  return (
    <>
      <PageHeader
        eyebrow="Journal"
        title="Articles & updates"
        lede="Notes on building software, running the studio, and things learned along the way."
        breadcrumbs={[{ label: "Journal" }]}
      />
      <section className="section">
        <div className="container-narrow">
          <div className="search-bar mb-2">
            <SearchIcon width={16} height={16} />
            <input
              type="search"
              placeholder="Search articles…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              aria-label="Search articles"
            />
          </div>
          {loading ? (
            <div className="stack">
              <SkeletonCard />
              <SkeletonCard />
            </div>
          ) : filtered.length === 0 ? (
            <EmptyState
              title={search ? "No matching articles" : "No articles published yet"}
              body={search ? "Try a different search term." : "Published articles will appear here."}
            />
          ) : (
            <div className="stack">
              {filtered.map((article) => (
                <Link key={article.id} to={`/journal/${article.slug}`} className="card card-hover" style={{ color: "inherit" }}>
                  <span className="small muted">{formatDate(article.publishedAt)}</span>
                  <h3 style={{ marginBottom: "0.3rem" }}>{article.title}</h3>
                  <p className="muted mb-0">{article.excerpt}</p>
                  {article.tags && article.tags.length > 0 ? (
                    <ul className="tech-list mt-1">
                      {article.tags.map((t) => (
                        <li key={t}>{t}</li>
                      ))}
                    </ul>
                  ) : null}
                </Link>
              ))}
            </div>
          )}
        </div>
      </section>
    </>
  );
}
