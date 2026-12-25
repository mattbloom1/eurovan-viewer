#!/bin/sh
# Puts this job's pictures on the `shots` branch, in a folder named after the commit. The branch only ever holds one commit and the newest pictures.
[ -d shots ] || exit 0
at=$(echo "$GITHUB_SHA" | cut -c1-7); git config user.name look; git config user.email noreply@github.com
for try in 1 2 3 4 5 6 7 8 9 10 11 12; do
  git fetch -q --depth 1 origin shots && git worktree add -q -f --detach ../kept FETCH_HEAD || exit 1
  ( cd ../kept && find . -mindepth 1 -maxdepth 1 ! -name .git ! -name "$at" -exec rm -rf {} + ; mkdir -p "$at" && cp -r "$GITHUB_WORKSPACE"/shots/. "$at" && git add -A && git commit -q --amend --no-edit --allow-empty && git push -q --force-with-lease=shots:"$(git -C "$GITHUB_WORKSPACE" rev-parse FETCH_HEAD)" origin HEAD:shots ) && exit 0
  git worktree remove --force ../kept; sleep $((try * 2 + $$ % 7))
done
exit 1
