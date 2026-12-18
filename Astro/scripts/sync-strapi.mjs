/**
 * Writes a snapshot of the Strapi content to `src/data/cms/*.json` and downloads its media to
 * `public/cms/`, so the site can build without a running Strapi server (`npm run sync`).
 *
 * Needs STRAPI_URL (and STRAPI_API_TOKEN if the Public role cannot read the collections).
 * The queries mirror `src/lib/strapi.ts`: published entries with their media, author, components
 * and next-project relation populated (the site sorts them itself).
 */
import { mkdir, writeFile, rm } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const STRAPI_URL = (process.env.STRAPI_URL ?? '').replace(/\/+$/, '');
const TOKEN = process.env.STRAPI_API_TOKEN ?? '';
const MEDIA_DIR = path.join(root, 'public', 'cms');
const DATA_DIR = path.join(root, 'src', 'data', 'cms');

if (!STRAPI_URL) {
  console.error('Set STRAPI_URL (e.g. in .env) to the Strapi server to snapshot.');
  process.exit(1);
}

/** Same populate pairs as src/lib/strapi.ts. */
const COLLECTIONS = {
  'blog-posts': [
    ['populate[coverImage]', 'true'],
    ['populate[ogImage]', 'true'],
    ['populate[author][populate][image]', 'true'],
  ],
  projects: [
    ['populate[coverImage]', 'true'],
    ['populate[heroImage]', 'true'],
    ['populate[bannerImage]', 'true'],
    ['populate[ogImage]', 'true'],
    ['populate[gallery][populate][image]', 'true'],
    ['populate[deliverables]', 'true'],
    ['populate[metrics]', 'true'],
    ['populate[nextProject][fields][0]', 'name'],
    ['populate[nextProject][fields][1]', 'slug'],
    ['populate[nextProject][fields][2]', 'discipline'],
  ],
};

const headers = TOKEN ? { Authorization: `Bearer ${TOKEN}` } : {};

async function fetchAll(collection) {
  const entries = [];
  for (let page = 1, pageCount = 1; page <= pageCount; page++) {
    const url = new URL(`/api/${collection}`, STRAPI_URL);
    for (const [key, value] of COLLECTIONS[collection]) url.searchParams.set(key, value);
    url.searchParams.set('sort[0]', 'createdAt:asc');
    url.searchParams.set('pagination[page]', String(page));
    url.searchParams.set('pagination[pageSize]', '100');
    const response = await fetch(url, { headers });
    if (!response.ok) throw new Error(`${response.status} ${response.statusText} for ${url}`);
    const body = await response.json();
    entries.push(...body.data);
    pageCount = body.meta.pagination.pageCount;
  }
  return entries;
}

const downloaded = new Map();
async function localize(url) {
  if (downloaded.has(url)) return downloaded.get(url);
  const absolute = url.startsWith('/') ? `${STRAPI_URL}${url}` : url;
  const name = decodeURIComponent(new URL(absolute).pathname.split('/').pop());
  const response = await fetch(absolute);
  if (!response.ok) throw new Error(`Media ${response.status} for ${absolute}`);
  await writeFile(path.join(MEDIA_DIR, name), Buffer.from(await response.arrayBuffer()));
  const local = `/cms/${name}`;
  downloaded.set(url, local);
  return local;
}

const isMedia = (value) => value && typeof value === 'object' && typeof value.url === 'string' && 'mime' in value;
const STRIP = new Set(['id', 'updatedAt', 'publishedAt', 'locale']);

/**
 * Copies an entry for the snapshot: media objects keep only what the site uses (original file,
 * downloaded to public/cms), Strapi bookkeeping fields are dropped. Works on nested data too
 * (author, components, images inside rich text).
 */
async function clean(value, top = false) {
  if (Array.isArray(value)) return Promise.all(value.map((item) => clean(item)));
  if (isMedia(value)) {
    return {
      url: await localize(value.url),
      alternativeText: value.alternativeText ?? null,
      caption: value.caption ?? null,
      width: value.width ?? null,
      height: value.height ?? null,
    };
  }
  if (value && typeof value === 'object') {
    const copy = {};
    for (const [key, item] of Object.entries(value)) {
      if (STRIP.has(key) || (key === 'createdAt' && !top)) continue;
      copy[key] = await clean(item);
    }
    return copy;
  }
  return value;
}

await rm(MEDIA_DIR, { recursive: true, force: true });
await mkdir(MEDIA_DIR, { recursive: true });
await mkdir(DATA_DIR, { recursive: true });

for (const collection of Object.keys(COLLECTIONS)) {
  const entries = await fetchAll(collection);
  const snapshot = [];
  for (const entry of entries) snapshot.push(await clean(entry, true));
  await writeFile(path.join(DATA_DIR, `${collection}.json`), `${JSON.stringify(snapshot, null, 2)}\n`);
  console.log(`${collection}: ${snapshot.length} entries`);
}
console.log(`media: ${downloaded.size} files in public/cms/`);
