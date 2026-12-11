// 처음 화면 지도 「떡 마을 여행」(2026-12-11, 시안 design_asset/mockups/home-v4 가안).
// 1판부터 지금+6판까지 번호 노드를 구불구불한 길에 놓는다. 아래가 1판, 위로 갈수록 다음 판이다.
// 깬 판은 다시 풀기, 지금 판은 시작, 다음 새 친구가 열리는 판에는 실루엣 풍선을 띄운다.
import { KIND_KEYS, characterSvg } from './characters.js?v=20261211174226';
import { starsHtml } from './home.js?v=20261211174226';
import { unlockLevel, unlockedCount } from './progress.js?v=20261211174226';

export const AHEAD = 6;      // 지금 판 위로 보여 줄 잠긴 판 수
const STEP = 96;      // 노드 사이 세로 간격(px)
const TOP = 190;      // 맨 위 노드 위 여백 — 위쪽 알약·옆 버튼 자리
const BOTTOM = 250;   // 맨 아래 노드 아래 여백 — 아래 버튼 자리
const SKY = 240;      // 맨 위 하늘 높이

// 다음에 열릴 떡 친구와 그 친구가 열리는 판. 다 모았으면 null
export function nextFriend(level) {
  const index = unlockedCount(level);
  if (index >= KIND_KEYS.length) return null;
  const at = unlockLevel(index); // 이만큼 풀면 열린다 = 이 번호의 판을 풀면 열린다
  return { kind: KIND_KEYS[index], level: at, left: at - (level - 1) };
}

export const silhouette = (kind) => `<span class="sil" aria-hidden="true">${characterSvg(kind)}</span>`;

// 노드 자리: 아래(1판)에서 위로, 좌우로 물결친다
export function layout(count, width) {
  const amp = Math.min(width * 0.27, 118);
  const height = TOP + (count - 1) * STEP + BOTTOM;
  const points = Array.from({ length: count }, (_, i) => ({
    x: width / 2 + amp * Math.sin(i * 0.86 + 0.5),
    y: height - BOTTOM - i * STEP,
  }));
  return { points, height };
}

// 점들을 지나는 부드러운 곡선(Catmull-Rom → 3차 베지어)
function curve(points) {
  const p = [{ x: points[0].x, y: points[0].y + STEP }, ...points, { x: points.at(-1).x, y: points.at(-1).y - STEP }];
  let d = `M${p[0].x.toFixed(1)} ${p[0].y.toFixed(1)}`;
  for (let i = 0; i < p.length - 1; i++) {
    const a = p[i - 1] ?? p[i], b = p[i], c = p[i + 1], e = p[i + 2] ?? c;
    const c1 = [b.x + (c.x - a.x) / 6, b.y + (c.y - a.y) / 6], c2 = [c.x - (e.x - b.x) / 6, c.y - (e.y - b.y) / 6];
    d += ` C${c1.map((v) => v.toFixed(1)).join(' ')} ${c2.map((v) => v.toFixed(1)).join(' ')} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`;
  }
  return d;
}

const tree = (x, y, s = 1) => `<g transform="translate(${x.toFixed(0)} ${y.toFixed(0)}) scale(${s})"><ellipse cy="22" rx="20" ry="5" fill="#000" opacity=".08"/>`
  + '<rect x="-2" y="10" width="4" height="12" rx="2" fill="var(--scene-trunk)"/><circle r="17" fill="var(--scene-tree)"/><circle cx="-8" cy="5" r="11" fill="var(--scene-tree-2)"/></g>';
const cloud = (x, y, s = 1) => `<g transform="translate(${x.toFixed(0)} ${y.toFixed(0)}) scale(${s})" fill="#fff" opacity=".92"><ellipse rx="28" ry="11"/><circle cx="-10" cy="-6" r="12"/><circle cx="9" cy="-9" r="14"/></g>`;

// 들판: 아래로 갈수록 진해지는 언덕 띠, 길 반대편에 나무, 위쪽 하늘에 구름
function scene(points, width, height) {
  const hills = [];
  for (let y = SKY, k = 0; y < height; y += 460, k++) {
    const fill = ['var(--scene-grass)', 'var(--scene-grass-2)', 'var(--scene-grass-3)'][k % 3];
    hills.push(`<path d="M0 ${y + 30} C ${width * 0.25} ${y - 20} ${width * 0.45} ${y + 40} ${width * 0.7} ${y + 8} S ${width} ${y + 10} ${width} ${y + 14} V${height} H0z" fill="${fill}"/>`);
  }
  const trees = points.filter((_, i) => i % 2 === 1).map((p) => {
    const left = p.x > width / 2;
    return tree(left ? width * 0.14 : width * 0.86, p.y + 26, 0.9 + ((p.y * 7) % 3) / 10);
  });
  const road = curve(points);
  return `<svg class="scene" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" aria-hidden="true">
    ${hills.join('')}
    ${cloud(width * 0.2, 70, 1)}${cloud(width * 0.78, 130, 0.8)}${cloud(width * 0.55, 210, 0.7)}
    ${trees.join('')}
    <path d="${road}" fill="none" stroke="var(--scene-road)" stroke-width="30" stroke-linecap="round"/>
    <path d="${road}" fill="none" stroke="var(--scene-road-dot)" stroke-width="4" stroke-dasharray="2 12" stroke-linecap="round"/>
  </svg>`;
}

// 새 친구 풍선 자리: 노드 둘레 후보 중 다른 노드·찹쌀떡(지금 판 위)·화면 끝과 겹치지 않는 첫 자리.
// 위로 고정하면 다음 판 노드와, 옆으로 고정하면 찹쌀떡과 겹치는 판이 생긴다(2026-12-11 처음 화면 실측).
const BUB_R = 36, NODE_R = 30;
// 후보: 15° 간격 × 반지름 72·84·96. 위쪽(270°)에 가까운 순서, 같으면 가까운 반지름부터
const SPOTS = [72, 84, 96].flatMap((r) => Array.from({ length: 24 }, (_, k) => ({ r, a: k * 15 })))
  .sort((p, q) => Math.abs(((p.a - 270 + 540) % 360) - 180) - Math.abs(((q.a - 270 + 540) % 360) - 180) || p.r - q.r)
  .map(({ r, a }) => [Math.round(r * Math.cos((a * Math.PI) / 180)), Math.round(r * Math.sin((a * Math.PI) / 180))]);
export function bubbleSpot(points, i, nowIndex, width) {
  const me = points[i];
  const clear = ([dx, dy]) => {
    const x = me.x + dx, y = me.y + dy;
    if (x < BUB_R + 4 || x > width - BUB_R - 4) return false;
    const hitsNode = points.some((p, k) => k !== i && Math.hypot(p.x - x, p.y - y) < BUB_R + NODE_R);
    const now = points[nowIndex]; // 찹쌀떡: 지금 판 노드 위 약 88×72 상자
    const hitsRider = now && Math.abs(now.x - x) < 44 + BUB_R && y + BUB_R > now.y - 86 && y - BUB_R < now.y - 14;
    return !hitsNode && !hitsRider;
  };
  const found = SPOTS.find(clear);
  const [dx, dy] = found ?? SPOTS[0];
  return { dx, dy, ok: !!found, clear };
}

function node(level, state, store, gift, spot) {
  const bubble = gift ? `<span class="bub" style="left:calc(50% + ${spot.dx}px);top:calc(50% + ${spot.dy}px)" aria-hidden="true">${silhouette(gift.kind)}<em>?</em></span>` : '';
  if (state === 'done') {
    const stars = store.stars[level] ?? 0;
    return `<button class="mnode done" data-level="${level}" aria-label="퍼즐 ${level} 다시 풀기, 별 ${stars}개"><b>${level}</b>${starsHtml(stars)}</button>`;
  }
  if (state === 'now') {
    return `<button class="mnode now" data-level="${level}" aria-label="퍼즐 ${level} 시작"><span class="ring"></span><span class="rider">${characterSvg(KIND_KEYS[0])}</span><b>${level}</b></button>`;
  }
  return `<div class="mnode ${gift ? 'gift' : 'lock'}" aria-hidden="true">${bubble}<b>${level}</b></div>`;
}

// el: 세로로 넘기는 지도 상자(화면에 보인 뒤에 불러야 폭을 잰다)
export function renderMap(el, store, onStart, onReplay) {
  const width = el.clientWidth || 390;
  const count = store.level + AHEAD;
  const { points, height } = layout(count, width);
  const gift = nextFriend(store.level);
  const nodes = points.map((p, i) => {
    const level = i + 1;
    const state = level < store.level ? 'done' : level === store.level ? 'now' : 'next';
    const isGift = gift?.level === level;
    const html = node(level, state, store, isGift ? gift : null, isGift ? bubbleSpot(points, i, store.level - 1, width) : null);
    return html.replace(/^<(\w+) /, `<$1 style="left:${p.x.toFixed(1)}px;top:${p.y.toFixed(1)}px" `);
  });
  el.innerHTML = `<div class="map-inner" style="height:${height}px">${scene(points, width, height)}${nodes.join('')}</div>`;
  el.querySelectorAll('.mnode.done').forEach((b) => b.addEventListener('click', () => onReplay(Number(b.dataset.level))));
  el.querySelector('.mnode.now').addEventListener('click', onStart);
  // 지금 판이 화면 가운데보다 조금 아래에 오게
  const now = points[store.level - 1];
  el.scrollTop = Math.max(0, now.y - el.clientHeight * 0.52);
}
