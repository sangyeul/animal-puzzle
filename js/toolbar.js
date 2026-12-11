// 게임 화면의 도구 줄: 돋보기·전구·지우개 버튼, 값(콩), 잔고, 소개 말풍선, 콩 받기 광고 (docs/dod/beans-2026-12-11.md).
// 규칙과 값·콩 계산은 js/tools.js. 콩은 지금 앱에서만 센다 — 웹판은 값 표시 없이 계속 쓸 수 있다(웹판 콩은 다음 차례).
import { REGION_NAMES, cellsOf, flashCell } from './board.js?v=20261211174226';
import { hideCoach, hint } from './coach.js?v=20261211174226';
import { guiding } from './guide.js?v=20261211174226';
import { itemIcon } from './item-icons.js?v=20261211174226';
import { inApp, requestBeanReward } from './native.js?v=20261211174226';
import { sound } from './sound.js?v=20261211174226';
import { data, save, todayKey } from './store.js?v=20261211174226';
import { BEANS, PRICE, TOOLS, addBeans, beans, canPay, earnFor, eraser, explain, introFor, magnify, pay, reasonCells, useBulb } from './tools.js?v=20261211174226';

const NAME = { look: '돋보기', bulb: '전구', erase: '지우개' };
const DESC = {
  look: '돋보기: 아직 찾지 않은 떡 하나를 찾아 줘요.',
  bulb: '전구: 답 대신 지금 할 수 있는 다음 한 수와 이유를 알려 줘요.',
  erase: '지우개: 떡이 있는 칸에 잘못 놓은 ✕ 하나를 지워 줘요.',
};
const TIP = {
  look: '막히면 돋보기가 떡 하나를 찾아 줘요.',
  bulb: '전구는 답 대신 다음 한 수를 알려 줘요. 왜 그런지도 같이요.',
  erase: '✕를 잘못 놓았는지 헷갈리면 지우개가 하나 찾아 지워 줘요.',
};
const NUDGE_AFTER = 15000; // 떡이 하품하는 때와 같다(js/board.js)
const HOLD_MS = 550;
const $ = (id) => document.getElementById(id);
const limited = inApp();
let ctx = null, freeTool = null, nudged = false, nudgeTimer = 0;
export const beanIcon = (p, cls = 'bean') => itemIcon('bean', p, cls);

// 도구가 한 일. used=false면 콩을 쓰지 않는다.
const ACTIONS = {
  look(game) {
    const hit = magnify(game);
    if (!hit) return { used: false, text: '' };
    return { used: true, text: '떡 친구 하나를 찾아 줬어요.', after: () => { flashCell(ctx.board, hit.cell); ctx.cheer(hit.cell); } };
  },
  bulb(game) {
    const step = useBulb(game);
    if (!step) return { used: false, text: '지금은 다음 한 수가 보이지 않아요. 돋보기가 필요해요.' };
    return { used: !step.repeat, text: explain(step, REGION_NAMES), after: () => { sound('hint'); glow(reasonCells(step)); } };
  },
  erase(game) {
    const hit = eraser(game);
    if (!hit) return { used: false, text: '잘못 놓은 ✕가 없어요. 잘하고 있어요!' };
    return { used: true, text: '떡이 숨어 있던 칸의 ✕를 지웠어요.', after: () => { sound('erase'); flashCell(ctx.board, hit.cell); } };
  },
};

// 근거가 된 줄·구역을 잠깐 테두리로 보여 준다(움직임 줄이기에서도 보인다).
function glow(cells) {
  const nodes = cells.map((i) => cellsOf(ctx.board)[i]);
  nodes.forEach((node) => node.classList.add('because'));
  setTimeout(() => nodes.forEach((node) => node.classList.remove('because')), 2400);
}

function use(tool) {
  const game = ctx.game();
  if (!game || ctx.over() || guiding()) return; // 온보딩 중에는 도구를 쓰지 않는다
  hideTip();
  const store = data();
  const free = freeTool === tool;
  if (limited && !free && !canPay(store, tool)) return askReward(tool);
  const result = ACTIONS[tool](game);
  if (result.used) {
    if (free) freeTool = null;
    else if (limited) pay(store, tool);
    save();
  }
  ctx.say(result.text);
  ctx.refresh();
  result.after?.();
}

// 콩이 모자랄 때: 광고를 보고 받을지 묻는다. 광고는 앱(AdHooks.requestBeanReward)이 맡는다.
function askReward(tool) {
  $('reward-text').innerHTML = `${NAME[tool]}는 콩 ${PRICE[tool]}개가 필요해요.<br>지금 ${beans(data())}개 있어요.`;
  $('btn-reward').innerHTML = `광고 보고 ${beanIcon('rw-')} ${BEANS.ad}개 받기`;
  $('dlg-reward').showModal();
}

async function takeReward() {
  $('dlg-reward').close();
  if (!(await requestBeanReward())) return ctx.say('지금은 받을 수 없어요. 잠시 뒤에 다시 해 주세요.');
  addBeans(data(), BEANS.ad);
  save();
  ctx.say(`콩 ${BEANS.ad}개를 받았어요.`);
  renderTools();
}

// 판을 깼을 때(앱만): 받은 콩을 더하고 그 수를 돌려준다. 별 기록 전에 부른다.
export function winBeans(spec, stars, friend) {
  if (!limited) return 0;
  const store = data();
  const got = earnFor(store, { spec, stars, friend, today: todayKey() });
  addBeans(store, got);
  return got;
}
export const beanChip = (got) => (got ? `<span class="bean-chip">+${got}${beanIcon('win-')}</span>` : '');

// 도구 소개·길게 누르기: 찹쌀떡 말풍선이 그 도구를 밝히고 설명한다(js/coach.js)
function showTip(tool) {
  const said = limited ? `${TIP[tool]} 콩 ${PRICE[tool]}개로 쓰는데, 이번 판에 한 번은 그냥 쓸 수 있어요.` : TIP[tool]; // 웹판은 늘 무제한
  hint(`tool-${tool}`, $(`tool-${tool}`), said, { once: false, mood: 'happy', below: true });
}
const hideTip = () => { if (!guiding()) hideCoach(); };

export function renderTools() {
  const have = beans(data());
  for (const tool of TOOLS) {
    const button = $(`tool-${tool}`);
    const free = freeTool === tool;
    const badge = button.querySelector('.badge');
    badge.hidden = !limited && !free;
    badge.innerHTML = free ? '무료' : `${beanIcon(`tb-${tool}-`)}${PRICE[tool]}`;
    badge.classList.toggle('free', free);
    badge.classList.toggle('short', !free && have < PRICE[tool]);
    const cost = free ? '이번 판 한 번 무료' : `콩 ${PRICE[tool]}개`;
    button.setAttribute('aria-label', limited || free ? `${NAME[tool]}, ${cost}` : NAME[tool]);
    button.disabled = ctx.over();
  }
  $('bean-bal').hidden = !limited;
  $('bean-bal').innerHTML = `${beanIcon('bal-')}<b>${have}</b>`;
  $('bean-bal').setAttribute('aria-label', `가진 콩 ${have}개`);
}

// 조작이 있을 때마다 부른다: 15초 동안 조용하면 판마다 한 번 전구를 권한다(전구 소개를 마친 뒤에만).
export function poke() {
  clearTimeout(nudgeTimer);
  if (nudged || !data().seenTips?.bulb) return;
  nudgeTimer = setTimeout(() => {
    if (!ctx.game() || ctx.over() || $('play').hidden || document.hidden || document.querySelector('dialog[open]')) return;
    nudged = true;
    hint('nudge', $('tool-bulb'), '막혔나요? 전구가 다음 한 수를 알려 줘요.', { once: false, below: true });
  }, NUDGE_AFTER);
}

// 새 판을 열 때: 소개할 도구가 있으면 말풍선을 띄우고 그 판 첫 사용을 무료로 한다.
export function startTools(spec) {
  const store = data();
  const intro = introFor(store, spec);
  freeTool = limited ? intro : null; // 무료 한 번은 개수를 세는 앱에서만 뜻이 있다
  nudged = false;
  hideTip();
  if (intro) {
    store.seenTips[intro] = true;
    save();
    showTip(intro);
  }
  renderTools();
  poke();
}

// 길게 누르면 쓰지 않고 설명만 보여 준다.
function bindButton(button, tool) {
  let timer = 0, held = false;
  const cancel = () => clearTimeout(timer);
  button.addEventListener('pointerdown', () => {
    held = false;
    timer = setTimeout(() => { held = true; ctx.say(DESC[tool]); }, HOLD_MS);
  });
  for (const type of ['pointerup', 'pointerleave', 'pointercancel']) button.addEventListener(type, cancel);
  button.addEventListener('contextmenu', (event) => event.preventDefault());
  button.addEventListener('click', () => { if (held) { held = false; return; } use(tool); });
}

// context = { board, game(), over(), say(text), refresh(), cheer(cell) }
export function initToolbar(context) {
  ctx = context;
  $('toolbar').innerHTML = TOOLS.map((tool) => `<button id="tool-${tool}" class="tool" title="${DESC[tool]}">
    <span class="disc"><img src="img/tool-${tool}.png" alt=""></span><span class="badge" hidden></span>${NAME[tool]}</button>`).join('');
  TOOLS.forEach((tool) => bindButton($(`tool-${tool}`), tool));
  $('btn-reward').addEventListener('click', takeReward);
}
