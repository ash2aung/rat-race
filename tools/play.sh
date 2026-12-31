#!/bin/sh
# The whole game on this computer, server included: http://localhost:4391/rat-race/
# Open it in two windows to play against yourself. Ctrl+C stops it.
set -eu
cd "$(dirname "$0")/.."
VITE_SERVER=ws://localhost:8787 npx vite build --outDir shots/play --emptyOutDir --logLevel error
npx wrangler dev --port 8787 --var ORIGINS:http://localhost:4391 &
trap 'kill $! 2>/dev/null' EXIT INT TERM
npx vite preview --outDir shots/play --port 4391 --strictPort
