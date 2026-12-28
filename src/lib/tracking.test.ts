import { makeItem } from '@/lib/__fixtures__/item';

import {
  changeScore,
  changeStatus,
  describeProgress,
  parseDate,
  parseProgress,
  progressToText,
  scoreLevel,
  scoreOf,
  scoreOfItem,
  stepProgress,
  todayDate,
} from './tracking';

describe('progress', () => {
  it('stores game hours as minutes and shows them with one decimal', () => {
    expect(parseProgress('game', '26.5')).toEqual({ ok: true, value: 1590 });
    expect(parseProgress('game', '26,5')).toEqual({ ok: true, value: 1590 });
    expect(progressToText('game', 1590)).toBe('26.5');
    expect(parseProgress('anime', '1.5').ok).toBe(false);
    expect(parseProgress('anime', ' ')).toEqual({ ok: true, value: null });
  });

  it('describes the progress with its total and unit', () => {
    expect(describeProgress(makeItem({ type: 'anime', progress: 12, progressTotal: 13 }))).toBe('12/13 episodes');
    expect(describeProgress(makeItem({ type: 'book', progress: 120, pageCount: 494 }))).toBe('120/494 pages');
    expect(describeProgress(makeItem({ type: 'game', progress: 1590 }))).toBe('26.5 h');
    expect(describeProgress(makeItem({ type: 'movie', progress: 1 }))).toBeNull();
    expect(describeProgress(makeItem({ type: 'manga' }))).toBeNull();
  });

  it('moves one unit without leaving the valid range', () => {
    expect(stepProgress(makeItem({ type: 'anime' }), -1)).toBe(0);
    expect(stepProgress(makeItem({ type: 'anime', progress: 13, progressTotal: 13 }), 1)).toBe(13);
    expect(stepProgress(makeItem({ type: 'anime', progress: 20, progressTotal: 13 }), 1)).toBe(20);
    expect(stepProgress(makeItem({ type: 'game', progress: 90 }), 1)).toBe(150);
  });
});

describe('score', () => {
  it('shows a rating from 0 to 100 as a whole score from 1 to 10', () => {
    expect([0, 4, 15, 94, 95, 100].map(scoreOf)).toEqual([1, 1, 2, 9, 10, 10]);
    expect(scoreOf(null)).toBeNull();
  });

  it('can only be set on completed or dropped items', () => {
    expect(changeScore(makeItem({ status: 'completed' }), 9)).toEqual({ rating: 90 });
    expect(changeScore(makeItem({ status: 'dropped', rating: 20 }), null)).toEqual({ rating: null });
    for (const status of ['planned', 'in_progress', 'paused', null] as const) {
      expect(changeScore(makeItem({ status }), 9)).toEqual({});
      expect(scoreOfItem(makeItem({ status, rating: 90 }))).toBeNull();
    }
  });

  it('keeps a more precise rating when the same score is chosen', () => {
    expect(changeScore(makeItem({ status: 'completed', rating: 94 }), 9)).toEqual({});
  });

  it('has three levels', () => {
    expect([1, 3, 4, 6, 7, 10].map(scoreLevel)).toEqual(['low', 'low', 'mid', 'mid', 'high', 'high']);
  });
});

describe('fields', () => {
  it('accepts only real calendar dates', () => {
    expect(parseDate('2026-12-28')).toEqual({ ok: true, value: '2026-12-28' });
    expect(parseDate('2026-02-30').ok).toBe(false);
    expect(parseDate('28/12/2026').ok).toBe(false);
  });

  it('gives today in local time', () => {
    expect(todayDate(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05');
  });
});

describe('changeStatus', () => {
  const today = '2026-12-28';

  it('clears the status only when asked to', () => {
    expect(changeStatus(makeItem({ status: 'paused' }), null, today)).toEqual({ status: null });
    expect(changeStatus(makeItem({ status: 'paused' }), 'paused', today)).toEqual({});
  });

  it('fills in dates when moving forward from a tracked status', () => {
    expect(changeStatus(makeItem({ status: 'planned' }), 'in_progress', today)).toEqual({
      status: 'in_progress',
      startedAt: today,
    });
    expect(changeStatus(makeItem({ type: 'game', status: 'in_progress' }), 'completed', today)).toEqual({
      status: 'completed',
      finishedAt: today,
    });
  });

  it('does not invent a date for an unclassified item, and completes its progress', () => {
    expect(changeStatus(makeItem({ type: 'anime', progressTotal: 12 }), 'completed', today)).toEqual({
      status: 'completed',
      progress: 12,
    });
  });

  it('keeps dates that are already set', () => {
    const item = makeItem({ status: 'in_progress', finishedAt: '2020-01-01' });
    expect(changeStatus(item, 'completed', today)).toEqual({ status: 'completed' });
  });
});
