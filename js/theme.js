// 화면 모드: 기기 따라(system) · 밝게(light) · 어둡게(dark) — 설정 창에서 고른다(2026-12-11, 픽셀 크루와 같은 세 가지).
// 색은 css/tokens.css의 :root[data-theme] 규칙이 바꾼다. 앱에서는 상태 표시줄·제스처 막대 띠 색과 아이콘 색도 맞춘다 —
// 처음 화면(지도)은 모드와 상관없이 하늘·풀밭 그림이라 띠도 하늘·풀색에 짙은 아이콘, 게임 화면(결과 창 포함)은 고른 모드의 바탕색.
import { screenChanged, systemBars } from './native.js?v=20261211174226';
import { data, save } from './store.js?v=20261211174226';

const mq = globalThis.matchMedia?.('(prefers-color-scheme: dark)');
let scene = 'home';
const css = (name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();

export const themePref = () => (['light', 'dark'].includes(data().settings.theme) ? data().settings.theme : 'system');
export const isDark = () => themePref() === 'dark' || (themePref() === 'system' && !!mq?.matches);

export function applyTheme() {
  const pref = themePref(), root = document.documentElement;
  if (pref === 'system') delete root.dataset.theme;
  else root.dataset.theme = pref;
  // 브라우저 위쪽 띠 색: 고른 모드의 바탕색
  const bg = getComputedStyle(root).getPropertyValue('--bg').trim();
  document.querySelectorAll('meta[name="theme-color"]').forEach((m) => {
    m.dataset.orig ??= m.content;
    m.content = pref === 'system' ? m.dataset.orig : bg;
  });
  if (scene === 'home') systemBars(true, css('--scene-sky'), css('--scene-grass'));
  else systemBars(!isDark(), bg, bg);
}

export function setTheme(pref) { data().settings.theme = pref; save(); applyTheme(); }

// 화면이 바뀔 때(home·play·result): 앱에 알리고(광고 배너) 띠 색을 맞춘다
export function sceneChanged(name) { screenChanged(name); scene = name; applyTheme(); }

mq?.addEventListener?.('change', applyTheme);
