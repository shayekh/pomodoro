import {
  DEFAULT_SETTINGS, initialState, start, pause, tick, skip, reset, formatTime, durationOf,
} from './timer.js';

const $ = (id) => document.getElementById(id);
const LABELS = { work: 'Time to focus', short: 'Take a short break', long: 'Take a long break' };
const CIRC = 2 * Math.PI * 54;
const today = () => new Date().toISOString().slice(0, 10);

function loadSettings() {
  try { return { ...DEFAULT_SETTINGS, ...JSON.parse(localStorage.getItem('pomo.settings')) }; }
  catch { return { ...DEFAULT_SETTINGS }; }
}
function loadCompleted() {
  try {
    const saved = JSON.parse(localStorage.getItem('pomo.completed'));
    return saved?.date === today() ? saved.count : 0;
  } catch { return 0; }
}

let state = { ...initialState(loadSettings()), completed: loadCompleted() };
$('progress').style.strokeDasharray = CIRC;

function render() {
  const time = formatTime(state.remaining);
  $('time').textContent = time;
  $('label').textContent = LABELS[state.mode];
  $('toggle').textContent = state.running ? 'Pause' : (state.remaining < durationOf(state.mode, state.settings) ? 'Resume' : 'Start');
  $('completed').textContent = state.completed;
  document.body.dataset.mode = state.mode;
  document.querySelectorAll('[data-mode-btn]').forEach((b) =>
    b.setAttribute('aria-pressed', String(b.dataset.modeBtn === state.mode)));
  const frac = state.remaining / durationOf(state.mode, state.settings);
  $('progress').style.strokeDashoffset = CIRC * (1 - frac);
  document.title = `${time} · ${state.mode === 'work' ? 'Focus' : 'Break'}`;
}

function update(next) {
  const prevCompleted = state.completed;
  state = next;
  if (state.completed !== prevCompleted) {
    localStorage.setItem('pomo.completed', JSON.stringify({ date: today(), count: state.completed }));
  }
  if (state.justFinished) notify(state.justFinished);
  render();
}

function notify(finished) {
  beep();
  const msg = finished === 'work' ? 'Focus session done — take a break!' : 'Break over — back to focus.';
  if ('Notification' in window && Notification.permission === 'granted') new Notification('Pomodoro', { body: msg });
}

function beep() {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    [0, 0.25, 0.5].forEach((t) => {
      const o = ctx.createOscillator(); const g = ctx.createGain();
      o.frequency.value = 880; o.connect(g); g.connect(ctx.destination);
      g.gain.setValueAtTime(0.2, ctx.currentTime + t);
      g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + t + 0.2);
      o.start(ctx.currentTime + t); o.stop(ctx.currentTime + t + 0.2);
    });
  } catch { /* audio unavailable */ }
}

function toggle() {
  if (state.running) return update(pause(state, Date.now()));
  if ('Notification' in window && Notification.permission === 'default') Notification.requestPermission();
  update(start(state, Date.now()));
}

$('toggle').addEventListener('click', toggle);
$('reset').addEventListener('click', () => update(reset(state)));
$('skip').addEventListener('click', () => update(skip(state)));
document.querySelectorAll('[data-mode-btn]').forEach((b) => b.addEventListener('click', () =>
  update(reset({ ...state, mode: b.dataset.modeBtn }))));

document.addEventListener('keydown', (e) => {
  if (e.target instanceof Element && e.target.closest('input, textarea, summary, button')) return;
  if (e.code === 'Space') { e.preventDefault(); toggle(); }
  else if (e.key === 'r') update(reset(state));
  else if (e.key === 's') update(skip(state));
});

const form = $('settings-form');
for (const [k, v] of Object.entries(state.settings)) if (form.elements[k]) form.elements[k].value = v;
form.addEventListener('submit', (e) => {
  e.preventDefault();
  const settings = Object.fromEntries(Object.keys(DEFAULT_SETTINGS).map((k) => [k, Number(form.elements[k].value)]));
  localStorage.setItem('pomo.settings', JSON.stringify(settings));
  update(reset({ ...state, settings }));
  form.closest('details').open = false;
});

setInterval(() => { if (state.running) update(tick(state, Date.now())); }, 250);
render();
