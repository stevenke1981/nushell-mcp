use std::path::PathBuf;

use rmcp::{
    ErrorData as McpError, ServerHandler,
    handler::server::{router::tool::ToolRouter, wrapper::Parameters},
    model::{CallToolResult, Content, Implementation, ServerCapabilities, ServerInfo},
    tool, tool_handler, tool_router,
};
use schemars::JsonSchema;
use serde::{Deserialize, Serialize};

use crate::nu::{NuRunMode, NuRunOptions, get_nu_version, run_nushell};

#[derive(Debug, Clone)]
pub struct NushellServer {
    tool_router: ToolRouter<Self>,
}

impl NushellServer {
    pub fn new() -> Self {
        Self {
            tool_router: Self::tool_router(),
        }
    }
}

impl Default for NushellServer {
    fn default() -> Self {
        Self::new()
    }
}

#[derive(Debug, Deserialize, Serialize, JsonSchema)]
pub struct NuVersionInput {
    /// Optional Nushell executable path. Defaults to NUSHELL_MCP_NU_PATH or nu from PATH.
    pub nu_path: Option<String>,
}

#[derive(Debug, Deserialize, Serialize, JsonSchema)]
pub struct NuEvalInput {
    /// Inline Nushell code to execute.
    pub command: String,
    /// Optional working directory for the command.
    pub cwd: Option<String>,
    /// Optional stdin passed to Nushell.
    pub stdin: Option<String>,
    /// Command timeout in milliseconds. Defaults to 30000 and is capped at 120000.
    pub timeout_ms: Option<u64>,
    /// Maximum bytes captured per stdout/stderr stream. Defaults to 1048576.
    pub max_output_bytes: Option<usize>,
    /// Optional Nushell executable path. Defaults to NUSHELL_MCP_NU_PATH or nu from PATH.
    pub nu_path: Option<String>,
}

#[derive(Debug, Deserialize, Serialize, JsonSchema)]
pub struct NuScriptInput {
    /// Path to a .nu script file.
    pub script_path: String,
    /// Positional arguments passed to the script.
    pub args: Option<Vec<String>>,
    /// Optional working directory for the script process.
    pub cwd: Option<String>,
    /// Optional stdin passed to Nushell.
    pub stdin: Option<String>,
    /// Command timeout in milliseconds. Defaults to 30000 and is capped at 120000.
    pub timeout_ms: Option<u64>,
    /// Maximum bytes captured per stdout/stderr stream. Defaults to 1048576.
    pub max_output_bytes: Option<usize>,
    /// Optional Nushell executable path. Defaults to NUSHELL_MCP_NU_PATH or nu from PATH.
    pub nu_path: Option<String>,
}

#[tool_router(router = tool_router)]
impl NushellServer {
    #[tool(
        name = "nu_version",
        description = "Run `nu --version` using PATH, NUSHELL_MCP_NU_PATH, or an explicit nu_path."
    )]
    pub async fn nu_version(
        &self,
        Parameters(input): Parameters<NuVersionInput>,
    ) -> Result<CallToolResult, McpError> {
        json_result(get_nu_version(input.nu_path).await)
    }

    #[tool(
        name = "nu_eval",
        description = "Run inline Nushell code with `nu --no-config-file --commands <command>`."
    )]
    pub async fn nu_eval(
        &self,
        Parameters(input): Parameters<NuEvalInput>,
    ) -> Result<CallToolResult, McpError> {
        if input.command.trim().is_empty() {
            return Err(McpError::invalid_params("command must not be empty", None));
        }

        json_result(
            run_nushell(NuRunOptions {
                mode: NuRunMode::Eval {
                    command: input.command,
                },
                cwd: input.cwd.map(PathBuf::from),
                stdin: input.stdin,
                timeout_ms: input.timeout_ms,
                max_output_bytes: input.max_output_bytes,
                nu_path: input.nu_path,
            })
            .await,
        )
    }

    #[tool(
        name = "nu_script",
        description = "Run a Nushell script file with optional positional arguments."
    )]
    pub async fn nu_script(
        &self,
        Parameters(input): Parameters<NuScriptInput>,
    ) -> Result<CallToolResult, McpError> {
        if input.script_path.trim().is_empty() {
            return Err(McpError::invalid_params(
                "script_path must not be empty",
                None,
            ));
        }

        json_result(
            run_nushell(NuRunOptions {
                mode: NuRunMode::Script {
                    script_path: input.script_path,
                    args: input.args.unwrap_or_default(),
                },
                cwd: input.cwd.map(PathBuf::from),
                stdin: input.stdin,
                timeout_ms: input.timeout_ms,
                max_output_bytes: input.max_output_bytes,
                nu_path: input.nu_path,
            })
            .await,
        )
    }
}

#[tool_handler(router = self.tool_router)]
impl ServerHandler for NushellServer {
    fn get_info(&self) -> ServerInfo {
        ServerInfo::new(ServerCapabilities::builder().enable_tools().build())
            .with_server_info(Implementation::new(
                "nushell-mcp",
                env!("CARGO_PKG_VERSION"),
            ))
            .with_instructions(
                "Runs trusted local Nushell commands through explicit MCP tool calls.".to_owned(),
            )
    }
}

fn json_result<T>(value: T) -> Result<CallToolResult, McpError>
where
    T: Serialize,
{
    let text = serde_json::to_string_pretty(&value)
        .map_err(|error| McpError::internal_error(error.to_string(), None))?;
    Ok(CallToolResult::success(vec![Content::text(text)]))
}
