import { describe, expect, it } from 'vitest';
import { buildGuideText, buildMatchRecap, explainLastBall, getGuideLabels } from '../src/cricketGuide.mjs';

describe('cricket guide', () => {
  it('explains wickets, boundaries, extras, and empty ball data in plain language', () => {
    expect(explainLastBall({ kind: 'wicket', is_wicket: 1 }, 'en')).toContain('A wicket fell');
    expect(explainLastBall({ kind: 'four', runs_total: 4 }, 'en')).toContain('Four runs');
    expect(explainLastBall({ kind: 'wide', is_legal: 0 }, 'en')).toContain('extra ball');
    expect(explainLastBall(null, 'en')).toBe('There is no ball information yet.');
  });

  it('builds spoken text in the selected language', () => {
    const score = { team: 'Mumbai Hawks', runs: 42, wickets: 1, overs: '5.2' };
    const lastBall = { kind: 'single', runs_total: 1, is_legal: 1 };
    expect(buildGuideText(score, lastBall, 'hi')).toContain('42 रन');
    expect(buildGuideText(score, lastBall, 'te')).toContain('42 పరుగులు');
  });

  it('provides translated labels for voice controls', () => {
    expect(getGuideLabels('hi').listen).toBe('स्कोर और आखिरी गेंद सुनें');
    expect(getGuideLabels('te').explain).toBe('చివరి బంతిని వివరించండి');
  });

  it('recaps the score and only the three most recent wickets or boundaries', () => {
    const score = { team: 'Mumbai Hawks', runs: 42, wickets: 1, overs: '5.2' };
    const events = [
      { over: '1.1', kind: 'wicket', is_wicket: 1, runs_total: 0 },
      { over: '1.2', kind: 'four', is_wicket: 0, runs_total: 4 },
      { over: '1.3', kind: 'dot', is_wicket: 0, runs_total: 0 },
      { over: '1.4', kind: 'six', is_wicket: 0, runs_total: 6 },
      { over: '1.5', kind: 'four', is_wicket: 0, runs_total: 4 }
    ];
    const recap = buildMatchRecap(score, events);
    expect(recap).toContain('42 runs and 1 wicket');
    expect(recap).not.toContain('Over 1.1');
    expect(recap).toContain('Over 1.2: four runs.');
    expect(recap).toContain('Over 1.4: six runs.');
    expect(recap).toContain('Over 1.5: four runs.');
  });

  it('gives an empty-state recap when no recent key moments exist', () => {
    const recap = buildMatchRecap(
      { team: 'Mumbai Hawks', runs: 0, wickets: 0, overs: '0.0' },
      [{ over: '0.1', kind: 'dot', is_wicket: 0, runs_total: 0 }]
    );
    expect(recap).toContain('No wicket or boundary');
  });
});
