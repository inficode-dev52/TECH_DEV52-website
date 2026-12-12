import { mkdirSync, readFileSync, writeFileSync } from "node:fs";

const SITE_URL = (process.env.VITE_SITE_URL ?? "https://techdev52.com").replace(/\/$/, "");

const staticRoutes = [
  { path: "/", priority: "1.0", changefreq: "weekly" },
  { path: "/about", priority: "0.8", changefreq: "monthly" },
  { path: "/founder", priority: "0.8", changefreq: "monthly" },
  { path: "/projects", priority: "0.9", changefreq: "weekly" },
  { path: "/client-work", priority: "0.8", changefreq: "monthly" },
  { path: "/services", priority: "0.9", changefreq: "monthly" },
  { path: "/case-studies", priority: "0.8", changefreq: "weekly" },
  { path: "/experiments", priority: "0.7", changefreq: "weekly" },
  { path: "/journal", priority: "0.8", changefreq: "weekly" },
  { path: "/contact", priority: "0.7", changefreq: "yearly" },
  { path: "/faq", priority: "0.6", changefreq: "monthly" },
  { path: "/help", priority: "0.5", changefreq: "monthly" },
  { path: "/support", priority: "0.5", changefreq: "yearly" },
  { path: "/status", priority: "0.5", changefreq: "daily" },
  { path: "/security", priority: "0.5", changefreq: "monthly" },
  { path: "/login", priority: "0.3", changefreq: "yearly" },
  { path: "/signup", priority: "0.3", changefreq: "yearly" },
  { path: "/forgot-password", priority: "0.2", changefreq: "yearly" },
  { path: "/privacy", priority: "0.4", changefreq: "yearly" },
  { path: "/terms", priority: "0.4", changefreq: "yearly" },
  { path: "/cookies", priority: "0.4", changefreq: "yearly" },
  { path: "/disclaimer", priority: "0.4", changefreq: "yearly" },
  { path: "/accessibility", priority: "0.4", changefreq: "yearly" }
];

function escapeXml(value) {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function urlEntry(path, priority, changefreq, lastmod) {
  return [
    "  <url>",
    `    <loc>${escapeXml(`${SITE_URL}${path}`)}</loc>`,
    lastmod ? `    <lastmod>${lastmod}</lastmod>` : null,
    `    <changefreq>${changefreq}</changefreq>`,
    `    <priority>${priority}</priority>`,
    "  </url>"
  ]
    .filter(Boolean)
    .join("\n");
}

const entries = staticRoutes.map((r) => urlEntry(r.path, r.priority, r.changefreq));

const contentFiles = [
  { file: "dist/projects.json", basePath: "/projects/" },
  { file: "dist/articles.json", basePath: "/journal/" }
];

for (const { file, basePath } of contentFiles) {
  try {
    const slugs = JSON.parse(readFileSync(file, "utf8"));
    for (const slug of slugs) entries.push(urlEntry(`${basePath}${slug}`, "0.7", "monthly"));
  } catch {
    // Optional content manifests are produced by the CMS export step; skip when absent.
  }
}

const today = new Date().toISOString().slice(0, 10);
const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${entries.join("\n")}\n</urlset>\n`;

mkdirSync("dist", { recursive: true });
writeFileSync("dist/sitemap.xml", xml);
console.log(`sitemap.xml generated with ${entries.length} URLs (generated ${today})`);
