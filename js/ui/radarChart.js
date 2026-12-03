import { SKILLS } from '../data/config.js';

export function renderRadarChartSVG(stats = {}, teamColor) {
  const size = 280;
  const cx = 140;
  const cy = 140;
  const maxR = 82;
  const levels = [0.25, 0.5, 0.75, 1];
  const count = SKILLS.length;

  const angleFor = (idx) => -Math.PI / 2 + (idx * Math.PI * 2) / count;

  const gridPolygons = levels
    .map((ratio) => {
      const pts = SKILLS.map((_, i) => {
        const a = angleFor(i);
        const r = maxR * ratio;
        return `${(cx + Math.cos(a) * r).toFixed(1)},${(cy + Math.sin(a) * r).toFixed(1)}`;
      }).join(' ');
      return `<polygon points="${pts}" fill="${ratio === 1 ? '#f8fbff' : 'none'}" stroke="#cbd5e1" stroke-width="1.2" />`;
    })
    .join('');

  const axes = SKILLS.map((_, i) => {
    const a = angleFor(i);
    const x2 = (cx + Math.cos(a) * maxR).toFixed(1);
    const y2 = (cy + Math.sin(a) * maxR).toFixed(1);
    return `<line x1="${cx}" y1="${cy}" x2="${x2}" y2="${y2}" stroke="#cbd5e1" stroke-width="1.2" />`;
  }).join('');

  const dataCoords = SKILLS.map((skill, i) => {
    const val = Math.max(8, Math.min(100, Number(stats[skill.id]) || 0));
    const r = (val / 100) * maxR;
    const a = angleFor(i);
    return {
      x: cx + Math.cos(a) * r,
      y: cy + Math.sin(a) * r,
      skill,
    };
  });

  const dataPts = dataCoords.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
  const primary = teamColor?.primary || '#2563eb';
  const secondary = teamColor?.secondary || '#60a5fa';

  const dots = dataCoords
    .map(
      (p) =>
        `<circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="4.5" fill="${primary}" stroke="#ffffff" stroke-width="1.8" />`
    )
    .join('');

  const labels = SKILLS.map((skill, i) => {
    const a = angleFor(i);
    const labelR = maxR + 24;
    const lx = cx + Math.cos(a) * labelR;
    const ly = cy + Math.sin(a) * labelR;
    const anchor =
      Math.cos(a) > 0.25 ? 'start' : Math.cos(a) < -0.25 ? 'end' : 'middle';
    const dy = Math.sin(a) > 0.5 ? '0.7em' : Math.sin(a) < -0.5 ? '-0.1em' : '0.35em';
    return `
      <text x="${lx.toFixed(1)}" y="${ly.toFixed(1)}" text-anchor="${anchor}" dy="${dy}"
            font-size="12" font-weight="800" fill="#1d2d44" font-family="inherit">
        ${skill.shortLabel}
      </text>
    `;
  }).join('');

  return `
    <svg viewBox="0 0 ${size} ${size}" width="100%" role="img" aria-label="のうりょく レーダーチャート">
      ${gridPolygons}
      ${axes}
      <polygon points="${dataPts}" fill="${secondary}" fill-opacity="0.38" stroke="${primary}" stroke-width="2.6" stroke-linejoin="round" />
      ${dots}
      ${labels}
    </svg>
  `;
}

export function renderSkillBarsHTML(stats = {}) {
  return `
    <div class="skill-bars">
      ${SKILLS.map((skill) => {
        const val = Math.max(0, Math.min(100, Number(stats[skill.id]) || 0));
        const stars = Math.max(1, Math.min(5, Math.floor(val / 20) + 1));
        const starText = '★'.repeat(stars) + '☆'.repeat(5 - stars);
        return `
          <div class="skill-row">
            <div class="skill-row__head">
              <span>${skill.label}</span>
              <span style="color:${skill.color};">${starText} (${val})</span>
            </div>
            <div class="skill-row__track">
              <div class="skill-row__fill" style="width:${val}%;background:${skill.color};"></div>
            </div>
            <div class="skill-row__desc">${skill.desc}</div>
          </div>
        `;
      }).join('')}
    </div>
  `;
}
