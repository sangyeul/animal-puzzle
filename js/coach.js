// 찹쌀떡 말풍선 — 온보딩(js/guide.js)과 「처음 볼 때 한마디」가 함께 쓴다(2026-12-11 사용자 "캐릭터가 말풍선으로 설명해주는 컨셉").
// 꿀벌 먹방 퍼즐(픽셀 크루) js/tips.js와 같은 방식: 설명할 곳을 노란 테두리로 밝히고 캐릭터가 한 문장. 판을 가리지 않고 누르기를 막지 않는다.
// 창(완료 장면 등) 위에도 보이도록 popover(맨 위 층)로 띄운다. 이미 본 한마디는 store.guideSeen에 남는다.
import { KIND_KEYS, characterSvg } from './characters.js?v=20261211174226';
import { data, save } from './store.js?v=20261211174226';

const HINT_MS = 4600;
let el = null, ring, hand, bubble, text, face, btns, cur = null, timer = 0;
const queue = [];

// 처음 볼 때 한마디: id → [밝힐 곳, 문장, 표정, 말풍선 붙일 곳(없으면 밝힐 곳)]
export const TIPS = {
  oops: ['#lives', '여기엔 떡이 없어요. 목숨(♥)이 하나 줄었어요. 빨간 ✕는 지울 수 없어요.', 'worry', '#board'],
  win: ['#win-detail', '실수와 도구 없이 풀면 별을 하나 더, 기준 시간 안에 풀면 또 하나 더 받아요.', 'happy'],
  replay: ['.mnode.done', '금색 판은 이미 깬 판이에요. 누르면 다시 풀 수 있어요.', ''],
  gift: ['.mnode.gift', '물음표 판을 깨면 새 떡 친구가 생겨요!', 'happy'],
  today: ['#btn-today', '오늘의 퍼즐은 하루 한 문제예요. 날마다 풀면 도장이 쌓여요.', ''],
  free: ['#btn-free', '자유 플레이에서는 판 크기를 골라 새 문제를 풀 수 있어요.', ''],
};

function mount() {
  if (el) return;
  el = document.createElement('div');
  el.className = 'coach';
  if ('popover' in el) el.popover = 'manual';
  else el.hidden = true;
  el.innerHTML = `<div class="coach-ring" hidden></div><div class="coach-hand" hidden aria-hidden="true">👆</div>
    <div class="coach-say"><div class="coach-face"></div><div class="coach-bub"><p role="status" aria-live="polite"></p><div class="coach-btns"></div></div></div>`;
  document.body.append(el);
  [ring, hand, bubble] = ['.coach-ring', '.coach-hand', '.coach-say'].map((s) => el.querySelector(s));
  text = el.querySelector('p'); face = el.querySelector('.coach-face'); btns = el.querySelector('.coach-btns');
  addEventListener('resize', place);
  addEventListener('scroll', place, true);
}

const rectOf = (at) => {
  const node = typeof at === 'string' ? document.querySelector(at) : at;
  if (!node) return null;
  const r = node.getBoundingClientRect?.() ?? node;
  return r.width || r.height ? r : null;
};

// 밝힌 곳이 화면 위쪽이면 말은 그 아래에, 아래쪽이면 그 위에
function place() {
  if (!cur) return;
  const r = rectOf(cur.at);
  ring.hidden = !r || cur.noRing;
  if (r && !cur.noRing) Object.assign(ring.style, { left: `${r.left - 6}px`, top: `${r.top - 6}px`, width: `${r.width + 12}px`, height: `${r.height + 12}px` });
  const area = rectOf(cur.near) ?? r;
  const h = bubble.offsetHeight || 120;
  let top = innerHeight * 0.38;
  if (area) top = cur.below || area.top + area.height / 2 < innerHeight / 2 ? area.bottom + 14 : area.top - h - 14;
  bubble.style.top = `${Math.max(8, Math.min(innerHeight - h - 8, top))}px`;
  if (cur.hand) moveHand();
}

function moveHand() {
  const pts = cur.hand.map(rectOf).filter(Boolean).map((r) => [r.left + r.width / 2, r.top + r.height / 2]);
  hand.hidden = !pts.length;
  if (!pts.length) return;
  const key = pts.flat().map(Math.round).join(',');
  if (hand.dataset.key === key) return;
  hand.dataset.key = key;
  hand.getAnimations().forEach((a) => a.cancel());
  const at = ([x, y], s = 1) => ({ transform: `translate(${x - 8}px, ${y - 4}px) scale(${s})` });
  if (pts.length === 1) {
    hand.animate([at(pts[0]), at(pts[0], 0.86), at(pts[0]), at(pts[0], 0.86), at(pts[0])], { duration: 1400, iterations: Infinity });
  } else {
    const [a, b] = [pts[0], pts[pts.length - 1]];
    hand.animate([{ ...at(a), opacity: 0 }, { ...at(a, 0.9), opacity: 1, offset: 0.15 }, { ...at(b, 0.9), opacity: 1, offset: 0.75 }, { ...at(b), opacity: 0 }], { duration: 1900, iterations: Infinity });
  }
}

function open() {
  mount();
  if (el.popover) { if (el.matches(':popover-open')) el.hidePopover(); el.showPopover(); } // 다시 열어 맨 위로(뒤에 연 창보다 위)
  else el.hidden = false;
}

// 말풍선 하나를 띄운다. s = { at, near(말풍선을 붙일 곳), below(늘 아래에), text, mood, hand:[곳…], buttons:[[글자, 할 일, 주 버튼?]], noRing }
export function show(s) {
  clearTimeout(timer);
  open();
  cur = s;
  face.innerHTML = characterSvg(KIND_KEYS[0], s.mood ?? 'happy');
  text.textContent = s.text;
  btns.replaceChildren(...(s.buttons ?? []).map(([label, act, primary]) => {
    const b = document.createElement('button');
    b.type = 'button'; b.textContent = label; b.dataset.label = label; b.className = primary ? 'cb primary' : 'cb';
    b.addEventListener('click', act);
    return b;
  }));
  btns.hidden = !s.buttons?.length;
  el.classList.toggle('interactive', !!s.buttons?.length);
  hand.dataset.key = ''; hand.hidden = !s.hand;
  requestAnimationFrame(place);
  btns.querySelector('.primary')?.focus({ preventScroll: true });
}

export function hideCoach() {
  clearTimeout(timer);
  cur = null; queue.length = 0;
  if (!el) return;
  hand.getAnimations().forEach((a) => a.cancel());
  if (el.popover) { if (el.matches(':popover-open')) el.hidePopover(); } else el.hidden = true;
}

export const coachOpen = () => !!cur;

function next() {
  if (cur) return;
  const t = queue.shift();
  if (!t) return;
  show(t);
  timer = setTimeout(() => { cur = null; hideCoach(); next(); }, t.ms ?? HINT_MS);
}

// 잠깐 떴다가 사라지는 한마디. once=true면 처음 한 번만(guideSeen)
export function hint(id, at, said, { mood = '', once = true, ms, near, below } = {}) {
  if (cur?.guide) return; // 온보딩 중에는 끼어들지 않는다
  const store = data();
  store.guideSeen ??= {};
  if (once && store.guideSeen[id]) return;
  if (!rectOf(at) && at) return; // 밝힐 곳이 지금 화면에 없으면 다음 기회에
  if (once) { store.guideSeen[id] = true; save(); }
  queue.push({ at, near, below, text: said, mood, ms });
  next();
}

export const tip = (id) => { const [at, said, mood, near] = TIPS[id]; hint(id, at, said, { mood, near }); };

// 처음 화면에 올 때마다: 아직 안 본 것 중 지금 보이는 것 하나
export function homeTips(level) {
  const order = level >= 2 ? ['replay', 'gift', level >= 3 && 'today', level >= 4 && 'free'] : [];
  const id = order.find((k) => k && !data().guideSeen?.[k] && rectOf(TIPS[k][0]));
  if (id) setTimeout(() => tip(id), 600);
}
