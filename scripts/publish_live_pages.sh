#!/usr/bin/env bash
# CarboxMol Scientific Society (CMSS) — Automated Minified Live Pages Publisher
# Source of Truth : Private repo  /Users/macbookairm2/Projects/CMSS/CMSS-org (main)
# Live Deploy     : Public repo   cmss-org/CMSS-org.github.io (_deploy orphan branch ONLY)
# Notice          : Public repo `main` branch is NEVER modified (remains 100% flat media + deploy.yml).

set -euo pipefail

# Prevent recursive re-entry when invoked from git hooks
if [ "${CMSS_SKIP_LIVE_PUBLISH:-0}" = "1" ]; then
  exit 0
fi

SRC_REPO="${CMSS_SRC_REPO:-/Users/macbookairm2/Projects/CMSS/CMSS-org}"
PUB_REPO="${CMSS_PUB_REPO:-/Users/macbookairm2/Projects/CMSS/CMSS-org.github.io}"
PUB_REMOTE="https://github.com/cmss-org/CMSS-org.github.io.git"

if [ ! -f "$SRC_REPO/index.html" ]; then
  echo "[CMSS Publish] ERROR: index.html not found in $SRC_REPO" >&2
  exit 1
fi

STAGING="$(mktemp -d -t cmss_deploy_XXXXXX)"
trap 'rm -rf "$STAGING"' EXIT

echo "[CMSS Publish] Staging clean production build from Private CMSS-org..."
rsync -a \
  --exclude='.git' \
  --exclude='.github' \
  --exclude='.cursorrules' \
  --exclude='.gitignore' \
  --exclude='archive' \
  --exclude='AGENTS.md' \
  --exclude='CLAUDE.md' \
  --exclude='GEMINI.md' \
  --exclude='node_modules' \
  --exclude='scripts' \
  --exclude='wiki' \
  --exclude='research_modules' \
  --exclude='RESPONSIVE_AND_SEO_STANDARDS.md' \
  --exclude='README.md' \
  --exclude='tailwind.config.js' \
  --exclude='vercel.json' \
  --exclude='.DS_Store' \
  "$SRC_REPO/" "$STAGING/"

# Remove .github from _deploy (workflow runs from main branch to satisfy github-pages branch protection)
rm -rf "$STAGING/.github"

echo "[CMSS Publish] Minifying all JavaScript modules with esbuild (--minify --target=es2020)..."
ESBUILD_CMD="npx --yes esbuild"
if command -v esbuild >/dev/null 2>&1; then
  ESBUILD_CMD="esbuild"
fi

JS_FILES=()
while IFS= read -r -d '' f; do
  JS_FILES+=("$f")
done < <(find "$STAGING/js" -type f -name '*.js' ! -name '3Dmol-min.js' -print0)

for jsfile in "${JS_FILES[@]}"; do
  $ESBUILD_CMD "$jsfile" --minify --target=es2020 --allow-overwrite --outfile="$jsfile" >/dev/null
done
if [ -f "$STAGING/sw.js" ]; then
  $ESBUILD_CMD "$STAGING/sw.js" --minify --target=es2020 --allow-overwrite --outfile="$STAGING/sw.js" >/dev/null
fi

VER="$(node -e "console.log(JSON.parse(require('fs').readFileSync('$STAGING/version.json','utf8')).version || 'unknown')" 2>/dev/null || echo "latest")"
echo "[CMSS Publish] Minified ${#JS_FILES[@]} JS modules + sw.js for v${VER}."

# Create a clean, single-commit orphan _deploy branch (zero source history leaked!)
cd "$STAGING"
git init -q -b _deploy
git config user.name "CMSS Release Bot"
git config user.email "suleyman.hacizade1@gmail.com"
git add -A
git commit -q -m "Deploy minified CMSS production bundle v${VER} ($(date -u '+%Y-%m-%d %H:%M UTC'))"

echo "[CMSS Publish] Pushing minified _deploy branch to cmss-org/CMSS-org.github.io (main stays pure media)..."
CMSS_SKIP_LIVE_PUBLISH=1 git -c http.version=HTTP/1.1 push --force "$PUB_REMOTE" _deploy:_deploy

echo "[CMSS Publish] Triggering GitHub Pages deploy on main via empty release commit (zero files added to main)..."
cd "$PUB_REPO"
git pull --rebase origin main -q || true
git commit --allow-empty -q -m "Deploy CMSS live site v${VER} from minified _deploy ($(date -u '+%Y-%m-%d %H:%M UTC'))"
CMSS_SKIP_LIVE_PUBLISH=1 git -c http.version=HTTP/1.1 push origin main -q

echo "[CMSS Publish] Done! GitHub Actions is now publishing v${VER} to https://cmss-org.github.io/"
