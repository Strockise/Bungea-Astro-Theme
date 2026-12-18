# Bungea: Design Studio Astro Theme

A theme for design studios and creative agencies, built with Astro, with journal posts and projects
managed in Strapi.

| Folder | What it is |
| --- | --- |
| [`Astro/`](Astro/README.md) | The website (Astro 7). Builds on its own from a content snapshot, or reads Strapi live. |
| [`Strapi/`](Strapi/README.md) | The CMS (Strapi 5): Blog Post, Project and Author collections, demo content seed, MCP server enabled. |

## Quick start

```sh
# Website only (uses the bundled content snapshot)
cd Astro && npm install && npm run dev

# With the CMS
cd Strapi && npm install && cp .env.example .env   # fill in the secrets
npm run develop                                    # create your admin at http://localhost:1337/admin
STRAPI_ADMIN_TOKEN=<admin token> npm run seed      # load the demo content
# then in Astro/.env: STRAPI_URL=http://localhost:1337
```

## Deploy

On Vercel, import this repository and set **Root Directory** to `Astro`. See each folder's README for
the details.
