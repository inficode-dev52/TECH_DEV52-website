import { useEffect } from "react";
import { SITE_NAME, SITE_URL } from "../lib/config";

export interface SeoInput {
  title: string;
  description: string;
  path: string;
  type?: string;
  noIndex?: boolean;
  structuredData?: object;
}

function upsertMeta(selector: string, attrName: string, attrValue: string, content: string): void {
  let element = document.head.querySelector<HTMLMetaElement>(selector);
  if (!element) {
    element = document.createElement("meta");
    element.setAttribute(attrName, attrValue);
    document.head.appendChild(element);
  }
  element.setAttribute("content", content);
}

export function useSeo({ title, description, path, type = "website", noIndex = false, structuredData }: SeoInput): void {
  useEffect(() => {
    const fullTitle = title === SITE_NAME ? `${SITE_NAME} — LEARN. BUILD. DEPLOY.` : `${title} | ${SITE_NAME}`;
    document.title = fullTitle;

    const canonical = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    const url = `${SITE_URL}${path}`;
    if (canonical) {
      canonical.href = url;
    } else {
      const link = document.createElement("link");
      link.rel = "canonical";
      link.href = url;
      document.head.appendChild(link);
    }

    upsertMeta('meta[name="description"]', "name", "description", description);
    upsertMeta('meta[property="og:title"]', "property", "og:title", fullTitle);
    upsertMeta('meta[property="og:description"]', "property", "og:description", description);
    upsertMeta('meta[property="og:type"]', "property", "og:type", type);
    upsertMeta('meta[property="og:url"]', "property", "og:url", url);
    upsertMeta('meta[name="twitter:card"]', "name", "twitter:card", "summary_large_image");
    upsertMeta('meta[name="twitter:title"]', "name", "twitter:title", fullTitle);
    upsertMeta('meta[name="twitter:description"]', "name", "twitter:description", description);

    upsertMeta('meta[name="robots"]', "name", "robots", noIndex ? "noindex, nofollow" : "index, follow");

    const scriptId = "td52-structured-data";
    document.getElementById(scriptId)?.remove();
    if (structuredData) {
      const script = document.createElement("script");
      script.id = scriptId;
      script.type = "application/ld+json";
      script.textContent = JSON.stringify(structuredData);
      document.head.appendChild(script);
    }
  }, [title, description, path, type, noIndex, structuredData]);
}
