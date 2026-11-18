#!/usr/bin/env bash
# Builds the public copy of this repository in <target-dir>: the committed files (plus
# uncommitted changes to them) without the match data, footage, artwork and internal files
# listed in EXCLUDE. Untracked files are never exported. The checks at the end stop the export
# if a data file, an .env file or something that looks like a key is still in it.
#
#   scripts/export-public.sh ../hitsch-fan-quest
#
# The target becomes (or stays) a git repository; the script never commits or pushes.
set -euo pipefail

target=${1:?"usage: scripts/export-public.sh <target-dir>"}
repo=$(git rev-parse --show-toplevel)
cd "$repo"

EXCLUDE=(
  # Agent, editor and internal project files
  .agents .claude .vscode CLAUDE.md CODEX.md AGENTS.md skills-lock.json
  .github/ISSUE_DRAFTS.md docs/vision docs/issues frontend/workflow.txt
  # Explorations of the match data and charts made from it
  notebooks reports data/1.0-ty-data-exploration.py
  # Footage, player card artwork and photos without rights to publish
  assets/clips frontend/public/images/cards
  "frontend/public/images/landing/gettyimages-*" "frontend/public/images/landing/IMG_*"
  # This export itself
  release scripts/export-public.sh
)

# Tracked files as they are now: HEAD plus uncommitted changes to tracked files.
snapshot=$(git stash create)
snapshot=${snapshot:-HEAD}
[ "$snapshot" = HEAD ] || echo "Note: includes uncommitted changes to tracked files."

work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
git archive "$snapshot" | tar -x -C "$work"

for path in "${EXCLUDE[@]}"; do
  # shellcheck disable=SC2086  # the patterns are meant to expand
  rm -rf -- "$work"/$path
done

# Public README and licence; the German developer README moves to docs/.
mkdir -p "$work/docs" "$work/assets/clips"
mv "$work/README.md" "$work/docs/SETUP.de.md"
cp release/README.md "$work/README.md"
cp release/LICENSE "$work/LICENSE"
cp release/clips-README.md "$work/assets/clips/README.md"
# The setup guide must not point to the internal documents and notebooks left out above.
python3 - "$work/docs/SETUP.de.md" <<'PY'
import re, sys
path = sys.argv[1]
text = open(path, encoding="utf-8").read()
text = re.sub(r"\n## Vision & Projektdokumente\n.*?(?=\n## )", "\n", text, flags=re.S)
text = re.sub(r"\nnotebooks/ +[^\n]*", "", text)
text = text.replace("Projektdokumente (vision/, Data Dictionary)", "Setup-Anleitung und Bildzuordnung")
open(path, "w", encoding="utf-8").write(text)
PY

# --- Safety checks ------------------------------------------------------------------------
fail=0
problem() { echo "BLOCKED: $1"; fail=1; }

data_files=$(find "$work" -type f \( -iname '*.csv' -o -iname '*.tsv' -o -iname '*.parquet' \
  -o -iname '*.xls' -o -iname '*.xlsx' -o -iname '*.sqlite' -o -iname '*.db' -o -iname '*.dump' \
  -o -iname '*.pkl' -o -iname '*.joblib' -o -iname '*.feather' -o -iname '*.ipynb' \
  -o -iname '*.mp4' -o -iname '*.mov' -o -iname '*.pptx' -o -iname '*.docx' -o -iname '*.pdf' \
  -o -iname 'report*.html' -o -iname '*profiling*' \))
[ -z "$data_files" ] || problem "data, video or document files: ${data_files//$work\//}"

env_files=$(find "$work" -type f \( -name '.env' -o -name '.env.*' \) ! -name '.env.example')
[ -z "$env_files" ] || problem ".env files: ${env_files//$work\//}"

media=$(find "$work" \( -iname 'gettyimages*' -o -name 'IMG_*' -o -path '*/images/cards/*' \) -print)
[ -z "$media" ] || problem "excluded media: ${media//$work\//}"

[ "$(find "$work/assets/clips" -type f | wc -l | tr -d ' ')" = 1 ] || problem "assets/clips holds more than its README"

dead_links=$(grep -rlE "docs/vision|docs/issues|ISSUE_DRAFTS|notebooks/" "$work" --include='*.md' || true)
[ -z "$dead_links" ] || problem "links to internal files left out: ${dead_links//$work\//}"

key_pattern='AKIA[0-9A-Z]{16}|-----BEGIN [A-Z ]*PRIVATE KEY|GOCSPX-[A-Za-z0-9_-]{10,}|AIza[0-9A-Za-z_-]{35}|gh[pos]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{20,}|xox[baprs]-[A-Za-z0-9-]{10,}|(^|[^A-Za-z0-9_])(re|rnd)_[A-Za-z0-9_]{20,}|(^|[^A-Za-z0-9_-])sk-[A-Za-z0-9_-]{20,}|(^|[^A-Za-z0-9_])hf_[A-Za-z0-9]{30,}'
keys=$(grep -rIlE "$key_pattern" "$work" || true)
[ -z "$keys" ] || problem "files that look like they contain a key: ${keys//$work\//}"

large=$(find "$work" -type f -size +10M)
[ -z "$large" ] || echo "Warning, files over 10 MB: ${large//$work\//}"

if [ "$fail" = 1 ]; then
  echo "Export stopped; nothing was written to $target."
  exit 1
fi

# --- Write the target ---------------------------------------------------------------------
mkdir -p "$target"
rsync -a --delete --exclude .git "$work"/ "$target"/
[ -d "$target/.git" ] || git -C "$target" init -q -b main

echo "Exported $(find "$work" -type f | wc -l | tr -d ' ') files ($(du -sh "$work" | cut -f1)) to $target."
echo "Review it, then commit and push from there."
