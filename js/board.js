import { characterSvg, rowKind } from './characters.js?v=20261211174226';
import { ANIMAL, MARK, WRONG } from './rules.js?v=20261211174226';
import { press } from './sound.js?v=20261211174226';

// 화면 읽기 도구용 구역 이름 — 순서는 tokens.json region-0..8
export const REGION_NAMES = ['분홍', '살구', '연두', '민트', '하늘', '라벤더', '산호', '회청', '레몬'];
const STATE_NAMES = { empty: '빈칸', mark: '✕ 표시', wrong: '틀린 칸', animal: '떡' };

// 판의 칸들(줄 묶음 안에 있다). 칸 번호 i = 행 × n + 열
export const cellsOf = (el) => el._cells ?? [];

export function buildBoard(el, game) {
  el.style.setProperty('--n', game.n);
  el.classList.remove('won');
  armIdle(el);
  el.replaceChildren();
  el._cells = [];
  // grid 안에는 row, row 안에는 gridcell이 있어야 한다(WAI-ARIA 1.2). 줄 묶음은 display: contents라 배치는 그대로다.
  for (let r = 0; r < game.n; r++) {
    const row = document.createElement('div');
    row.className = 'row';
    row.setAttribute('role', 'row');
    for (let c = 0; c < game.n; c++) row.append(el._cells[r * game.n + c] = makeCell(game, r * game.n + c));
    el.append(row);
  }
  el._focus = 0;
  el._cells[0].tabIndex = 0;
}

function makeCell(game, i) {
  const cell = document.createElement('div');
  cell.className = 'cell';
  cell.dataset.i = i;
  cell.setAttribute('role', 'gridcell');
  cell.tabIndex = -1;
  cell.style.setProperty('--c', `var(--region-${game.regions[i]})`);
  cell.style.setProperty('--order', Math.floor(i / game.n));
  // 떡들이 한꺼번에 눈을 깜빡이지 않게 칸마다 박자를 어긋나게 한다.
  cell.style.setProperty('--blink', `${-((i * 37) % 38) / 10}s`);
  cell.append(document.createElement('span'));
  cell._where = `${Math.floor(i / game.n) + 1}행 ${(i % game.n) + 1}열, ${REGION_NAMES[game.regions[i]] ?? ''} 구역`;
  return cell;
}

const STATES = { [ANIMAL]: 'animal', [MARK]: 'mark', [WRONG]: 'wrong' };
const TEXT = { mark: '✕', wrong: '✕', empty: '' };

export function paintBoard(el, game) {
  cellsOf(el).forEach((cell, i) => {
    const state = STATES[game.cells[i]] ?? 'empty';
    // 상태가 바뀐 칸만 고쳐야 놓기 애니메이션이 그 칸에서만 다시 돈다.
    if (cell.dataset.state === state) return;
    cell.setAttribute('aria-label', `${cell._where}, ${STATE_NAMES[state]}`);
    // 빈칸에서 떡이 막 나타났으면 잠깐 "오잉" 얼굴 (판을 처음 그릴 때·이어 하기는 제외)
    const fresh = state === 'animal' && cell.dataset.state === 'empty';
    cell.dataset.state = state;
    if (fresh) { cell.classList.remove('squish'); flag(cell, 'fresh', OING_MS); } // 나타날 때는 눌림 대신 오잉
    if (state === 'animal') cell.firstChild.innerHTML = characterSvg(rowKind(game.animal, Math.floor(i / game.n), game.friends));
    else cell.firstChild.textContent = TEXT[state];
  });
  el.classList.toggle('won', game.done);
}

// 클래스를 잠깐 붙였다 뗀다. 같은 클래스를 다시 붙이면 애니메이션이 처음부터 돈다.
function flag(node, name, ms) {
  node.classList.remove(name);
  void node.offsetWidth;
  node.classList.add(name);
  clearTimeout(node[`_${name}`]);
  node[`_${name}`] = setTimeout(() => node.classList.remove(name), ms);
}

const OING_MS = 600; // design/tokens.json motion.oing
const SQUASH_MS = 220; // motion.squash
// 입력이 없을 때 하품(15초)·졸기(30초). 시간은 가설 — 실제로 해 보고 조정한다 (PRD N3)
const YAWN_AFTER = 15000, SLEEP_AFTER = 30000, YAWN_MS = 2400;

// 마지막 입력부터 시간을 다시 잰다. 판이 숨었거나 끝났으면 졸지 않는다.
function armIdle(el) {
  clearTimeout(el._yawn); clearTimeout(el._sleep);
  el.classList.remove('yawn', 'sleepy');
  const awake = () => !el.closest('[hidden]') && !el.classList.contains('won');
  el._yawn = setTimeout(() => { if (awake()) flag(el, 'yawn', YAWN_MS); }, YAWN_AFTER);
  el._sleep = setTimeout(() => { if (awake()) el.classList.add('sleepy'); }, SLEEP_AFTER);
}

export function flashCell(el, i) {
  const cell = cellsOf(el)[i];
  cell.classList.remove('flash');
  void cell.offsetWidth;
  cell.classList.add('flash');
  setTimeout(() => cell.classList.remove('flash'), 1200);
}

function cellAt(el, event) {
  const target = document.elementFromPoint(event.clientX, event.clientY)?.closest('.cell');
  return target && el.contains(target) ? Number(target.dataset.i) : null;
}

const DOUBLE_MS = 350;

// 누르고 떼면 onTap, 같은 칸을 빠르게 한 번 더 누르면 onDoubleTap,
// 다른 칸으로 끌면 지나간 칸마다 onDrag. 끌기 한 번은 onDragEnd로 닫는다.
export function bindInput(el, { onTap, onDoubleTap, onDragStart, onDrag, onDragEnd }) {
  let start = null;
  let last = { cell: null, time: 0 };
  let dragging = false;
  el.addEventListener('pointerdown', (event) => {
    start = cellAt(el, event);
    dragging = false;
    armIdle(el); // 졸던 떡은 화들짝 깬다
    // 말랑 눌림(PRD N2): 누르는 순간 그 칸의 떡·✕가 눌렸다 돌아온다
    if (start !== null) { flag(cellsOf(el)[start], 'squish', SQUASH_MS); press(); } // 눌림과 같은 순간에 「뿍」
    if (start !== null) setRoving(el, start); // 마우스로 누른 칸에서 키보드를 이어 쓴다
    // 손가락이 판 밖으로 나가도 끌기가 끊기지 않게 한다. 캡처를 못 해도 누르기는 동작해야 한다.
    try { if (start !== null) el.setPointerCapture(event.pointerId); } catch { /* 캡처 불가 */ }
  });
  el.addEventListener('pointermove', (event) => {
    if (start === null) return;
    const over = cellAt(el, event);
    if (over === null || (!dragging && over === start)) return;
    if (!dragging) {
      dragging = true;
      onDragStart(start); // 시작 칸: ✕에서 시작하면 지우는 끌기
      onDrag(start);
    }
    onDrag(over);
  });
  const finish = (event) => {
    if (start === null) return;
    if (dragging) onDragEnd();
    else if (event.type === 'pointerup') tap(start, event.timeStamp);
    start = null;
  };
  const tap = (cell, time) => {
    if (last.cell === cell && time - last.time < DOUBLE_MS) {
      last = { cell: null, time: 0 };
      onDoubleTap(cell);
    } else {
      last = { cell, time };
      onTap(cell);
    }
  };
  // 두 번 누를 때 브라우저가 화면을 확대하지 않게 한다.
  el.addEventListener('touchend', (event) => event.preventDefault(), { passive: false });
  el.addEventListener('dblclick', (event) => event.preventDefault());
  el.addEventListener('pointerup', finish);
  el.addEventListener('pointercancel', finish);
  bindKeys(el, { onTap, onDoubleTap });
}

const MOVES = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] };

// 키보드(WAI-ARIA grid 패턴): 판 안 Tab 정지점은 한 칸, 화살표로 옮긴다.
// Space = 한 번 누르기(✕), Enter = 두 번 누르기(떡 확인). 가장자리에서는 더 움직이지 않는다.
function bindKeys(el, { onTap, onDoubleTap }) {
  el.addEventListener('keydown', (event) => {
    const cells = cellsOf(el);
    const i = cells.indexOf(event.target);
    if (i < 0) return;
    const n = Math.round(Math.sqrt(cells.length));
    const move = MOVES[event.key];
    if (move) {
      const r = Math.floor(i / n) + move[0], c = (i % n) + move[1];
      if (r >= 0 && r < n && c >= 0 && c < n) focusCell(el, r * n + c);
    } else if (event.key === ' ' || event.key === 'Enter') {
      if (event.repeat) { event.preventDefault(); return; } // 누르고 있어도 한 번만
      armIdle(el);
      flag(cells[i], 'squish', SQUASH_MS);
      press();
      (event.key === ' ' ? onTap : onDoubleTap)(i);
    } else return;
    event.preventDefault();
  });
}

// 판 안 Tab 정지점(tabindex 0)을 i 칸으로 옮긴다.
function setRoving(el, i) {
  const cells = cellsOf(el);
  if (!cells[i]) return false;
  if (cells[el._focus]) cells[el._focus].tabIndex = -1;
  el._focus = i;
  cells[i].tabIndex = 0;
  return true;
}

export function focusCell(el, i) {
  if (setRoving(el, i)) cellsOf(el)[i].focus();
}
