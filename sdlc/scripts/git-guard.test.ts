// Feeds the git guard the JSON a PreToolUse hook receives and asserts the
// decision. Run with: bun test ./sdlc/scripts
import { describe, expect, test } from "bun:test"
import { spawnSync } from "node:child_process"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"

const here = dirname(fileURLToPath(import.meta.url))
const guard = join(here, "git-guard.sh")

function decide(command: string): "allow" | "deny" {
  const input = JSON.stringify({ tool_name: "Bash", tool_input: { command } })
  const r = spawnSync("bash", [guard], { input, encoding: "utf8" })
  expect(r.status).toBe(0)
  if (!r.stdout.trim()) return "allow"
  const out = JSON.parse(r.stdout)
  return out.hookSpecificOutput.permissionDecision
}

const denied = [
  "git push",
  "git push origin main",
  "git push --force-with-lease",
  "git -C /some/repo push",
  "git status && git push",
  "cd app; git push",
  "git tag v1.0.0",
  "git tag -a v1 -m x",
  "git tag -d v1",
  "git add -A",
  "git add --all",
  "git add .",
  "git add -u .",
  "git add :/",
  "git commit -am 'x'",
  "git commit -a -m 'x'",
  "git commit -m 'x' --amend",
  "git commit --amend --no-edit",
  "git reset --hard HEAD",
  "git rebase -i HEAD~3",
  "git branch -D feature",
  "git clean -fd",
  "git checkout -- .",
  "git restore .",
  "git stash drop",
  "gh pr create --title x",
  "gh pr merge 12",
  "gh release create v1",
  "gh issue create --title x",
  "gh repo delete o/r",
  "gh api repos/o/r/issues -X POST -f title=x",
  "FOO=1 git push",
  'bash -c "git push origin main"',
  "sh -c 'git push'",
  "zsh -lc 'cd app && git push'",
  "xargs git push",
  "timeout 30 git push",
  "nohup git push &",
  'eval "git push"',
  "env GIT_DIR=.git git push",
  "git -c push.default=current push",
  "git add -u",
  "git add --update .",
  "gh project item-delete 3 --id PVTI_x",
  "\\git push",
  '"git" push',
  "if true; then git push; fi",
  "for b in main; do git push origin $b; done",
  "git --git-dir=.git push",
  "git commit -qam x",
  "git add ./",
  "git restore --staged --worktree .",
  "git switch -C main",
  "git branch -f main HEAD~1",
  "git update-ref refs/heads/main HEAD~1",
  "x=$(git push origin main)",
  "echo `git push`",
  "/usr/bin/git push",
  "(git push)",
  "{ git push; }",
  "git clean --force",
  "git commit -qa",
  "gh repo sync",
  "gh workflow run ci.yml",
  "gh api repos/o/r/issues --method=POST -f title=x",
  "gh api graphql -f query='mutation { createIssue(input: {}) { issue { id } } }'",
  "gh api graphql -f query='mutation { ... }'",
  "git\\\n  push origin main",
  "git\tpush",
]

const allowed = [
  "git status",
  "git log --oneline -10",
  "git diff --cached --stat",
  "git add src/a.ts src/b.ts",
  "git add -p src/a.ts",
  "git commit -m 'feat: x'",
  "git commit -m 'x' --author='A <a@b.c>'",
  "git tag",
  "git tag -l",
  "git tag --list 'v*'",
  "git reset src/a.ts",
  "git reset",
  "git restore --staged .",
  "git restore src/a.ts",
  "git clean -n",
  "git stash list",
  "git branch --show-current",
  "git worktree add --detach /tmp/x HEAD",
  "gh pr view 12",
  "gh pr list",
  "gh release list",
  "gh issue list",
  "gh api repos/o/r",
  'grep -rn "git push" docs/',
  'echo "never git push"',
  "echo 'feat: x' | bunx commitlint",
  "ls -la",
  "timeout 30 git status",
  "sh -c 'git log --oneline'",
  "xargs grep push",
  "git commit -q -m 'x'",
  "git add -p src/a.ts",
  "git branch -m old new 2>/dev/null; echo",
  "git commit -m 'feat(x): add --amend guard'",
  'git commit -m "fix: handle -a flag"',
  "git clean -dn",
  "git clean -fdn",
  "gh api graphql -f query='mutation { addProjectV2DraftIssue(input: {}) { projectItem { id } } }'",
  "gh workflow list",
]

describe("git guard denies", () => {
  for (const c of denied) test(c, () => expect(decide(c)).toBe("deny"))
})

describe("git guard allows", () => {
  for (const c of allowed) test(c, () => expect(decide(c)).toBe("allow"))
})

test("malformed input is allowed, not a crash", () => {
  const r = spawnSync("bash", [guard], { input: "not json", encoding: "utf8" })
  expect(r.status).toBe(0)
  expect(r.stdout.trim()).toBe("")
})
