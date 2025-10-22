import path from 'node:path';
import { mkdir, writeFile as nodeWriteFile } from 'node:fs/promises';
import type { EventTimeline } from '../observability/events';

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
 * Options for generating a git diff patch
 */
export interface GeneratePatchOptions {
  /** Base git reference */
  base: string;
  /** Head git reference (default: HEAD) */
  head?: string;
  /** Git repository root (default: current working directory) */
  repoRoot?: string;
  /** Optional event timeline for emitting patch events */
  timeline?: EventTimeline;
}

/**
 * Options for saving a patch to disk
 */
export interface SavePatchOptions {
  /** Directory to save patches (default: .sb/patches) */
  patchDir?: string;
  /** Filename for the patch (default: <timestamp>-<base>-<head>.patch) */
  filename?: string;
  /** Optional event timeline for emitting save events */
  timeline?: EventTimeline;
}

/**
 * Result of a patch generation operation
 */
export interface PatchResult {
  /** The unified diff content */
  content: string;
  /** Base git reference */
  base: string;
  /** Head git reference */
  head: string;
  /** List of files changed in the diff */
  files: string[];
  /** Path where patch was saved, if applicable */
  savedPath?: string;
}

/**
 * Error thrown when patch operations fail
 */
export class PatchError extends Error {
  public override readonly cause?: Error;

  constructor(
    message: string,
    public readonly operation: string,
    cause?: Error
  ) {
    super(message);
    this.name = 'PatchError';
    this.cause = cause;
  }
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
 * Parse changed files from git diff output
 */
function parseChangedFiles(diffOutput: string): string[] {
  const files = new Set<string>();
  const lines = diffOutput.split('\n');

  for (const line of lines) {
    // Match "diff --git a/path/to/file b/path/to/file"
    const match = line.match(/^diff --git a\/(.+) b\/(.+)$/);
    if (match?.[2]) {
      files.add(match[2]);
    }
  }

  return Array.from(files);
}

/**
 * Generate a unified diff patch between two git references
 *
 * @example
 * ```ts
 * const patch = await generatePatch({
 *   base: 'main',
 *   head: 'feature-branch',
 * });
 *
 * console.log(patch.content); // Unified diff
 * console.log(patch.files);   // ['src/app.ts', 'tests/app.test.ts']
 * ```
 */
export async function generatePatch(options: GeneratePatchOptions): Promise<PatchResult> {
  const repoRoot = options.repoRoot ?? process.cwd();
  const head = options.head ?? 'HEAD';

  try {
    // Generate unified diff
    const diffContent = await execGit(
      ['diff', '--no-color', '--unified=3', `${options.base}..${head}`],
      repoRoot
    );

    // Parse changed files
    const files = parseChangedFiles(diffContent);

    const result: PatchResult = {
      content: diffContent,
      base: options.base,
      head,
      files,
    };

    // Emit event if timeline provided
    if (options.timeline) {
      await options.timeline.emit({
        type: 'patchGenerated',
        base: options.base,
        head,
        fileCount: files.length,
        sizeBytes: diffContent.length,
      });
    }

    return result;
  } catch (error) {
    throw new PatchError(
      `Failed to generate patch: ${error instanceof Error ? error.message : String(error)}`,
      'generate',
      error instanceof Error ? error : undefined
    );
  }
}

/**
 * Save a patch to disk for review
 *
 * @example
 * ```ts
 * const patch = await generatePatch({ base: 'main', head: 'feature' });
 * const savedPath = await savePatchForReview(patch, {
 *   patchDir: '.sb/patches',
 * });
 * console.log('Patch saved to:', savedPath);
 * ```
 */
export async function savePatchForReview(
  patch: PatchResult,
  options: SavePatchOptions = {}
): Promise<string> {
  const patchDir = options.patchDir ?? path.join(process.cwd(), '.sb', 'patches');
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, -5);
  const filename =
    options.filename ?? `${timestamp}-${patch.base}-${patch.head}.patch`.replace(/\//g, '-');
  const patchPath = path.join(patchDir, filename);

  try {
    // Ensure patch directory exists
    await mkdir(patchDir, { recursive: true });

    // Write patch content
    const bun = globalThis.Bun;
    if (bun) {
      await bun.write(patchPath, patch.content);
    } else {
      await nodeWriteFile(patchPath, patch.content, 'utf8');
    }

    // Emit event if timeline provided
    if (options.timeline) {
      await options.timeline.emit({
        type: 'patchReady',
        path: patchPath,
        base: patch.base,
        head: patch.head,
        fileCount: patch.files.length,
      });
    }

    return patchPath;
  } catch (error) {
    throw new PatchError(
      `Failed to save patch: ${error instanceof Error ? error.message : String(error)}`,
      'save',
      error instanceof Error ? error : undefined
    );
  }
}

/**
 * Create a patch for review (generate + save)
 *
 * Convenience function that combines patch generation and saving.
 *
 * @example
 * ```ts
 * const result = await createPatchReview({
 *   base: 'main',
 *   head: 'feature-branch',
 *   timeline,
 * });
 *
 * console.log('Review patch at:', result.savedPath);
 * ```
 */
export async function createPatchReview(
  options: GeneratePatchOptions & SavePatchOptions
): Promise<PatchResult> {
  const patch = await generatePatch(options);
  const savedPath = await savePatchForReview(patch, options);

  return {
    ...patch,
    savedPath,
  };
}

/**
 * Get the list of changed files between two references
 *
 * Lightweight alternative to generating full patch when only file list is needed.
 *
 * @example
 * ```ts
 * const files = await getChangedFiles({ base: 'main', head: 'HEAD' });
 * console.log('Changed files:', files);
 * ```
 */
export async function getChangedFiles(
  options: Pick<GeneratePatchOptions, 'base' | 'head' | 'repoRoot'>
): Promise<string[]> {
  const repoRoot = options.repoRoot ?? process.cwd();
  const head = options.head ?? 'HEAD';

  try {
    const output = await execGit(
      ['diff', '--no-color', '--name-only', `${options.base}..${head}`],
      repoRoot
    );

    return output.split('\n').filter((line) => line.trim().length > 0);
  } catch (error) {
    throw new PatchError(
      `Failed to get changed files: ${error instanceof Error ? error.message : String(error)}`,
      'getChangedFiles',
      error instanceof Error ? error : undefined
    );
  }
}
