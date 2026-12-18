import type { APIRoute } from 'astro';
import { blogUrl, getBlogPosts, getProjects, projectUrl } from '../lib/strapi';

/** Every indexable page: the static pages plus one URL per Strapi entry (utility pages are noindex). */
const STATIC_PAGES = [
  '/', '/home-v2', '/home-v3', '/about-v1', '/about-v2', '/about-v3',
  '/contact-v1', '/contact-v2', '/contact-v3', '/work', '/services', '/pricing', '/journal', '/careers',
];

export const GET: APIRoute = async ({ site }) => {
  const [posts, projects] = await Promise.all([getBlogPosts(), getProjects()]);
  const paths = [...STATIC_PAGES, ...projects.map(projectUrl), ...posts.map(blogUrl)];
  const urls = paths.map((p) => `  <url><loc>${new URL(p, site).href}</loc></url>`).join('\n');
  const body = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
  return new Response(body, { headers: { 'Content-Type': 'application/xml; charset=utf-8' } });
};
