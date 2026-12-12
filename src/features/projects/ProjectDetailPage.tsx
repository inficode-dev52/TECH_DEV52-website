import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useSeo } from "../../hooks/useSeo";
import { getPublishedBySlug } from "../../services/database";
import type { ProjectRecord } from "../../types";
import { Breadcrumbs } from "../../components/Layout";
import { Alert, Card, ErrorState, SkeletonCard } from "../../components/ui";
import { ExternalLinkIcon } from "../../components/Icons";

export default function ProjectDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const [project, setProject] = useState<(ProjectRecord & { id: string }) | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useSeo({
    title: project?.seoTitle ?? project?.title ?? "Project",
    description: project?.seoDescription ?? project?.shortDescription ?? "Project by TECH_DEV52.",
    path: `/projects/${slug ?? ""}`,
    type: "article"
  });

  useEffect(() => {
    let active = true;
    if (!slug) return;
    setLoading(true);
    setError(false);
    getPublishedBySlug<ProjectRecord>("projects", slug)
      .then((p) => active && setProject(p))
      .catch(() => active && setError(true))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [slug]);

  if (loading) {
    return (
      <div className="container section-tight">
        <SkeletonCard />
      </div>
    );
  }
  if (error) {
    return (
      <div className="container section-tight">
        <ErrorState title="Could not load project" body="Something went wrong while fetching this project." retry={() => window.location.reload()} />
      </div>
    );
  }
  if (!project) {
    return (
      <div className="container section-tight">
        <ErrorState
          title="Project not found"
          body="This project does not exist or is not published. It may be a draft that has not been released yet."
        />
        <p className="mt-2">
          <Link to="/projects" className="btn btn-secondary btn-sm">Back to all projects</Link>
        </p>
      </div>
    );
  }

  return (
    <>
      <Breadcrumbs items={[{ label: "Projects", to: "/projects" }, { label: project.title }]} />
      <section className="section-tight">
        <div className="container">
          <span className="eyebrow">{project.category}</span>
          <h1>{project.title}</h1>
          <p className="lede">{project.shortDescription}</p>
          <div className="row mt-2">
            {project.liveUrl ? (
              <a className="btn btn-primary btn-sm" href={project.liveUrl} target="_blank" rel="noopener noreferrer nofollow">
                Visit live site <ExternalLinkIcon width={15} height={15} />
              </a>
            ) : null}
            {project.sourceUrl ? (
              <a className="btn btn-secondary btn-sm" href={project.sourceUrl} target="_blank" rel="noopener noreferrer nofollow">
                Source code <ExternalLinkIcon width={15} height={15} />
              </a>
            ) : null}
            {project.demoVideoUrl ? (
              <a className="btn btn-secondary btn-sm" href={project.demoVideoUrl} target="_blank" rel="noopener noreferrer nofollow">
                Demo video <ExternalLinkIcon width={15} height={15} />
              </a>
            ) : null}
          </div>
        </div>
      </section>
      <section className="section-tight">
        <div className="container grid grid-3">
          <div className="prose" style={{ gridColumn: "span 2" }}>
            {project.overview ? <h2>Overview</h2> : null}
            {project.overview ? <p>{project.overview}</p> : null}
            {project.problem ? <h2>The problem</h2> : null}
            {project.problem ? <p>{project.problem}</p> : null}
            {project.solution ? <h2>The solution</h2> : null}
            {project.solution ? <p>{project.solution}</p> : null}
            <h2>Description</h2>
            {project.description.split("\n\n").map((para, i) => (
              <p key={i}>{para}</p>
            ))}
            {project.features && project.features.length > 0 ? (
              <>
                <h2>Features</h2>
                <ul>
                  {project.features.map((f, i) => (
                    <li key={i}>{f}</li>
                  ))}
                </ul>
              </>
            ) : null}
            {project.galleryUrls && project.galleryUrls.length > 0 ? (
              <>
                <h2>Gallery</h2>
                <div className="grid grid-2">
                  {project.galleryUrls.map((url, i) => (
                    <img key={i} src={url} alt={`${project.title} screenshot ${i + 1}`} loading="lazy" style={{ borderRadius: "var(--radius)", border: "1px solid var(--line)" }} />
                  ))}
                </div>
              </>
            ) : null}
          </div>
          <div className="stack">
            <Card>
              <h3 className="mt-0">Details</h3>
              <ul className="small muted" style={{ paddingLeft: "1.1rem" }}>
                <li>Category: {project.category}</li>
                {project.completedAt ? <li>Completed: {project.completedAt}</li> : null}
                {project.clientName ? <li>Client: {project.clientName}</li> : null}
              </ul>
              {project.techStack && project.techStack.length > 0 ? (
                <>
                  <h3>Technology</h3>
                  <ul className="tech-list">
                    {project.techStack.map((t) => (
                      <li key={t}>{t}</li>
                    ))}
                  </ul>
                </>
              ) : null}
            </Card>
            <Card>
              <h3 className="mt-0">Build something similar?</h3>
              <p className="muted small mb-2">Enquiries go directly to the studio founder.</p>
              <Link to="/contact" className="btn btn-primary btn-sm w-full">Contact TECH_DEV52</Link>
            </Card>
            {!project.liveUrl && !project.sourceUrl ? (
              <Alert tone="info">Links for this project have not been published.</Alert>
            ) : null}
          </div>
        </div>
      </section>
    </>
  );
}
