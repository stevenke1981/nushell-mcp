---
## Lesson #1 — 2026-06-14
**Trigger:** A requested Rust MCP server was briefly redirected to TypeScript because `cargo` was not on PATH.
**Rule:** Before switching implementation language due to a missing PATH command on Windows, check standard toolchain locations such as `%USERPROFILE%\.cargo\bin\cargo.exe` and verify with the absolute executable path.
**Source:** Rust Nushell MCP server planning
