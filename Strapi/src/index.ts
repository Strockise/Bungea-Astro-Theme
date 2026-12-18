import type { Core } from '@strapi/strapi';
import { defineApp } from '@strapi/strapi';

/** Collections the Astro site reads. Published entries are public (read-only). */
const PUBLIC_READ = ['api::blog-post.blog-post', 'api::author.author', 'api::project.project'];

/**
 * Grants the Public role `find` and `findOne` on the site's collections, so the Astro build can
 * read published content without a token. Runs on every start and only adds what is missing.
 */
async function grantPublicRead(strapi: Core.Strapi) {
  const publicRole = await strapi.db.query('plugin::users-permissions.role').findOne({ where: { type: 'public' } });
  if (!publicRole) return;
  for (const uid of PUBLIC_READ) {
    for (const action of ['find', 'findOne']) {
      const name = `${uid}.${action}`;
      const existing = await strapi.db
        .query('plugin::users-permissions.permission')
        .findOne({ where: { action: name, role: publicRole.id } });
      if (!existing) {
        await strapi.db.query('plugin::users-permissions.permission').create({ data: { action: name, role: publicRole.id } });
        strapi.log.info(`[bootstrap] Public role can now ${action} ${uid}`);
      }
    }
  }
}

export default defineApp({
  register() {},

  async bootstrap({ strapi }: { strapi: Core.Strapi }) {
    await grantPublicRead(strapi);
  },
});
