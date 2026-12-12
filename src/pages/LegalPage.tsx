import { useEffect, useState } from "react";
import { useSeo } from "../hooks/useSeo";
import { getPublishedLegalDocument } from "../services/database";
import type { LegalDocumentRecord } from "../types";
import { PageHeader } from "../components/PageHeader";
import { Alert, Card, SkeletonCard } from "../components/ui";

export function renderLegalBody(body: string): string {
  return body;
}

export default function LegalPage({ slug, fallbackTitle }: { slug: string; fallbackTitle: string }) {
  const [doc, setDoc] = useState<LegalDocumentRecord | null>(null);
  const [loading, setLoading] = useState(true);

  useSeo({
    title: doc?.seoTitle ?? fallbackTitle,
    description: doc?.body.slice(0, 150) ?? `${fallbackTitle} for TECH_DEV52.`,
    path: `/${slug}`
  });

  useEffect(() => {
    let active = true;
    getPublishedLegalDocument(slug)
      .then((d) => active && setDoc(d))
      .catch(() => undefined)
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [slug]);

  return (
    <>
      <PageHeader
        eyebrow="Legal"
        title={doc?.title ?? fallbackTitle}
        lede={doc ? `Version ${doc.version} · Effective ${doc.effectiveDate}` : undefined}
        breadcrumbs={[{ label: fallbackTitle }]}
      />
      <section className="section">
        <div className="container-narrow">
          {loading ? (
            <SkeletonCard />
          ) : doc ? (
            <>
              <div className="row mb-2 small muted">
                <span>Published: {doc.publicationDate}</span>
                <span>· Effective: {doc.effectiveDate}</span>
                <span>· Version: {doc.version}</span>
              </div>
              {doc.requiresLegalReview ? (
                <Alert tone="warning">
                  This document is draft text prepared for the studio and marked for legal review before it can be
                  treated as final counsel-reviewed terms.
                </Alert>
              ) : null}
              <div className="prose">
                {doc.body.split("\n\n").map((para, i) => (
                  <p key={i}>{para}</p>
                ))}
              </div>
              {doc.history && doc.history.length > 0 ? (
                <Card className="mt-3">
                  <h3>Version history</h3>
                  <ul className="small muted">
                    {doc.history.map((h, i) => (
                      <li key={i}>
                        v{h.version} — {h.date}: {h.summary}
                      </li>
                    ))}
                  </ul>
                </Card>
              ) : null}
            </>
          ) : (
            <>
              <Alert tone="warning">
                The published version of this document has not been added to the CMS yet. The studio must publish it
                from the admin panel before relying on it.
              </Alert>
              <div className="prose">
                <p>
                  {fallbackTitle} for TECH_DEV52 will be published at this address once it has been reviewed and
                  released by the studio owner. If you need a copy of the current terms before then, contact the
                  studio.
                </p>
              </div>
            </>
          )}
        </div>
      </section>
    </>
  );
}
