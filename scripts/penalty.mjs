// Penalty shootout for the profile README.
//
// Run by .github/workflows/penalty.yml when someone opens an issue titled
// "penalty|left", "penalty|middle" or "penalty|right". The keeper guesses a
// side at random; anything else is a goal. The result is saved to
// data/penalty.json and drawn into assets/scoreboard.svg.
//
// Run with no event (`node scripts/penalty.mjs`) to just redraw the board.

import { randomInt } from 'node:crypto';
import { appendFileSync, existsSync, readFileSync, writeFileSync } from 'node:fs';

const DATA = 'data/penalty.json';
const BOARD = 'assets/scoreboard.svg';
const SIDES = ['left', 'middle', 'right'];
const KEEP = 6;

const load = () =>
  existsSync(DATA) ? JSON.parse(readFileSync(DATA, 'utf8')) : { goals: 0, saves: 0, shots: [] };

const escape = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

function takeShot(state, event) {
  const title = String(event?.issue?.title ?? '').trim().toLowerCase();
  const match = /^penalty\|(left|middle|right)$/.exec(title);
  if (!match) return null;
  // GitHub usernames are letters, digits and hyphens; anything else is dropped.
  const user = String(event.issue.user?.login ?? 'someone').replace(/[^A-Za-z0-9-]/g, '').slice(0, 39) || 'someone';
  const shot = match[1];
  const dive = SIDES[randomInt(3)];
  const goal = dive !== shot;
  state[goal ? 'goals' : 'saves'] += 1;
  state.shots = [{ user, shot, dive, goal, at: new Date().toISOString() }, ...state.shots].slice(0, KEEP);
  return { user, shot, dive, goal };
}

function render(state) {
  const INK = '#16120f', FLAME = '#c2331a', EMBER = '#e8603f', PAPER = '#f3ece1', STONE = '#e2d7c5', SMOKE = '#8a8074';
  const F = "-apple-system, 'Segoe UI', 'Helvetica Neue', Helvetica, Arial, sans-serif";
  const last = state.shots[0];
  const X = { left: 470, middle: 600, right: 730 };
  // Mini goal: the last shot's ball and the keeper's dive.
  const keeperX = last ? X[last.dive] : 600;
  const ballX = last ? X[last.shot] : 600;
  const ballY = last ? (last.goal ? 92 : 132) : 214;
  const rows = state.shots.length
    ? state.shots
        .slice(0, 5)
        .map(
          (s, i) => `<text x="868" y="${88 + i * 26}" font-family="${F}" font-size="14" fill="${PAPER}">@${escape(s.user)}</text>
  <text x="1150" y="${88 + i * 26}" text-anchor="end" font-family="${F}" font-weight="800" font-size="12" letter-spacing="2" fill="${s.goal ? EMBER : SMOKE}">${s.shot.toUpperCase()} · ${s.goal ? 'GOAL' : 'SAVED'}</text>`,
        )
        .join('\n  ')
    : `<text x="868" y="92" font-family="${F}" font-size="14" fill="${SMOKE}">No shots yet. Be the first.</text>`;
  const label = last
    ? `Last shot: @${escape(last.user)} went ${last.shot}, keeper dived ${last.dive}. ${last.goal ? 'Goal.' : 'Saved.'}`
    : 'No shots yet.';
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="240" viewBox="0 0 1200 240" role="img" aria-label="Penalty shootout scoreboard. Goals ${state.goals}, saves ${state.saves}. ${label}">
  <style>
    .ball { animation: fly .7s cubic-bezier(.2,.8,.2,1) both; }
    @keyframes fly { from { transform: translate(${600 - ballX}px, ${214 - ballY}px) scale(1.3); } to { transform: none; } }
    .keeper { animation: dive .6s .1s cubic-bezier(.2,.8,.2,1) both; }
    @keyframes dive { from { transform: translateX(${600 - keeperX}px); } to { transform: none; } }
    @media (prefers-reduced-motion: reduce) { .ball, .keeper { animation: none; } }
  </style>
  <rect width="1200" height="240" rx="8" fill="${INK}"/>
  <text x="48" y="58" font-family="${F}" font-weight="700" font-size="13" letter-spacing="3" fill="${SMOKE}">PENALTY SHOOTOUT</text>
  <text x="48" y="132" font-family="${F}" font-weight="900" font-size="64" fill="${EMBER}">${state.goals}</text>
  <text x="48" y="160" font-family="${F}" font-weight="700" font-size="12" letter-spacing="3" fill="${STONE}">GOALS</text>
  <text x="190" y="132" font-family="${F}" font-weight="900" font-size="64" fill="${PAPER}">${state.saves}</text>
  <text x="190" y="160" font-family="${F}" font-weight="700" font-size="12" letter-spacing="3" fill="${STONE}">SAVES</text>
  <text x="48" y="204" font-family="${F}" font-size="14" fill="${STONE}">Pick a corner below. The keeper guesses.</text>
  <g fill="none" stroke="${PAPER}" stroke-width="6" stroke-linejoin="round"><path d="M420,180 V56 H780 V180"/></g>
  <g stroke="${PAPER}" stroke-opacity=".12" stroke-width="1.5">
    ${Array.from({ length: 11 }, (_, i) => `<path d="M${440 + i * 32},60 V180"/>`).join('')}
    ${Array.from({ length: 4 }, (_, i) => `<path d="M424,${84 + i * 26} H776"/>`).join('')}
  </g>
  <path d="M380,180 H820" stroke="${PAPER}" stroke-opacity=".3" stroke-width="2"/>
  <g class="keeper"><rect x="${keeperX - 22}" y="100" width="44" height="80" rx="4" fill="${FLAME}"/><circle cx="${keeperX}" cy="88" r="12" fill="${FLAME}"/></g>
  <g class="ball"><circle cx="${ballX}" cy="${ballY}" r="11" fill="${PAPER}" stroke="${INK}" stroke-width="3"/></g>
  <text x="868" y="58" font-family="${F}" font-weight="700" font-size="13" letter-spacing="3" fill="${SMOKE}">LATEST SHOTS</text>
  ${rows}
</svg>
`;
}

const state = load();
const eventPath = process.env.GITHUB_EVENT_PATH;
const result = eventPath ? takeShot(state, JSON.parse(readFileSync(eventPath, 'utf8'))) : null;

writeFileSync(DATA, JSON.stringify(state, null, 2) + '\n');
writeFileSync(BOARD, render(state));

if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `taken=${result ? 'yes' : 'no'}\n`);
if (result) {
  const line = result.goal
    ? `**GOAL!** You went ${result.shot}, the keeper dived ${result.dive}. That's ${state.goals} scored so far.`
    : `**Saved.** You went ${result.shot} and the keeper guessed right. Open another shot to try again.`;
  writeFileSync('comment.md', `${line}\n\nThe scoreboard on [the profile](https://github.com/Slayniaccc) updates in a minute. Thanks for playing.`);
}
