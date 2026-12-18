/**
 * Strapi data layer for the two CMS collections: Blog Posts (with their Author) and Projects.
 *
 * - With `STRAPI_URL` set, every build reads the published entries from the Strapi REST API.
 * - Without it, the build uses the snapshot in `src/data/cms/` (written by `npm run sync`),
 *   so the theme builds and deploys anywhere, even when no Strapi server is reachable.
 *
 * Sort orders match the original template:
 * - blog posts: newest `publishedDate` first
 * - projects: by `sortOrder` (the order of the Work page)
 */
import blogSnapshot from '../data/cms/blog-posts.json';
import projectSnapshot from '../data/cms/projects.json';
import type { BlockNode } from './blocks';

export interface StrapiImage {
  url: string;
  alternativeText?: string | null;
  caption?: string | null;
  width?: number | null;
  height?: number | null;
}

interface Entry {
  documentId: string;
  slug: string;
  createdAt?: string;
  metaDescription?: string | null;
  ogImage?: StrapiImage | null;
}

export type BlogCategory = 'Strategy' | 'Process' | 'Trends' | 'Studio';

export interface Author {
  name: string;
  role?: string | null;
  bio?: string | null;
  image?: StrapiImage | null;
}

export interface BlogPost extends Entry {
  title: string;
  category: BlogCategory;
  publishedDate: string;
  readTime?: string | null;
  excerpt?: string | null;
  featured?: boolean | null;
  seoTitle?: string | null;
  coverImage?: StrapiImage | null;
  author?: Author | null;
  body?: BlockNode[] | null;
}

export interface Project extends Entry {
  name: string;
  category?: string | null;
  discipline?: string | null;
  year: number;
  sortOrder?: number | null;
  client?: string | null;
  services?: string | null;
  team?: string | null;
  lead?: string | null;
  leadMuted?: string | null;
  coverImage?: StrapiImage | null;
  heroImage?: StrapiImage | null;
  bannerImage?: StrapiImage | null;
  gallery?: { image?: StrapiImage | null; caption?: string | null }[] | null;
  challengeHeading?: string | null;
  challengeBody?: BlockNode[] | null;
  approachHeading?: string | null;
  approachBody?: BlockNode[] | null;
  deliverables?: { text: string }[] | null;
  outcomeHeading?: string | null;
  outcomeBody?: BlockNode[] | null;
  metrics?: { value: string; label: string }[] | null;
  quote?: string | null;
  quoteAuthor?: string | null;
  nextProject?: Pick<Project, 'documentId' | 'name' | 'slug' | 'discipline'> | null;
}

const STRAPI_URL = (import.meta.env.STRAPI_URL ?? '').replace(/\/+$/, '');
const STRAPI_API_TOKEN = import.meta.env.STRAPI_API_TOKEN ?? '';
const PAGE_SIZE = 100;

/**
 * What to populate per collection (Strapi 5 populates nothing by default).
 * Written as query-string pairs, e.g. `populate[author][populate][image]=true`.
 */
const POPULATE: Record<string, [string, string][]> = {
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

/**
 * Strapi's local upload provider returns site-relative media URLs (/uploads/...), including
 * images inside rich text. Make every one of them absolute so the browser loads them from Strapi.
 */
function absoluteUrls<T>(value: T): T {
  if (Array.isArray(value)) return value.map((item) => absoluteUrls(item)) as T;
  if (value && typeof value === 'object') {
    const copy: Record<string, unknown> = {};
    for (const [key, item] of Object.entries(value)) {
      copy[key] = key === 'url' && typeof item === 'string' && item.startsWith('/') ? `${STRAPI_URL}${item}` : absoluteUrls(item);
    }
    return copy as T;
  }
  return value;
}

async function fetchCollection<T extends Entry>(collection: string): Promise<T[]> {
  const entries: T[] = [];
  let page = 1;
  let pageCount = 1;
  do {
    const url = new URL(`/api/${collection}`, STRAPI_URL);
    for (const [key, value] of POPULATE[collection]) url.searchParams.set(key, value);
    url.searchParams.set('pagination[page]', String(page));
    url.searchParams.set('pagination[pageSize]', String(PAGE_SIZE));
    const response = await fetch(url, {
      headers: STRAPI_API_TOKEN ? { Authorization: `Bearer ${STRAPI_API_TOKEN}` } : {},
    });
    if (!response.ok) {
      throw new Error(
        `Strapi request failed (${response.status} ${response.statusText}) for ${url.pathname}. Check STRAPI_URL and STRAPI_API_TOKEN.`,
      );
    }
    const body = (await response.json()) as { data: T[]; meta: { pagination: { pageCount: number } } };
    entries.push(...body.data);
    pageCount = body.meta.pagination.pageCount;
    page += 1;
  } while (page <= pageCount);
  return absoluteUrls(entries);
}

const cache = new Map<string, Promise<unknown[]>>();

function load<T extends Entry>(collection: string, snapshot: unknown, sort: (a: T, b: T) => number): Promise<T[]> {
  if (!cache.has(collection)) {
    const source = STRAPI_URL ? fetchCollection<T>(collection) : Promise.resolve([...(snapshot as T[])]);
    cache.set(collection, source.then((entries) => entries.sort(sort)));
  }
  return cache.get(collection) as Promise<T[]>;
}

const time = (value?: string | null) => (value ? Date.parse(value) : 0);

/** All published blog posts, newest first. */
export const getBlogPosts = () =>
  load<BlogPost>('blog-posts', blogSnapshot, (a, b) => time(b.publishedDate) - time(a.publishedDate) || time(b.createdAt) - time(a.createdAt));

/** All published projects, in their `sortOrder`. */
export const getProjects = () =>
  load<Project>('projects', projectSnapshot, (a, b) => (a.sortOrder ?? 999) - (b.sortOrder ?? 999) || time(a.createdAt) - time(b.createdAt));

/** The journal's lead story (the newest post marked "featured") and the other posts. */
export async function getJournal() {
  const posts = await getBlogPosts();
  const featured = posts.find((post) => post.featured) ?? posts[0];
  return { featured, others: posts.filter((post) => post !== featured) };
}

/** Category filters of the journal page, in the order of its filter chips. */
export const BLOG_CATEGORIES: BlogCategory[] = ['Strategy', 'Process', 'Trends', 'Studio'];

/** "September 18, 2026", the date format the template uses. */
export function formatDate(value: string): string {
  return new Date(value).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' });
}

export const blogUrl = (post: Pick<BlogPost, 'slug'>) => `/blog/${post.slug}`;
export const projectUrl = (project: Pick<Project, 'slug'>) => `/projects/${project.slug}`;
