import { makeItem } from '@/lib/__fixtures__/item';

import {
  changeScore,
  changeStatus,
  cleanSeasonRatings,
  dateFromText,
  dateToText,
  formatDate,
  isCalendarDate,
  isFinishDate,
  isSetAside,
  lastDayOf,
  parseProgress,
  progressToText,
  ratingOf,
  scoreLevel,
  scoreOf,
  scoreOfItem,
  statusChoices,
  stepProgress,
  summarizeTracking,
  todayDate,
  withStatus,
} from './tracking';

describe('progress', () => {
  it('stores game hours as minutes and shows them with one decimal', () => {
    expect(parseProgress('game', '26.5')).toEqual({ ok: true, value: 1590 });
    expect(parseProgress('game', '26,5')).toEqual({ ok: true, value: 1590 });
    expect(progressToText('game', 1590)).toBe('26.5');
    expect(parseProgress('anime', '1.5').ok).toBe(false);
    expect(parseProgress('anime', ' ')).toEqual({ ok: true, value: null });
  });

  it('shows a bar with the count while the total is known', () => {
    const anime = { type: 'anime', status: 'in_progress', progress: 6, progressTotal: 12 } as const;
    expect(summarizeTracking(anime)).toEqual({
      completed: false, label: null, ratio: 0.5, amount: '6/12', spoken: 'In progress, 6/12 episodes',
    });
    expect(summarizeTracking({ ...anime, progress: null })).toMatchObject({ ratio: 0, amount: '0/12' });
    expect(summarizeTracking({ ...anime, status: 'paused' })).toMatchObject({ label: 'Paused', ratio: 0.5 });
    expect(summarizeTracking({ ...anime, progress: 20 })).toMatchObject({ ratio: 1, amount: '20/12' });
    expect(summarizeTracking({ ...anime, progressTotal: null })).toMatchObject({
      label: 'In progress', ratio: null, amount: '6 episodes',
    });
  });

  it('shows only the amount of a completed item', () => {
    const anime = { type: 'anime', status: 'completed', progress: 12, progressTotal: 12 } as const;
    expect(summarizeTracking(anime)).toMatchObject({ completed: true, label: null, ratio: null, amount: '12 episodes' });
    expect(summarizeTracking({ ...anime, progress: null })).toMatchObject({ amount: '12 episodes' });
    expect(summarizeTracking({ ...anime, progress: 1, progressTotal: 1 })).toMatchObject({ amount: '1 episode' });
    expect(summarizeTracking({ ...anime, progress: 10 })).toMatchObject({ amount: '10/12 episodes' });
    expect(summarizeTracking({ ...anime, type: 'game', progress: 1590, progressTotal: null })).toMatchObject({ amount: '26.5 h' });
    expect(summarizeTracking({ ...anime, type: 'movie', progress: null, progressTotal: null })).toMatchObject({ label: 'Completed', amount: null });
  });

  it('shows the backlog for an item without a status, and nothing for a group with several', () => {
    const anime = { type: 'anime', status: null, progress: null, progressTotal: 12 } as const;
    expect(summarizeTracking(anime)).toMatchObject({ label: 'Backlog', ratio: null, amount: null, spoken: 'Backlog' });
    expect(summarizeTracking({ ...anime, status: 'mixed' })).toBeNull();
    expect(summarizeTracking({ ...anime, status: 'mixed', progress: 6 })).toMatchObject({ label: null, amount: '6/12' });
    expect(summarizeTracking({ ...anime, status: 'planned' })).toMatchObject({ label: 'Planned', ratio: null, amount: null });
  });

  it('has no bar for what is up to date, until there is something new', () => {
    const series = { type: 'series', status: 'up_to_date', progress: 26, progressTotal: 26 } as const;
    expect(summarizeTracking(series)).toEqual({
      completed: false, label: 'Up to date', ratio: null, amount: '26 episodes', spoken: 'Up to date, 26 episodes',
    });
    expect(summarizeTracking({ ...series, progressTotal: 34 })).toMatchObject({ label: 'Up to date', ratio: 26 / 34, amount: '26/34' });
    expect(summarizeTracking({ ...series, progress: null })).toMatchObject({ label: 'Up to date', ratio: null, amount: null });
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

  it('can only be set on what is completed, up to date or dropped', () => {
    expect(changeScore(makeItem({ status: 'completed' }), 9)).toEqual({ rating: 90 });
    expect(changeScore(makeItem({ status: 'up_to_date' }), 9)).toEqual({ rating: 90 });
    expect(changeScore(makeItem({ status: 'dropped', rating: 20 }), null)).toEqual({ rating: null });
    for (const status of ['planned', 'in_progress', 'paused', 'skipped', null] as const) {
      expect(changeScore(makeItem({ status }), 9)).toEqual({});
      expect(scoreOfItem(makeItem({ status, rating: 90 }))).toBeNull();
    }
  });

  it('keeps a more precise rating when the same score is chosen', () => {
    expect(changeScore(makeItem({ status: 'completed', rating: 94 }), 9)).toEqual({});
  });

  it('is the average of the seasons for a series without its own', () => {
    const seasonRatings = [{ season: 1, rating: 90 }, { season: 2, rating: 80 }, { season: 3, rating: 70 }];
    const series = makeItem({ type: 'series', status: 'up_to_date', seasonRatings });
    expect(ratingOf(series)).toBe(80);
    expect(scoreOfItem(series)).toBe(8);
    expect(scoreOfItem({ ...series, rating: 100 })).toBe(10);
    expect(scoreOfItem({ ...series, status: 'in_progress' })).toBeNull();
    // Choosing the average makes it the score of the user, and taking it away goes back to the average.
    expect(changeScore(series, 8)).toEqual({ rating: 80 });
    expect(changeScore({ ...series, rating: 100 }, null)).toEqual({ rating: null });
  });

  it('reads the ratings of the seasons from outside', () => {
    const values = [{ season: 2, rating: 80 }, { season: 1, rating: 101 }, { season: 0, rating: 50 }, null, 'x', { season: 1, rating: 90 }, { season: 2, rating: 70 }];
    expect(cleanSeasonRatings('series', values)).toEqual([{ season: 1, rating: 90 }, { season: 2, rating: 70 }]);
    expect(cleanSeasonRatings('anime', values)).toEqual([]);
  });

  it('has three levels', () => {
    expect([1, 3, 4, 6, 7, 10].map(scoreLevel)).toEqual(['low', 'low', 'mid', 'mid', 'high', 'high']);
  });
});

describe('dates', () => {
  it('accepts only real calendar dates', () => {
    expect(isCalendarDate('2026-12-28')).toBe(true);
    expect(isCalendarDate('2026-02-30')).toBe(false);
    expect(isCalendarDate('28/12/2026')).toBe(false);
    expect(isCalendarDate('2014')).toBe(false);
    expect(['2026-12-28', '2014', '201', '3014', '2014-05'].map(isFinishDate)).toEqual([true, true, false, false, false]);
    expect(['2014', '2014-05-01'].map(lastDayOf)).toEqual(['2014-12-31', '2014-05-01']);
  });

  it('gives today in local time', () => {
    expect(todayDate(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05');
  });

  it('goes to the calendar and back without moving to another day', () => {
    for (const text of ['2026-01-01', '2024-02-29', '2026-12-31']) {
      expect(dateToText(dateFromText(text))).toBe(text);
    }
    expect(dateFromText('2026-12-28').getDate()).toBe(28);
  });

  it('shows a date with the name of the month', () => {
    expect(formatDate('2026-12-28')).toBe('28 Dec 2026');
    expect(formatDate('2026-01-05')).toBe('5 Jan 2026');
    expect(formatDate('2014')).toBe('2014');
  });
});

describe('changeStatus', () => {
  const today = '2026-12-28';

  it('clears the status only when asked to', () => {
    expect(changeStatus(makeItem({ status: 'paused' }), null, today)).toEqual({ status: null });
    expect(changeStatus(makeItem({ status: 'paused' }), 'paused', today)).toEqual({});
  });

  it('fills in the start date when something starts, and the finish date when it ends', () => {
    for (const status of ['planned', null] as const) {
      expect(changeStatus(makeItem({ status }), 'in_progress', today)).toEqual({ status: 'in_progress', startedAt: today });
    }
    expect(changeStatus(makeItem({ status: 'paused' }), 'in_progress', today)).toEqual({ status: 'in_progress' });
    expect(changeStatus(makeItem({ type: 'game', status: 'in_progress' }), 'completed', today)).toEqual({
      status: 'completed',
      finishedAt: today,
    });
  });

  it('does not invent when something in the backlog was completed, and completes its progress', () => {
    expect(changeStatus(makeItem({ type: 'anime', progressTotal: 12 }), 'completed', today)).toEqual({
      status: 'completed',
      progress: 12,
    });
  });

  it('is up to date with the episodes that are out, without inventing dates', () => {
    const series = makeItem({ type: 'series', status: 'in_progress', progress: 20, progressTotal: 26 });
    expect(changeStatus(series, 'up_to_date', today)).toEqual({ status: 'up_to_date', progress: 26 });
    // In the middle of a season, the total has episodes that are not out yet.
    expect(changeStatus(series, 'up_to_date', today, 22)).toEqual({ status: 'up_to_date', progress: 22 });
    expect(changeStatus(series, 'up_to_date', today, 34)).toEqual({ status: 'up_to_date', progress: 34, progressTotal: 34 });
    expect(changeStatus({ ...series, progressTotal: null }, 'up_to_date', today)).toEqual({ status: 'up_to_date' });
    expect(changeStatus({ ...series, type: 'anime' }, 'up_to_date', today)).toEqual({ status: 'up_to_date' });
    // It started and ended long before these changes.
    expect(changeStatus({ ...series, status: 'up_to_date' }, 'in_progress', today)).toEqual({ status: 'in_progress' });
    expect(changeStatus({ ...series, status: 'up_to_date' }, 'completed', today)).toEqual({ status: 'completed', progress: 26 });
  });

  it('offers to be up to date only where more can come', () => {
    const has = (type: Parameters<typeof statusChoices>[0]) => statusChoices(type).some(({ value }) => value === 'up_to_date');
    expect((['book', 'game', 'anime', 'manga', 'series', 'movie'] as const).filter(has)).toEqual(['anime', 'manga', 'series']);
    expect(statusChoices('movie').map(({ value }) => value)).toEqual([null, 'planned', 'in_progress', 'completed', 'paused', 'dropped', 'skipped']);
  });

  it('gives the same to something new', () => {
    const anime = { type: 'anime', barcode: null, title: 'Frieren', source: 'anilist', progressTotal: 28 } as const;
    expect(withStatus(anime, 'in_progress', today)).toEqual({ ...anime, status: 'in_progress', startedAt: today });
    expect(withStatus(anime, 'completed', today)).toEqual({ ...anime, status: 'completed', progress: 28 });
    expect(withStatus(anime, null, today)).toEqual(anime);
  });

  it('sets aside only what is paused, dropped or skipped', () => {
    const statuses = [null, 'planned', 'in_progress', 'up_to_date', 'completed', 'paused', 'dropped', 'skipped', 'mixed'] as const;
    expect(statuses.filter(isSetAside)).toEqual(['paused', 'dropped', 'skipped']);
  });

  it('keeps dates that are already set', () => {
    const item = makeItem({ status: 'in_progress', finishedAt: '2020-01-01' });
    expect(changeStatus(item, 'completed', today)).toEqual({ status: 'completed' });
  });
});
