#!/bin/sh
# Two builds: Turkish and English. Every page keeps one address; server.mjs picks the language.
set -e
rm -rf dist
astro build
SITE_LANG=en astro build
bun tools/externalize.ts
