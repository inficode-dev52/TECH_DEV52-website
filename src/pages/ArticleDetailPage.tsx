import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useSeo } from "../hooks/useSeo";
import { getPublishedBySlug, getPublishedArticles } from "../services/database";
import type { ArticleRecord } from "../types";
import { Breadcrumbs } from "../components/Layout";
import { ErrorState, SkeletonCard } from "../components/ui";
import { formatDate } from "../lib/format";

export default function ArticleDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const [article, setArticle] = useState<(ArticleRecord & { id: string }) | null>(null);
  const [related, setRelated] = useState<(ArticleRecord & { id: string })[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useSeo({
    title: article?.seoTitle ?? article?.title ?? "Article",
    description: article?.seoDescription ?? article?.excerpt ?? "Article from TECH_DEV52.",
    path: `/journal/${slug ?? ""}`,
    type: "article"
  });

  useEffect(() => {
    let active = true;
    if (!slug) return;
    setLoading(true);
    setError(false);
    getPublishedBySlug<ArticleRecord>("articles", slug)
      .then((a) => {
        if (!active) return;
        setArticle(a);
        if (a) getPublishedArticles().then((all) => active && setRelated(all.filter((x) => x.slug !== slug).slice(0, 3))).catch(() => undefined);
      })
      .catch(() => active && setError(true))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [slug]);

  return (
    <>
      <Breadcrumbs items={[{ label: "Journal", to: "/journal" }, { label: article?.title ?? "Article" }]} />
      <section className="section-tight">
        <div className="container-narrow">
          {loading ? (
            <SkeletonCard />
          ) : error ? (
            <ErrorState title="Could not load article" body="Something went wrong while fetching this article." retry={() => window.location.reload()} />
          ) : !article ? (
            <ErrorState title="Article not found" body="This article does not exist or is not published." />
          ) : (
            <article>
              <span className="eyebrow">{formatDate(article.publishedAt)}</span>
              <h1>{article.title}</h1>
              <p className="lede">{article.excerpt}</p>
              <div className="prose mt-3">
                {article.body.split("\n\n").map((para, i) => (
                  <p key={i}>{para}</p>
                ))}
              </div>
            </article>
          )}
        </div>
      </section>
      {related.length > 0 ? (
        <section className="section-tight">
          <div className="container-narrow">
            <h2 className="mt-3">More from the journal</h2>
            <div className="stack">
              {related.map((a) => (
                <Link key={a.id} to={`/journal/${a.slug}`} className="card card-hover" style={{ color: "inherit" }}>
                  <strong>{a.title}</strong>
                  <p className="muted mb-0 small">{a.excerpt}</p>
                </Link>
              ))}
            </div>
          </div>
        </section>
      ) : null}
    </>
  );
}
