import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_SETTINGS, initialState, start, pause, tick, skip, reset, formatTime, durationOf,
} from '../src/timer.js';

const MIN = 60_000;

test('initial state is a stopped 25-minute work session', () => {
  const s = initialState();
  assert.equal(s.mode, 'work');
  assert.equal(s.remaining, 25 * MIN);
  assert.equal(s.running, false);
  assert.equal(s.completed, 0);
});

test('custom settings change durations', () => {
  const settings = { ...DEFAULT_SETTINGS, work: 50, short: 10 };
  assert.equal(initialState(settings).remaining, 50 * MIN);
  assert.equal(durationOf('short', settings), 10 * MIN);
  assert.equal(durationOf('long', settings), 15 * MIN);
});

test('start then tick counts down using wall-clock time', () => {
  let s = start(initialState(), 1_000);
  assert.equal(s.running, true);
  s = tick(s, 1_000 + 90_000);
  assert.equal(s.remaining, 25 * MIN - 90_000);
});

test('pause freezes remaining time; ticks while paused change nothing', () => {
  let s = start(initialState(), 0);
  s = pause(s, 10_000);
  assert.equal(s.running, false);
  assert.equal(s.remaining, 25 * MIN - 10_000);
  assert.deepEqual(tick(s, 999_999), s);
});

test('resume after pause continues from paused remaining', () => {
  let s = pause(start(initialState(), 0), 10_000);
  s = start(s, 50_000);
  s = tick(s, 55_000);
  assert.equal(s.remaining, 25 * MIN - 15_000);
});

test('finishing work moves to short break, counts the pomodoro, and flags completion', () => {
  let s = start(initialState(), 0);
  s = tick(s, 25 * MIN + 500);
  assert.equal(s.mode, 'short');
  assert.equal(s.remaining, 5 * MIN);
  assert.equal(s.running, false);
  assert.equal(s.completed, 1);
  assert.equal(s.justFinished, 'work');
});

test('every 4th pomodoro leads to a long break, and breaks return to work', () => {
  let s = initialState();
  const modes = [];
  for (let i = 0; i < 8; i++) { s = skip(s); modes.push(s.mode); }
  assert.deepEqual(modes, ['short', 'work', 'short', 'work', 'short', 'work', 'long', 'work']);
  assert.equal(s.completed, 4);
});

test('skipping a break does not count a pomodoro', () => {
  let s = skip(initialState()); // work -> short, completed 1
  s = skip(s);                  // short -> work
  assert.equal(s.completed, 1);
});

test('reset restores full duration of current mode and stops', () => {
  let s = start(initialState(), 0);
  s = reset(tick(s, 60_000));
  assert.equal(s.remaining, 25 * MIN);
  assert.equal(s.running, false);
});

test('formatTime rounds up to whole seconds as MM:SS', () => {
  assert.equal(formatTime(25 * MIN), '25:00');
  assert.equal(formatTime(61_000), '01:01');
  assert.equal(formatTime(500), '00:01');
  assert.equal(formatTime(0), '00:00');
});
