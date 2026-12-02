import { describe, it, expect } from 'vitest';
import { classifyUrgency, levelColor, levelEmoji } from './urgencyClassifier';

describe('classifyUrgency', () => {
  it('returns routine for empty text', () => {
    const r = classifyUrgency('');
    expect(r.level).toBe('routine maintenance');
    expect(r.score).toBe(0);
    expect(r.matches).toEqual([]);
  });

  it('detects emergency keywords', () => {
    const r = classifyUrgency('There is a fire and someone might die');
    expect(r.level).toBe('immediate danger or emergency');
    expect(r.score).toBeGreaterThanOrEqual(10);
  });

  it('detects urgent keywords', () => {
    const r = classifyUrgency('This is dangerous and broken');
    expect(r.score).toBeGreaterThanOrEqual(5);
  });

  it('detects routine keywords', () => {
    const r = classifyUrgency('Small pothole on the road');
    expect(r.level).toBe('routine maintenance');
  });

  it('matches multiple keywords and sums scores', () => {
    const r = classifyUrgency('Fire and death and accident');
    expect(r.matches.length).toBeGreaterThanOrEqual(3);
    expect(r.score).toBeGreaterThanOrEqual(30);
  });
});

describe('levelColor', () => {
  it('returns red for emergency', () => {
    expect(levelColor('immediate danger or emergency')).toContain('red');
  });

  it('returns orange for urgent', () => {
    expect(levelColor('urgent but not life-threatening')).toContain('orange');
  });

  it('returns green for routine', () => {
    expect(levelColor('routine maintenance')).toContain('green');
  });
});

describe('levelEmoji', () => {
  it('returns red circle for emergency', () => {
    expect(levelEmoji('immediate danger or emergency')).toBe('🔴');
  });

  it('returns orange circle for urgent', () => {
    expect(levelEmoji('urgent but not life-threatening')).toBe('🟠');
  });

  it('returns green circle for routine', () => {
    expect(levelEmoji('routine maintenance')).toBe('🟢');
  });
});