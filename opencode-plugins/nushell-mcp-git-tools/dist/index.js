import { execFile } from "node:child_process";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import { tool } from "@opencode-ai/plugin";
const execFileAsync = promisify(execFile);
const DEFAULT_MAX_OUTPUT_BYTES = 1024 * 1024;
const commonArgs = {
    cwd: tool.schema
        .string()
        .optional()
        .describe("Repository working directory. Defaults to the current OpenCode worktree."),
    max_output_bytes: tool.schema
        .number()
        .int()
        .min(1024)
        .max(4 * 1024 * 1024)
        .optional()
        .describe("Maximum stdout/stderr bytes captured per stream."),
};
function sanitizeGitOutput(text) {
    return text
        .split(/\r?\n/)
        .filter((line) => !line.toLowerCase().startsWith("warning: in the working copy of "))
        .join("\n")
        .replace(/\n{3,}/g, "\n\n")
        .trim();
}
function resolveCwd(inputCwd, fallback) {
    return path.resolve(inputCwd?.trim() || fallback);
}
async function runGit(options) {
    const args = ["-c", "core.safecrlf=false", "-C", options.cwd, ...options.args];
    const started = Date.now();
    try {
        const output = await execFileAsync("git", args, {
            encoding: "utf8",
            maxBuffer: options.maxOutputBytes ?? DEFAULT_MAX_OUTPUT_BYTES,
            signal: options.signal,
            timeout: options.timeoutMs ?? 120_000,
            windowsHide: true,
        });
        return {
            ok: true,
            exit_code: 0,
            timed_out: false,
            duration_ms: Date.now() - started,
            stdout: sanitizeGitOutput(output.stdout),
            stderr: sanitizeGitOutput(output.stderr),
            command: { executable: "git", args, cwd: options.cwd },
            error: null,
        };
    }
    catch (error) {
        const err = error;
        const timedOut = err.killed === true || err.signal === "SIGTERM";
        const exitCode = typeof err.code === "number" ? err.code : null;
        return {
            ok: false,
            exit_code: exitCode,
            timed_out: timedOut,
            duration_ms: Date.now() - started,
            stdout: sanitizeGitOutput(err.stdout ?? ""),
            stderr: sanitizeGitOutput(err.stderr ?? ""),
            command: { executable: "git", args, cwd: options.cwd },
            error: err.message ?? "git command failed",
        };
    }
}
function asJson(result) {
    return JSON.stringify(result, null, 2);
}
const GitToolsPlugin = async () => ({
    tool: {
        gitStatus: tool({
            description: "Show Git working tree status.",
            args: {
                ...commonArgs,
                porcelain: tool.schema
                    .boolean()
                    .optional()
                    .describe("Use --porcelain for machine-readable output."),
            },
            async execute(args, context) {
                const gitArgs = ["status"];
                if (args.porcelain)
                    gitArgs.push("--porcelain");
                return asJson(await runGit({
                    args: gitArgs,
                    cwd: resolveCwd(args.cwd, context.worktree),
                    maxOutputBytes: args.max_output_bytes,
                    signal: context.abort,
                }));
            },
        }),
        gitDiff: tool({
            description: "Show unstaged, staged, or reference Git diff.",
            args: {
                ...commonArgs,
                staged: tool.schema.boolean().optional().describe("Use --cached."),
                reference: tool.schema
                    .string()
                    .optional()
                    .describe("Optional revision or pathspec reference."),
            },
            async execute(args, context) {
                const gitArgs = ["diff"];
                if (args.staged)
                    gitArgs.push("--cached");
                if (args.reference?.trim())
                    gitArgs.push(args.reference.trim());
                return asJson(await runGit({
                    args: gitArgs,
                    cwd: resolveCwd(args.cwd, context.worktree),
                    maxOutputBytes: args.max_output_bytes ?? 2 * DEFAULT_MAX_OUTPUT_BYTES,
                    signal: context.abort,
                }));
            },
        }),
        gitLog: tool({
            description: "Show recent Git commit history.",
            args: {
                ...commonArgs,
                count: tool.schema.number().int().min(1).max(200).optional(),
                oneline: tool.schema.boolean().optional(),
            },
            async execute(args, context) {
                const gitArgs = ["log", "-n", String(args.count ?? 10)];
                if (args.oneline)
                    gitArgs.push("--oneline");
                return asJson(await runGit({
                    args: gitArgs,
                    cwd: resolveCwd(args.cwd, context.worktree),
                    maxOutputBytes: args.max_output_bytes,
                    signal: context.abort,
                }));
            },
        }),
        gitTree: tool({
            description: "Show Git commit graph topology.",
            args: {
                ...commonArgs,
                count: tool.schema.number().int().min(1).max(500).optional(),
                all: tool.schema.boolean().optional(),
                reference: tool.schema.string().optional(),
            },
            async execute(args, context) {
                const gitArgs = [
                    "log",
                    "--graph",
                    "--oneline",
                    "--decorate",
                    "-n",
                    String(args.count ?? 20),
                ];
                if (args.all)
                    gitArgs.push("--all");
                if (args.reference?.trim())
                    gitArgs.push(args.reference.trim());
                return asJson(await runGit({
                    args: gitArgs,
                    cwd: resolveCwd(args.cwd, context.worktree),
                    maxOutputBytes: args.max_output_bytes,
                    signal: context.abort,
                }));
            },
        }),
        gitBranch: tool({
            description: "List, create, or switch Git branches.",
            args: {
                ...commonArgs,
                action: tool.schema.enum(["list", "create", "switch"]).optional(),
                branch_name: tool.schema.string().optional(),
            },
            async execute(args, context) {
                const action = args.action ?? "list";
                const branchName = args.branch_name?.trim();
                const gitArgs = action === "create" && branchName
                    ? ["switch", "-c", branchName]
                    : action === "switch" && branchName
                        ? ["switch", branchName]
                        : ["branch", "-a"];
                return asJson(await runGit({
                    args: gitArgs,
                    cwd: resolveCwd(args.cwd, context.worktree),
                    maxOutputBytes: args.max_output_bytes,
                    signal: context.abort,
                }));
            },
        }),
        gitCommit: tool({
            description: "Stage files and create a Git commit using a temporary message file.",
            args: {
                ...commonArgs,
                message: tool.schema.string().min(1).describe("Commit message."),
                files: tool.schema
                    .array(tool.schema.string())
                    .optional()
                    .describe("Files to stage. Empty stages all changes."),
                amend: tool.schema.boolean().optional(),
            },
            async execute(args, context) {
                const cwd = resolveCwd(args.cwd, context.worktree);
                const cleanFiles = (args.files ?? [])
                    .map((file) => file.trim())
                    .filter((file) => file.length > 0);
                const add = await runGit({
                    args: ["add", ...(cleanFiles.length > 0 ? cleanFiles : ["-A"])],
                    cwd,
                    maxOutputBytes: args.max_output_bytes,
                    signal: context.abort,
                });
                if (!add.ok)
                    return asJson({ ok: false, add, commit: null });
                const tempDir = await mkdtemp(path.join(tmpdir(), "nushell-mcp-git-"));
                const messagePath = path.join(tempDir, "commit-message.txt");
                try {
                    await writeFile(messagePath, args.message.replace(/\r\n/g, "\n").trim());
                    const commitArgs = ["commit", "-F", messagePath, "-q"];
                    if (args.amend)
                        commitArgs.push("--amend");
                    const commit = await runGit({
                        args: commitArgs,
                        cwd,
                        maxOutputBytes: args.max_output_bytes,
                        signal: context.abort,
                    });
                    if (!commit.ok)
                        return asJson({ ok: false, add, commit });
                    const [hash, subject, branch, stat] = await Promise.all([
                        runGit({ args: ["rev-parse", "--short", "HEAD"], cwd, signal: context.abort }),
                        runGit({ args: ["log", "-1", "--format=%s"], cwd, signal: context.abort }),
                        runGit({ args: ["branch", "--show-current"], cwd, signal: context.abort }),
                        runGit({ args: ["show", "--stat", "--format=", "HEAD"], cwd, signal: context.abort }),
                    ]);
                    return asJson({
                        ok: true,
                        hash: hash.stdout || null,
                        subject: subject.stdout || null,
                        branch: branch.stdout || null,
                        stat: stat.stdout || null,
                        add,
                        commit,
                    });
                }
                finally {
                    await rm(tempDir, { recursive: true, force: true });
                }
            },
        }),
        gitStash: tool({
            description: "Push, pop, list, or drop Git stashes.",
            args: {
                ...commonArgs,
                action: tool.schema.enum(["list", "push", "pop", "drop"]).optional(),
                message: tool.schema.string().optional(),
                index: tool.schema.number().int().min(0).optional(),
            },
            async execute(args, context) {
                const action = args.action ?? "list";
                const stashRef = `stash@{${args.index ?? 0}}`;
                const gitArgs = action === "push"
                    ? ["stash", "push", ...(args.message?.trim() ? ["-m", args.message.trim()] : [])]
                    : action === "pop"
                        ? ["stash", "pop", stashRef]
                        : action === "drop"
                            ? ["stash", "drop", stashRef]
                            : ["stash", "list"];
                return asJson(await runGit({
                    args: gitArgs,
                    cwd: resolveCwd(args.cwd, context.worktree),
                    maxOutputBytes: args.max_output_bytes,
                    signal: context.abort,
                }));
            },
        }),
        gitPrecommitReview: tool({
            description: "Return a bounded staged diff review body.",
            args: {
                ...commonArgs,
                max_chars: tool.schema.number().int().min(1024).max(256000).optional(),
            },
            async execute(args, context) {
                const cwd = resolveCwd(args.cwd, context.worktree);
                const diff = await runGit({
                    args: ["diff", "--cached"],
                    cwd,
                    maxOutputBytes: args.max_chars,
                    signal: context.abort,
                });
                if (!diff.ok || !diff.stdout.trim())
                    return asJson(diff);
                const stat = await runGit({
                    args: ["diff", "--cached", "--stat"],
                    cwd,
                    maxOutputBytes: 64 * 1024,
                    signal: context.abort,
                });
                return asJson({
                    ...diff,
                    stdout: [
                        "## Staged changes summary",
                        stat.stdout,
                        "",
                        "## Staged diff",
                        diff.stdout,
                        "",
                        "Review checklist: logic errors, missing tests, secrets, unrelated files, commit scope.",
                    ].join("\n"),
                });
            },
        }),
    },
});
export default GitToolsPlugin;
export { GitToolsPlugin };
