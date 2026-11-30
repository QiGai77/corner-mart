// ui/icons.js — inline SVG icons for the HTML UI

// ===== UI v2 helpers =====
export const ICO_O = 'stroke="#3B2A20" stroke-width="3" stroke-linejoin="round"';
export const ICON = {
  chips: `<path d="M-20 -28 L20 -28 L24 -20 L20 28 L-20 28 L-24 -20 Z" fill="#E5533D" ${ICO_O}/><path d="M-22 -20 L22 -20" stroke="#3B2A20" stroke-width="3"/><ellipse cx="0" cy="4" rx="12" ry="10" fill="#F2C14E" ${ICO_O}/>`,
  cola: `<rect x="-15" y="-26" width="30" height="52" rx="6" fill="#D7263D" ${ICO_O}/><rect x="-15" y="-6" width="30" height="12" fill="#fff" ${ICO_O}/><rect x="-9" y="-31" width="18" height="6" rx="2" fill="#bbb" ${ICO_O}/>`,
  milk: `<path d="M-16 -14 L0 -30 L16 -14 L16 28 L-16 28 Z" fill="#fff" ${ICO_O}/><rect x="-16" y="0" width="32" height="12" fill="#6DA7E8" ${ICO_O}/>`,
  bread: `<path d="M-26 22 L-26 -4 Q-26 -24 0 -24 Q26 -24 26 -4 L26 22 Z" fill="#E0A868" ${ICO_O}/><path d="M-10 -12 l6 8 M4 -14 l6 8" stroke="#3B2A20" stroke-width="3" stroke-linecap="round"/>`,
  noodle: `<path d="M-24 -20 L24 -20 L18 26 L-18 26 Z" fill="#fff" ${ICO_O}/><path d="M-22 -6 L22 -6 L20 8 L-20 8 Z" fill="#E5533D" ${ICO_O}/><rect x="-26" y="-26" width="52" height="8" rx="3" fill="#F2C14E" ${ICO_O}/>`,
  choco: `<g transform="rotate(-18)"><rect x="-24" y="-14" width="48" height="28" rx="3" fill="#6B3E26" ${ICO_O}/><rect x="-6" y="-16" width="30" height="32" rx="2" fill="#E5533D" ${ICO_O}/></g>`,
  coffee: `<rect x="-13" y="-24" width="26" height="48" rx="5" fill="#7A4B2A" ${ICO_O}/><rect x="-13" y="-6" width="26" height="14" fill="#F2C14E" ${ICO_O}/>`,
  water: `<path d="M-10 -30 L10 -30 L10 -22 L16 -12 L16 28 L-16 28 L-16 -12 L-10 -22 Z" fill="#BFE6FA" ${ICO_O}/><rect x="-16" y="0" width="32" height="12" fill="#5AA7E8" ${ICO_O}/>`,
  gum: `<rect x="-22" y="-12" width="44" height="24" rx="4" fill="#5CC98A" ${ICO_O}/><rect x="-22" y="-3" width="44" height="6" fill="#fff"/>`,
};
export const icoSvg = (k, cls = '') => `<svg class="${cls}" viewBox="-34 -34 68 68">${ICON[k] || ''}</svg>`;
export const starSvg = fill => `<svg viewBox="-13 -13 26 26"><polygon points="0,-11 3.1,-4.3 10.5,-3.4 5,1.7 6.5,8.9 0,5.4 -6.5,8.9 -5,1.7 -10.5,-3.4 -3.1,-4.3" fill="${fill}" stroke="#3B2A20" stroke-width="2.2" stroke-linejoin="round"/></svg>`;
export const checkSvg = '<svg viewBox="0 0 30 30"><path d="M4 14 l7 8 l15 -20" fill="none" stroke="#E5533D" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
export const crossSvg = '<svg viewBox="0 0 30 30" style="top:-4px"><path d="M6 8 l16 16 M22 8 l-16 16" stroke="#3B2A20" stroke-width="3" stroke-linecap="round"/></svg>';
