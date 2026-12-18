/**
 * Seeds Strapi with the theme's demo content from `seed/`: 1 author, 7 blog posts, 7 projects.
 *
 * - Images are uploaded with the Upload API (the Strapi MCP server has no file-upload tool).
 * - Entries are created, linked and published through the Strapi MCP server (POST /mcp), with
 *   the per-collection tools `list_<type>`, `create_<type>`, `update_<type>` and `publish_<type>`.
 *
 * Order: authors → blog posts (linked to their author) → projects, then a second pass links each
 * project to its "next project" (the relation needs both entries to exist).
 *
 * Safe to run again: images already in the Media Library and entries whose slug/name already
 * exists are reused, not duplicated.
 *
 * Usage (Strapi must be running):
 *   STRAPI_ADMIN_TOKEN=<admin token> npm run seed
 * Create the token in the admin panel: Settings → Admin tokens → Create new admin token.
 * Optional: STRAPI_URL (defaults to http://localhost:<PORT from .env, else 1337>).
 */
import { readFile } from 'node:fs/promises';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const seedDir = path.join(root, 'seed');

// Local-only fallback written when the first admin was created on this machine (gitignored).
const localCredentials = path.join(root, '.admin-credentials.local.json');
const TOKEN =
  process.env.STRAPI_ADMIN_TOKEN ||
  (existsSync(localCredentials) ? JSON.parse(readFileSync(localCredentials, 'utf8')).adminToken : '');
const BASE = (process.env.STRAPI_URL || `http://localhost:${process.env.PORT || 1337}`).replace(/\/+$/, '');

if (!TOKEN) {
  console.error('Missing STRAPI_ADMIN_TOKEN. Create one in Settings → Admin tokens, then run:\n  STRAPI_ADMIN_TOKEN=... npm run seed');
  process.exit(1);
}

const MIME = { '.webp': 'image/webp', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg' };

/* ------------------------------------------------------------------ MCP client */

let rpcId = 0;
async function mcp(method, params) {
  const response = await fetch(`${BASE}/mcp`, {
    method: 'POST',
    headers: {
      authorization: `Bearer ${TOKEN}`,
      'content-type': 'application/json',
      accept: 'application/json, text/event-stream',
    },
    body: JSON.stringify({ jsonrpc: '2.0', id: ++rpcId, method, params }),
  });
  const text = await response.text();
  if (!response.ok) throw new Error(`MCP ${method} → HTTP ${response.status}: ${text.slice(0, 300)}`);
  // Streamable HTTP: the reply is either plain JSON or an SSE stream of `data:` lines.
  const payload = text.trimStart().startsWith('{')
    ? text
    : text.split('\n').filter((l) => l.startsWith('data:')).map((l) => l.slice(5)).pop();
  const message = JSON.parse(payload);
  if (message.error) throw new Error(`MCP ${method}: ${message.error.message}`);
  return message.result;
}

async function tool(name, args) {
  const result = await mcp('tools/call', { name, arguments: args });
  const text = result.content?.map((c) => c.text ?? '').join('') ?? '';
  if (result.isError) throw new Error(`${name}: ${text.slice(0, 600)}`);
  if (result.structuredContent) return result.structuredContent;
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

const rows = (result) => result?.results ?? result?.data ?? [];
const docId = (result) => result?.documentId ?? result?.data?.documentId ?? result?.document?.documentId;

/* ------------------------------------------------------------------ media */

const media = new Map(); // file name -> uploaded file object

async function loadExistingMedia() {
  for (let page = 1; ; page++) {
    const result = await tool('media_list_assets', { page, pageSize: 100 });
    const assets = rows(result);
    for (const asset of assets) media.set(asset.name, asset);
    const pageCount = result.pagination?.pageCount ?? result.meta?.pagination?.pageCount ?? 1;
    if (page >= pageCount || !assets.length) break;
  }
}

/** Uploads a seed image once and returns its Media Library file object. */
async function upload(file, alternativeText = '', caption = '') {
  if (!file) return null;
  if (media.has(file)) return media.get(file);
  const bytes = await readFile(path.join(seedDir, 'images', file));
  const form = new FormData();
  form.append('files', new Blob([bytes], { type: MIME[path.extname(file).toLowerCase()] ?? 'application/octet-stream' }), file);
  form.append('fileInfo', JSON.stringify({ name: file, alternativeText, caption }));
  const response = await fetch(`${BASE}/upload`, { method: 'POST', headers: { authorization: `Bearer ${TOKEN}` }, body: form });
  const body = await response.json();
  if (!response.ok) throw new Error(`Upload ${file} → HTTP ${response.status}: ${JSON.stringify(body).slice(0, 300)}`);
  const asset = Array.isArray(body) ? body[0] : (body.data?.[0] ?? body);
  media.set(file, asset);
  console.log(`  uploaded ${file}`);
  return asset;
}

const mediaId = async (file, alt, caption) => (await upload(file, alt, caption))?.id ?? null;

/** Rich text: image blocks reference their file by name in the seed; Strapi wants the file object. */
async function resolveBlocks(nodes) {
  const out = [];
  for (const node of nodes ?? []) {
    if (node.type === 'image') {
      const asset = await upload(node.image.file, node.image.alternativeText, node.image.caption);
      out.push({ ...node, image: { ...asset, alternativeText: node.image.alternativeText, caption: node.image.caption } });
    } else out.push(node);
  }
  return out;
}

/* ------------------------------------------------------------------ entries */

async function findOne(type, field, value) {
  const result = await tool(`list_${type}`, { filters: { [field]: { $eq: value } }, pageSize: 1 });
  return rows(result)[0] ?? null;
}

async function createAndPublish(type, data, { publish = true } = {}) {
  const created = await tool(`create_${type}`, { data });
  const documentId = docId(created);
  if (!documentId) throw new Error(`create_${type} returned no documentId: ${JSON.stringify(created).slice(0, 300)}`);
  if (publish) await tool(`publish_${type}`, { documentId });
  return documentId;
}

/** A project's entry data, with media ids and rich text resolved (uploads are cached). */
async function projectData(project) {
  const { nextProject, ...fields } = project;
  for (const key of ['coverImage', 'heroImage', 'bannerImage']) fields[key] = await mediaId(project[key], project.name);
  fields.ogImage = await mediaId(project.ogImage, project.name);
  fields.gallery = [];
  for (const item of project.gallery) fields.gallery.push({ image: await mediaId(item.image, item.caption), caption: item.caption });
  for (const key of ['challengeBody', 'approachBody', 'outcomeBody']) fields[key] = await resolveBlocks(project[key]);
  return fields;
}

async function main() {
  const health = await fetch(`${BASE}/_health`).catch(() => null);
  if (!health?.ok) throw new Error(`Strapi is not reachable at ${BASE}. Start it with \`npm run develop\`.`);
  await mcp('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'bungea-seed', version: '1.0.0' } });

  const data = JSON.parse(await readFile(path.join(seedDir, 'data.json'), 'utf8'));
  await loadExistingMedia();

  console.log('\nauthors');
  const authors = new Map(); // name -> documentId
  for (const author of data.authors) {
    const existing = await findOne('author', 'name', author.name);
    if (existing) {
      authors.set(author.name, existing.documentId);
      console.log(`  skip ${author.name} (exists)`);
      continue;
    }
    const { imageAlt, ...fields } = author;
    fields.image = await mediaId(author.image, imageAlt);
    // Authors have no Draft & Publish: created entries are live straight away.
    authors.set(author.name, await createAndPublish('author', fields, { publish: false }));
    console.log(`  created ${author.name}`);
  }

  console.log('\nblog posts');
  for (const post of data['blog-posts']) {
    if (await findOne('blog-post', 'slug', post.slug)) {
      console.log(`  skip ${post.slug} (exists)`);
      continue;
    }
    const { coverImageAlt, ...fields } = post;
    fields.coverImage = await mediaId(post.coverImage, coverImageAlt);
    fields.ogImage = await mediaId(post.ogImage, post.seoTitle || post.title);
    fields.author = authors.get(post.author) ?? null;
    fields.body = await resolveBlocks(post.body);
    await createAndPublish('blog-post', fields);
    console.log(`  published ${post.slug}`);
  }

  console.log('\nprojects');
  const projects = new Map(); // slug -> documentId
  for (const project of data.projects) {
    const existing = await findOne('project', 'slug', project.slug);
    if (existing) {
      projects.set(project.slug, existing.documentId);
      console.log(`  skip ${project.slug} (exists)`);
      continue;
    }
    projects.set(project.slug, await createAndPublish('project', await projectData(project)));
    console.log(`  published ${project.slug}`);
  }

  console.log('\nproject links (next project)');
  for (const project of data.projects) {
    const target = project.nextProject && projects.get(project.nextProject);
    if (!target) continue;
    const documentId = projects.get(project.slug);
    // update_<type> replaces the whole entry, so send the full data plus the link.
    await tool('update_project', { documentId, data: { ...(await projectData(project)), nextProject: target } });
    await tool('publish_project', { documentId });
    console.log(`  ${project.slug} → ${project.nextProject}`);
  }
  console.log('\nDone.');
}

main().catch((error) => {
  console.error(`\nSeed failed: ${error.message}`);
  process.exit(1);
});
