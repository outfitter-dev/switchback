import { describe, expect, it, beforeEach, afterEach } from 'vitest';
import { existsSync } from 'node:fs';
import { rm, writeFile, mkdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { spawn } from 'node:child_process';
import {
  generatePatch,
  savePatchForReview,
  createPatchReview,
  getChangedFiles,
  PatchError,
} from '../../src/safety/patch';
import { createEventTimeline } from '../../src/observability/events';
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

/**
 * Setup a test git repository with commits
 */
async function setupTestRepo(repoPath: string): Promise<void> {
  await mkdir(repoPath, { recursive: true });
  await execGit(['init'], repoPath);
  await execGit(['config', 'user.email', 'test@example.com'], repoPath);
  await execGit(['config', 'user.name', 'Test User'], repoPath);

  // Create initial commit on main
  const file1 = path.join(repoPath, 'file1.txt');
  await writeFile(file1, 'initial content\n');
  await execGit(['add', 'file1.txt'], repoPath);
  await execGit(['commit', '-m', 'Initial commit'], repoPath);

  // Create a feature branch with changes
  await execGit(['checkout', '-b', 'feature'], repoPath);
  await writeFile(file1, 'modified content\n');

  const file2 = path.join(repoPath, 'file2.txt');
  await writeFile(file2, 'new file\n');

  await execGit(['add', '.'], repoPath);
  await execGit(['commit', '-m', 'Feature changes'], repoPath);

  await execGit(['checkout', 'main'], repoPath);
}

describe('patch generation', () => {
  const testRepoPath = path.join(process.cwd(), '.test-patch-repo');

  beforeEach(async () => {
    // Clean up any existing test repo
    if (existsSync(testRepoPath)) {
      await rm(testRepoPath, { recursive: true, force: true });
    }

    // Setup fresh test repo
    await setupTestRepo(testRepoPath);
  });

  afterEach(async () => {
    // Remove test repo
    if (existsSync(testRepoPath)) {
      await rm(testRepoPath, { recursive: true, force: true });
    }
  });

  describe('generatePatch', () => {
    it('generates a unified diff between branches', async () => {
      const patch = await generatePatch({
        base: 'main',
        head: 'feature',
        repoRoot: testRepoPath,
      });

      expect(patch.content).toBeDefined();
      expect(patch.content).toContain('diff --git');
      expect(patch.base).toBe('main');
      expect(patch.head).toBe('feature');
      expect(patch.files).toContain('file1.txt');
      expect(patch.files).toContain('file2.txt');
    });

    it('uses HEAD as default head reference', async () => {
      // Checkout feature branch
      await execGit(['checkout', 'feature'], testRepoPath);

      const patch = await generatePatch({
        base: 'main',
        repoRoot: testRepoPath,
      });

      expect(patch.head).toBe('HEAD');
      expect(patch.files).toContain('file1.txt');
      expect(patch.files).toContain('file2.txt');
    });

    it('emits patchGenerated event when timeline provided', async () => {
      const timeline = createEventTimeline();

      const patch = await generatePatch({
        base: 'main',
        head: 'feature',
        repoRoot: testRepoPath,
        timeline,
      });

      const events = timeline.getEvents();
      const patchEvents = events.filter((e) => e.type === 'patchGenerated');

      expect(patchEvents).toHaveLength(1);
      const event = patchEvents[0];

      if (event?.type === 'patchGenerated') {
        expect(event.base).toBe('main');
        expect(event.head).toBe('feature');
        expect(event.fileCount).toBe(2);
        expect(event.sizeBytes).toBe(patch.content.length);
      }
    });

    it('throws PatchError when base ref does not exist', async () => {
      await expect(
        generatePatch({
          base: 'nonexistent',
          head: 'feature',
          repoRoot: testRepoPath,
        })
      ).rejects.toThrow(PatchError);
    });
  });

  describe('savePatchForReview', () => {
    it('saves patch to disk with default filename', async () => {
      const patch = await generatePatch({
        base: 'main',
        head: 'feature',
        repoRoot: testRepoPath,
      });

      const patchDir = path.join(testRepoPath, '.sb', 'patches');
      const savedPath = await savePatchForReview(patch, { patchDir });

      expect(existsSync(savedPath)).toBe(true);
      expect(savedPath).toContain('.sb/patches');
      expect(savedPath).toContain('.patch');

      const content = await readFile(savedPath, 'utf-8');
      expect(content).toBe(patch.content);
    });

    it('saves patch with custom filename', async () => {
      const patch = await generatePatch({
        base: 'main',
        head: 'feature',
        repoRoot: testRepoPath,
      });

      const patchDir = path.join(testRepoPath, '.sb', 'patches');
      const savedPath = await savePatchForReview(patch, {
        patchDir,
        filename: 'custom-patch.patch',
      });

      expect(savedPath).toContain('custom-patch.patch');
      expect(existsSync(savedPath)).toBe(true);
    });

    it('emits patchReady event when timeline provided', async () => {
      const timeline = createEventTimeline();
      const patch = await generatePatch({
        base: 'main',
        head: 'feature',
        repoRoot: testRepoPath,
      });

      const patchDir = path.join(testRepoPath, '.sb', 'patches');
      await savePatchForReview(patch, { patchDir, timeline });

      const events = timeline.getEvents();
      const readyEvents = events.filter((e) => e.type === 'patchReady');

      expect(readyEvents).toHaveLength(1);
      const event = readyEvents[0];

      if (event?.type === 'patchReady') {
        expect(event.base).toBe('main');
        expect(event.head).toBe('feature');
        expect(event.fileCount).toBe(2);
        expect(event.path).toContain('.sb/patches');
      }
    });
  });

  describe('createPatchReview', () => {
    it('generates and saves patch in one operation', async () => {
      const patchDir = path.join(testRepoPath, '.sb', 'patches');
      const result = await createPatchReview({
        base: 'main',
        head: 'feature',
        repoRoot: testRepoPath,
        patchDir,
      });

      expect(result.savedPath).toBeDefined();
      expect(existsSync(result.savedPath!)).toBe(true);
      expect(result.files).toContain('file1.txt');
      expect(result.files).toContain('file2.txt');

      const content = await readFile(result.savedPath!, 'utf-8');
      expect(content).toBe(result.content);
    });

    it('emits both patchGenerated and patchReady events', async () => {
      const timeline = createEventTimeline();
      const patchDir = path.join(testRepoPath, '.sb', 'patches');

      await createPatchReview({
        base: 'main',
        head: 'feature',
        repoRoot: testRepoPath,
        patchDir,
        timeline,
      });

      const events = timeline.getEvents();
      const generatedEvents = events.filter((e) => e.type === 'patchGenerated');
      const readyEvents = events.filter((e) => e.type === 'patchReady');

      expect(generatedEvents).toHaveLength(1);
      expect(readyEvents).toHaveLength(1);
    });
  });

  describe('getChangedFiles', () => {
    it('returns list of changed files between refs', async () => {
      const files = await getChangedFiles({
        base: 'main',
        head: 'feature',
        repoRoot: testRepoPath,
      });

      expect(files).toHaveLength(2);
      expect(files).toContain('file1.txt');
      expect(files).toContain('file2.txt');
    });

    it('uses HEAD as default head reference', async () => {
      await execGit(['checkout', 'feature'], testRepoPath);

      const files = await getChangedFiles({
        base: 'main',
        repoRoot: testRepoPath,
      });

      expect(files).toHaveLength(2);
    });

    it('throws PatchError when base ref does not exist', async () => {
      await expect(
        getChangedFiles({
          base: 'nonexistent',
          head: 'feature',
          repoRoot: testRepoPath,
        })
      ).rejects.toThrow(PatchError);
    });
  });
});
