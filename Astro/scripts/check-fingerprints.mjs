#!/usr/bin/env node
// Checks a built Astro site (dist folder) for Wappalyzer fingerprints.
// Fails if any page still looks like Webflow or does not look like Astro.
// Usage: node check-fingerprints.mjs <dist-folder>
// Patterns follow the open Wappalyzer fingerprints (enthec/webappanalyzer).

import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, extname } from 'node:path';

const dist = process.argv[2] || 'dist';

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    const s = statSync(p);
    if (s.isDirectory()) walk(p, out);
    else out.push(p);
  }
  return out;
}

let files;
try {
  files = walk(dist);
} catch {
  console.error(`Folder not found: ${dist}. Run the build first.`);
  process.exit(2);
}

const html = files.filter((f) => extname(f) === '.html');
const js = files.filter((f) => ['.js', '.mjs'].includes(extname(f)));

if (!html.length) {
  console.error(`No .html files in ${dist}.`);
  process.exit(2);
}

const metaGenerator = (doc) =>
  [...doc.matchAll(/<meta\b[^>]*>/gi)]
    .map((m) => m[0])
    .filter((t) => /name\s*=\s*["']?generator/i.test(t))
    .map((t) => (t.match(/content\s*=\s*["']([^"']*)["']/i) || [])[1] || '');

const webflowChecks = [
  ['html[data-wf-site]', (d) => /<html\b[^>]*\bdata-wf-site\b/i.test(d)],
  ['meta generator Webflow', (d) => metaGenerator(d).some((c) => /webflow/i.test(c))],
  ['webflow.js script', (d) => /<script\b[^>]*src\s*=\s*["'][^"']*webflow[^"']*\.js/i.test(d)],
  ['__WEBFLOW_CURRENCY_SETTINGS', (d) => /__WEBFLOW_CURRENCY_SETTINGS/.test(d)],
  ['"Created in Webflow" comment', (d) => /<!--[^>]*created in webflow/i.test(d)],
];

const astroGen = /^Astro(?:\sv([\d.]+))?$/;
const astroCss = /\/_astro\/(?:[\W\w]+)(?:-|\.)[\d\w]+\.css/;

let failed = 0;
const notes = [];

for (const f of html) {
  const doc = readFileSync(f, 'utf8');
  const rel = relative(dist, f);
  const problems = [];

  for (const [label, test] of webflowChecks) if (test(doc)) problems.push(`Webflow signal: ${label}`);

  const gens = metaGenerator(doc);
  if (!gens.some((c) => astroGen.test(c))) problems.push('missing <meta name="generator" content="Astro vX.Y.Z">');

  const cssLinks = [...doc.matchAll(/<link\b[^>]*href\s*=\s*["']([^"']+)["'][^>]*>/gi)].map((m) => m[1]);
  if (!cssLinks.some((h) => astroCss.test(h))) problems.push('missing external /_astro/*.css link');

  if (problems.length) {
    failed++;
    console.log(`FAIL  ${rel}`);
    for (const p of problems) console.log(`      - ${p}`);
  } else {
    console.log(`ok    ${rel}`);
  }
}

// A JS file that still sets window.Webflow (route B keeps webflow.js and hides it after load).
for (const f of js) {
  const src = readFileSync(f, 'utf8');
  if (/window\.Webflow\s*=|Webflow\._\s*=|__WEBFLOW_CURRENCY_SETTINGS/.test(src)) {
    notes.push(relative(dist, f));
  }
}

console.log(`\n${html.length - failed}/${html.length} pages passed.`);
if (notes.length) {
  console.log('\nNote: these scripts define the Webflow global. That is fine only if the page hides it after load');
  console.log('(route B). Check in the browser console: typeof window.Webflow === "undefined".');
  for (const n of notes) console.log(`      - ${n}`);
}
process.exit(failed ? 1 : 0);
