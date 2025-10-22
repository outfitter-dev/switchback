import path from 'node:path';
import { existsSync } from 'node:fs';
import { rm, mkdir, writeFile as nodeWriteFile } from 'node:fs/promises';

interface GitResult {
  stdout: string;
  stderr: string;
  exitCode: number;
}

async function runGit(args: string[], cwd: string): Promise<GitResult> {
  const bun = globalThis.Bun;
  if (bun) {
    const proc = bun.spawn({
      cmd: ['git', ...args],
      cwd,
      stdout: 'pipe',
      stderr: 'pipe',
    });

    const [stdout, stderr] = await Promise.all([
      new Response(proc.stdout).text(),
      new Response(proc.stderr).text(),
    ]);
    const exitCode = await proc.exited;

    return { stdout, stderr, exitCode };
  }

  const { spawn } = await import('node:child_process');
  return await new Promise<GitResult>((resolve, reject) => {
    const proc = spawn('git', args, { cwd });
    let stdout = '';
    let stderr = '';

    proc.stdout?.setEncoding('utf8');
    proc.stdout?.on('data', (chunk: string) => {
      stdout += chunk;
    });
    proc.stderr?.setEncoding('utf8');
    proc.stderr?.on('data', (chunk: string) => {
      stderr += chunk;
    });

    proc.on('error', (error) => reject(error));
    proc.on('close', (code) =>
      resolve({
        stdout,
        stderr,
        exitCode: code ?? 0,
      })
    );
  });
}

/**
 * Context object for operations within an ephemeral worktree
 */
export interface WorktreeContext {
  /** Absolute path to the worktree directory */
  readonly path: string;
  /** Git reference the worktree is based on */
  readonly branch: string;
  /** Sparse-checkout pattern applied, if any */
  readonly files?: string[];
  /** Git repository root the worktree belongs to */
  readonly repoRoot: string;
}

/**
 * Options for creating an ephemeral worktree
 */
export interface CreateWorktreeOptions {
  /** Base git reference to checkout (branch, commit, tag) */
  baseBranch: string;
  /** Optional list of files to include in sparse checkout */
  files?: string[];
  /** Custom working directory for the worktree (default: .sb/worktrees/<uuid>) */
  workingDir?: string;
  /** Git repository root (default: current working directory) */
  repoRoot?: string;
}

/**
 * Error thrown when worktree operations fail
 */
export class WorktreeError extends Error {
  public override readonly cause?: Error;

  constructor(
    message: string,
    public readonly operation: string,
    cause?: Error
  ) {
    super(message);
    this.name = 'WorktreeError';
    this.cause = cause;
  }
}

/**
 * Generate a unique worktree path
 */
function generateWorktreePath(repoRoot: string): string {
  const uuid = crypto.randomUUID();
  return path.join(repoRoot, '.sb', 'worktrees', `run-${uuid}`);
}

/**
 * Execute a git command and return stdout
 */
async function execGit(args: string[], cwd: string): Promise<string> {
  const result = await runGit(args, cwd);
  if (result.exitCode !== 0) {
    throw new Error(`Git command failed: ${result.stderr.trim()}`);
  }

  return result.stdout.trim();
}

/**
 * Create an ephemeral git worktree for safe mutations
 *
 * @example
 * ```ts
 * const worktree = await createWorktree({
 *   baseBranch: 'main',
 *   files: ['src/app.ts', 'tests/app.test.ts']
 * });
 *
 * try {
 *   // Perform operations in worktree.path
 *   console.log('Working in:', worktree.path);
 * } finally {
 *   await cleanupWorktree(worktree);
 * }
 * ```
 */
export async function createWorktree(options: CreateWorktreeOptions): Promise<WorktreeContext> {
  const repoRoot = options.repoRoot ?? process.cwd();
  const worktreePath = options.workingDir ?? generateWorktreePath(repoRoot);

  try {
    // Create worktree directory structure
    const worktreeParent = path.dirname(worktreePath);
    await mkdir(worktreeParent, { recursive: true });
    const bun = globalThis.Bun;
    const gitkeepPath = path.join(worktreeParent, '.gitkeep');
    if (bun) {
      await bun.write(gitkeepPath, '');
    } else {
      await nodeWriteFile(gitkeepPath, '', 'utf8');
    }

    // Create detached worktree
    await execGit(
      ['worktree', 'add', '--detach', '--no-checkout', worktreePath, options.baseBranch],
      repoRoot
    );

    // Apply sparse checkout if files specified
    if (options.files && options.files.length > 0) {
      await execGit(['sparse-checkout', 'init', '--cone'], worktreePath);
      await execGit(['sparse-checkout', 'set', ...options.files], worktreePath);
    }

    // Checkout the branch/ref
    await execGit(['checkout', options.baseBranch], worktreePath);

    return {
      path: worktreePath,
      branch: options.baseBranch,
      files: options.files,
      repoRoot,
    };
  } catch (error) {
    // Attempt cleanup if creation failed
    try {
      if (existsSync(worktreePath)) {
        await execGit(['worktree', 'remove', '--force', worktreePath], repoRoot);
      }
    } catch {
      // Ignore cleanup errors
    }

    throw new WorktreeError(
      `Failed to create worktree: ${error instanceof Error ? error.message : String(error)}`,
      'create',
      error instanceof Error ? error : undefined
    );
  }
}

/**
 * Clean up an ephemeral worktree
 *
 * Removes the worktree from git and deletes the directory.
 * Safe to call even if the worktree has already been removed.
 */
export async function cleanupWorktree(context: WorktreeContext): Promise<void> {
  const repoRoot = context.repoRoot ?? process.cwd();

  try {
    // Remove worktree from git
    await execGit(['worktree', 'remove', '--force', context.path], repoRoot);
  } catch (error) {
    // If git worktree remove fails, try manual directory removal
    try {
      if (existsSync(context.path)) {
        await rm(context.path, { recursive: true, force: true });
      }
    } catch (rmError) {
      throw new WorktreeError(
        `Failed to cleanup worktree: ${rmError instanceof Error ? rmError.message : String(rmError)}`,
        'cleanup',
        rmError instanceof Error ? rmError : undefined
      );
    }
  }
}

/**
 * Execute a function within an ephemeral worktree context
 *
 * Automatically creates the worktree, executes the function, and cleans up
 * even if the function throws an error.
 *
 * @example
 * ```ts
 * const result = await withEphemeralWorktree(
 *   { baseBranch: 'feature-branch' },
 *   async (ctx) => {
 *     // Read files from the worktree
 *     const content = await Bun.file(path.join(ctx.path, 'src/app.ts')).text();
 *     return content;
 *   }
 * );
 * ```
 */
export async function withEphemeralWorktree<T>(
  options: CreateWorktreeOptions,
  fn: (ctx: WorktreeContext) => Promise<T>
): Promise<T> {
  const worktree = await createWorktree(options);

  try {
    return await fn(worktree);
  } finally {
    await cleanupWorktree(worktree);
  }
}
