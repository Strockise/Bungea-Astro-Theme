# Bungea: Strapi CMS

The content backend for the Bungea Astro theme: **Blog Post**, **Project** and **Author** collections
(Strapi 5, SQLite by default).

## Setup

Requires Node.js 22 or newer.

```sh
npm install
cp .env.example .env     # then replace every "tobemodified" value with a random secret
npm run develop          # admin panel: http://localhost:1337/admin
```

Generate secrets with `node -e "console.log(require('crypto').randomBytes(16).toString('base64'))"`
(`APP_KEYS` takes two or more, comma separated).

On first start, create your administrator in the admin panel. On every start the project gives the
Public role read-only access (`find`, `findOne`) to the three collections, so the Astro site can read
published content without a token (see `src/index.ts`).

## Demo content

```sh
# Settings → Admin tokens → Create new admin token (full access), then:
STRAPI_ADMIN_TOKEN=<token> npm run seed
```

`scripts/seed.mjs` loads the theme's demo content from `seed/` (1 author, 7 blog posts, 7 projects):
it uploads the images to the Media Library, then creates, links and publishes each entry through the
Strapi MCP server. Entries that already exist (same slug, or same name for authors) are skipped, so
it is safe to run again. Set `STRAPI_URL` if Strapi is not on `http://localhost:<PORT>`.

## Content types

| Collection | Fields |
| --- | --- |
| **Blog Post** (`/api/blog-posts`) | `title`, `slug` (from title), `category` (Strategy, Process, Trends, Studio), `publishedDate`, `readTime`, `excerpt`, `featured`, `coverImage`, `author`, `body` (rich text, images allowed), `seoTitle`, `metaDescription`, `ogImage` |
| **Project** (`/api/projects`) | `name`, `slug` (from name), `category` (Brand, Digital, Product, Campaign, Development), `discipline`, `year`, `sortOrder`, `client`, `services`, `team`, `lead` and `leadMuted` (the intro sentence, its second half in grey), `coverImage` (work card), `heroImage` (case study header, the cover is used when empty), `bannerImage`, `challengeHeading`/`challengeBody`, `approachHeading`/`approachBody`, `deliverables` (up to 12), `gallery` (image + caption), `outcomeHeading`/`outcomeBody`, `metrics` (up to 3, value + label), `quote`, `quoteAuthor`, `nextProject`, `metaDescription`, `ogImage` |
| **Author** (`/api/authors`) | `name`, `role`, `bio`, `image`, and the author's blog posts |

Blog posts and projects use Draft & Publish: only published entries appear on the site.

Where they appear on the site:

- **Blog posts**, newest `publishedDate` first. The post with `featured` on leads the home journal
  section and `/journal`. The home page lists the five latest others, and `/journal` lists them all
  ("All" tab) and by category. Each `/blog/<slug>` article ends with the three newest other posts.
- **Projects**, by `sortOrder`: `/work` (the category chips filter the list) and `/projects/<slug>`,
  which ends with a link to its `nextProject` (the link is hidden when none is set).

## Strapi MCP server

The [Strapi MCP server](https://docs.strapi.io/cms/features/strapi-mcp-server) is enabled
(`mcp.enabled` in `config/server.ts`, turn it off with `MCP_ENABLED=false`). AI tools can read and edit
the content at `POST /mcp`, authenticated with an Admin token. For Claude Code:

```sh
claude mcp add strapi-mcp --transport http http://localhost:1337/mcp -H "Authorization: Bearer <ADMIN_TOKEN>"
```

The token's permissions decide which tools are available, for example `list_blog-post`,
`create_project`, `update_author`, `publish_blog-post` and the `media_*` tools. `update_<type>`
replaces the whole entry, so send every required field with it. The MCP server cannot upload files or
change content types: upload images in the Media Library (or with the Upload API, as the seed script
does) and edit content types in the Content-Type Builder.

## Deploy

Any Node host works: Strapi Cloud, Railway, Render, a VPS. For production:

- set `NODE_ENV=production`, the secrets from `.env.example`, and `PUBLIC_URL` (the public URL of the server);
- use PostgreSQL or MySQL (`DATABASE_CLIENT` and the `DATABASE_*` variables) and a persistent upload
  provider (S3, Cloudinary…), since most hosts wipe the local disk on redeploy;
- `npm run build` then `npm run start`.

Then set `STRAPI_URL` in the Astro project, and add a webhook (Settings → Webhooks) to your site's
deploy hook so publishing an entry rebuilds the site.
