import { describe, expect, it, beforeEach, afterEach } from 'vitest';
import { existsSync } from 'node:fs';
import { rm, writeFile, mkdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { spawn } from 'node:child_process';
import {
  createWorktree,
  cleanupWorktree,
  withEphemeralWorktree,
  WorktreeError,
  type WorktreeContext,
} from '../../src/safety/worktree';
import { once } from 'node:events';

/**
 * Helper to execute git commands in test repo
 */
async function execGit(args: string[], cwd: string): Promise<void> {
  const proc = spawn('git', args, { cwd });
  let stderr = '';
  proc.stderr?.setEncoding('utf8');
  proc.stderr?.on('data', (chunk: string) => {
    stderr += chunk;
  });

  const [exitCode] = (await once(proc, 'close')) as [number | null];
  if ((exitCode ?? 0) !== 0) {
    throw new Error(`Git command failed: ${stderr}`);
  }
}

async function gitOutput(args: string[], cwd: string): Promise<string> {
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

  const [exitCode] = (await once(proc, 'close')) as [number | null];

  if ((exitCode ?? 0) !== 0) {
    throw new Error(`Git command failed: ${stderr}`);
  }

  return stdout;
}

/**
 * Setup a test git repository
 */
async function setupTestRepo(repoPath: string): Promise<void> {
  await mkdir(repoPath, { recursive: true });
  await execGit(['init'], repoPath);
  await execGit(['config', 'user.email', 'test@example.com'], repoPath);
  await execGit(['config', 'user.name', 'Test User'], repoPath);

  // Create initial commit
  const testFile = path.join(repoPath, 'test.txt');
  await writeFile(testFile, 'initial content\n');
  await execGit(['add', 'test.txt'], repoPath);
  await execGit(['commit', '-m', 'Initial commit'], repoPath);

  // Create a branch with changes
  await execGit(['checkout', '-b', 'feature'], repoPath);
  await writeFile(testFile, 'modified content\n');
  await execGit(['add', 'test.txt'], repoPath);
  await execGit(['commit', '-m', 'Feature commit'], repoPath);
  await execGit(['checkout', 'main'], repoPath);
}

describe('worktree management', () => {
  const testRepoPath = path.join(process.cwd(), '.test-repo');
  let cleanup: WorktreeContext | null = null;

  beforeEach(async () => {
    // Clean up any existing test repo
    if (existsSync(testRepoPath)) {
      await rm(testRepoPath, { recursive: true, force: true });
    }

    // Setup fresh test repo
    await setupTestRepo(testRepoPath);
  });

  afterEach(async () => {
    // Cleanup any created worktree
    if (cleanup) {
      try {
        await cleanupWorktree(cleanup);
      } catch {
        // Ignore cleanup errors
      }
      cleanup = null;
    }

    // Remove test repo
    if (existsSync(testRepoPath)) {
      await rm(testRepoPath, { recursive: true, force: true });
    }
  });

  describe('createWorktree', () => {
    it('creates a worktree at the specified path', async () => {
      const worktree = await createWorktree({
        baseBranch: 'feature',
        repoRoot: testRepoPath,
      });
      cleanup = worktree;

      expect(worktree.path).toBeDefined();
      expect(worktree.branch).toBe('feature');
      expect(existsSync(worktree.path)).toBe(true);
      expect(worktree.repoRoot).toBe(testRepoPath);
    });

    it('creates a worktree with sparse checkout when files specified', async () => {
      const worktree = await createWorktree({
        baseBranch: 'feature',
        files: ['test.txt'],
        repoRoot: testRepoPath,
      });
      cleanup = worktree;

      expect(worktree.files).toEqual(['test.txt']);
      const testFile = path.join(worktree.path, 'test.txt');
      expect(existsSync(testFile)).toBe(true);
    });

    it('throws WorktreeError when base branch does not exist', async () => {
      await expect(
        createWorktree({
          baseBranch: 'nonexistent',
          repoRoot: testRepoPath,
        })
      ).rejects.toThrow(WorktreeError);
    });

    it('cleans up on failure', async () => {
      const customPath = path.join(testRepoPath, '.sb', 'worktrees', 'test-failure');

      await expect(
        createWorktree({
          baseBranch: 'nonexistent',
          workingDir: customPath,
          repoRoot: testRepoPath,
        })
      ).rejects.toThrow();

      // Worktree path should not exist after failed creation
      expect(existsSync(customPath)).toBe(false);
    });
  });

  describe('cleanupWorktree', () => {
    it('removes a worktree successfully', async () => {
      const worktree = await createWorktree({
        baseBranch: 'feature',
        repoRoot: testRepoPath,
      });

      expect(existsSync(worktree.path)).toBe(true);

      await cleanupWorktree(worktree);
      cleanup = null;

      expect(existsSync(worktree.path)).toBe(false);

      const worktreeList = await gitOutput(['worktree', 'list'], testRepoPath);
      expect(worktreeList).not.toContain(worktree.path);
    });

    it('handles cleanup of already-removed worktree gracefully', async () => {
      const worktree = await createWorktree({
        baseBranch: 'feature',
        repoRoot: testRepoPath,
      });

      // Remove manually first
      await rm(worktree.path, { recursive: true, force: true });

      // Cleanup should still succeed
      await expect(cleanupWorktree(worktree)).resolves.toBeUndefined();
      cleanup = null;
    });
  });

  describe('withEphemeralWorktree', () => {
    it('executes function in worktree context and cleans up', async () => {
      let capturedPath: string | undefined;

      const result = await withEphemeralWorktree(
        { baseBranch: 'feature', repoRoot: testRepoPath },
        async (ctx) => {
          capturedPath = ctx.path;
          expect(existsSync(ctx.path)).toBe(true);
          return 'success';
        }
      );

      expect(result).toBe('success');
      expect(capturedPath).toBeDefined();
      expect(existsSync(capturedPath!)).toBe(false);
    });

    it('cleans up even when function throws error', async () => {
      let capturedPath: string | undefined;

      await expect(
        withEphemeralWorktree({ baseBranch: 'feature', repoRoot: testRepoPath }, async (ctx) => {
          capturedPath = ctx.path;
          throw new Error('Test error');
        })
      ).rejects.toThrow('Test error');

      expect(capturedPath).toBeDefined();
      expect(existsSync(capturedPath!)).toBe(false);
    });

    it('allows reading files from the worktree', async () => {
      const content = await withEphemeralWorktree(
        { baseBranch: 'feature', repoRoot: testRepoPath },
        async (ctx) => {
          const testFile = path.join(ctx.path, 'test.txt');
          return await readFile(testFile, 'utf8');
        }
      );

      expect(content).toContain('modified content');
    });
  });
});
