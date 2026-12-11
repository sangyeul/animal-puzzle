// 효과음과 진동. 음원 파일 없이 그때그때 음을 합성한다 (오프라인·용량 문제 없음).
// 소리 B안 「젤리 뽀용」(2026-11-26 선택): 음높이가 미끄러진다 — 눌리면 내려가고, 튕기면 올라가고, 틀리면 출렁인다.
// 청취판: design_asset/mockups/sound/ (scripts/assets/sound-preview.mjs)
import { haptic, inApp } from './native.js?v=20261211174226';
import { data } from './store.js?v=20261211174226';

let ctx = null, out = null, master = null;

// 설정의 효과음 크기(0~100). 100이 원래 크기
export function setSoundVolume() { if (master) master.gain.value = (data().settings.soundVol ?? 100) / 100; }

// 소리는 사용자가 화면을 누른 뒤에만 낼 수 있어서, 처음 쓸 때 만든다.
function audio() {
  if (!data().settings.sound) return null;
  const Ctor = globalThis.AudioContext || globalThis.webkitAudioContext;
  if (!Ctor) return null;
  if (!ctx) {
    ctx = new Ctor();
    // 모서리 없는 소리: 높은 쪽을 깎고 겹친 소리가 튀지 않게 누른다.
    const soft = ctx.createBiquadFilter();
    soft.type = 'lowpass';
    soft.frequency.value = 5200;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14;
    master = ctx.createGain();
    soft.connect(comp).connect(master).connect(ctx.destination);
    out = soft;
    setSoundVolume();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

// 미끄러지는 음 하나: f0 → f1. vib = [빠르기 Hz, 깊이(비율)] 출렁임.
function glide(ac, { f0, f1 = f0, at = 0, dur = .12, type = 'sine', peak = .14, vib = null }, dest = out) {
  const t = ac.currentTime + at;
  const osc = ac.createOscillator(), gain = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(f0, t);
  osc.frequency.exponentialRampToValueAtTime(f1, t + Math.min(dur * .6, .09) + .001);
  if (vib) {
    const lfo = ac.createOscillator(), depth = ac.createGain();
    lfo.frequency.value = vib[0];
    depth.gain.value = f1 * vib[1];
    lfo.connect(depth).connect(osc.frequency);
    lfo.start(t);
    lfo.stop(t + dur + .05);
  }
  gain.gain.setValueAtTime(.0001, t);
  gain.gain.exponentialRampToValueAtTime(peak, t + .008);
  gain.gain.exponentialRampToValueAtTime(.0001, t + dur);
  osc.connect(gain).connect(dest);
  osc.start(t);
  osc.stop(t + dur + .05);
}

// 도레미솔라 음계. 떡을 맞게 놓을수록 한 음씩 올라간다.
const SCALE = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.51, 1567.98];
const note = (s) => SCALE[Math.min(s, 8)];

// 이름 → glide 값 목록
const TUNES = {
  press: () => [{ f0: 520, f1: 290, dur: .08, peak: .11 }],                       // 뿍 — 손가락이 닿는 순간
  mark: () => [{ f0: 760, f1: 430, dur: .05, peak: .07 }],                        // 톡
  erase: () => [{ f0: 430, f1: 760, dur: .05, peak: .06 }],
  place: (s) => [{ f0: note(s) * .62, f1: note(s), dur: .06, peak: .1 },
    { f0: note(s), at: .05, dur: .26, peak: .12, vib: [7, .015] }],               // 뽀용~
  bad: () => [{ f0: 340, f1: 215, dur: .32, type: 'triangle', peak: .13, vib: [11, .06] }],   // 뿌잉
  fail: () => [{ f0: 400, f1: 120, dur: .95, type: 'triangle', peak: .12, vib: [6, .05] }],   // 바람 빠지는 소리
  hint: () => [{ f0: 880, f1: 1320, dur: .1, peak: .09 }, { f0: 1320, f1: 1760, at: .08, dur: .16, peak: .07 }],
  win: () => [...[0, 2, 4, 5, 7].map((s, k) => ({ f0: note(s) * .6, f1: note(s), at: k * .11, dur: .16, peak: .12 })),
    { f0: note(7) * .6, f1: note(8), at: .58, dur: .5, peak: .12, vib: [6, .02] }],  // 통통통 튀어 오르기
  star: (s) => [{ f0: SCALE[4 + s] * .6, f1: SCALE[4 + s], dur: .2, peak: .12 }, { f0: SCALE[4 + s] * 2, at: .04, dur: .14, peak: .04 }],
  friend: () => [0, 4, 7].map((s, k) => ({ f0: note(s) * .7, f1: note(s), at: k * .12, dur: k === 2 ? .45 : .14, peak: .12, vib: k === 2 ? [7, .02] : null })),
};

// 다른 오디오 맥락에 같은 소리를 그린다(홍보 영상의 소리 만들기 — scripts/assets/promo-video.mjs). at = 시작 시각(초)
export function tune(ac, dest, name, step = 0, at = 0) {
  TUNES[name](step).forEach((v) => glide(ac, { ...v, at: (v.at ?? 0) + at }, dest));
}

export function sound(name, step = 0) {
  try {
    const ac = audio();
    if (ac) TUNES[name](step).forEach((v) => glide(ac, v));
  } catch { /* 소리를 못 내도 게임은 계속된다 */ }
}

// 진동(N5). 안드로이드 앱은 네이티브 다리(js/native.js → Haptics.kt, 진동 조합 또는 performHapticFeedback)를,
// 웹은 navigator.vibrate(지원 기기만)를 쓴다.
export const canBuzz = () => inApp() || typeof navigator.vibrate === 'function';

// 진동은 임팩트 순간에만 준다(잦으면 신선함이 떨어진다 — 2026-11-26 결정). 누름·✕·지우기에는 소리만.
// kind: place(떡 찾음) · bad(틀림) · fail(목숨 다 씀) · win(완료)
const PATTERNS = { place: 12, bad: [30, 40, 30], fail: [60, 60, 120], win: [20, 40, 20, 40, 60] };

export function buzz(kind) {
  if (!data().settings.vibrate || !canBuzz()) return;
  try {
    if (inApp()) haptic(kind);
    else navigator.vibrate(PATTERNS[kind]);
  } catch { /* 진동을 못 해도 게임은 계속된다 */ }
}

// 칸에 손가락이 닿는 순간: 화면의 말랑 눌림과 같은 때 「뿍」(진동은 없다).
export const press = () => sound('press');
