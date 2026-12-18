# Bungea: Design Studio Astro Theme

A theme for design studios and creative agencies, built with [Astro](https://astro.build).
Journal posts and projects (case studies) are managed in [Strapi](https://strapi.io).

## Pages

| Route | Page |
| --- | --- |
| `/`, `/home-v2`, `/home-v3` | Three home page versions |
| `/about-v1`, `/about-v2`, `/about-v3` | Three about page versions |
| `/contact-v1`, `/contact-v2`, `/contact-v3` | Three contact page versions |
| `/services`, `/pricing`, `/careers` | Services, pricing, careers |
| `/work`, `/projects/[slug]` | Work (with category filter) and case studies |
| `/journal`, `/blog/[slug]` | Journal and articles |
| `/layouts`, `/style-guide`, `/instructions`, `/licenses`, `/changelog` | Template pages (not indexed) |
| `404` | Not found |

## Quick start

Requires Node.js 22.12 or newer.

```sh
npm install
npm run dev        # http://localhost:4321
npm run build      # static site in dist/
npm run preview    # serve dist/
```

The theme builds without a CMS: it reads the snapshot in `src/data/cms/` (media in `public/cms/`).
Connect Strapi when you want to edit the content.

## Content with Strapi

The companion Strapi project (`../Strapi`) has two collections shown on the site, plus authors:

| Collection | Used on | Order |
| --- | --- | --- |
| **Blog Post** | Home journal (featured post + five latest), `/journal` (featured post, "All" and one list per category), `/blog/[slug]` and its three related posts | Newest `publishedDate` first |
| **Project** | `/work` (cards and category chips), `/projects/[slug]` and its next case study | By `sortOrder` |
| **Author** | Byline and author card on each article | — |

Only published entries appear on the site. Fields are listed in `../Strapi/README.md`.

### Connect

1. Start Strapi (see `../Strapi/README.md`) and load the demo content with `npm run seed` there.
2. Copy `.env.example` to `.env` and set `STRAPI_URL` (for example `http://localhost:1337`).
3. `npm run dev` or `npm run build`: the content is read from Strapi once per build, and once per
   dev-server start (restart `npm run dev` to see new edits).

The Strapi project gives the Public role read-only access to these collections, so no token is
needed. If you lock that down, create a read-only API token and set `STRAPI_API_TOKEN`.

### Snapshot

`npm run sync` saves the current Strapi content to `src/data/cms/*.json` and its images to
`public/cms/`. With `STRAPI_URL` unset, builds use that snapshot, so you can deploy the site without
a public Strapi server.

### Rebuild on publish

The site is static: content changes appear after the next build. In production, add a Strapi
webhook (Settings → Webhooks, events *Entry publish / unpublish / delete*) that calls your host's
deploy hook (on Vercel: Project → Settings → Git → Deploy Hooks).

## Customise

- **Site name and SEO defaults**: `src/config/site.ts`
- **Pages**: `src/pages/`, built from sections in `src/components/sections/<page>/`
- **Navigation, footer, call to action, buttons**: `src/components/Navbar.astro`, `Footer.astro`,
  `CtaBand.astro`, `Button.astro`
- **Journal and work cards**: `src/components/cms/`
- **Layout** (head, SEO tags, scripts): `src/layouts/BaseLayout.astro`
- **Styles**: `src/styles/` (`bungea.css` holds the theme's design tokens and components)
- **Animations**: `public/js/site.js` (interactions runtime, GSAP based) and the smooth-scroll and
  counter scripts at the end of `BaseLayout.astro`
- **Images and videos**: `public/images/`, `public/videos/`

### Forms

Forms (contact pages, newsletter) are handled by `src/scripts/forms.ts`. Without an `action` they show
the success message (demo mode). To receive submissions, set the form's `action` attribute to your
form endpoint (Formspree, Basin, your own API), for example in
`src/components/sections/contact-v2/Form.astro`.

## Deploy

### Vercel

1. Import the repository. If it also contains the Strapi project, set **Root Directory** to `Astro`.
2. Framework preset: Astro (build `npm run build`, output `dist`).
3. Optional environment variables: `STRAPI_URL`, `STRAPI_API_TOKEN`, `SITE_URL`.

Any static host works the same way: run `npm run build` and serve `dist/`.

## Scripts

| Command | Action |
| --- | --- |
| `npm run dev` | Development server |
| `npm run build` | Production build to `dist/` |
| `npm run preview` | Serve the build |
| `npm run sync` | Save Strapi content and media as the local snapshot |
| `npm run check:fingerprints` | After a build: check the output is detected as Astro only |

## Credits

The Geist font loads from Google Fonts. Animations use [GSAP](https://gsap.com) and
[Lenis](https://lenis.darkroom.engineering). Images are for demo use only: replace them with your own
before publishing.
