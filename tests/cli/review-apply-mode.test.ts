import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import type { AdapterSummary } from '../../src/adapters/types';
import { runReviewCommand } from '../../src/cli/commands/review';
import { createEventTimeline } from '../../src/observability/events';

const baseAdapter: AdapterSummary = {
  id: 'claude-code',
  name: 'Claude Code',
  binary: '/usr/local/bin/claude-code',
  version: '2.1.5',
  capabilities: {
    jsonOutput: true,
    streaming: true,
    stdin: true,
    session: false,
    network: true,
    read: true,
    grep: true,
    execute: true,
    write: true,
    git: true,
  },
  supportedIntents: ['review', 'question'],
  schemaVersion: '1.0.0',
  outputSchemas: {
    review: { schemaVersion: '1.0.0', fields: ['summary'] },
    question: { schemaVersion: '1.0.0', fields: ['answer'] },
    refactor: undefined,
    analyze: undefined,
    fix: undefined,
  },
  flags: {},
  detectedAt: Date.now(),
};

describe('review command apply mode safety', () => {
  let originalIsTTY: boolean | undefined;
  let stdinMock: any;

  beforeEach(() => {
    // Save original isTTY state
    originalIsTTY = process.stdin.isTTY;

    // Create stdin mock
    stdinMock = {
      isTTY: true,
      setRawMode: vi.fn(),
      on: vi.fn(),
      off: vi.fn(),
      once: vi.fn(),
    };
  });

  afterEach(() => {
    // Restore original state
    if (originalIsTTY !== undefined) {
      process.stdin.isTTY = originalIsTTY;
    }
    vi.restoreAllMocks();
  });

  describe('apply mode confirmation', () => {
    it('prompts for confirmation when apply mode is used in TTY', async () => {
      const timeline = createEventTimeline();

      // Mock stdin to simulate user confirming
      process.stdin.isTTY = true;
      const mockStdin = process.stdin as any;
      const originalSetRawMode = mockStdin.setRawMode;
      const originalOnce = mockStdin.once;

      mockStdin.setRawMode = vi.fn();
      mockStdin.once = vi.fn((event, callback) => {
        if (event === 'data') {
          // Simulate user typing 'y'
          setTimeout(() => callback(Buffer.from('y')), 0);
        }
      });

      const result = await runReviewCommand({
        adapters: [baseAdapter],
        mode: 'apply',
        timeline,
        json: true,
      });

      expect(result.mode).toBe('apply');
      expect(mockStdin.setRawMode).toHaveBeenCalled();

      // Restore mocks
      mockStdin.setRawMode = originalSetRawMode;
      mockStdin.once = originalOnce;
    });

    it('throws error when user cancels apply mode', async () => {
      const timeline = createEventTimeline();

      process.stdin.isTTY = true;
      const mockStdin = process.stdin as any;
      const originalSetRawMode = mockStdin.setRawMode;
      const originalOnce = mockStdin.once;
      const originalOff = mockStdin.off;

      mockStdin.setRawMode = vi.fn();
      mockStdin.off = vi.fn();
      mockStdin.once = vi.fn((event, callback) => {
        if (event === 'data') {
          // Simulate user typing 'n'
          setTimeout(() => callback(Buffer.from('n')), 0);
        }
      });

      await expect(
        runReviewCommand({
          adapters: [baseAdapter],
          mode: 'apply',
          timeline,
          json: true,
        })
      ).rejects.toThrow('Apply mode cancelled by user');

      // Restore mocks
      mockStdin.setRawMode = originalSetRawMode;
      mockStdin.once = originalOnce;
      mockStdin.off = originalOff;
    });

    it('skips confirmation when not in TTY (CI/automation)', async () => {
      const timeline = createEventTimeline();

      // Simulate non-TTY environment
      process.stdin.isTTY = false;

      const result = await runReviewCommand({
        adapters: [baseAdapter],
        mode: 'apply',
        timeline,
        json: true,
      });

      // Should proceed without prompting
      expect(result.mode).toBe('apply');
      expect(result.evaluations[0]?.permitted).toBe(true);
    });
  });

  describe('mode enforcement with apply', () => {
    it('allows adapters with write and execute capabilities in apply mode', async () => {
      const timeline = createEventTimeline();
      process.stdin.isTTY = false; // Skip confirmation

      const result = await runReviewCommand({
        adapters: [baseAdapter],
        mode: 'apply',
        timeline,
        json: true,
      });

      expect(result.evaluations[0]?.permitted).toBe(true);
      expect(result.mode).toBe('apply');
    });

    it('blocks adapters without write capability in apply mode', async () => {
      const timeline = createEventTimeline();
      process.stdin.isTTY = false; // Skip confirmation

      const readOnlyAdapter: AdapterSummary = {
        ...baseAdapter,
        id: 'codex',
        capabilities: {
          ...baseAdapter.capabilities,
          write: false,
        },
      };

      const result = await runReviewCommand({
        adapters: [readOnlyAdapter],
        mode: 'apply',
        timeline,
        json: true,
      });

      expect(result.evaluations[0]?.permitted).toBe(false);
      expect(result.evaluations[0]?.reason).toContain('write');
    });

    it('blocks adapters without execute capability in apply mode', async () => {
      const timeline = createEventTimeline();
      process.stdin.isTTY = false; // Skip confirmation

      const noExecuteAdapter: AdapterSummary = {
        ...baseAdapter,
        id: 'gemini',
        capabilities: {
          ...baseAdapter.capabilities,
          execute: false,
        },
      };

      const result = await runReviewCommand({
        adapters: [noExecuteAdapter],
        mode: 'apply',
        timeline,
        json: true,
      });

      expect(result.evaluations[0]?.permitted).toBe(false);
      expect(result.evaluations[0]?.reason).toContain('execute');
    });
  });

  describe('plan mode (default safety)', () => {
    it('defaults to plan mode for safe review operations', async () => {
      const timeline = createEventTimeline();

      const result = await runReviewCommand({
        adapters: [baseAdapter],
        // No mode specified
        timeline,
        json: true,
      });

      expect(result.mode).toBe('plan');
      expect(result.evaluations[0]?.permitted).toBe(true);
    });

    it('does not prompt for confirmation in plan mode', async () => {
      const timeline = createEventTimeline();
      process.stdin.isTTY = true;

      const mockStdin = process.stdin as any;
      const setRawModeSpy = vi.spyOn(mockStdin, 'setRawMode').mockImplementation(() => {});

      await runReviewCommand({
        adapters: [baseAdapter],
        mode: 'plan',
        timeline,
        json: true,
      });

      // Should not have called setRawMode (no prompt)
      expect(setRawModeSpy).not.toHaveBeenCalled();
    });
  });
});
