# gitStatus

Use `gitStatus` before editing, before committing, and whenever the working tree may have changed.

Prefer this tool over raw shell `git status` because it returns structured JSON and strips noisy CRLF warnings on Windows.

Typical calls:

```json
{ "porcelain": true }
```

```json
{ "cwd": "D:\\work\\repo" }
```
