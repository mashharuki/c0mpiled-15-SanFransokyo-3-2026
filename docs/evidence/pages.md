# Publishing the documentation site

## Acceptance criteria

- **FACTORY-PAGES-01** — Publish the documentation site to GitHub Pages after verification passes on `main`.
- **FACTORY-PAGES-02** — Serve the home page, diagram, evidence pages, and CSS under the repository's URL prefix.
- **FACTORY-PAGES-03** — Keep the diagram editable in Draw.io, give it alternative text, and keep old `/demo` links working.

## Failure and fix

GitHub Pages was configured to publish from GitHub Actions, but CI only saved the VitePress build as an artifact. The public URL returned HTTP 404. The workflow now builds with the base path from the Pages configuration and publishes the artifact after verification on `main`.

## Documentation checks

`npm run docs:verify` builds the site and checks the generated files. VitePress checks internal links. The verification script checks the homepage language, the diagram URL and alternative text, the SVG's embedded Draw.io source, and the legacy redirect and audit anchors, and the live dashboard entry point. Pull requests run these checks under the root URL. On `main`, the documentation job uses the actual GitHub Pages URL prefix and publishes its verified artifact once the product checks pass. [GitHub Actions](https://github.com/mashharuki/c0mpiled-15-SanFransokyo-3-2026/actions/workflows/factory.yml)

To update the diagram, open `docs/public/diagrams/software-factory.svg` in Draw.io and export it as SVG with **Include a copy of my diagram** selected. Keep the SVG's `<title>` for standalone accessibility and update the homepage alternative text if the flow changes. Then run `npm run docs:verify`.

## Verification results

- Chromium at desktop and mobile widths loaded the diagram under the repository URL prefix and followed the old `/demo` URL to Setup.
- The first export was missing a standalone SVG title. Adding it resolved the accessibility lint failure. Biome also rewrote the homepage's optional frontmatter, which broke the VitePress build. Removing that frontmatter allowed the page to pass both checks.
