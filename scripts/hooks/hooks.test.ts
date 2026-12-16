// @vitest-environment node
// Tests for the git hook scripts in this folder, run against real git repositories.
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

const HOOKS_DIR = import.meta.dirname;
const GUARD = join(HOOKS_DIR, "guard.sh");
const CHECK_BRANCH_NAME = join(HOOKS_DIR, "check-branch-name.sh");
const CHECK_COMMIT_MSG = join(HOOKS_DIR, "check-commit-msg.sh");
const FORMAT_MERGE_MSG = join(HOOKS_DIR, "format-merge-msg.sh");

interface Result {
  status: number | null;
  stderr: string;
}

// Drops GIT_* variables (a hook run sets some) and ignores the user's git config.
function gitEnv(): NodeJS.ProcessEnv {
  const env = Object.fromEntries(
    Object.entries(process.env).filter(([key]) => !key.startsWith("GIT_")),
  );
  return {
    ...env,
    GIT_CONFIG_GLOBAL: "/dev/null",
    GIT_CONFIG_SYSTEM: "/dev/null",
    GIT_AUTHOR_NAME: "Test",
    GIT_AUTHOR_EMAIL: "test@example.com",
    GIT_COMMITTER_NAME: "Test",
    GIT_COMMITTER_EMAIL: "test@example.com",
  };
}

function run(command: string, args: string[], cwd: string): Result {
  const result = spawnSync(command, args, { cwd, env: gitEnv(), encoding: "utf-8" });
  return { status: result.status, stderr: result.stderr };
}

function git(cwd: string, ...args: string[]): void {
  const result = run("git", args, cwd);
  expect(result.status, result.stderr).toBe(0);
}

let workDir: string;

beforeEach(() => {
  workDir = mkdtempSync(join(tmpdir(), "hooks-test-"));
});

afterEach(() => {
  rmSync(workDir, { recursive: true, force: true });
});

function repoOnBranch(branch: string): string {
  const repo = join(workDir, "repo");
  mkdirSync(repo);
  git(repo, "init", "-q", "-b", branch);
  return repo;
}

function commitFile(repo: string, filename: string): void {
  writeFileSync(join(repo, filename), filename);
  git(repo, "add", filename);
  git(repo, "commit", "-q", "-m", `add ${filename}`);
}

function messageFile(text: string): string {
  const path = join(workDir, "COMMIT_EDITMSG");
  writeFileSync(path, text);
  return path;
}

function checkCommitMsg(text: string, ...flags: string[]): Result {
  return run(CHECK_COMMIT_MSG, [...flags, messageFile(text + "\n")], workDir);
}

describe("check-commit-msg.sh", () => {
  it.each([
    "✨ feat(api): add monthly expenses endpoint",
    "✨ feat: add monthly expenses endpoint",
    "🐛 fix(config): read the log level",
    "🔧 chore: update dependencies",
    "📝 docs(readme): explain the hooks",
    "♻️ refactor(api): split the handler",
    "♻ refactor(api): split the handler",
    "✅ test(hooks): cover the branch check",
    "👷 ci: pin the checkout action",
    "🏗️ build: update the lockfile",
    "🏗 build: update the lockfile",
    "⚡️ perf(db): add an index",
    "⚡ perf(db): add an index",
    "🎨 style: reformat the tests",
    "⏪ revert: undo the endpoint",
    "🔀 merge(feat/ata-1-expenses): into master",
    "✨ feat(any scope: free text): subject",
    "feat(api): the gitmoji is optional in commits",
    "✨ feat: Subject that starts with an uppercase letter",
  ])("accepts %j", (message) => {
    const result = checkCommitMsg(message);

    expect(result.status, result.stderr).toBe(0);
  });

  it.each([
    "",
    "add monthly expenses endpoint",
    "✨ add monthly expenses endpoint",
    "feat add monthly expenses endpoint",
    "✨ feat(api) add monthly expenses endpoint",
    "✨ feat(api):",
    "✨ feat(api): ",
    "✨ feat(): subject",
    "✨ feat!: breaking change",
    "✨ feat(api)!: breaking change",
    "💥 feat!: breaking change",
    "💥 feat: breaking change",
    "🚀 release: v1.0.0",
    "release: v1.0.0",
    "✨ feature(api): unknown type",
    "🐛 feat(api): wrong gitmoji for feat",
    "✨ fix(api): wrong gitmoji for fix",
    "💄 style: the old gitmoji for style",
    "🎨 feat: style gitmoji on a feat",
    "✨feat(api): missing space after the gitmoji",
    "# comment only",
  ])("rejects %j", (message) => {
    const result = checkCommitMsg(message);

    expect(result.status).toBe(1);
    expect(result.stderr).toContain("error:");
  });

  it("reads only the first line and skips comments", () => {
    const message = "# Please enter the commit message\n✨ feat: valid subject\n\nfree body text\n";

    const result = run(CHECK_COMMIT_MSG, [messageFile(message)], workDir);

    expect(result.status, result.stderr).toBe(0);
  });

  it.each([
    "✨ feat(api): add monthly expenses endpoint",
    "♻️ refactor: split the handler",
    "🏗 build: update the lockfile",
  ])("with --require-gitmoji accepts %j", (title) => {
    const result = checkCommitMsg(title, "--require-gitmoji");

    expect(result.status, result.stderr).toBe(0);
  });

  it.each([
    "feat(api): add monthly expenses endpoint",
    "feat: add monthly expenses endpoint",
    "🐛 feat(api): wrong gitmoji",
    "✨ feat!: breaking change",
  ])("with --require-gitmoji rejects %j", (title) => {
    const result = checkCommitMsg(title, "--require-gitmoji");

    expect(result.status).toBe(1);
    expect(result.stderr).toContain("error:");
  });
});

describe("check-branch-name.sh", () => {
  it.each([
    "main",
    "master",
    "feat/ata-12-expenses",
    "fix/ata-1-a",
    "chore/ata-41-hooks",
    "docs/ata-3-readme",
    "refactor/ata-3-handler",
    "test/ata-3-hooks",
    "ci/ata-3-pipeline",
    "build/ata-3-lockfile",
    "perf/ata-3-index",
    "style/ata-3-format",
    "hotfix/ata-9-outage",
    "feat/ata-123-abcdefghijklmno",
  ])("accepts %j", (branch) => {
    const result = run(CHECK_BRANCH_NAME, [], repoOnBranch(branch));

    expect(result.status, result.stderr).toBe(0);
  });

  it.each([
    "ata-22-base",
    "feat/ata-12",
    "feat/ata-12-",
    "feat/12-expenses",
    "feat/expenses",
    "feature/ata-12-expenses",
    "release/ata-12-v1",
    "feat/ATA-12-expenses",
    "feat/ata-12-Expenses",
    "feat/ata-12-two-words",
    "feat/ata-12-two_words",
    "feat/ata-12-abcdefghijklmnop",
    "feat/ata-x-expenses",
    "dev",
    "wip/ata-12-expenses",
  ])("rejects %j", (branch) => {
    const result = run(CHECK_BRANCH_NAME, [], repoOnBranch(branch));

    expect(result.status).toBe(1);
    expect(result.stderr).toContain(branch);
  });

  it("passes on a detached HEAD", () => {
    const repo = repoOnBranch("master");
    commitFile(repo, "base.txt");
    git(repo, "checkout", "-q", "--detach");

    const result = run(CHECK_BRANCH_NAME, [], repo);

    expect(result.status, result.stderr).toBe(0);
  });
});

describe("guard.sh", () => {
  it("skips the command on a hotfix branch", () => {
    const result = run(GUARD, ["false"], repoOnBranch("hotfix/ata-9-outage"));

    expect(result.status).toBe(0);
  });

  it.each(["feat/ata-9-outage", "master", "hotfix-ata-9"])("runs the command on %j", (branch) => {
    const result = run(GUARD, ["sh", "-c", "exit 3"], repoOnBranch(branch));

    expect(result.status).toBe(3);
  });
});

describe("format-merge-msg.sh", () => {
  it("rewrites the message of a local merge", () => {
    const repo = repoOnBranch("master");
    commitFile(repo, "base.txt");
    git(repo, "checkout", "-q", "-b", "feat/ata-1-expenses");
    commitFile(repo, "feature.txt");
    git(repo, "checkout", "-q", "master");
    commitFile(repo, "other.txt");
    git(repo, "merge", "--no-ff", "--no-commit", "-q", "feat/ata-1-expenses");
    const message = messageFile("Merge branch 'feat/ata-1-expenses'\n");

    const result = run(FORMAT_MERGE_MSG, [message, "merge"], repo);

    expect(result.status, result.stderr).toBe(0);
    expect(readFileSync(message, "utf-8")).toBe("🔀 merge(feat/ata-1-expenses): into master\n");
  });

  it.each(["", "message", "squash", "commit"])(
    "leaves a commit with source %j untouched",
    (source) => {
      const repo = repoOnBranch("master");
      const original = "✨ feat: a regular commit\n";
      const message = messageFile(original);

      const result = run(FORMAT_MERGE_MSG, [message, source], repo);

      expect(result.status, result.stderr).toBe(0);
      expect(readFileSync(message, "utf-8")).toBe(original);
    },
  );
});
