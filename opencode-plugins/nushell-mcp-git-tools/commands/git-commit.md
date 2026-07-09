# gitCommit

Use `gitCommit` after reviewing staged or intended changes.

The tool stages either the supplied `files` list or all changes when `files` is empty, then writes the commit message to a temporary file and runs `git commit -F`. It does not pass commit messages through a shell.

Typical call:

```json
{
  "message": "fix(git): suppress noisy status output",
  "files": ["src/git.rs", "tests/git.test.ts"]
}
```

Commit workflow:

1. Run `gitStatus` to inspect the tree.
2. Run `gitDiff` or `gitPrecommitReview`.
3. Run `gitCommit` with a Conventional Commit message.
