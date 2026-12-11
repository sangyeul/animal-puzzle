// 첫 판 온보딩 — 찹쌀떡이 말풍선으로 규칙을 알려 주고, 직접 해 보게 한다(2026-12-11 사용자 "캐릭터가 말풍선으로 설명해주는 컨셉",
// "X자를 한번에 이어서 표시하고 지울수있다는 것도 온보딩에 포함"). 픽셀 크루 온보딩(해 보며 알기)과 같은 방식.
// 순서: 인사 → 가로·세로·구역 → 떡 찾기(두 번 누르기) → 맞닿기 금지 → ✕(한 번 누르기) → 끌어서 ✕ → 끌어서 지우기 → 목숨 → 도구.
// 해 보는 걸음에서는 밝힌 칸만 누를 수 있다(다른 칸을 잘못 눌러 목숨을 잃지 않게). 「건너뛰기」로 언제든 끝낸다.
import { cellsOf } from './board.js?v=20261211174226';
import { hideCoach, show } from './coach.js?v=20261211174226';
import { ANIMAL, EMPTY, MARK } from './rules.js?v=20261211174226';

let g = null, steps = [], at = 0, allow = null, onEnd = null, boardEl = null;

const lit = (cells) => {
  const all = cellsOf(boardEl);
  boardEl.classList.toggle('guide', !!cells);
  all.forEach((c, i) => c.classList.toggle('lit', !!cells?.includes(i)));
};

function plan(game) {
  const { n, regions, solution } = game;
  const idx = (r, c) => r * n + c;
  const range = (k) => Array.from({ length: k }, (_, i) => i);
  // 떡을 찾게 할 칸: 가장 작은 구역의 정답 칸(눈에 잘 띈다)
  const size = (k) => regions.filter((x) => x === k).length;
  const region = range(n).sort((a, b) => size(a) - size(b))[0];
  const r = range(n).find((row) => regions[idx(row, solution[row])] === region), c = solution[r];
  const t = idx(r, c);
  const row = range(n).map((k) => idx(r, k)), col = range(n).map((k) => idx(k, c));
  const zone = range(n * n).filter((i) => regions[i] === region);
  const near = range(n * n).filter((i) => Math.abs(Math.floor(i / n) - r) <= 1 && Math.abs((i % n) - c) <= 1);
  const far = row.filter((i) => i !== t).sort((a, b) => Math.abs((b % n) - c) - Math.abs((a % n) - c))[0]; // 같은 가로줄의 먼 칸 → ✕
  const line = col.filter((i) => i !== t); // 같은 세로줄 → 끌어서 ✕
  const need = Math.min(3, line.length);
  const count = (v) => line.filter((i) => g.cells[i] === v).length;
  const next = ['다음', go, true];
  return [
    { text: '안녕하세요, 저는 찹쌀떡이에요! 이 판 곳곳에 떡 친구들이 숨어 있어요. 찾는 방법을 알려 드릴게요.', near: '#board', buttons: [next] },
    { text: '가로줄마다 떡은 딱 하나예요.', cells: row, buttons: [next] },
    { text: '세로줄마다도 떡은 딱 하나예요.', cells: col, buttons: [next] },
    { text: zone.length === 1 ? '같은 색 구역마다도 떡은 딱 하나예요. 이 구역은 칸이 하나뿐이에요!' : '같은 색 구역마다도 떡은 딱 하나예요.', cells: zone, buttons: [next] },
    { text: zone.length === 1 ? '그러니 이 칸에는 떡이 꼭 있어요. 빠르게 두 번 눌러 확인해 보세요.' : '이 칸에 떡이 있어요. 빠르게 두 번 눌러 확인해 보세요.', cells: [t], allow: [t], hand: [t], done: () => g.cells[t] === ANIMAL },
    { text: '찾았어요! 떡끼리는 맞닿을 수 없어요. 대각선으로 닿는 것도 안 돼요. 그래서 둘레 칸은 비어 있어요.', cells: near, near, buttons: [next], mood: 'happy' },
    { text: '떡이 없는 칸은 한 번 눌러 ✕로 표시해 두세요. 한 번 더 누르면 지워져요.', cells: [far], allow: [far], hand: [far], done: () => g.cells[far] === MARK },
    { text: '손가락을 댄 채 끌면 지나간 빈칸에 ✕가 한 번에 그려져요. 이 줄을 따라 끌어 보세요.', cells: line, allow: line, hand: [line[0], line.at(-1)], done: () => count(MARK) >= need, buttons: [['다음', go]] },
    { text: '✕가 있는 칸에서 끌기 시작하면 지나간 ✕가 한 번에 지워져요. 지워 보세요.', cells: line, allow: line, hand: [line[0], line.at(-1)], done: () => count(EMPTY) >= 2, buttons: [['다음', go]] },
    { text: '떡이 없는 칸을 두 번 누르면 목숨(♥)이 하나 줄어요. 3개를 다 쓰면 그 판을 처음부터 다시 풀어요.', at: '#lives', near: '#board', buttons: [next], mood: 'worry' },
    { text: '막히면 아래 도구가 도와줘요. 이제 혼자 풀어 볼까요?', at: '#toolbar', near: '#toolbar', below: true, buttons: [['시작!', finish, true]], mood: 'happy' },
  ];
}

function render() {
  const s = steps[at];
  allow = s.allow ?? [];
  lit(s.cells ?? null);
  const cell = (i) => cellsOf(boardEl)[i];
  // 말풍선은 판 아래에 붙인다(판의 칸을 가리지 않게). near가 문자열이면 그곳
  show({
    guide: true, text: s.text, mood: s.mood ?? '', noRing: !s.at, below: !!s.below,
    at: s.at ?? null, near: typeof s.near === 'string' ? s.near : '#board',
    hand: s.hand?.map(cell),
    buttons: [...(s.buttons ?? []), ['건너뛰기', finish]],
  });
}

function go() { at += 1; if (at >= steps.length) finish(); else render(); }

function finish() {
  if (!g) return;
  g = null; allow = null;
  lit(null);
  hideCoach();
  onEnd?.();
}

// game: 지금 판, board: 판 요소, end: 끝나면(건너뛰기 포함)
export function startGuide(game, board, end) {
  g = game; boardEl = board; onEnd = end; at = 0;
  steps = plan(game);
  render();
}

export const guiding = () => !!g;
export const stopGuide = finish;

// 판 입력 전에 묻는다: 온보딩 중에는 밝힌 칸만 누를 수 있다
export const guideBlocks = (i) => !!g && !allow?.includes(i);

// 판이 바뀐 뒤(refresh) 부른다: 해 보는 걸음을 마쳤으면 다음으로
export function guideCheck() {
  const s = g && steps[at];
  if (s?.done?.() && !s.passed) { s.passed = true; setTimeout(() => { if (g && steps[at] === s) go(); }, 450); }
}
