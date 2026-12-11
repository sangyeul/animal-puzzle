// 다음 퍼즐 고르기: 푼 판 수로 난이도 구간을 정하고, 그 안에서 무작위로 낸다 (docs/dod/difficulty-2026-11-26.md).
// 판 크기는 난이도가 아니다 — 큰 판도 쉬울 수 있고 작은 판도 어려울 수 있다. 점수는 js/logic.js.
import { generatePuzzle } from './generator.js?v=20261211174226';
import { difficulty } from './logic.js?v=20261211174226';
import { hashSeed, makeRng } from './rng.js?v=20261211174226';

// 사용자 승인 구간(2026-11-26). upTo = 이 판까지(1부터 센 레벨 번호)
// 6~10판은 「몰림」까지 섞어 완만하게 올린다(검수 뒤 사용자 승인 2026-11-29 "완만하게 올라가게 하자")
export const TIERS = [
  { upTo: 5, sizes: [5, 5, 5, 6], range: [1, 10] },
  { upTo: 10, sizes: [5, 5, 6], range: [1, 25] },
  { upTo: 50, sizes: [6, 7], range: [11, 40] },
  { upTo: 150, sizes: [7, 8], range: [30, 70] },
  { upTo: Infinity, sizes: [7, 8, 9], range: [40, 100] },
];
const REST = 0.10;      // 쉬어가기: 한 구간 아래
const CHALLENGE = 0.05; // 도전: 한 구간 위 (마지막 구간이면 71~100)
const EASY_UNTIL = 10;  // 이 판까지는 쉬어가기·도전 없이 쉬운 판만
const TRIES = 80;       // 구간에 맞는 판을 찾는 시도 상한 — 못 찾으면 가장 가까운 판

export const tierOf = (level) => TIERS.findIndex((t) => level <= t.upTo);

// level번째 판의 구간과 성격. 처음 10판은 늘 쉬운 판(성공 경험).
// plain = 쉬어가기·도전 없이 그 레벨의 보통 구간으로(다시 풀 판을 만들 때)
export function planLevel(level, random = Math.random, plain = false) {
  const base = tierOf(level);
  const roll = level > EASY_UNTIL && !plain ? random() : 1;
  let flavor = 'normal', tier = base;
  if (roll < REST) { flavor = 'rest'; tier = base - 1; } else if (roll < REST + CHALLENGE) { flavor = 'challenge'; tier = base + 1; }
  const t = TIERS[Math.min(tier, TIERS.length - 1)];
  const range = tier >= TIERS.length ? [71, 100] : t.range;
  return { flavor, n: t.sizes[Math.floor(random() * t.sizes.length)], range };
}

// 점수가 range 안에 드는 시드를 찾는다. 시드는 저장되므로 다시 열어도 같은 문제다.
export function findSeed(n, [lo, hi], random = Math.random) {
  let best = null;
  for (let k = 0; k < TRIES; k++) {
    const seed = Math.floor(random() * 2 ** 31);
    const { score } = difficulty(n, generatePuzzle(n, seed).regions);
    const gap = score < lo ? lo - score : score > hi ? score - hi : 0;
    if (!best || gap < best.gap) best = { seed, score, gap };
    if (gap === 0) break;
  }
  return best;
}

export function nextLevelSpec(level, random = Math.random) {
  const plan = planLevel(level, random);
  const { seed, score } = findSeed(plan.n, plan.range, random);
  return { mode: 'level', level, n: plan.n, seed, score, flavor: plan.flavor };
}

// 이미 깬 판을 다시 풀 때의 문제(사용자 피드백 2026-11-30). 깰 때 남긴 기록(history)이 있으면 그 문제를 그대로,
// 기록이 없는 옛 판은 레벨 번호로 정해지는 문제를 그 레벨의 보통 구간에서 만든다(늘 같은 문제).
export function replaySpec(level, history = {}) {
  const kept = history[level];
  if (kept) return { mode: 'level', level, n: kept.n, seed: kept.seed, score: kept.score, flavor: kept.flavor ?? 'normal', replay: true };
  const random = makeRng(hashSeed(`replay-${level}`));
  const plan = planLevel(level, random, true);
  const { seed, score } = findSeed(plan.n, plan.range, random);
  return { mode: 'level', level, n: plan.n, seed, score, flavor: 'normal', replay: true };
}

// 난이도 점수 → 화면에 보이는 이름(사용자 피드백 2026-11-30 "게임화면에 현재 난이도에 대한 정보가 없어").
// 경계는 가설: 점수 1~100을 다섯으로 나눴다.
export const LEVEL_NAMES = ['쉬움', '보통', '어려움', '매우 어려움', '최고 난도'];
export const difficultyName = (score) => LEVEL_NAMES[Math.min(4, Math.max(0, Math.floor((score - 1) / 20)))];
export const FLAVOR_NAMES = { rest: '쉬어가기', challenge: '도전' };
