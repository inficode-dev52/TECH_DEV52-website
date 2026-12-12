import { Link } from "react-router-dom";
import type { ProjectRecord } from "../../types";
import { CodeIcon } from "../../components/Icons";

export default function ProjectCard({ project }: { project: ProjectRecord & { id: string } }) {
  return (
    <Link to={`/projects/${project.slug}`} className="card card-hover project-card" style={{ color: "inherit" }}>
      <div className="project-thumb">
        {project.thumbnailUrl ? (
          <img src={project.thumbnailUrl} alt={`${project.title} thumbnail`} loading="lazy" />
        ) : (
          <CodeIcon width={44} height={44} />
        )}
      </div>
      <h3>{project.title}</h3>
      <p className="project-desc">{project.shortDescription}</p>
      {project.techStack && project.techStack.length > 0 ? (
        <ul className="tech-list">
          {project.techStack.slice(0, 5).map((t) => (
            <li key={t}>{t}</li>
          ))}
        </ul>
      ) : null}
    </Link>
  );
}
