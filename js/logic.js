// 사람처럼 한 단계씩 푸는 풀이기와 난이도 점수 (docs/dod/difficulty-2026-11-26.md). DOM 없이 노드에서 테스트한다.
// 단계(쉬운 것부터, 앞 단계로 막힐 때만 다음): 1 하나뿐 · 2 몰림 · 3 두 칸 막기 · 4 묶음 · 5 한 수 앞 · 6 여러 수 앞 · 7 막힘(가정 필요)
// 전구 도구가 nextStep()의 결과(무엇을 왜 지우거나 놓는지)를 그대로 보여 준다.

// 줄·열·구역 = 「단위」. 단위마다 떡이 정확히 하나.
function unitsOf(n, regions) {
  const units = [];
  for (let r = 0; r < n; r++) units.push({ type: 'row', index: r, cells: Array.from({ length: n }, (_, c) => r * n + c) });
  for (let c = 0; c < n; c++) units.push({ type: 'col', index: c, cells: Array.from({ length: n }, (_, r) => r * n + c) });
  for (let g = 0; g < n; g++) units.push({ type: 'region', index: g, cells: regions.map((x, i) => (x === g ? i : -1)).filter((i) => i >= 0) });
  return units;
}

export function startState(n, regions) {
  return { n, regions, units: unitsOf(n, regions), cand: new Array(n * n).fill(true), placed: new Array(n * n).fill(false) };
}

const clone = (s) => ({ ...s, cand: s.cand.slice(), placed: s.placed.slice() });

// i에 놓으면 지워지는 칸: 같은 줄·열·구역과 둘레 8칸
function blockedBy(s, i) {
  const { n, regions } = s;
  const r = Math.floor(i / n), c = i % n, out = [];
  for (let j = 0; j < n * n; j++) {
    if (j === i) continue;
    const rj = Math.floor(j / n), cj = j % n;
    if (rj === r || cj === c || regions[j] === regions[i] || (Math.abs(rj - r) <= 1 && Math.abs(cj - c) <= 1)) out.push(j);
  }
  return out;
}

export function applyStep(s, step) {
  if (step.place !== undefined) {
    s.placed[step.place] = true;
    for (const j of blockedBy(s, step.place)) s.cand[j] = false;
  }
  for (const j of step.remove ?? []) s.cand[j] = false;
}

const open = (s, unit) => !unit.cells.some((i) => s.placed[i]);
const left = (s, unit) => unit.cells.filter((i) => s.cand[i] && !s.placed[i]);
const lineOf = (s, i, type) => (type === 'row' ? Math.floor(i / s.n) : i % s.n);

// 모순: 아직 떡이 없는 단위에 남은 칸이 0
const broken = (s) => s.units.some((u) => open(s, u) && left(s, u).length === 0);

function single(s) {
  for (const u of s.units) {
    if (!open(s, u)) continue;
    const l = left(s, u);
    if (l.length === 1) return { level: 1, place: l[0], why: { unit: u } };
  }
  return null;
}

// 구역의 남은 칸이 한 줄에만 → 그 줄의 다른 칸 / 줄의 남은 칸이 한 구역에만 → 그 구역의 다른 칸
function confined(s) {
  for (const u of s.units) {
    if (!open(s, u)) continue;
    const l = left(s, u);
    for (const other of ['row', 'col', 'region']) {
      if (other === u.type) continue;
      const keys = new Set(l.map((i) => (other === 'region' ? s.regions[i] : lineOf(s, i, other))));
      if (keys.size !== 1) continue;
      const target = s.units.find((v) => v.type === other && v.index === [...keys][0]);
      const remove = left(s, target).filter((i) => !u.cells.includes(i));
      if (remove.length) return { level: 2, remove, why: { unit: u, into: target } };
    }
  }
  return null;
}

function combos(items, k, start = 0, acc = [], out = []) {
  if (acc.length === k) { out.push(acc.slice()); return out; }
  for (let x = start; x < items.length; x++) { acc.push(items[x]); combos(items, k, x + 1, acc, out); acc.pop(); }
  return out;
}

// k개 단위가 다른 종류 k개 단위 안에 갇힘 → 그 k개 단위의 나머지 칸을 지운다
function grouped(s) {
  const kindsOf = (type) => s.units.filter((u) => u.type === type && open(s, u));
  for (const [from, to] of [['region', 'row'], ['region', 'col'], ['row', 'region'], ['col', 'region']]) {
    const pool = kindsOf(from);
    for (let k = 2; k < pool.length; k++) {
      for (const group of combos(pool, k)) {
        const cells = group.flatMap((u) => left(s, u));
        const keys = new Set(cells.map((i) => (to === 'region' ? s.regions[i] : lineOf(s, i, to))));
        if (keys.size !== k) continue;
        const targets = s.units.filter((v) => v.type === to && keys.has(v.index));
        const remove = targets.flatMap((t) => left(s, t)).filter((i) => !cells.includes(i));
        if (remove.length) return { level: 4, remove, why: { units: group, into: targets } };
      }
    }
  }
  return null;
}

// 그 칸에 놓으면 어떤 단위에 자리가 없어진다. 막히는 단위의 남은 칸이 적을수록 눈에 잘 띈다(검수 2026-11-29):
// 남은 두 칸을 한꺼번에 막는 칸(「두 칸 막기」)은 묶음보다 쉽다고 보고 앞 단계로 둔다.
function blocking(s, level, maxLeft) {
  for (let i = 0; i < s.cand.length; i++) {
    if (!s.cand[i] || s.placed[i]) continue;
    const t = clone(s);
    applyStep(t, { place: i });
    const dead = s.units.find((u, k) => open(t, t.units[k]) && left(t, t.units[k]).length === 0 && left(s, u).length <= maxLeft);
    if (dead) return { level, remove: [i], why: { cell: i, unit: dead } };
  }
  return null;
}
const nearBlock = (s) => blocking(s, 3, 2);
const lookahead = (s) => blocking(s, 5, Infinity);

// 놓아 보고 1·2단계를 이어 가면 모순
function deepLookahead(s) {
  for (let i = 0; i < s.cand.length; i++) {
    if (!s.cand[i] || s.placed[i]) continue;
    const t = clone(s);
    applyStep(t, { place: i });
    for (let guard = 0; guard < 200 && !broken(t); guard++) {
      const step = single(t) ?? confined(t);
      if (!step) break;
      applyStep(t, step);
    }
    if (broken(t)) return { level: 6, remove: [i], why: { cell: i } };
  }
  return null;
}

const FINDERS = [single, confined, nearBlock, grouped, lookahead, deepLookahead];

// 지금 상태에서 쓸 수 있는 가장 쉬운 한 수. 없으면 null(가정이 필요하거나 다 풀림).
export function nextStep(s) {
  for (const find of FINDERS) {
    const step = find(s);
    if (step) return step;
  }
  return null;
}

// 처음부터 끝까지 풀어 본다. counts[단계] = 쓴 횟수, stuck = 가정 없이는 못 감
export function solveLogically(n, regions) {
  const s = startState(n, regions);
  const counts = [0, 0, 0, 0, 0, 0, 0, 0];
  const steps = [];
  while (s.placed.filter(Boolean).length < n) {
    const step = nextStep(s);
    if (!step) return { solved: false, stuck: true, counts, steps, state: s };
    counts[step.level] += 1;
    steps.push(step);
    applyStep(s, step);
  }
  return { solved: true, stuck: false, counts, steps, state: s };
}

// 가장 어려운 단계가 구간을, 그 단계를 쓴 횟수가 구간 안 위치를 정한다. 판 크기는 직접 넣지 않는다.
const BANDS = [null, [1, 10], [11, 25], [26, 40], [41, 60], [61, 80], [81, 92], [93, 100]];
export function difficulty(n, regions) {
  const result = solveLogically(n, regions);
  const top = result.stuck ? 7 : Math.max(...result.counts.map((v, k) => (v ? k : 0)));
  const [lo, hi] = BANDS[top];
  const used = result.stuck ? result.state.cand.filter((v, i) => v && !result.state.placed[i]).length / 4 : result.counts[top];
  const frac = top === 1 ? 0 : Math.min(1, (used - 1) / 5);
  return { score: Math.round(lo + (hi - lo) * frac), top, counts: result.counts, stuck: result.stuck };
}
