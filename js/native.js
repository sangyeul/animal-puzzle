// 안드로이드 앱 셸과 주고받는 다리. 앱은 window.MalangNative(WebMessageListener)를 넣어 준다.
// 웹(GitHub Pages)에는 다리가 없으므로 여기 있는 것은 모두 아무 일도 하지 않거나 즉시 허용한다(PRD D4).
// 앱 → 게임 메시지: { type: 'reward', ok } · { type: 'banner', height } · { type: 'back', id } · { type: 'life', active }
// 게임 → 앱 메시지: { type: 'ready' } · { type: 'haptic', kind } · { type: 'bars', light, top, bottom } · { type: 'start'|'complete'|'failed', ...값 } · { type: 'reward' }(콩 받기 광고) · { type: 'screen', name } · { type: 'back', id, handled }

const bridge = () => globalThis.MalangNative;
export const inApp = () => !!bridge() && typeof bridge().postMessage === 'function';

function post(message) {
  if (!inApp()) return;
  try { bridge().postMessage(JSON.stringify(message)); } catch { /* 다리가 없어도 게임은 계속된다 */ }
}

export const haptic = (kind) => post({ type: 'haptic', kind });

// 광고 연결점(D2): 게임은 알리기만 한다. 광고를 띄울지는 앱(Kotlin AdHooks)이 정한다.
export const puzzleStart = (info) => post({ type: 'start', ...info });
export const puzzleComplete = (info) => post({ type: 'complete', ...info });
export const puzzleFailed = (info) => post({ type: 'failed', ...info });
// 화면이 바뀜(name = home·play·result). 앱이 배너를 풀이 중에는 숨기고 처음 화면·결과 창에서만 보일 수 있게 한다.
export const screenChanged = (name) => post({ type: 'screen', name });
// 상태 표시줄·내비게이션 막대 아이콘: light=true면 밝은 바탕용(짙은 아이콘)
// light = 짙은 아이콘(밝은 바탕용), top·bottom = 상태 표시줄·제스처 막대 띠 색(#RRGGBB)
export const systemBars = (light, top, bottom) => post({ type: 'bars', light, top, bottom });

let rewardWaiting = null;
// 도구 충전(tool = look·bulb·erase)은 보상형 광고 자리라 앱의 답을 기다린다. 웹이나 빈 연결점은 바로 허용한다.
export function requestBeanReward() {
  if (!inApp()) return Promise.resolve(true);
  if (rewardWaiting) return Promise.resolve(false); // 광고가 떠 있는 동안 또 누르면 받지 못한다(광고 하나에 한 번만 지급)
  let resolve;
  const promise = new Promise((r) => { resolve = r; });
  rewardWaiting = { promise, resolve };
  post({ type: 'reward' });
  return promise;
}

let onLife = () => {};
// 앱이 내려가거나(active=false) 다시 앞으로 올 때(true). 웹은 visibilitychange로 같은 일을 한다.
export const setLifeHandler = (fn) => { onLife = fn; };

let onBack = () => false;
// 기기 뒤로 버튼: 처리했으면 true(창 닫기·처음 화면으로), 아니면 false → 앱이 닫힌다.
export const setBackHandler = (fn) => { onBack = fn; };

function receive(raw) {
  let message;
  try { message = JSON.parse(typeof raw === 'string' ? raw : raw.data); } catch { return; }
  if (message.type === 'reward' && rewardWaiting) {
    rewardWaiting.resolve(!!message.ok);
    rewardWaiting = null;
  } else if (message.type === 'banner') {
    // 배너 자리(dp = CSS px). 판을 배너가 가리지 않게 화면을 그만큼 줄인다. 기본 0.
    document.documentElement.style.setProperty('--banner-h', `${Math.max(0, Number(message.height) || 0)}px`);
  } else if (message.type === 'life') {
    onLife(!!message.active);
  } else if (message.type === 'back') {
    post({ type: 'back', id: message.id, handled: !!onBack() }); // id: 앱이 어느 누름에 대한 답인지 짝짓는다
  }
}

if (inApp()) {
  bridge().onmessage = receive;
  post({ type: 'ready' }); // 앱이 답장 통로를 얻고 배너 높이를 알려 준다
}
