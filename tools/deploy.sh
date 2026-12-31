#!/bin/sh
# Builds the game and publishes it to the gh-pages branch, which GitHub serves at ash2aung.me/rat-race.
set -eu
cd "$(dirname "$0")/.."
npm test
npm run build
touch dist/.nojekyll
version=$(git rev-parse --short HEAD)
git fetch -q origin gh-pages 2>/dev/null || true
tree=$(GIT_INDEX_FILE=$(mktemp -u) sh -c 'git --work-tree=dist add -fA . && git write-tree')
parent=$(git rev-parse -q --verify refs/remotes/origin/gh-pages || true)
commit=$(git commit-tree "$tree" ${parent:+-p "$parent"} -m "Publish $version")
git push origin "$commit:refs/heads/gh-pages"
