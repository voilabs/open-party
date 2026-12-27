#!/bin/sh
set -e
rm -rf dist
astro build
bun tools/check-pages.ts
