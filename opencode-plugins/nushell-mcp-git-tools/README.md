# nushell-mcp-git-tools

OpenCode plugin that packages Git workflow tools alongside `nushell-mcp`.

## Tools

- `gitStatus`: working tree status, optionally porcelain.
- `gitDiff`: unstaged, staged, or reference diff.
- `gitLog`: recent commit history.
- `gitTree`: commit graph topology.
- `gitBranch`: list, create, or switch branches.
- `gitCommit`: stage files and commit through a temporary message file.
- `gitStash`: push, pop, list, or drop stashes.
- `gitPrecommitReview`: summarize staged changes before committing.

Every tool returns JSON text with command metadata, stdout, stderr, exit code, timeout state, and error text.

## Install

From this repository:

```powershell
cd opencode-plugins\nushell-mcp-git-tools
npm install
npm run build
```

Then add the plugin path to OpenCode config:

```json
{
  "plugin": [
    "D:\\nushell-mcp\\opencode-plugins\\nushell-mcp-git-tools\\dist\\index.js"
  ]
}
```

## Verify

```powershell
npm run typecheck
npm run build
```

Inside OpenCode, list available tools and confirm `gitStatus`, `gitDiff`, `gitLog`, `gitTree`, `gitBranch`, `gitCommit`, `gitStash`, and `gitPrecommitReview` are present.

## Uninstall

Remove the plugin entry from OpenCode config. Delete `node_modules` and `dist` from this plugin directory if you want to clean local build artifacts.

## Agent Decision Table

| Need | Prefer |
| --- | --- |
| Inspect worktree state | `gitStatus` |
| Review unstaged or staged changes | `gitDiff` |
| Review staged changes before commit | `gitPrecommitReview` |
| Inspect recent history | `gitLog` |
| Inspect branch topology | `gitTree` |
| Create or switch branch | `gitBranch` |
| Save work in a commit | `gitCommit` |
| Temporarily shelve changes | `gitStash` |

Use raw shell Git only when a needed operation is not exposed by this plugin.
