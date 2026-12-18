import type { Core } from '@strapi/strapi';

const config = ({ env }: Core.Config.Shared.ConfigParams): Core.Config.Server => ({
  host: env('HOST', '0.0.0.0'),
  port: env.int('PORT', 1337),
  // Public URL of this Strapi instance (set it in production, e.g. https://cms.example.com).
  ...(env('PUBLIC_URL') ? { url: env('PUBLIC_URL') } : {}),
  app: {
    keys: env.array('APP_KEYS')!,
  },
  webhooks: {
    populateRelations: env.bool('WEBHOOKS_POPULATE_RELATIONS', false),
  },
  // Strapi MCP server (https://docs.strapi.io/cms/features/strapi-mcp-server): POST /mcp,
  // authenticated with an Admin token. Lets AI tools read and edit the CMS content.
  mcp: {
    enabled: env.bool('MCP_ENABLED', true),
  },
});

export default config;
