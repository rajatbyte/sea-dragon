#!/bin/sh
# Builds the static site into _site/ for GitHub Pages and Vercel.
# Stamps the commit id into version.js and adds cache-busting to the asset links.
set -e
cd "$(dirname "$0")/.."

VERSION=$(sed -n "s/.*SEA_DRAGON_VERSION = '\([^']*\)'.*/\1/p" version.js)
[ -n "$VERSION" ] || { echo "No version found in version.js"; exit 1; }
SHA_FULL="${GITHUB_SHA:-${VERCEL_GIT_COMMIT_SHA:-$(git rev-parse HEAD 2>/dev/null || echo local)}}"
SHA=$(printf '%s' "$SHA_FULL" | cut -c1-7)

rm -rf _site
mkdir _site
cp index.html style.css game.js version.js _site/
sed -i.bak "s/SEA_DRAGON_BUILD = 'local'/SEA_DRAGON_BUILD = '$SHA'/" _site/version.js
sed -i.bak "s/?v=dev/?v=$VERSION-$SHA/g" _site/index.html
rm -f _site/*.bak
touch _site/.nojekyll

echo "Built Sea Dragon v$VERSION ($SHA) into _site/"
if [ -n "$GITHUB_OUTPUT" ]; then echo "version=$VERSION" >> "$GITHUB_OUTPUT"; fi
