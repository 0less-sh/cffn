# cffn docs

Fumadocs on Astro, deployed to GitHub Pages by the `docs` job in
`.github/workflows/release.yml` when a version is released. Run the **Docs**
workflow manually (`.github/workflows/docs.yml`) to publish without a release.

```bash
vp run docs#dev       # Astro dev server at http://localhost:4321/cffn/
vp run docs#build     # static output in dist/
vp run docs#preview   # preview the static build
vp run docs#typecheck # astro sync + tsc --noEmit
```

Content lives in `content/docs`. The site is a project Pages deployment
(`https://rayhanhamada.github.io/cffn/`); `astro.config.mjs` sets the base path
to `/cffn` by default. Override `DOCS_BASE` and `DOCS_SITE` when building for a
different deployment (the release and Docs workflows supply both from
`actions/configure-pages`).
