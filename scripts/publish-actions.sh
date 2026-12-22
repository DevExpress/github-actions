#!/usr/bin/env bash
#
# Requires: bash, git. On Windows, run via Git Bash (bundled with Git for
# Windows) or WSL -- there is no native cmd.exe/PowerShell equivalent here.
#
# Builds each commit in one separate worktree and publishes it into another
# (a lightweight checkout of $BRANCH)
#
# ⚠️ WARNING: it runs `git push`, so test against a disposable clone
# before running it for real -- the push would otherwise land on your
# actual origin remote:
#
#   git clone --local /path/to/this/repo /tmp/publish-test
#   cd /tmp/publish-test
#   BRANCH=... ACTION_DIRS=... WORKFLOW_FILES=... TAGS=... SHA=$(git rev-parse HEAD) ./scripts/publish-actions.sh
#
# Or, to test uncommitted edits to this script itself, run /path/to/this/repo/scripts/publish-actions.sh instead
#
# The clone's origin is your real repo, so the push lands release
# there, never on GitHub.

set -euo pipefail

WORKTREE="$(mktemp -d)"
BUILD="$(mktemp -d)"
trap 'for dir in "$WORKTREE" "$BUILD"; do git worktree remove --force "$dir" 2>/dev/null || rm -rf "$dir"; done' EXIT

git fetch origin "$BRANCH:refs/heads/$BRANCH" 2>/dev/null || true

if git show-ref --verify --quiet "refs/heads/$BRANCH"; then
  git worktree add "$WORKTREE" "$BRANCH"
else
  git worktree add --orphan -b "$BRANCH" "$WORKTREE"
fi
git worktree add --detach "$BUILD" "$SHA"

cd "$WORKTREE"

# $SHA must already be a resolved commit hash, not a ref like "HEAD".
# Publish commits keep the author and committer of the commit they publish.
# Every main commit gets a publish and a pin commit, even when nothing changed.
commit() {
  git -c user.name="$(git log -1 --format=%cn "$SHA")" -c user.email="$(git log -1 --format=%ce "$SHA")" commit -a --allow-empty --author="$(git log -1 --format='%an <%ae>' "$SHA")" "$@"
}

# One push can bring several commits, so publish each one after the commit
# recorded by the last publish (HEAD is its pin commit), or just $SHA if none is.
PREV_SHA=$(git log -1 --format='%(trailers:key=Source-Commit,valueonly)' HEAD~1 2>/dev/null || true)
SHAS=$(git rev-list --reverse --first-parent "${PREV_SHA:-$SHA~1}..$SHA")
for SHA in $SHAS; do
  # Drop the previous commit's output: tsc keeps stale files, and they would get bundled.
  (cd "$BUILD" && git clean -fdxq -e node_modules && git checkout -q "$SHA" && pnpm install --frozen-lockfile && pnpm dist)

  # Remove every published action, so ones dropped from $ACTION_DIRS don't linger.
  find . -mindepth 1 -maxdepth 1 -type d ! -name .git ! -name .github -exec rm -rf {} +

  # Copy each built action into place. The lists come from the newest commit, so older ones may lack some entries.
  for name in $ACTION_DIRS; do
    [ -d "$BUILD/$name" ] || { echo "Skipping $name: not in $SHA"; continue; }
    cp -r "$BUILD/$name" "$name"
  done

  # Reusable workflows must live at .github/workflows/<file> on GitHub
  mkdir -p .github/workflows
  for file in $WORKFLOW_FILES; do
    [ -f "$BUILD/$file" ] || { echo "Skipping $file: not in $SHA"; continue; }
    cp "$BUILD/$file" ".github/workflows/$file"
  done

  git add -A
  commit -m "$(git log -1 --format=%s "$SHA")" --trailer "Source-Commit: $SHA"

  # Pin our actions in the workflows to the commit just made: some repositories accept only full-length commit SHAs.
  ACTIONS_SHA=$(git rev-parse HEAD)
  for file in $WORKFLOW_FILES; do
    [ -f ".github/workflows/$file" ] || continue
    sed "s|\(uses: DevExpress/github-actions/[^@]*\)@release|\1@$ACTIONS_SHA # release|" ".github/workflows/$file" > "$file.tmp" && mv "$file.tmp" ".github/workflows/$file"
  done
  commit -m "pin actions to ${ACTIONS_SHA:0:7}"
done

git push origin "$BRANCH"

# An empty $TAGS would otherwise turn `git push origin --force $TAGS` into
# `git push origin --force` with no refspec, which defaults to force-pushing
# the current branch -- guard on whether $TAGS actually has any entries.
set -- $TAGS
if [ "$#" -gt 0 ]; then
  for tag in "$@"; do
    git -c tag.gpgsign=false -c tag.forceSignAnnotated=false tag -f "$tag" HEAD
  done
  git push origin --force -- "$@"
fi
