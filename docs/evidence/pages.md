# Publishing the documentation site

## Acceptance criteria

- **FACTORY-PAGES-01** — Publish the documentation site to GitHub Pages after verification passes on `main`.
- **FACTORY-PAGES-02** — Serve the home page, demo walkthrough, evidence pages, and CSS under the repository's URL prefix.

## Failure and fix

GitHub Pages was configured to publish from GitHub Actions, but CI only saved the VitePress build as an artifact. The public URL returned HTTP 404. The workflow now builds with the base path from the Pages configuration and publishes the artifact after verification on `main`.

## Verification

Build VitePress with the production `DOCS_BASE` and check the entry HTML and prefixed asset URLs. After deployment, check the `deploy-pages` job and the public HTTP responses. [GitHub Actions](https://github.com/mashharuki/c0mpiled-15-SanFransokyo-3-2026/actions/workflows/factory.yml)
