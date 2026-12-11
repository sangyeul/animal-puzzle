// 도구 3종(돋보기·전구·지우개)의 규칙과 값·콩 (docs/dod/tools-2026-11-29.md, docs/dod/beans-2026-12-11.md). DOM 없이 노드에서 테스트한다.
// 화면(도구 줄·말풍선)은 js/toolbar.js.
import { applyStep, nextStep, startState } from './logic.js?v=20261211174226';
import { tierOf } from './levels.js?v=20261211174226';
import { ANIMAL, EMPTY, MARK, WRONG, isSolved } from './rules.js?v=20261211174226';

export const TOOLS = ['look', 'bulb', 'erase'];
export const INTRO = { look: 3, bulb: 5, erase: 7 };  // 이 판째(레벨 퍼즐)에 처음 소개하고 한 번 무료

const pick = (items, random) => items[Math.floor(random() * items.length)];

// 돋보기: 아직 찾지 않은 떡 하나를 무작위로 찾아 준다.
export function magnify(game, random = Math.random) {
  const hidden = game.solution.map((c, r) => r * game.n + c).filter((i) => game.cells[i] !== ANIMAL);
  if (!hidden.length) return null;
  const cell = pick(hidden, random);
  game.cells[cell] = ANIMAL;
  game.hints += 1;
  game.done = isSolved(game.n, game.regions, game.cells);
  return { cell };
}

// 지우개: 떡이 있는 칸에 잘못 놓은 ✕ 하나를 무작위로 지운다. 빨간 ✕(틀린 칸)는 확정 정보라 건드리지 않는다.
export function eraser(game, random = Math.random) {
  const wrong = game.solution.map((c, r) => r * game.n + c).filter((i) => game.cells[i] === MARK);
  if (!wrong.length) return null;
  const cell = pick(wrong, random);
  game.cells[cell] = EMPTY;
  game.hints += 1;
  return { cell };
}

// 전구가 알려 줄 다음 한 수. 확정 정보(찾은 떡·빨간 ✕)에서만 출발하므로 사용자가 잘못 놓은 ✕에 속지 않는다.
// level 0 = 찾은 떡 때문에 비는 칸, 1 = 하나뿐(place), 2~6 = js/logic.js의 단계. 없으면 null(가정이 필요한 판).
export function bulbStep(game) {
  const { n, regions, cells } = game;
  const s = startState(n, regions);
  cells.forEach((v, i) => { if (v === ANIMAL) applyStep(s, { place: i }); });
  cells.forEach((v, i) => { if (v === WRONG) s.cand[i] = false; });
  const basic = cells.map((v, i) => (v === EMPTY && !s.cand[i] ? i : -1)).filter((i) => i >= 0);
  if (basic.length) return { level: 0, remove: basic, why: {} };
  for (let guard = 0; guard < n * n * 4; guard++) {
    const step = nextStep(s);
    if (!step) return null;
    if (step.place !== undefined) return step;
    // 이미 ✕가 있는 수는 건너뛰고, 그 결과를 안고 다음 수를 찾는다
    const fresh = step.remove.filter((i) => cells[i] === EMPTY);
    applyStep(s, step);
    if (fresh.length) return { ...step, remove: fresh };
  }
  return null;
}

// 전구: 다음 한 수를 판에 적용한다. 지워도 되는 칸에는 ✕(되돌리기 가능), 하나뿐인 칸은 가리키기만 한다.
export function useBulb(game) {
  const step = bulbStep(game);
  if (!step) return null;
  if (step.place !== undefined) {
    // 방금 가리킨 칸을 또 물으면 같은 답이다 — 다시 세지 않는다(repeat)
    if (game.pointed === step.place) return { ...step, repeat: true };
    game.pointed = step.place;
    game.hints += 1;
    if (game.cells[step.place] === MARK) game.cells[step.place] = EMPTY; // 잘못 놓인 ✕가 가리고 있으면 치운다
    return step;
  }
  game.hints += 1;
  for (const i of step.remove) game.cells[i] = MARK;
  game.undoStack.push(step.remove.map((i) => [i, EMPTY]));
  return step;
}

// 근거가 되는 칸들(반짝임)
export function reasonCells(step) {
  if (step.place !== undefined) return [step.place];
  const units = step.why.units ?? (step.why.unit ? [step.why.unit] : []);
  return units.length ? units.flatMap((u) => u.cells) : step.remove;
}

const unitName = (u, names) => (u.type === 'row' ? `${u.index + 1}행` : u.type === 'col' ? `${u.index + 1}열` : `${names[u.index]} 구역`);
const DONE = '✕로 표시해 뒀어요.';

// 전구의 한 문장 설명. names = 구역 색 이름(판과 같은 순서)
export function explain(step, names) {
  const of = (u) => unitName(u, names);
  const { why } = step;
  switch (step.level) {
    case 0: return `찾은 떡과 같은 줄·구역, 둘레 칸은 비워 둬도 돼요. ${DONE}`;
    case 1: return `${of(why.unit)}에 남은 칸이 여기 하나뿐이에요. 두 번 눌러 떡을 찾아보세요.`;
    case 2: return `${of(why.unit)}의 떡은 ${of(why.into)} 안에만 올 수 있어요. ${of(why.into)}의 다른 칸을 ${DONE}`;
    case 3: return `그 칸에 떡을 놓으면 ${of(why.unit)}의 남은 두 칸이 다 막혀요. ${DONE}`;
    case 4: return `${why.units.map(of).join('·')}의 떡이 ${why.into.map(of).join('·')}을(를) 다 써요. 그 안의 다른 칸을 ${DONE}`;
    case 5: return `그 칸에 떡을 놓으면 ${of(why.unit)}에 자리가 없어져요. ${DONE}`;
    default: return `그 칸에 떡을 놓으면 몇 수 뒤에 자리가 없어져요. ${DONE}`;
  }
}

/* ---------- 콩 (앱만 — docs/plan/economy-2026-12-11.md, 숫자는 가설: 출시 뒤 조정. 시뮬레이션 scripts/economy-sim.mjs) ---------- */

export const PRICE = { bulb: 20, erase: 20, look: 50 }; // 효과가 클수록 비싸다(돋보기 = 답을 바로 준다)
export const BEANS = {
  start: 60, ad: 50,                        // 처음 · 광고 한 번
  clear: 5, perStar: 5,                     // 레벨 판 처음 깨기: 5 + 별 × 5
  tierBonus: [0, 0, 5, 10, 15],             // 어려운 구간 보너스(js/levels.js TIERS 순서)
  daily: 20, friend: 20,                    // 오늘의 퍼즐(하루 한 번) · 새 떡 친구
};

// 잔고. 옛 저장(도구별 개수)은 처음 값으로 옮긴다(출시 전이라 옛 개수를 콩으로 바꾸지 않는다).
export function beans(store) {
  store.seenTips ??= {};
  if (typeof store.beans !== 'number') {
    store.beans = BEANS.start;
    for (const key of ['tools', 'toolRefill', 'toolGift']) delete store[key];
  }
  return store.beans;
}
export const canPay = (store, tool) => beans(store) >= PRICE[tool];
export function pay(store, tool) {
  if (!canPay(store, tool)) return false;
  store.beans -= PRICE[tool];
  return true;
}
export const addBeans = (store, count) => { store.beans = beans(store) + count; };

// 판을 깨고 받는 콩. 별 기록(recordStars) 전에 부른다 — 그 판의 이전 별과 비교하기 때문.
// 처음 깨기 = 5 + 별×5 + 구간 보너스, 다시 풀기 = 새로 늘린 별×5, 오늘의 퍼즐 = 그날 처음 한 번, 새 친구 +, 자유 플레이 = 0
export function earnFor(store, { spec, stars, friend, today }) {
  beans(store);
  let sum = 0;
  if (spec.mode === 'level') {
    const before = store.stars?.[spec.level] ?? 0;
    sum += before ? BEANS.perStar * Math.max(0, stars - before) : BEANS.clear + BEANS.perStar * stars + BEANS.tierBonus[tierOf(spec.level)];
  }
  if (spec.mode === 'daily' && spec.dateKey === today && store.beanDaily !== today) {
    store.beanDaily = today;
    sum += BEANS.daily;
  }
  if (friend) sum += BEANS.friend;
  return sum;
}

// 이번 판에 소개할 도구(한 판에 하나, 도구마다 한 번). 레벨 퍼즐에서만.
export function introFor(store, spec) {
  beans(store);
  if (spec.mode !== 'level') return null;
  return TOOLS.find((tool) => spec.level >= INTRO[tool] && !store.seenTips[tool]) ?? null;
}
