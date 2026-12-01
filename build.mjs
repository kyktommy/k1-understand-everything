#!/usr/bin/env node
// Assemble dist/: an index page listing every project in projects/,
// plus dist/<slug>/ = static Understand-Anything viewer + that project's data.
import fs from "node:fs";
import path from "node:path";

const ROOT = path.dirname(new URL(import.meta.url).pathname);
const PROJECTS = path.join(ROOT, "projects");
const VIEWER = path.join(ROOT, "viewer");
const DIST = path.join(ROOT, "dist");
const DATA_FILES = [
  "knowledge-graph.json",
  "domain-graph.json",
  "meta.json",
  "config.json",
  "code-lessons.json",
  "diff-overlay.json",
];

const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const readJson = (f) => (fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, "utf8")) : null);

fs.rmSync(DIST, { recursive: true, force: true });
fs.mkdirSync(DIST, { recursive: true });

const projects = [];
for (const slug of fs.readdirSync(PROJECTS).sort()) {
  const dir = path.join(PROJECTS, slug);
  const graph = readJson(path.join(dir, "knowledge-graph.json"));
  if (!graph) continue;
  const meta = readJson(path.join(dir, "meta.json")) ?? {};
  const out = path.join(DIST, slug);
  fs.cpSync(VIEWER, out, { recursive: true });
  for (const f of DATA_FILES) {
    const src = path.join(dir, f);
    if (fs.existsSync(src)) fs.copyFileSync(src, path.join(out, f));
  }
  const p = graph.project ?? {};
  projects.push({
    slug,
    name: p.name || slug,
    description: (p.description || "").replace(/\s*Note: this project has over.*$/s, ""),
    tags: [...(p.languages ?? []), ...(p.frameworks ?? [])],
    files: meta.analyzedFiles,
    nodes: graph.nodes?.length ?? 0,
    edges: graph.edges?.length ?? 0,
    tour: graph.tour?.length ?? 0,
    date: (meta.lastAnalyzedAt || p.analyzedAt || "").slice(0, 10),
    commit: (meta.gitCommitHash || p.gitCommitHash || "").slice(0, 7),
  });
}

const fmt = (n) => (n ?? 0).toLocaleString("en-US");
const cards = projects
  .map(
    (p) => `
    <a class="card" href="./${encodeURIComponent(p.slug)}/">
      <div class="head"><h2>${esc(p.name)}</h2><span class="arrow" aria-hidden="true">→</span></div>
      <p class="desc">${esc(p.description)}</p>
      <div class="tags">${p.tags.map((t) => `<span>${esc(t)}</span>`).join("")}</div>
      <dl class="stats">
        <div><dt>Files</dt><dd>${fmt(p.files)}</dd></div>
        <div><dt>Nodes</dt><dd>${fmt(p.nodes)}</dd></div>
        <div><dt>Edges</dt><dd>${fmt(p.edges)}</dd></div>
        <div><dt>Tour</dt><dd>${fmt(p.tour)}</dd></div>
      </dl>
      <div class="foot">${esc(p.slug)} · ${esc(p.date)}${p.commit ? ` · <code>${esc(p.commit)}</code>` : ""}</div>
    </a>`,
  )
  .join("");

const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Understand Everything</title>
<meta name="description" content="Interactive knowledge graphs for codebases.">
<style>
:root{--bg:#fafaf9;--fg:#1c1917;--muted:#78716c;--card:#fff;--line:#e7e5e4;--chip:#f5f5f4;--accent:#c2410c}
@media (prefers-color-scheme:dark){:root{--bg:#0c0a09;--fg:#f5f5f4;--muted:#a8a29e;--card:#1c1917;--line:#292524;--chip:#292524;--accent:#fb923c}}
*{box-sizing:border-box;margin:0}
body{background:var(--bg);color:var(--fg);font:15px/1.55 ui-sans-serif,system-ui,-apple-system,"Segoe UI",sans-serif;-webkit-font-smoothing:antialiased}
main{max-width:1080px;margin:0 auto;padding:64px 16px 80px}
header{margin-bottom:40px}
h1{font-size:clamp(28px,5vw,40px);letter-spacing:-.02em;font-weight:650}
header p{color:var(--muted);margin-top:8px;max-width:60ch}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,320px),1fr));gap:16px}
.card{display:flex;flex-direction:column;gap:14px;padding:22px;background:var(--card);border:1px solid var(--line);border-radius:14px;color:inherit;text-decoration:none;transition:border-color .15s,transform .15s}
.card:hover{border-color:var(--accent);transform:translateY(-2px)}
.head{display:flex;justify-content:space-between;align-items:baseline;gap:12px}
h2{font-size:18px;font-weight:600;letter-spacing:-.01em}
.arrow{color:var(--accent);transition:transform .15s}.card:hover .arrow{transform:translateX(3px)}
.desc{color:var(--muted);font-size:14px;display:-webkit-box;-webkit-line-clamp:4;-webkit-box-orient:vertical;overflow:hidden}
.tags{display:flex;flex-wrap:wrap;gap:6px}.tags span{font-size:12px;padding:2px 9px;border-radius:99px;background:var(--chip)}
.stats{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;padding-top:14px;border-top:1px solid var(--line)}
dt{font-size:11px;text-transform:uppercase;letter-spacing:.06em;color:var(--muted)}dd{font-size:16px;font-weight:600;font-variant-numeric:tabular-nums}
.foot{font-size:12px;color:var(--muted);margin-top:auto}code{font:12px ui-monospace,SFMono-Regular,Menlo,monospace}
.empty{color:var(--muted)}
</style>
</head>
<body>
<main>
<header>
<h1>Understand Everything</h1>
<p>${projects.length} codebase${projects.length === 1 ? "" : "s"} mapped as interactive knowledge graphs. Pick one to explore its architecture, layers and guided tour.</p>
</header>
<section class="grid">${cards || '<p class="empty">No projects yet. Add one under projects/&lt;name&gt;/.</p>'}</section>
</main>
</body>
</html>
`;
fs.writeFileSync(path.join(DIST, "index.html"), html);
console.log(`Built ${projects.length} project(s): ${projects.map((p) => p.slug).join(", ")}`);
