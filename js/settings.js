// 설정 창과 화면 확대 막기. app.js에서 떼어 냈다(파일 400줄 제한).
import { buzz, canBuzz, sound } from './sound.js?v=20261211174226';
import { musicVolume, startMusic, stopMusic } from './music.js?v=20261211174226';
import { setSoundVolume } from './sound.js?v=20261211174226';
import { setTheme, themePref } from './theme.js?v=20261211174226';
import { data, save } from './store.js?v=20261211174226';

const $ = (id) => document.getElementById(id);

export function openSettings() {
  $('opt-timer').checked = data().settings.showTimer;
  $('opt-sound').checked = data().settings.sound;
  $('opt-music').checked = data().settings.music;
  $('opt-vibrate').checked = data().settings.vibrate;
  $('vol-sound').value = data().settings.soundVol;
  $('vol-music').value = data().settings.musicVol;
  syncVolumes();
  markTheme();
  $('row-vibrate').hidden = !canBuzz();
  $('dlg-settings').showModal();
}

const markTheme = () => document.querySelectorAll('[data-theme-pick]').forEach((b) => b.setAttribute('aria-checked', String(b.dataset.themePick === themePref())));
// 꺼진 소리의 크기 막대는 흐리게
const syncVolumes = () => { $('vol-sound').disabled = !data().settings.sound; $('vol-music').disabled = !data().settings.music; };

// onWipe: 기록을 지운 뒤 처음 화면을 다시 그린다 · onGuide: 게임 방법 다시 보기
export function bindSettings(onWipe, onGuide) {
  document.querySelectorAll('[data-theme-pick]').forEach((b) => b.addEventListener('click', () => { setTheme(b.dataset.themePick); markTheme(); }));
  $('vol-sound').addEventListener('input', (e) => { data().settings.soundVol = Number(e.target.value); setSoundVolume(); });
  $('vol-sound').addEventListener('change', () => { save(); sound('hint'); });
  $('vol-music').addEventListener('input', (e) => { data().settings.musicVol = Number(e.target.value); musicVolume(); });
  $('vol-music').addEventListener('change', save);
  $('btn-guide').addEventListener('click', () => { $('dlg-settings').close(); onGuide(); });
  $('opt-timer').addEventListener('change', (e) => { data().settings.showTimer = e.target.checked; save(); });
  $('opt-sound').addEventListener('change', (e) => { data().settings.sound = e.target.checked; save(); syncVolumes(); sound('hint'); });
  $('opt-music').addEventListener('change', (e) => { data().settings.music = e.target.checked; save(); syncVolumes(); (e.target.checked ? startMusic : stopMusic)(); });
  $('opt-vibrate').addEventListener('change', (e) => { data().settings.vibrate = e.target.checked; save(); buzz('place'); });
  $('btn-wipe').addEventListener('click', () => {
    if (!confirm('푼 퍼즐 수, 별, 최고 기록, 하던 판이 모두 지워집니다. 지울까요?')) return;
    const store = data();
    // 도구 개수는 지우지 않는다(지우고 다시 받는 길을 막는다)
    Object.assign(store, { level: 1, best: {}, stars: {}, history: {}, next: null, saved: null, daily: { lastDate: null, streak: 0, times: {} } });
    save();
    $('dlg-settings').close();
    onWipe();
  });
}

// 글자나 빈 곳을 빠르게 두 번 눌러도 화면이 확대되지 않게 한다 (버튼·입력은 그대로 둔다).
export function preventZoom() {
  let lastTouchEnd = 0;
  document.addEventListener('touchend', (event) => {
    const quick = event.timeStamp - lastTouchEnd < 350;
    lastTouchEnd = event.timeStamp;
    if (quick && !event.target.closest('button, input, label')) event.preventDefault();
  }, { passive: false });
  document.addEventListener('gesturestart', (event) => event.preventDefault());
}
