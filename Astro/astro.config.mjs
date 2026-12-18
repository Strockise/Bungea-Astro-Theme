// @ts-check
import { defineConfig } from 'astro/config';

/**
 * Public URL of the site, used for canonical links, social images and the sitemap.
 * Set SITE_URL for your domain; on Vercel the production domain is picked up automatically.
 */
const site =
  process.env.SITE_URL ||
  (process.env.VERCEL_PROJECT_PRODUCTION_URL
    ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
    : 'https://bungea-astro-theme.vercel.app');

// https://astro.build/config
export default defineConfig({
  site,
  // Pages are emitted as folders (/about-v1/index.html) and linked without a trailing slash.
  trailingSlash: 'never',
  build: {
    format: 'directory',
    // Always ship CSS as files under /_astro/ rather than inline <style> blocks.
    inlineStylesheets: 'never',
  },
});
