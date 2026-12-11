// 배경음악: 정리착착(closet-tidy)과 같은 사용자 자작곡 4곡을 처음부터 끝까지 차례로 되풀이. 첫 터치 뒤에 시작
// 앱을 내리거나 화면이 꺼지면 멈추고, 돌아오면 이어서 튼다(웹은 visibilitychange, 안드로이드 앱은 다리의 life 메시지)
import { setLifeHandler } from './native.js?v=20261211174226';
import { data } from './store.js?v=20261211174226';

const TRACKS = [1, 2, 3, 4].map((i) => `audio/bgm-${i}.m4a`);
let el = null, idx = 0, armed = false, away = false;

function next() {
  el.src = TRACKS[idx % TRACKS.length];
  idx++;
  el.play().catch(() => { /* 자동 재생 막힘 — 다음 터치 때 다시 */ });
}

export function startMusic() {
  if (!data().settings.music || document.hidden || away) return;
  if (!el) {
    el = new Audio();
    musicVolume();
    el.onended = next;
    el.onerror = () => { /* 파일이 없으면 조용히 넘어간다 */ };
    next();
  } else if (el.paused) el.play().catch(() => {});
}

export function stopMusic() { el?.pause(); }

// 설정의 배경음악 크기(0~100, 기본 50)
export function musicVolume() { if (el) el.volume = (data().settings.musicVol ?? 50) / 100; }

// 브라우저는 사용자 동작 전 소리 재생을 막는다 → 첫 터치에 시작
export function armMusic() {
  if (armed) return;
  armed = true;
  const go = () => { startMusic(); window.removeEventListener('pointerdown', go); };
  window.addEventListener('pointerdown', go);
  document.addEventListener('visibilitychange', () => (document.hidden ? stopMusic() : el && startMusic()));
  setLifeHandler((active) => { away = !active; if (away) stopMusic(); else if (el) startMusic(); });
}

// 자동 점검용: 지금 곡·재생 여부
export const musicState = () => el && { src: el.src.split('/').pop(), paused: el.paused, time: el.currentTime, volume: el.volume, error: el.error?.code || 0 };
