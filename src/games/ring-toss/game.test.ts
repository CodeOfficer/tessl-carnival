import { describe, expect, it } from 'vitest';
import {
  FLIGHT_TIME,
  NECK_RADIUS,
  RINGS_PER_ROUND,
  SWAY,
  createState,
  ringerAt,
  step,
  swayOffset,
  throwRing,
} from './game';

describe('ring toss', () => {
  it('starts with a full set of rings, no score and three rows of bottles', () => {
    const state = createState();
    expect(state.ringsLeft).toBe(RINGS_PER_ROUND);
    expect(state.score).toBe(0);
    expect(state.phase).toBe('playing');
    expect(new Set(state.bottles.map((b) => b.y)).size).toBe(3);
  });

  it('scores bottles further back higher', () => {
    const { bottles } = createState();
    const back = bottles.reduce((a, b) => (b.y < a.y ? b : a));
    const front = bottles.reduce((a, b) => (b.y > a.y ? b : a));
    expect(back.points).toBe(30);
    expect(front.points).toBe(10);
  });

  it('uses one ring per throw', () => {
    const state = createState();
    expect(throwRing(state, 400, 200)).toBe(true);
    expect(state.ringsLeft).toBe(RINGS_PER_ROUND - 1);
    expect(state.ring).not.toBeNull();
  });

  it('throws one ring at a time', () => {
    const state = createState();
    throwRing(state, 400, 200);
    expect(throwRing(state, 400, 200)).toBe(false);
    expect(state.ringsLeft).toBe(RINGS_PER_ROUND - 1);
  });

  it('cannot throw once the rings run out', () => {
    const state = createState();
    state.ringsLeft = 0;
    expect(throwRing(state, 400, 200)).toBe(false);
    expect(state.ring).toBeNull();
  });

  it('shifts the landing spot by the sway', () => {
    const state = createState();
    state.time = 0.4;
    throwRing(state, 400, 200);
    expect(state.ring?.toX).toBeCloseTo(400 + swayOffset(0.4));
  });

  it('never sways further than SWAY', () => {
    for (let t = 0; t < 10; t += 0.1) {
      expect(Math.abs(swayOffset(t))).toBeLessThanOrEqual(SWAY);
    }
  });

  it('scores a ring that lands on a bottle neck', () => {
    const state = createState();
    const bottle = state.bottles[0];
    throwRing(state, bottle.x - swayOffset(0), bottle.y);
    step(state, FLIGHT_TIME);
    expect(state.score).toBe(bottle.points);
    expect(state.ring).toBeNull();
    expect(state.landed).toEqual([{ x: bottle.x, y: bottle.y, ringer: true }]);
  });

  it('scores nothing for a ring that misses every neck', () => {
    const state = createState();
    throwRing(state, 10, 450);
    step(state, FLIGHT_TIME);
    expect(state.score).toBe(0);
    expect(state.landed[0].ringer).toBe(false);
  });

  it('keeps the ring in the air until its flight is over', () => {
    const state = createState();
    throwRing(state, 400, 200);
    step(state, FLIGHT_TIME / 2);
    expect(state.ring).not.toBeNull();
    expect(state.landed).toHaveLength(0);
  });

  it('detects a ringer inside the neck and a miss outside it', () => {
    const { bottles } = createState();
    const bottle = bottles[0];
    expect(ringerAt(bottles, bottle.x + NECK_RADIUS - 1, bottle.y)).toBe(bottle);
    expect(ringerAt(bottles, bottle.x + NECK_RADIUS + 1, bottle.y)).toBeUndefined();
  });

  it('ends the round when the last ring has landed', () => {
    const state = createState(1);
    throwRing(state, 400, 200);
    step(state, FLIGHT_TIME / 2);
    expect(state.phase).toBe('playing');
    step(state, FLIGHT_TIME);
    expect(state.phase).toBe('over');
  });

  it('cannot throw once the round is over', () => {
    const state = createState(1);
    throwRing(state, 400, 200);
    step(state, FLIGHT_TIME);
    state.ringsLeft = 1;
    expect(throwRing(state, 400, 200)).toBe(false);
  });
});
