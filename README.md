# nushell-mcp

`nushell-mcp` is a Rust stdio MCP server that exposes trusted local Nushell execution through structured MCP tools.

## Tools

- `nu_version`: runs `nu --version`.
- `nu_eval`: runs inline code with `nu --no-config-file --commands <command>`.
- `nu_script`: runs a `.nu` script file with optional positional arguments.

Every tool returns JSON text with:

- `ok`
- `exit_code`
- `signal`
- `timed_out`
- `duration_ms`
- `stdout`
- `stderr`
- `stdout_truncated`
- `stderr_truncated`
- `command`
- `error`

## Build

```powershell
& "$env:USERPROFILE\.cargo\bin\cargo.exe" build --release
```

The release binary is written to:

```text
D:\nushell-mcp\target\release\nushell-mcp.exe
```

Nushell must be on `PATH` as `nu`, or configured with:

```powershell
$env:NUSHELL_MCP_NU_PATH = "C:\Path\To\nu.exe"
```

Quick checks:

```powershell
.\target\release\nushell-mcp.exe --version
.\target\release\nushell-mcp.exe health --json
powershell -ExecutionPolicy Bypass -File .\scripts\mcp_smoke.ps1
```

## OpenCode

Add this server to `opencode.json` or `opencode.jsonc`:

```json
{
  "mcp": {
    "nushell": {
      "type": "local",
      "command": ["D:\\nushell-mcp\\target\\release\\nushell-mcp.exe"],
      "enabled": true,
      "timeout": 120000,
      "environment": {
        "NUSHELL_MCP_NU_PATH": "C:\\Path\\To\\nu.exe"
      }
    }
  }
}
```

If `nu` is already on `PATH`, omit `environment`.

## Codex

Add this to `config.toml`:

```toml
[mcp_servers.nushell]
command = "D:/nushell-mcp/target/release/nushell-mcp.exe"
args = []

[mcp_servers.nushell.env]
NUSHELL_MCP_NU_PATH = "C:/Path/To/nu.exe"
```

If `nu` is already on `PATH`, omit the `env` block.

## Security

This server intentionally executes arbitrary Nushell commands with the permissions of the MCP host process. Enable it only for trusted local clients and trusted workspaces.

The implementation invokes `nu` directly with argument vectors, not through another shell. It also enforces bounded timeouts and per-stream output capture limits, but it is not a sandbox.
