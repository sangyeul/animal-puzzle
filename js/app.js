import { bindInput, buildBoard, cellsOf, paintBoard } from './board.js?v=20261211174226';
import { KINDS, KIND_KEYS, characterSvg } from './characters.js?v=20261211174226';
import { burst, confetti } from './fx.js?v=20261211174226';
import {
  LIVES, beginStroke, claimCell, createGame, describe, endStroke, markCell, restart, sameSpec, snapshot, toggleMark, unmarkCell,
} from './game.js?v=20261211174226';
import { PLAY_ICON, chip, renderDex, renderHud, renderStamps, starChip, starsHtml, winCrew, winNext } from './home.js?v=20261211174226';
import { renderMap } from './map.js?v=20261211174226';
import { armMusic, musicState } from './music.js?v=20261211174226';
import { applyTheme, sceneChanged } from './theme.js?v=20261211174226';
import { hideCoach, homeTips, tip } from './coach.js?v=20261211174226';
import { guideBlocks, guideCheck, startGuide, stopGuide } from './guide.js?v=20261211174226';
import { inApp, puzzleComplete, puzzleFailed, puzzleStart, setBackHandler } from './native.js?v=20261211174226';
import { PAR, clock, newFriend, starsFor, unlockedCount } from './progress.js?v=20261211174226';
import { FLAVOR_NAMES, difficultyName, nextLevelSpec, replaySpec } from './levels.js?v=20261211174226';
import { difficulty } from './logic.js?v=20261211174226';
import { bindSettings, openSettings, preventZoom } from './settings.js?v=20261211174226';
import { beanChip, initToolbar, poke, renderTools, startTools, winBeans } from './toolbar.js?v=20261211174226';
import { ANIMAL, MARK } from './rules.js?v=20261211174226';
import { buzz, sound } from './sound.js?v=20261211174226';
import { currentStreak, data, recordBest, recordDaily, recordStars, save, todayKey, totalStars } from './store.js?v=20261211174226';

const SIZES = [5, 6, 7, 8, 9];
const DAILY_SIZE = 8;
const $ = (id) => document.getElementById(id);
const board = $('board');
let game = null;

function show(view) {
  $('home').hidden = view !== 'home';
  $('play').hidden = view !== 'play';
  stopGuide(); hideCoach(); // 화면이 바뀌면 말풍선을 닫는다
  sceneChanged(view);
  window.scrollTo(0, 0);
}

/* ---------- 처음 화면 ---------- */

// 다음에 풀 퍼즐. 푼 판 수의 난이도 구간 안에서 무작위로 정해 두고(js/levels.js), 풀 때까지 같은 문제를 유지한다
// (나갔다 들어와도, 목숨을 다 써서 다시 도전해도 같은 문제다).
function nextPuzzle() {
  const store = data();
  if (store.next?.level !== store.level) {
    store.next = nextLevelSpec(store.level);
    save();
  }
  return store.next;
}

// 「퍼즐 N 시작」은 늘 처음부터다. 하던 판은 「하던 판 이어하기」로만 이어 한다(사용자 피드백 2026-11-30).
const startPuzzle = () => start(nextPuzzle(), true);
const replay = (level) => start(replaySpec(level, data().history), true);
const over = () => game.done || game.failed;

// 난이도 이름(쉬움~최고 난도)과 쉬어가기·도전 표시
function levelTag(spec, score) {
  const flavor = FLAVOR_NAMES[spec.flavor];
  return `${difficultyName(score)}${flavor ? ` · ${flavor}` : ''}`;
}

function renderHome() {
  const store = data();
  const next = nextPuzzle(), size = next.n;
  $('btn-level').innerHTML = `<span class="shine"></span>${PLAY_ICON}퍼즐 ${store.level}<small>${size}×${size} · ${levelTag(next, next.score)}</small>`;
  const streak = currentStreak();
  renderHud(store, { stars: totalStars(), streak, showTools: inApp() });

  const doneTime = store.daily.times[todayKey()];
  $('btn-daily').innerHTML = doneTime !== undefined ? `다시 풀기 <small>오늘 ${clock(doneTime)}</small>` : `오늘의 퍼즐 풀기 <small>${DAILY_SIZE}×${DAILY_SIZE}</small>`;
  $('daily-note').textContent = streak ? `${streak}일째 이어 풀고 있어요. 하루 한 문제, 날마다 바뀝니다.` : '하루 한 문제, 날마다 바뀝니다.';
  renderStamps($('stamps'), store);

  const saved = store.saved;
  $('btn-resume').hidden = !saved;
  if (saved) $('btn-resume').innerHTML = `하던 판 이어하기 <small>${describe(saved.spec)} · ${clock(saved.elapsed)}</small>`;

  $('sizes').replaceChildren(...SIZES.map((n) => {
    const button = document.createElement('button');
    button.className = 'btn';
    const best = store.best[n];
    const mini = `<span class="mini" style="grid-template-columns:repeat(${n},1fr)" aria-hidden="true">${'<i></i>'.repeat(n * n)}</span>`;
    button.innerHTML = `${mini}<b>${n}×${n}</b><small>${best !== undefined ? `최고 ${clock(best)}` : '기록 없음'}</small>`;
    button.addEventListener('click', () => { $('dlg-free').close(); start({ mode: 'free', n, seed: Math.floor(Math.random() * 2 ** 31) }); });
    return button;
  }));
}

// 마지막 조작 뒤 흐른 시간까지 저장한다 (앱을 닫았다 열어도 시간이 줄지 않게).
function persistElapsed() {
  const saved = data().saved;
  if (!game || over() || !sameSpec(saved?.spec, game.spec)) return;
  saved.elapsed = game.elapsed;
  save();
}

function goHome() {
  persistElapsed();
  game = null;
  renderHome();
  show('home');
  // 지도는 화면에 보인 뒤에야 폭을 재고 지금 판 위치로 넘길 수 있다.
  renderMap($('map'), data(), startPuzzle, replay);
  homeTips(data().level);
}

// 화면 안의 뒤로 버튼. 쌓아 둔 방문 기록을 되감아 브라우저 뒤로가기와 같은 길로 돌아간다.
function leavePlay() {
  if (history.state?.play) history.back();
  else goHome();
}

window.addEventListener('popstate', (event) => {
  const dialogs = [...document.querySelectorAll('dialog[open]')];
  dialogs.forEach((dialog) => dialog.close());
  const playing = !$('play').hidden;
  // 게임 중에 창(게임 방법 등)이 열려 있었다면 뒤로가기는 그 창만 닫는다. 완료·실패 창은 예외로 처음 화면까지 간다.
  if (playing && dialogs.length && !over()) history.pushState({ play: true }, '');
  else if (playing) goHome();
  // 앞으로 가기로 게임 기록에 다시 들어온 경우: 보여줄 판이 없으니 처음 화면 기록으로 돌려보낸다.
  else if (event.state?.play) history.back();
});

/* ---------- 게임 화면 ---------- */

// fresh = 저장된 같은 판이 있어도 지우고 처음부터
function start(spec, fresh = false) {
  const saved = data().saved;
  if (fresh && sameSpec(saved?.spec, spec)) { data().saved = null; save(); }
  try {
    game = createGame(spec, !fresh && sameSpec(saved?.spec, spec) ? saved : null, unlockedCount(data().level));
  } catch (error) {
    alert(error.message);
    return;
  }
  buildBoard(board, game);
  puzzleStart({ mode: spec.mode, n: game.n });
  $('play-title').textContent = `${describe(spec)} · ${game.n}×${game.n}`;
  $('play-level').textContent = levelTag(spec, spec.score ?? difficulty(game.n, game.regions).score);
  say('');
  show('play');
  // 브라우저·휴대폰의 뒤로가기로도 처음 화면에 돌아올 수 있게 방문 기록을 한 칸 쌓는다.
  if (!history.state?.play) history.pushState({ play: true }, '');
  refresh();
  startTools(spec);
  // 처음 하는 사람은 누르는 방법을 모른다. 첫 판에서 한 번 게임 방법을 보여준다.
  // 처음 하는 사람: 찹쌀떡이 말풍선으로 알려 주며 한 판을 해 보게 한다(js/guide.js)
  if (!data().seenHow) { data().seenHow = true; save(); runGuide(); }
}
const runGuide = () => setTimeout(() => startGuide(game, board, refresh), 300);

function say(text) {
  $('message').textContent = text;
}

function renderTimer() {
  $('timer').hidden = !data().settings.showTimer;
  $('timer').textContent = clock(game.elapsed);
}

const animalCount = () => game.cells.filter((v) => v === ANIMAL).length;

// 찾은 떡 수만큼 점이 채워진다.
function renderPips() {
  const found = animalCount();
  const pips = $('play-size');
  pips.setAttribute('aria-label', `찾은 떡 ${found}개, 전체 ${game.n}개`);
  while (pips.children.length < game.n) pips.append(document.createElement('i'));
  while (pips.children.length > game.n) pips.lastChild.remove();
  [...pips.children].forEach((pip, k) => pip.classList.toggle('on', k < found));
}

// 떡을 찾았을 때: 별 조각과 올라가는 음
function cheer(i) {
  burst(cellsOf(board)[i]);
  if (over()) return;
  sound('place', animalCount() - 1);
  buzz('place');
}

function renderLives() {
  const left = LIVES - game.mistakes;
  const hearts = $('lives');
  hearts.setAttribute('aria-label', `남은 목숨 ${left}개`);
  hearts.innerHTML = Array.from({ length: LIVES }, (_, k) => `<i class="${k < left ? 'on' : ''}">♥</i>`).join('');
}

// 목숨을 다 썼을 때: 같은 문제를 처음부터 다시 풀 수 있다.
function fail() {
  if (sameSpec(data().saved?.spec, game.spec)) data().saved = null;
  save();
  say('');
  sound('fail');
  buzz('fail');
  puzzleFailed({ mode: game.spec.mode, n: game.n });
  $('fail-animal').innerHTML = characterSvg(KIND_KEYS[0], 'worry');
  setTimeout(() => { if (game?.failed) { $('dlg-fail').showModal(); sceneChanged('result'); } }, 700);
}

// 떡이 없는 칸을 골랐을 때: 목숨이 하나 줄고 판 위의 친구들이 잠깐 당황한다.
function oops() {
  board.classList.add('oops');
  setTimeout(() => board.classList.remove('oops'), 900);
  if (game.failed) return fail();
  say(`여기엔 친구가 없어요. 목숨이 ${LIVES - game.mistakes}개 남았어요.`);
  sound('bad');
  buzz('bad');
  tip('oops');
}

function refresh() {
  paintBoard(board, game);
  renderTimer();
  renderPips();
  renderLives();
  $('btn-restart').disabled = over();
  renderTools();
  poke();
  guideCheck();
  if (game.done) return win();
  if (game.failed) return;
  const touched = game.cells.some((v) => v !== 0);
  // 저장 칸은 하나다. 다시 푸는 지난 판은 하던 다른 판의 저장을 덮어쓰지 않는다(그 판이 없을 때만 저장)
  const keep = game.spec.replay && data().saved && !sameSpec(data().saved.spec, game.spec);
  if (!keep) data().saved = touched ? snapshot(game) : (sameSpec(data().saved?.spec, game.spec) ? null : data().saved);
  save();
}

function win() {
  const store = data();
  const { spec, n, elapsed, hints, mistakes } = game;
  const levelBefore = store.level;
  if (spec.mode === 'level' && !spec.replay) (store.history ??= {})[spec.level] = { n, seed: spec.seed, score: spec.score, flavor: spec.flavor }; // 다시 풀 때 같은 문제
  if (spec.mode === 'level' && spec.level === store.level && !spec.replay) {
    store.level += 1;
    store.next = null;
  }
  const stars = starsFor(n, elapsed, hints, mistakes);
  const friend = newFriend(levelBefore, store.level);
  const got = winBeans(spec, stars, friend); // 콩(앱만) — 이전 별과 비교하므로 별 기록 전에
  if (spec.mode === 'level') recordStars(spec.level, stars);
  if (spec.mode === 'daily') recordDaily(spec.dateKey, elapsed);
  const isBest = hints === 0 && recordBest(n, elapsed);
  if (sameSpec(store.saved?.spec, spec)) store.saved = null;
  save();

  const chips = [starChip(stars), chip(`${clock(elapsed)} <small>/ ${clock(PAR[n])}</small>`), chip(mistakes ? `실수 ${mistakes}` : '실수 없이')];
  if (hints) chips.push(chip(`도구 ${hints}`));
  if (isBest) chips.push(chip('최고 기록!'));
  $('win-title').textContent = ['풀었어요!', '잘했어요!', '완벽해요!'][stars - 1];
  $('win-animal').innerHTML = winCrew(store.level);
  confetti();
  sound('win');
  buzz('win');
  puzzleComplete({ mode: spec.mode, n, stars, elapsed, hints, mistakes, level: store.level - 1, replay: !!spec.replay });
  $('win-detail').innerHTML = beanChip(got) + chips.join('');
  $('win-stars').innerHTML = starsHtml(stars);
  $('win-friend').hidden = !friend;
  if (friend) $('win-friend').innerHTML = `${characterSvg(friend, 'happy')}<span><small>새 친구 등장!</small><b>${KINDS[friend].name}</b></span>`;
  const progress = !friend && spec.mode === 'level' ? winNext(store.level) : '';
  $('win-next').hidden = !progress;
  $('win-next').innerHTML = progress;
  $('btn-next').innerHTML = `<span class="shine"></span>${spec.replay ? `퍼즐 ${store.level} 하러 가기` : spec.mode === 'level' ? `${PLAY_ICON}다음 퍼즐 ${store.level}` : '새 문제'}`;
  $('btn-next').hidden = spec.mode === 'daily';
  $('btn-win-home').className = spec.mode === 'daily' ? 'gloss' : 'btn-text'; // 다음 버튼이 없으면 처음 화면이 주 버튼
  setTimeout(() => {
    if (!game?.done) return;
    $('dlg-win').showModal();
    sceneChanged('result');
    setTimeout(() => tip('win'), 1600);
    for (let k = 0; k < stars; k++) setTimeout(() => sound('star', k), k * 180);
    if (friend) setTimeout(() => sound('friend'), stars * 180 + 150);
  }, 1500);
}

function nextAfterWin() {
  $('dlg-win').close();
  const { spec, n } = game;
  if (spec.mode === 'level') startPuzzle();
  else start({ mode: 'free', n, seed: Math.floor(Math.random() * 2 ** 31) });
}

// 한 번 누르기: ✕ 표시를 하거나 지운다.
function onTap(i) {
  if (over() || guideBlocks(i)) return;
  const before = game.cells[i];
  beginStroke(game); toggleMark(game, i); endStroke(game);
  if (game.cells[i] === before) return;
  say('');
  sound(game.cells[i] === MARK ? 'mark' : 'erase');
  refresh();
}

// 두 번 누르기: 떡이 있는 칸인지 확인한다.
function onDoubleTap(i) {
  if (over() || guideBlocks(i)) return;
  const result = claimCell(game, i);
  if (!result) return;
  say('');
  refresh();
  if (result === 'right') cheer(i);
  else oops();
}

function bindPlay() {
  bindInput(board, {
    onTap,
    onDoubleTap,
    // ✕ 칸에서 끌기 시작하면 지나간 ✕를 지우고, 빈칸에서 시작하면 ✕를 그린다(사용자 피드백 2026-11-30)
    onDragStart: (i) => { if (!over() && !guideBlocks(i)) { beginStroke(game); game.dragErase = game.cells[i] === MARK; } },
    onDrag: (i) => {
      if (over() || !game.stroke) return;
      (game.dragErase ? unmarkCell : markCell)(game, i);
      paintBoard(board, game);
    },
    onDragEnd: () => { if (game.stroke) { endStroke(game); refresh(); } },
  });
  initToolbar({ board, game: () => game, over, say, refresh, cheer });
  // 다시 하기: 머리줄 버튼 → 「처음부터 다시 할까요?」 [아니요] [네] (사용자 피드백 2026-11-30)
  $('btn-restart').addEventListener('click', () => { if (!over()) $('dlg-restart').showModal(); });
  $('btn-restart-yes').addEventListener('click', () => {
    $('dlg-restart').close();
    restart(game);
    say('처음부터 다시 시작해요.');
    sound('erase');
    refresh();
  });
  $('btn-back').addEventListener('click', leavePlay);
  $('btn-next').addEventListener('click', nextAfterWin);
  // 완료 창은 Esc로 닫히지 않게 한다. 닫히면 다 푼 판에 갈 곳 없이 남는다.
  $('dlg-win').addEventListener('cancel', (event) => event.preventDefault());
  $('dlg-fail').addEventListener('cancel', (event) => event.preventDefault());
  $('btn-retry').addEventListener('click', () => {
    $('dlg-fail').close();
    restart(game);
    puzzleStart({ mode: game.spec.mode, n: game.n, retry: true });
    sceneChanged('play');
    say('같은 문제를 처음부터 다시 풀어요.');
    refresh();
  });
  $('btn-fail-home').addEventListener('click', () => { $('dlg-fail').close(); leavePlay(); });
  $('btn-win-home').addEventListener('click', () => { $('dlg-win').close(); leavePlay(); });
  setInterval(() => {
    if (!game || over() || document.hidden || $('play').hidden) return;
    game.elapsed += 1;
    renderTimer();
  }, 1000);
}

/* ---------- 처음 화면 버튼·설정 ---------- */

function bindHome() {
  $('btn-level').addEventListener('click', startPuzzle);
  $('btn-dex').addEventListener('click', () => {
    renderDex($('dex'), data());
    $('dlg-dex').showModal();
  });
  $('btn-today').addEventListener('click', () => $('dlg-daily').showModal());
  $('btn-free').addEventListener('click', () => $('dlg-free').showModal());
  $('btn-daily').addEventListener('click', () => { $('dlg-daily').close(); start({ mode: 'daily', dateKey: todayKey(), n: DAILY_SIZE }); });
  $('btn-resume').addEventListener('click', () => start(data().saved.spec));
  $('btn-how').addEventListener('click', () => $('dlg-how').showModal());
  $('btn-how-play').addEventListener('click', () => $('dlg-how').showModal());
  $('btn-settings').addEventListener('click', openSettings);
  $('btn-settings-play').addEventListener('click', openSettings);
  document.querySelectorAll('[data-close]').forEach((button) => {
    button.addEventListener('click', () => button.closest('dialog').close());
  });
}

preventZoom();

document.addEventListener('visibilitychange', () => { if (document.hidden) persistElapsed(); });
window.addEventListener('pagehide', persistElapsed);

bindHome();
applyTheme();
// 설정 「게임 방법 다시 보기」: 연습용 5×5 판에서 온보딩을 다시 한다
bindSettings(goHome, () => { start({ mode: 'free', n: 5, seed: 20261211 }); runGuide(); });
armMusic();
bindPlay();
// 게임 중에 새로고침하면 방문 기록에 게임 칸이 남아 있다. 처음 화면에서 시작하므로 지운다.
if (history.state?.play) history.replaceState(null, '');
goHome();
window.__booted = true;
window.__music = musicState; // 자동 점검용

// 기기 뒤로 버튼(앱): 처음 화면의 창 닫기 → 게임 화면이면 화면 안 뒤로 버튼과 같은 길 → 아니면 앱 종료.
setBackHandler(() => {
  const open = document.querySelector('dialog[open]');
  if ($('play').hidden && open) open.close();
  else if (!$('play').hidden) leavePlay();
  else return false;
  return true;
});
// 한 번 연 뒤에는 인터넷 없이도 열리게 한다. 앱은 파일이 앱 안에 있어 필요 없다(옛 파일을 붙잡을 위험만 있다).
if ('serviceWorker' in navigator && !inApp()) navigator.serviceWorker.register('sw.js').catch(() => {});
