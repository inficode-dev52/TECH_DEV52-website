import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useSeo } from "../hooks/useSeo";
import { getPublishedFaqs } from "../services/database";
import type { FaqRecord } from "../types";
import { PageHeader } from "../components/PageHeader";
import { Card, EmptyState, SkeletonCard } from "../components/ui";
import { SearchIcon } from "../components/Icons";

export default function FaqPage() {
  useSeo({
    title: "FAQ",
    description: "Frequently asked questions about TECH_DEV52 — accounts, projects, privacy, support and services.",
    path: "/faq"
  });

  const [loading, setLoading] = useState(true);
  const [faqs, setFaqs] = useState<(FaqRecord & { id: string })[]>([]);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("all");

  useEffect(() => {
    let active = true;
    getPublishedFaqs()
      .then((f) => active && setFaqs(f))
      .catch(() => undefined)
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, []);

  const categories = useMemo(() => ["all", ...Array.from(new Set(faqs.map((f) => f.category)))], [faqs]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return faqs.filter((f) => {
      const matchesCategory = category === "all" || f.category === category;
      const matchesSearch =
        q.length === 0 || f.question.toLowerCase().includes(q) || f.answer.toLowerCase().includes(q);
      return matchesCategory && matchesSearch;
    });
  }, [faqs, search, category]);

  return (
    <>
      <PageHeader
        eyebrow="FAQ"
        title="Frequently asked questions"
        lede="Answers about accounts, projects, privacy and working with the studio."
        breadcrumbs={[{ label: "FAQ" }]}
      />
      <section className="section">
        <div className="container-narrow">
          <div className="row mb-2">
            <div className="search-bar w-full">
              <SearchIcon width={16} height={16} />
              <input
                type="search"
                placeholder="Search questions…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                aria-label="Search FAQs"
              />
            </div>
          </div>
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
          {loading ? (
            <div className="stack">
              <SkeletonCard />
              <SkeletonCard />
            </div>
          ) : filtered.length === 0 ? (
            <EmptyState title="No matching questions" body="Try a different search term or category, or contact support." />
          ) : (
            <div className="stack">
              {filtered.map((faq) => (
                <Card key={faq.id}>
                  <span className="badge badge-info mb-2">{faq.category}</span>
                  <h3 style={{ marginBottom: "0.4rem" }}>{faq.question}</h3>
                  <p className="muted mb-0">{faq.answer}</p>
                </Card>
              ))}
            </div>
          )}
          <p className="mt-3 muted small">
            Still stuck? Visit the <Link to="/help">Help centre</Link> or <Link to="/support">contact admin</Link>.
          </p>
        </div>
      </section>
    </>
  );
}
