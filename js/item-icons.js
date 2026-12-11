// 도구 아이템 그림(돋보기·전구·지우개)과 콩(돈) — 게임 화면 도구 줄·처음 화면 위쪽 알약·완료 창이 함께 쓴다.
// 콩 = 시안 design_asset/mockups/bean/ 다) 웃는 콩(사용자 "다>가 좋겠어", 2026-12-11).
// 같은 문서에 두 번 그려지므로 그라데이션 id에 접두사(p)를 붙인다.
// 결: 진한 외곽선·윗면 광택·아래 그늘(게임 아이템). viewBox 0 0 64 64
const INK = 'stroke="#3A3A44" stroke-linejoin="round" stroke-linecap="round"';
const OUT = `${INK} stroke-width="3"`;
const ART = {
  look: (p) => `<defs><radialGradient id="${p}g-lens" cx=".38" cy=".32" r=".8"><stop offset="0" stop-color="#E8F8FF"/><stop offset=".55" stop-color="#9ED9F6"/><stop offset="1" stop-color="#5DB3E4"/></radialGradient>
    <linearGradient id="${p}g-rim" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFE38A"/><stop offset="1" stop-color="#E6A22C"/></linearGradient>
    <linearGradient id="${p}g-hdl" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#C9895A"/><stop offset="1" stop-color="#8E5A35"/></linearGradient></defs>
    <path d="M40 41 54 55" ${INK} stroke-width="12"/><path d="M40 41 54 55" stroke="url(#${p}g-hdl)" stroke-width="7" stroke-linecap="round"/>
    <path d="M43.5 44.5 50 51" stroke="#E2AE84" stroke-width="2" stroke-linecap="round"/>
    <circle cx="27" cy="27" r="19" fill="url(#${p}g-rim)" ${OUT}/><circle cx="27" cy="27" r="12.5" fill="url(#${p}g-lens)" ${INK} stroke-width="2.4"/>
    <path d="M19.5 25.5a8 8 0 0 1 6-6.5" stroke="#fff" stroke-width="3.4" stroke-linecap="round" fill="none"/><circle cx="31" cy="33" r="1.6" fill="#fff" opacity=".8"/>
    <path d="M13 20a15 15 0 0 1 8-8" stroke="#FFF6D0" stroke-width="2.6" stroke-linecap="round" fill="none"/>`,
  bulb: (p) => `<defs><radialGradient id="${p}g-glass" cx=".4" cy=".35" r=".75"><stop offset="0" stop-color="#FFFBE0"/><stop offset=".5" stop-color="#FFE45C"/><stop offset="1" stop-color="#F6B92B"/></radialGradient>
    <linearGradient id="${p}g-base" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8FE0B4"/><stop offset="1" stop-color="#3FAF78"/></linearGradient></defs>
    <circle cx="32" cy="26" r="24" fill="#FFE45C" opacity=".28"/>
    <path d="M32 6a18 18 0 0 0-10 33c1.6 1.2 2.6 3 2.6 5h14.8c0-2 1-3.8 2.6-5A18 18 0 0 0 32 6Z" fill="url(#${p}g-glass)" ${OUT}/>
    <path d="M28 31c0 3 1.6 5 1.6 9M36 31c0 3-1.6 5-1.6 9M28 31q4 3 8 0" stroke="#E8952A" stroke-width="2" fill="none" stroke-linecap="round"/>
    <rect x="23.5" y="44" width="17" height="12" rx="4" fill="url(#${p}g-base)" ${OUT}/><path d="M24.5 50h15" stroke="#2C8A5C" stroke-width="2"/>
    <path d="M27 59h10" ${OUT}/>
    <path d="M21 17a12 12 0 0 1 7-7" stroke="#fff" stroke-width="3.4" stroke-linecap="round" fill="none"/>
    <path d="M52 8l1.4 3.6L57 13l-3.6 1.4L52 18l-1.4-3.6L47 13l3.6-1.4Z" fill="#fff" stroke="#F2B33D" stroke-width="1.4" stroke-linejoin="round"/>
    <path d="M9 30l1 2.5 2.5 1-2.5 1-1 2.5-1-2.5-2.5-1 2.5-1Z" fill="#fff" stroke="#F2B33D" stroke-width="1.2" stroke-linejoin="round"/>`,
  erase: (p) => `<defs><linearGradient id="${p}g-pink" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFC4D1"/><stop offset="1" stop-color="#FF8FA8"/></linearGradient>
    <linearGradient id="${p}g-slv" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#A9DDF7"/><stop offset="1" stop-color="#5DB3E4"/></linearGradient></defs>
    <g transform="rotate(-38 32 32)">
      <rect x="8" y="21" width="48" height="22" rx="7" fill="url(#${p}g-pink)" ${OUT}/>
      <path d="M27 21h19v22H27Z" fill="url(#${p}g-slv)" ${OUT}/>
      <path d="M13 26h9" stroke="#fff" stroke-width="3" stroke-linecap="round"/><path d="M30 26h12" stroke="#E6F7FF" stroke-width="2.4" stroke-linecap="round"/>
      <path d="M10 39h14" stroke="#E86F8C" stroke-width="2" stroke-linecap="round" opacity=".7"/>
    </g>
    <circle cx="13" cy="54" r="2.6" fill="#FF9FB2" stroke="#3A3A44" stroke-width="1.6"/><circle cx="21" cy="57" r="1.8" fill="#FF9FB2" stroke="#3A3A44" stroke-width="1.4"/>`,
  bean: (p) => `<g transform="rotate(-14 32 32)"><defs><radialGradient id="${p}g-bean" cx=".38" cy=".3" r=".85"><stop offset="0" stop-color="#EAF8C8"/><stop offset=".5" stop-color="#B5DF77"/><stop offset="1" stop-color="#76B544"/></radialGradient></defs>
    <path d="M6 32C6 19 17 13 28 15c5 1 8 4 12 3 4-1 7-5 13-3 7 3 9 11 6 19-4 11-16 19-30 18C14 51 6 43 6 32Z" fill="url(#${p}g-bean)" ${OUT}/>
    <circle cx="26" cy="33" r="2.6" fill="#3A3A44"/><circle cx="40" cy="33" r="2.6" fill="#3A3A44"/>
    <path d="M30.4 38q2.6 2.4 5.2 0" stroke="#3A3A44" stroke-width="2" stroke-linecap="round" fill="none"/>
    <ellipse cx="21" cy="38" rx="3" ry="1.8" fill="#FF9FB2" opacity=".8"/><ellipse cx="45" cy="38" rx="3" ry="1.8" fill="#FF9FB2" opacity=".8"/>
    <path d="M13 30c0-5 4-9 9-10" stroke="#fff" stroke-width="3.6" stroke-linecap="round" fill="none" opacity=".9"/><circle cx="13" cy="37" r="1.8" fill="#fff" opacity=".8"/></g>`,
};

export const itemIcon = (tool, p, cls = 'item') => `<svg class="${cls}" viewBox="0 0 64 64" fill="none" aria-hidden="true">${ART[tool](p)}</svg>`;
