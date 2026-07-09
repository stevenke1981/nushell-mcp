# Rust Nushell MCP Server Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a Rust `rmcp` stdio MCP server that wraps Nushell with `nu_version`, `nu_eval`, and `nu_script` tools.

**Architecture:** The binary starts in CLI mode only for explicit commands such as `--version` and `health --json`; otherwise it starts an MCP stdio server. Tool handlers delegate process execution to a small Nushell runner module that owns executable resolution, argument building, timeout, output capture, and structured result formatting.

**Tech Stack:** Rust 2024, `rmcp` 1.x, `tokio`, `serde`, `schemars`, `tracing`, Windows-friendly stdio transport.

---

## File Structure

- `Cargo.toml`: crate metadata, binary target, dependencies, dev dependencies.
- `src/main.rs`: CLI dispatch and MCP stdio startup; stdout is used only for CLI output or MCP protocol frames.
- `src/server.rs`: rmcp server state, typed tool schemas, `ServerHandler`, and tool router.
- `src/nu.rs`: Nushell executable resolution, command argument construction, process spawning, timeout, output capture, and result types.
- `tests/nu_runner.rs`: unit/integration tests for process wrapper behavior using a fake Nushell executable.
- `tests/mcp_stdio.rs`: end-to-end MCP initialize/list/call smoke test against the compiled binary.
- `scripts/mcp_smoke.ps1`: Windows smoke command for local/manual verification.
- `README.md`: install, configuration, tool contract, security notes.
- `lessons.md`: append-only RSI lessons after implementation if the task exposes a real process improvement.

## Phase Commit Plan

1. `docs(spec): define rust nushell mcp contract`
2. `chore(rust): scaffold rmcp crate`
3. `test(nu): cover nushell process runner`
4. `feat(nu): implement process runner`
5. `feat(mcp): expose nushell tools`
6. `test(mcp): add stdio smoke coverage`
7. `docs: document install and client configuration`
8. `docs(spec): add git and nushell helper tool plan`
9. `feat(git): add git workflow tools`
10. `feat(nu): add nushell convenience tools`
11. `docs: document expanded tool set`
12. `feat(update): add install and update workflow`
13. `feat(opencode): package git tools plugin`
14. `docs: document update and opencode plugin usage`

## Addendum: Reference Plugin Feature Import

Reference repositories:

- `https://github.com/stevenke1981/git-opencode-plugin.git`
- `https://github.com/stevenke1981/git-bash-opencode-plugin.git`

Feature mapping:

- `gitStatus`, `gitDiff`, `gitLog`, `gitTree`, `gitBranch`, `gitCommit`, `gitStash`, `gitPrecommitReview` become MCP tools `git_status`, `git_diff`, `git_log`, `git_tree`, `git_branch`, `git_commit`, `git_stash`, `git_precommit_review`.
- `bashGrep`, `bashFind`, `bashRead`, `bashLs` become Nushell-backed MCP tools `nu_grep`, `nu_find`, `nu_read`, `nu_ls`.
- `bashExec` and `bashScript` are already covered by `nu_eval` and `nu_script`.
- Plugin hook/context injection is not copied because this project is an MCP server, not an OpenCode plugin.

## Task 7: Add Git Workflow Tools

**Files:**
- Create: `src/git.rs`
- Modify: `src/lib.rs`
- Modify: `src/server.rs`
- Modify: `tests/mcp_stdio.rs`

- [ ] Add a Git runner that invokes `git` with argument vectors, supports cwd, timeout, max output bytes, and sanitizes `warning: in the working copy of ...` lines.
- [ ] Implement `git_status`, `git_diff`, `git_log`, `git_tree`, `git_branch`, `git_commit`, `git_stash`, and `git_precommit_review` tool handlers.
- [ ] Ensure `git_commit` writes commit messages to a temporary file and never shells out through `git commit -m`.
- [ ] Update MCP smoke test expected tools list from 3 tools to 15 tools.
- [ ] Run `cargo test --all-targets`.
- [ ] Commit: `feat(git): add git workflow tools`

## Task 8: Add Nushell Convenience Tools

**Files:**
- Create: `src/nu_tools.rs`
- Modify: `src/lib.rs`
- Modify: `src/server.rs`
- Modify: `README.md`

- [ ] Implement command builders for `nu_grep`, `nu_find`, `nu_read`, and `nu_ls`.
- [ ] Tool handlers must delegate to `run_nushell` rather than adding another shell transport.
- [ ] Keep tool input schemas typed with `schemars`.
- [ ] Run `cargo test --all-targets`.
- [ ] Commit: `feat(nu): add nushell convenience tools`

## Task 9: Documentation and Full Verification

**Files:**
- Modify: `README.md`
- Modify: `docs/spec.md`
- Modify: `lessons.md` only if a real reusable lesson is found.

- [ ] Document all 15 tools.
- [ ] Run sequential final verification:

```powershell
& "$env:USERPROFILE\.cargo\bin\cargo.exe" fmt --check
& "$env:USERPROFILE\.cargo\bin\cargo.exe" test --all-targets
& "$env:USERPROFILE\.cargo\bin\cargo.exe" clippy --all-targets -- -D warnings
& "$env:USERPROFILE\.cargo\bin\cargo.exe" build --release
```

- [ ] Run release binary `--version`.
- [ ] Run `scripts/mcp_smoke.ps1` against release binary.
- [ ] Run `rust-rmcp-mcp-server/scripts/opencode_tools_list_smoke.ps1` against release binary.
- [ ] Commit: `docs: document expanded tool set`

## Task 10: Add Update Workflow

**Files:**
- Create: `src/update.rs`
- Modify: `src/lib.rs`
- Modify: `src/main.rs`
- Create: `install.ps1`
- Modify: `README.md`

- [ ] Add `nushell-mcp update --json` to emit current version, current executable, stable install path, GitHub repo, latest release URL, and the `install.ps1 -Json` command.
- [ ] Add `install.ps1` with default release-download update and `-FromSource` local build/install mode.
- [ ] In `-Json` mode, installer must return `ok`, `version`, `installedPath`, `source`, and `restartRequired`.
- [ ] Verify `nushell-mcp update --json` parses as JSON.
- [ ] Verify `install.ps1 -FromSource -SkipBuild -Json` installs the existing release binary.
- [ ] Commit: `feat(update): add install and update workflow`

## Task 11: Package Git Tools as OpenCode Plugin

**Files:**
- Create: `opencode-plugins/nushell-mcp-git-tools/package.json`
- Create: `opencode-plugins/nushell-mcp-git-tools/src/index.ts`
- Create: `opencode-plugins/nushell-mcp-git-tools/commands/git-status.md`
- Create: `opencode-plugins/nushell-mcp-git-tools/commands/git-commit.md`
- Create: `opencode-plugins/nushell-mcp-git-tools/README.md`

- [x] Package the Git workflow tool set as an OpenCode plugin with tools `gitStatus`, `gitDiff`, `gitLog`, `gitTree`, `gitBranch`, `gitCommit`, `gitStash`, and `gitPrecommitReview`.
- [x] Include human README sections for install, verify, and troubleshooting.
- [x] Include agent README section with decision table and commit workflow.
- [x] Run TypeScript typecheck for the plugin.
- [x] Commit: `feat(opencode): package git tools plugin`

## Task 1: Initialize Rust Crate Metadata

**Files:**
- Create: `Cargo.toml`
- Create: `src/main.rs`

- [ ] **Step 1: Add crate manifest**

```toml
[package]
name = "nushell-mcp"
version = "0.1.0"
edition = "2024"
license = "MIT"
description = "A stdio MCP server that wraps Nushell as structured tools."

[[bin]]
name = "nushell-mcp"
path = "src/main.rs"

[dependencies]
rmcp = { version = "1", features = ["server", "transport-io", "macros"] }
tokio = { version = "1", features = ["full"] }
tokio-util = "0.7"
serde = { version = "1", features = ["derive"] }
serde_json = "1"
schemars = "1"
tracing = "0.1"
tracing-subscriber = { version = "0.3", features = ["fmt", "env-filter"] }

[dev-dependencies]
tempfile = "3"
```

- [ ] **Step 2: Add minimal CLI placeholder**

```rust
fn main() {
    println!("nushell-mcp 0.1.0");
}
```

- [ ] **Step 3: Verify scaffold**

Run:

```powershell
& "$env:USERPROFILE\.cargo\bin\cargo.exe" fmt --check
& "$env:USERPROFILE\.cargo\bin\cargo.exe" test --all-targets
```

Expected: both commands pass.

- [ ] **Step 4: Commit scaffold**

```powershell
git add Cargo.toml src/main.rs
git commit -m "chore(rust): scaffold rmcp crate"
```

## Task 2: Specify and Test Nushell Runner

**Files:**
- Create: `src/nu.rs`
- Create: `tests/nu_runner.rs`
- Modify: `src/main.rs`

- [ ] **Step 1: Add runner API skeleton**

```rust
pub const DEFAULT_TIMEOUT_MS: u64 = 30_000;
pub const MAX_TIMEOUT_MS: u64 = 120_000;
pub const DEFAULT_MAX_OUTPUT_BYTES: usize = 1_048_576;
pub const MAX_OUTPUT_BYTES: usize = 4_194_304;

#[derive(Debug, Clone, PartialEq, Eq)]
pub enum NuRunMode {
    Eval { command: String },
    Script { script_path: String, args: Vec<String> },
}

#[derive(Debug, Clone)]
pub struct NuRunOptions {
    pub mode: NuRunMode,
    pub cwd: Option<std::path::PathBuf>,
    pub stdin: Option<String>,
    pub timeout_ms: Option<u64>,
    pub max_output_bytes: Option<usize>,
    pub nu_path: Option<String>,
}

#[derive(Debug, serde::Serialize)]
pub struct NuCommandInfo {
    pub executable: String,
    pub args: Vec<String>,
    pub cwd: String,
}

#[derive(Debug, serde::Serialize)]
pub struct NuRunResult {
    pub ok: bool,
    pub exit_code: Option<i32>,
    pub signal: Option<String>,
    pub timed_out: bool,
    pub duration_ms: u128,
    pub stdout: String,
    pub stderr: String,
    pub stdout_truncated: bool,
    pub stderr_truncated: bool,
    pub command: NuCommandInfo,
    pub error: Option<String>,
}
```

- [ ] **Step 2: Write tests first**

Tests must cover:

- `build_nu_args(Eval)` returns `["--no-config-file", "--commands", command]`.
- `build_nu_args(Script)` returns `["--no-config-file", script_path, args...]`.
- timeout clamps to `100..=120000`.
- output limit clamps to `1024..=4194304`.
- fake Nushell success captures stdout and cwd.
- fake Nushell non-zero exit preserves stderr and exit code.
- fake Nushell sleep times out.
- missing executable returns `ok=false` with an error.

- [ ] **Step 3: Run tests to verify failure**

Run:

```powershell
& "$env:USERPROFILE\.cargo\bin\cargo.exe" test --test nu_runner
```

Expected: fail because runner functions are not implemented yet.

- [ ] **Step 4: Commit failing tests only**

```powershell
git add src/nu.rs tests/nu_runner.rs src/main.rs
git commit -m "test(nu): cover nushell process runner"
```

## Task 3: Implement Nushell Runner

**Files:**
- Modify: `src/nu.rs`

- [ ] **Step 1: Implement executable resolution**

Rules:

- explicit `nu_path` wins.
- then `NUSHELL_MCP_NU_PATH`.
- otherwise `nu`.

- [ ] **Step 2: Implement async process execution**

Implementation constraints:

- Use `tokio::process::Command`.
- Use argument vectors, never shell command strings.
- Pipe stdin/stdout/stderr.
- Use `tokio::time::timeout`.
- Kill the child on timeout.
- Capture at most configured bytes per stream.

- [ ] **Step 3: Verify tests pass**

Run:

```powershell
& "$env:USERPROFILE\.cargo\bin\cargo.exe" test --test nu_runner
```

Expected: all `nu_runner` tests pass.

- [ ] **Step 4: Commit runner implementation**

```powershell
git add src/nu.rs tests/nu_runner.rs
git commit -m "feat(nu): implement process runner"
```

## Task 4: Add rmcp Server Tools

**Files:**
- Create: `src/server.rs`
- Modify: `src/main.rs`

- [ ] **Step 1: Define typed tool inputs**

Inputs:

- `NuVersionInput { nu_path: Option<String> }`
- `NuEvalInput { command: String, cwd: Option<String>, stdin: Option<String>, timeout_ms: Option<u64>, max_output_bytes: Option<usize>, nu_path: Option<String> }`
- `NuScriptInput { script_path: String, args: Option<Vec<String>>, cwd: Option<String>, stdin: Option<String>, timeout_ms: Option<u64>, max_output_bytes: Option<usize>, nu_path: Option<String> }`

- [ ] **Step 2: Register tools**

Expose exactly these tool names:

- `nu_version`
- `nu_eval`
- `nu_script`

Each tool returns pretty JSON text containing `NuRunResult`.

- [ ] **Step 3: Start stdio transport**

`src/main.rs` behavior:

- `--version`, `-V`, `version`: print `nushell-mcp 0.1.0`.
- `health --json`: print JSON health report.
- no args: initialize tracing to stderr and start MCP stdio.

- [ ] **Step 4: Verify compile**

Run:

```powershell
& "$env:USERPROFILE\.cargo\bin\cargo.exe" fmt --check
& "$env:USERPROFILE\.cargo\bin\cargo.exe" test --all-targets
```

Expected: both pass.

- [ ] **Step 5: Commit MCP tools**

```powershell
git add src/main.rs src/server.rs src/nu.rs
git commit -m "feat(mcp): expose nushell tools"
```

## Task 5: Add MCP Stdio Smoke Test

**Files:**
- Create: `tests/mcp_stdio.rs`
- Create: `scripts/mcp_smoke.ps1`

- [ ] **Step 1: Write smoke test**

The test must:

- Build or locate `CARGO_BIN_EXE_nushell-mcp`.
- Start the binary as a child process.
- Send MCP `initialize`.
- Send `tools/list`.
- Assert tool names are exactly `nu_eval`, `nu_script`, `nu_version`.
- Call `nu_version` using fake Nushell.

- [ ] **Step 2: Run smoke test**

Run:

```powershell
& "$env:USERPROFILE\.cargo\bin\cargo.exe" test --test mcp_stdio -- --nocapture
```

Expected: pass.

- [ ] **Step 3: Commit smoke coverage**

```powershell
git add tests/mcp_stdio.rs scripts/mcp_smoke.ps1
git commit -m "test(mcp): add stdio smoke coverage"
```

## Task 6: Documentation and Release-Readiness

**Files:**
- Create: `README.md`
- Modify: `.gitignore`
- Modify: `docs/spec.md`

- [ ] **Step 1: Document usage**

README must include:

- build command.
- `NUSHELL_MCP_NU_PATH`.
- OpenCode config.
- Codex config.
- tool list and result shape.
- security warning.

- [ ] **Step 2: Run full verification**

Run:

```powershell
& "$env:USERPROFILE\.cargo\bin\cargo.exe" fmt --check
& "$env:USERPROFILE\.cargo\bin\cargo.exe" test --all-targets
& "$env:USERPROFILE\.cargo\bin\cargo.exe" clippy --all-targets -- -D warnings
& "$env:USERPROFILE\.cargo\bin\cargo.exe" build --release
```

Expected: all pass.

- [ ] **Step 3: Commit docs**

```powershell
git add README.md .gitignore docs/spec.md
git commit -m "docs: document install and client configuration"
```

## Self-Review

- Spec coverage: runtime contract, tools, CLI, error handling, security boundary, and verification are each mapped to tasks.
- Placeholder scan: no implementation step relies on undefined future requirements.
- Type consistency: `NuRunOptions`, `NuRunMode`, `NuRunResult`, and tool input field names match the spec.
