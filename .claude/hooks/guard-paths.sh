#!/usr/bin/env bash
# PreToolUse guard for Edit/Write/MultiEdit.
# Usage: guard-paths.sh tests   -> only test files may be written (test-writer)
#        guard-paths.sh code    -> test files may not be written (implementer)
set -euo pipefail

mode="${1:-}"
input="$(cat)"

file_path="$(printf '%s' "$input" | node -e '
let raw = "";
process.stdin.on("data", (chunk) => (raw += chunk));
process.stdin.on("end", () => {
  try {
    const data = JSON.parse(raw);
    process.stdout.write(String(data?.tool_input?.file_path ?? ""));
  } catch {
    process.stdout.write("");
  }
});
')"

[ -z "$file_path" ] && exit 0

project_dir="${CLAUDE_PROJECT_DIR:-$(pwd)}"
rel="${file_path#"$project_dir"/}"

deny() {
  node -e '
process.stdout.write(JSON.stringify({
  hookSpecificOutput: {
    hookEventName: "PreToolUse",
    permissionDecision: "deny",
    permissionDecisionReason: process.argv[1],
  },
}));
' "$1"
  exit 0
}

# Workflow bookkeeping is always allowed.
case "$rel" in
  .claude/specs/* | PROMPTS.md) exit 0 ;;
esac

is_test=0
case "$rel" in
  *.spec.ts | *.test.ts | *.test.tsx | */test-utils/* | */test/setup.ts | apps/frontend/src/shared/test-ids.ts) is_test=1 ;;
esac

if [ "$mode" = "code" ] && [ "$is_test" = "1" ]; then
  deny "The implementer may not modify tests ($rel). Fix the production code instead; if the test contradicts the spec, stop and report it."
fi

if [ "$mode" = "tests" ] && [ "$is_test" = "0" ]; then
  deny "The test-writer may only create or edit test files, test-utils, test setup and test ids ($rel). Production code is written by the implementer."
fi

exit 0
