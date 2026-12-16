// Pure Pomodoro state machine. All functions return new state; time is passed in (ms).

export const DEFAULT_SETTINGS = Object.freeze({ work: 25, short: 5, long: 15, longEvery: 4 });

export const durationOf = (mode, settings = DEFAULT_SETTINGS) => settings[mode] * 60_000;

export function initialState(settings = DEFAULT_SETTINGS) {
  return {
    settings, mode: 'work', remaining: durationOf('work', settings),
    running: false, endsAt: null, completed: 0, justFinished: null,
  };
}

export function start(state, now) {
  if (state.running) return state;
  return { ...state, running: true, endsAt: now + state.remaining, justFinished: null };
}

export function pause(state, now) {
  if (!state.running) return state;
  return { ...state, running: false, endsAt: null, remaining: Math.max(0, state.endsAt - now) };
}

export function tick(state, now) {
  if (!state.running) return state;
  const remaining = Math.max(0, state.endsAt - now);
  if (remaining > 0) return { ...state, remaining };
  return { ...advance(state), justFinished: state.mode };
}

export const skip = (state) => advance(state);

export function reset(state) {
  return { ...state, running: false, endsAt: null, justFinished: null, remaining: durationOf(state.mode, state.settings) };
}

function advance(state) {
  const { settings } = state;
  let { completed } = state;
  let mode;
  if (state.mode === 'work') {
    completed += 1;
    mode = completed % settings.longEvery === 0 ? 'long' : 'short';
  } else {
    mode = 'work';
  }
  return {
    ...state, mode, completed, running: false, endsAt: null, justFinished: null,
    remaining: durationOf(mode, settings),
  };
}

export function formatTime(ms) {
  const total = Math.ceil(ms / 1000);
  const m = String(Math.floor(total / 60)).padStart(2, '0');
  const s = String(total % 60).padStart(2, '0');
  return `${m}:${s}`;
}
