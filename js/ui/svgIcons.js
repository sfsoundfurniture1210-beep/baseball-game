export function iconCap(primary = '#2563eb', visor = '#1e3a8a') {
  return `
    <svg viewBox="0 0 40 32" aria-hidden="true">
      <path d="M7 21 C7 10, 31 10, 31 21 Z" fill="${primary}" stroke="#ffffff" stroke-width="2" />
      <ellipse cx="26" cy="21" rx="12" ry="4" fill="${visor}" />
      <circle cx="19" cy="14" r="3" fill="#ffffff" />
    </svg>
  `;
}

export function iconShiai() {
  return `
    <svg viewBox="0 0 64 64" aria-hidden="true">
      <g transform="translate(32 32)">
        <g transform="rotate(-38)">
          <rect x="-24" y="-3" width="48" height="6" rx="3" fill="#fef3c7" stroke="#92400e" stroke-width="2" />
        </g>
        <g transform="rotate(38)">
          <rect x="-24" y="-3" width="48" height="6" rx="3" fill="#fde047" stroke="#92400e" stroke-width="2" />
        </g>
        <circle cx="0" cy="-2" r="14" fill="#ffffff" stroke="#cbd5e1" stroke-width="2" />
        <path d="M-7 -12 Q-1 -2 -7 8" fill="none" stroke="#ef4444" stroke-width="2.2" stroke-dasharray="3 2.5" />
        <path d="M7 -12 Q1 -2 7 8" fill="none" stroke="#ef4444" stroke-width="2.2" stroke-dasharray="3 2.5" />
      </g>
    </svg>
  `;
}

export function iconTokkun() {
  return `
    <svg viewBox="0 0 64 64" aria-hidden="true">
      <circle cx="32" cy="32" r="24" fill="#ffffff" opacity="0.24" />
      <circle cx="32" cy="32" r="18" fill="#ffffff" stroke="#92400e" stroke-width="2.5" />
      <circle cx="32" cy="32" r="10" fill="#fef08a" stroke="#ef4444" stroke-width="3" />
      <circle cx="32" cy="32" r="4" fill="#ef4444" />
      <path d="M44 10 L35 28 L44 28 L33 48 L38 31 L29 31 Z" fill="#fef08a" stroke="#b45309" stroke-width="2" />
    </svg>
  `;
}

export function iconYakyuno() {
  return `
    <svg viewBox="0 0 64 64" aria-hidden="true">
      <g transform="translate(32 34) rotate(45)">
        <rect x="-18" y="-18" width="36" height="36" rx="6" fill="#fef3c7" stroke="#ffffff" stroke-width="3" />
        <rect x="-10" y="-10" width="20" height="20" rx="3" fill="#10b981" />
      </g>
      <circle cx="32" cy="24" r="13" fill="#fef08a" stroke="#ffffff" stroke-width="2.5" />
      <rect x="27" y="36" width="10" height="6" rx="2" fill="#f59e0b" />
      <path d="M16 14 L19 18 M48 14 L45 18 M32 6 L32 10" stroke="#fef08a" stroke-width="3" stroke-linecap="round" />
    </svg>
  `;
}

export function iconKiroku() {
  return `
    <svg viewBox="0 0 64 64" aria-hidden="true">
      <path d="M20 14 H44 V26 C44 35, 38 41, 32 41 C26 41, 20 35, 20 26 Z" fill="#fef08a" stroke="#b45309" stroke-width="2.5" />
      <path d="M20 18 H13 C12 27, 16 31, 21 31" fill="none" stroke="#fef08a" stroke-width="3.5" stroke-linecap="round" />
      <path d="M44 18 H51 C52 27, 48 31, 43 31" fill="none" stroke="#fef08a" stroke-width="3.5" stroke-linecap="round" />
      <rect x="29" y="40" width="6" height="8" fill="#f59e0b" />
      <rect x="22" y="48" width="20" height="6" rx="3" fill="#fef08a" stroke="#b45309" stroke-width="2" />
      <path d="M32 20 L34 25 L39 25 L35 28 L36.5 33 L32 30 L27.5 33 L29 28 L25 25 L30 25 Z" fill="#f59e0b" />
    </svg>
  `;
}

export function iconSoundOn() {
  return `
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" fill="currentColor" />
      <path d="M15.5 8.5a5 5 0 0 1 0 7" />
      <path d="M19 6a8.5 8.5 0 0 1 0 12" />
    </svg>
  `;
}

export function iconSoundOff() {
  return `
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" fill="currentColor" />
      <line x1="22" y1="9" x2="16" y2="15" />
      <line x1="16" y1="9" x2="22" y2="15" />
    </svg>
  `;
}

export function iconBack() {
  return `
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <polyline points="15 18 9 12 15 6" />
    </svg>
  `;
}

export function iconCoach() {
  return `
    <svg width="40" height="40" viewBox="0 0 48 48" aria-hidden="true">
      <circle cx="24" cy="27" r="14" fill="#ffe3c6" stroke="#d99b66" stroke-width="2" />
      <path d="M10 21 C10 10, 38 10, 38 21 Z" fill="#1d4ed8" stroke="#1e3a8a" stroke-width="2" />
      <ellipse cx="29" cy="21" rx="13" ry="4" fill="#1e3a8a" />
      <circle cx="23" cy="14" r="3" fill="#fef08a" />
      <circle cx="19" cy="26" r="2" fill="#1e293b" />
      <circle cx="29" cy="26" r="2" fill="#1e293b" />
      <path d="M19 32 Q24 36 29 32" fill="none" stroke="#9a3412" stroke-width="2" stroke-linecap="round" />
    </svg>
  `;
}

export function iconBadge(iconKey, unlocked, color = '#f59e0b') {
  const fill = unlocked ? color : '#cbd5e1';
  const stroke = unlocked ? '#1e293b' : '#94a3b8';
  const inner = unlocked ? '#fef08a' : '#e2e8f0';

  const symbolMap = {
    cap: '<path d="M15 28 C15 18, 33 18, 33 28 Z" fill="#ffffff"/><ellipse cx="28" cy="28" rx="9" ry="3" fill="#1e293b"/>',
    eye: '<ellipse cx="24" cy="24" rx="11" ry="7" fill="#ffffff"/><circle cx="24" cy="24" r="4" fill="#1e293b"/>',
    batRight: '<rect x="13" y="21" width="22" height="5" rx="2.5" transform="rotate(-28 24 24)" fill="#ffffff"/>',
    batLeft: '<rect x="13" y="21" width="22" height="5" rx="2.5" transform="rotate(28 24 24)" fill="#ffffff"/>',
    crown: '<path d="M13 31 L15 18 L21 24 L24 15 L27 24 L33 18 L35 31 Z" fill="#ffffff"/>',
    mitt: '<circle cx="24" cy="24" r="10" fill="#ffffff"/><circle cx="24" cy="24" r="4" fill="#ef4444"/>',
    megaphone: '<path d="M14 22 L30 16 V32 L14 26 Z" fill="#ffffff"/>',
    glove: '<path d="M15 29 V20 C15 17, 19 17, 19 20 V17 C19 14, 23 14, 23 17 V16 C23 13, 27 13, 27 16 V18 C27 15, 31 15, 31 18 V29 Z" fill="#ffffff"/>',
    bunt: '<circle cx="24" cy="29" r="5" fill="#ffffff"/><rect x="13" y="17" width="22" height="4" rx="2" fill="#ffffff"/>',
    bolt: '<path d="M27 13 L18 25 H24 L21 35 L30 23 H24 Z" fill="#ffffff"/>',
    book: '<rect x="15" y="15" width="18" height="18" rx="3" fill="#ffffff"/><line x1="24" y1="15" x2="24" y2="33" stroke="#64748b" stroke-width="2"/>',
    sparkle: '<path d="M24 13 L27 21 L35 24 L27 27 L24 35 L21 27 L13 24 L21 21 Z" fill="#ffffff"/>',
    hearts: '<path d="M24 33 C14 26, 14 17, 20 17 C22.5 17, 24 19, 24 19 C24 19, 25.5 17, 28 17 C34 17, 34 26, 24 33 Z" fill="#ffffff"/>',
    trophy: '<path d="M17 16 H31 V23 C31 27, 28 30, 24 30 C20 30, 17 27, 17 23 Z" fill="#ffffff"/><rect x="20" y="31" width="8" height="3" fill="#ffffff"/>',
  };

  return `
    <svg width="48" height="48" viewBox="0 0 48 48" aria-hidden="true">
      <circle cx="24" cy="24" r="21" fill="${fill}" stroke="${stroke}" stroke-width="2.5" />
      <circle cx="24" cy="24" r="17" fill="none" stroke="${inner}" stroke-width="2" stroke-dasharray="4 3" />
      ${symbolMap[iconKey] || symbolMap.sparkle}
    </svg>
  `;
}
