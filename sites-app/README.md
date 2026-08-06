# Sentinel Keep Sites deployment

This directory packages the repository's canonical static website for OpenAI Sites.
The `sync:static` step copies `../index.html`, `../css`, `../js`, and `../assets` into
the deployment build so the GitHub Pages and Sites versions stay aligned.

The production worker serves the mirrored static page and assets while retaining a
Sites-compatible application entry point for future server-side features.
