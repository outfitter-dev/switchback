import { describe, expect, it, vi } from 'vitest';

import type { AdapterSummary } from '../../src/adapters/types';
import { runReviewCommand } from '../../src/cli/commands/review';
import { listReducers } from '../../src/reducers';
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
    git: false,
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

describe('runReviewCommand', () => {
  it('evaluates adapters against the chosen mode', async () => {
    const timeline = createEventTimeline();
    const logSpy = vi.spyOn(console, 'log').mockImplementation(() => {});

    const result = await runReviewCommand({
      adapters: [baseAdapter],
      mode: 'plan',
      timeline,
    });

    expect(result.evaluations[0]?.permitted).toBe(true);
    expect(result.modeDisplay).toBe('plan');
    expect(logSpy).toHaveBeenCalled();
    logSpy.mockRestore();
  });

  it('reports violations when mode requirements fail', async () => {
    const timeline = createEventTimeline();
    const adapter: AdapterSummary = {
      ...baseAdapter,
      id: 'amp',
      capabilities: {
        ...baseAdapter.capabilities,
        write: false,
      },
    };

    const result = await runReviewCommand({
      adapters: [adapter],
      mode: 'edit',
      reports: ['consolidate'],
      timeline,
      json: true,
    });

    expect(result.evaluations[0]?.permitted).toBe(false);
    expect(result.evaluations[0]?.reason).toContain('write');
    expect(result.reducerResults?.[0]?.reducerId).toBe('consolidate');
  });

  it('lists available reducers', () => {
    expect(listReducers().sort()).toEqual(['consolidate', 'summary']);
  });

  it('emits reducerCompleted event on successful reduction', async () => {
    const timeline = createEventTimeline();

    const result = await runReviewCommand({
      adapters: [baseAdapter],
      mode: 'plan',
      reports: ['consolidate', 'summary'],
      timeline,
      json: true,
    });

    const events = timeline.getEvents();
    const reducerEvents = events.filter((e) => e.type === 'reducerCompleted');

    expect(reducerEvents.length).toBeGreaterThanOrEqual(1);
    const event = reducerEvents[0];
    expect(event).toBeDefined();

    if (event?.type === 'reducerCompleted') {
      expect(event.reducerId).toBe('consolidate');
      expect(event.durationMs).toBeGreaterThanOrEqual(0);
      expect(typeof event.durationMs).toBe('number');
      expect(event.result).toMatchObject({
        reducerId: 'consolidate',
        summary: expect.any(String),
      });
      expect(result.reducerResults?.length).toBeGreaterThanOrEqual(1);
      expect(event.result).toEqual(result.reducerResults?.[0]);
    }
  });

  it('emits reducerFailed event when reducer throws error', async () => {
    const timeline = createEventTimeline();

    // Create an invalid scenario - use an invalid reducer ID that will throw
    await expect(
      runReviewCommand({
        adapters: [baseAdapter],
        mode: 'plan',
        // @ts-expect-error - intentionally using invalid reducer ID to trigger error
        reports: ['invalid-reducer'],
        timeline,
        json: true,
      })
    ).rejects.toThrow('Unknown reducer');

    const events = timeline.getEvents();
    const failedEvents = events.filter((e) => e.type === 'reducerFailed');

    expect(failedEvents).toHaveLength(1);
    const event = failedEvents[0];
    expect(event).toBeDefined();

    if (event?.type === 'reducerFailed') {
      expect(event.reducerId).toBe('invalid-reducer');
      expect(event.error).toContain('Unknown reducer');
      expect(typeof event.durationMs).toBe('number');
    }
  });
});
