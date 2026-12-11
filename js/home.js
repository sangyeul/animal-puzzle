// 처음 화면의 그림 부분: 위쪽 알약, 새 친구 예고, 스탬프, 도감, 별, 완료 창 장식. 지도는 js/map.js
import { KINDS, KIND_KEYS, characterSvg, kindAt } from './characters.js?v=20261211174226';
import { unlockLevel, unlockedCount, weekStamps } from './progress.js?v=20261211174226';
import { nextFriend, silhouette } from './map.js?v=20261211174226';
import { itemIcon } from './item-icons.js?v=20261211174226';
import { beans } from './tools.js?v=20261211174226';

export function starsHtml(count, total = 3) {
  const stars = Array.from({ length: total }, (_, k) => `<i class="${k < count ? 'on' : ''}">★</i>`).join('');
  return `<span class="stars" role="img" aria-label="별 ${count}개">${stars}</span>`;
}

export function renderStamps(el, store) {
  const friends = unlockedCount(store.level);
  el.innerHTML = weekStamps(store.daily.times).map((stamp, k) => `
    <div class="stamp${stamp.done ? ' done' : ''}${stamp.isToday ? ' today' : ''}">
      <span>${stamp.day}</span>
      <div>${stamp.done ? characterSvg(kindAt(KIND_KEYS[0], k, friends), 'happy') : stamp.date}</div>
    </div>`).join('');
}

export function renderDex(el, store) {
  const friends = unlockedCount(store.level);
  el.replaceChildren(...KIND_KEYS.map((kind, index) => {
    const open = index < friends;
    const card = document.createElement('button');
    card.className = `friend${open ? '' : ' locked'}`;
    card.disabled = !open;
    card.innerHTML = `${characterSvg(kind)}<b>${open ? KINDS[kind].name : '?'}</b>`
      + `<small>${open ? '' : `퍼즐 ${unlockLevel(index)}개 풀기`}</small>`;
    // 누르면 잠깐 웃으며 뛴다.
    card.addEventListener('click', () => {
      card.classList.add('cheer');
      setTimeout(() => card.classList.remove('cheer'), 900);
    });
    return card;
  }));
}

const ICON = {
  star: '<svg viewBox="0 0 24 24" class="i-star" aria-hidden="true"><path d="M12 2.8l2.8 5.9 6.4.8-4.7 4.4 1.2 6.4L12 17.2l-5.7 3.1 1.2-6.4L2.8 9.5l6.4-.8z"/></svg>',
};
export const PLAY_ICON = '<svg viewBox="0 0 24 24" class="i-play" aria-hidden="true"><path d="M8 5.5v13a1 1 0 0 0 1.5.9l10.4-6.5a1 1 0 0 0 0-1.8L9.5 4.6A1 1 0 0 0 8 5.5z"/></svg>';

// 위쪽 알약(별 합계, 앱에서는 가진 콩)과 옆 버튼 숫자, 아래 새 친구 예고
export function renderHud(store, { stars, streak, showTools }) {
  const $ = (id) => document.getElementById(id);
  const friends = unlockedCount(store.level);
  $('summary').innerHTML = `${ICON.star}<b>${stars}</b>`;
  $('summary').setAttribute('aria-label', `별 ${stars}개, 떡 친구 ${friends}/${KIND_KEYS.length}`);
  const have = beans(store);
  $('tool-pills').innerHTML = showTools ? `<span class="pill" aria-label="가진 콩 ${have}개">${itemIcon('bean', 'hud-', 'i-item')}<b>${have}</b></span>` : '';
  $('dex-count').textContent = `${friends}/${KIND_KEYS.length}`;
  $('streak').hidden = !streak;
  $('streak').textContent = `${streak}일`;
  const next = nextFriend(store.level);
  $('teaser').hidden = !next;
  if (next) {
    const when = next.left <= 1 ? '이번 판을 풀면' : `<b>${next.left}판</b> 더 풀면`;
    $('teaser').innerHTML = `${silhouette(next.kind)}<span>${when} 새 친구!</span>`;
  }
}

// 완료 창: 가운데 찹쌀떡과 양옆의 열린 친구들이 함께 뛴다
export function winCrew(level) {
  const friends = unlockedCount(level);
  const side = (k) => (friends > k ? characterSvg(KIND_KEYS[k], 'happy') : '');
  return `<span>${side(1)}</span><span class="mid">${characterSvg(KIND_KEYS[0], 'happy')}</span><span>${side(2)}</span>`;
}

// 완료 창: 다음 새 친구까지 남은 판과 진행 막대(새 친구가 막 열린 판에는 쓰지 않는다)
export function winNext(level) {
  const next = nextFriend(level);
  if (!next) return '';
  const index = KIND_KEYS.indexOf(next.kind);
  const from = unlockLevel(index - 1), solved = level - 1;
  const pct = Math.round(Math.min(1, Math.max(0, (solved - from) / Math.max(1, next.level - from))) * 100);
  return `${silhouette(next.kind)}<span>새 친구까지 <b>${next.left}판</b></span><span class="bar" role="img" aria-label="진행 ${pct}%"><i style="width:${pct}%"></i></span>`;
}

export const chip = (text) => `<span>${text}</span>`;
export const starChip = (count) => `<span>${ICON.star}<b>+${count}</b></span>`;
