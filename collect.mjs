#!/usr/bin/env node
// Copy publishable Understand-Anything output from projects/<slug>/ (local, git-ignored)
// into results/<slug>/ (committed). Existing results without a local project are kept.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { DATA_FILES } from "./data-files.mjs";

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const PROJECTS = path.join(ROOT, "projects");
const RESULTS = path.join(ROOT, "results");

if (!fs.existsSync(PROJECTS)) {
  console.error("No projects/ directory; nothing to collect.");
  process.exit(1);
}

for (const slug of fs.readdirSync(PROJECTS).sort()) {
  const base = path.join(PROJECTS, slug);
  // Graph data lives at the project root (curated) or in .ua/ (raw output).
  const dir = [base, path.join(base, ".ua")].find((d) => fs.existsSync(path.join(d, "knowledge-graph.json")));
  if (!dir) continue;
  const out = path.join(RESULTS, slug);
  fs.mkdirSync(out, { recursive: true });
  for (const f of DATA_FILES) {
    const src = path.join(dir, f);
    const dest = path.join(out, f);
    if (fs.existsSync(src)) fs.copyFileSync(src, dest);
    else fs.rmSync(dest, { force: true });
  }
  console.log(`collected ${slug}`);
}
