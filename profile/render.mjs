import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import * as simpleIcons from 'simple-icons';
import subsetFont from 'subset-font';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const cardsDir = path.join(__dirname, 'cards');
const configPath = path.join(__dirname, 'config.json');
const dataPath = path.join(__dirname, 'data', 'github.json');
const avatarPath = path.join(__dirname, 'avatar.jpg');
const fontPath = path.join(__dirname, 'fonts', 'JetBrainsMono-Regular.ttf');

const config = JSON.parse(await fs.readFile(configPath, 'utf8'));
const fontBuffer = await fs.readFile(fontPath);

let githubData = null;
let isSample = false;
try {
  githubData = JSON.parse(await fs.readFile(dataPath, 'utf8'));
} catch {
  isSample = true;
  githubData = buildSampleData(config.username);
}

const THEMES = {
  light: {
    card: '#FBF3EC',
    border: '#EAD3CC',
    tile: '#F5E9E2',
    text: '#1E0B0C',
    secondary: '#7A5E5A',
    squares: ['#F1E2DD', '#F7C6BF', '#F08A80', '#E1141A', '#9A0B10'],
    accent: '#E1141A',
    accentBright: '#9A0B10',
  },
  dark: {
    card: '#140A0B',
    border: '#2E1A1C',
    tile: '#1C0E10',
    text: '#FBF3EC',
    secondary: '#A98F8B',
    squares: ['#24100F', '#5A0D12', '#9A1218', '#E1141A', '#FF5A5E'],
    accent: '#E1141A',
    accentBright: '#FF5A5E',
  },
};

function esc(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function shortHash(text) {
  return crypto.createHash('sha1').update(String(text)).digest('hex').slice(0, 7);
}

function seededRand(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function buildSampleData(username) {
  const rand = seededRand(42);
  const weeks = [];
  const today = new Date();
  const start = new Date(today);
  start.setDate(start.getDate() - 52 * 7);
  for (let w = 0; w < 53; w++) {
    const days = [];
    for (let d = 0; d < 7; d++) {
      const dt = new Date(start);
      dt.setDate(start.getDate() + w * 7 + d);
      const r = rand();
      const count = r < 0.35 ? 0 : r < 0.65 ? Math.ceil(r * 4) : r < 0.88 ? Math.ceil(r * 9) : Math.ceil(r * 16);
      days.push({
        date: dt.toISOString().slice(0, 10),
        contributionCount: count,
      });
    }
    weeks.push({ contributionDays: days });
  }
  const total = weeks.flatMap((w) => w.contributionDays).reduce((a, b) => a + b.contributionCount, 0);
  return {
    username,
    followers: 42,
    repos: 18,
    stars: 64,
    commits: 412,
    pullRequests: 29,
    issues: 14,
    calendar: { totalContributions: total, weeks },
    languages: [
      { name: 'TypeScript', color: '#3178C6', size: 42000 },
      { name: 'JavaScript', color: '#F7DF1E', size: 26000 },
      { name: 'Python', color: '#3776AB', size: 17000 },
      { name: 'CSS', color: '#1572B6', size: 9000 },
      { name: 'HTML', color: '#E34F26', size: 6000 },
    ],
  };
}

async function fontFaceCss(text) {
  const unique = [...new Set(('0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz .,:-_()[]/->+!@#&*' + text).split(''))].join('');
  const subset = await subsetFont(fontBuffer, unique, { targetFormat: 'woff2' });
  const b64 = subset.toString('base64');
  return `@font-face { font-family: 'JetBrains Mono'; src: url('data:font/woff2;base64,${b64}') format('woff2'); font-weight: 400 700; font-style: normal; }`;
}

function wrapSvg({ width, height, css, body, label }) {
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" role="img" aria-label="${esc(label)}">
  <style>
    ${css}
    text { font-family: 'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, monospace; }
    @media (prefers-reduced-motion: reduce) {
      * { animation: none !important; opacity: 1 !important; transform: none !important; }
    }
  </style>
  ${body}
</svg>`;
}

// 5x7 pixel font for header name
const PIXEL_FONT = {
  A: ['01110', '10001', '10001', '11111', '10001', '10001', '10001'],
  B: ['11110', '10001', '10001', '11110', '10001', '10001', '11110'],
  C: ['01111', '10000', '10000', '10000', '10000', '10000', '01111'],
  D: ['11110', '10001', '10001', '10001', '10001', '10001', '11110'],
  E: ['11111', '10000', '10000', '11110', '10000', '10000', '11111'],
  F: ['11111', '10000', '10000', '11110', '10000', '10000', '10000'],
  G: ['01111', '10000', '10000', '10111', '10001', '10001', '01111'],
  H: ['10001', '10001', '10001', '11111', '10001', '10001', '10001'],
  I: ['11111', '00100', '00100', '00100', '00100', '00100', '11111'],
  J: ['00111', '00010', '00010', '00010', '10010', '10010', '01100'],
  K: ['10001', '10010', '10100', '11000', '10100', '10010', '10001'],
  L: ['10000', '10000', '10000', '10000', '10000', '10000', '11111'],
  M: ['10001', '11011', '10101', '10101', '10001', '10001', '10001'],
  N: ['10001', '11001', '10101', '10011', '10001', '10001', '10001'],
  O: ['01110', '10001', '10001', '10001', '10001', '10001', '01110'],
  P: ['11110', '10001', '10001', '11110', '10000', '10000', '10000'],
  Q: ['01110', '10001', '10001', '10001', '10101', '10010', '01101'],
  R: ['11110', '10001', '10001', '11110', '10100', '10010', '10001'],
  S: ['01111', '10000', '10000', '01110', '00001', '00001', '11110'],
  T: ['11111', '00100', '00100', '00100', '00100', '00100', '00100'],
  U: ['10001', '10001', '10001', '10001', '10001', '10001', '01110'],
  V: ['10001', '10001', '10001', '10001', '10001', '01010', '00100'],
  W: ['10001', '10001', '10001', '10101', '10101', '11011', '10001'],
  X: ['10001', '10001', '01010', '00100', '01010', '10001', '10001'],
  Y: ['10001', '10001', '01010', '00100', '00100', '00100', '00100'],
  Z: ['11111', '00001', '00010', '00100', '01000', '10000', '11111'],
  ' ': ['00000', '00000', '00000', '00000', '00000', '00000', '00000'],
  '.': ['00000', '00000', '00000', '00000', '00000', '00110', '00110'],
  '-': ['00000', '00000', '00000', '11111', '00000', '00000', '00000'],
};

async function loadAvatarGrid() {
  try {
    await fs.access(avatarPath);
    const raw = await sharp(avatarPath)
      .resize(40, 40, { fit: 'cover', position: 'attention' })
      .grayscale()
      .raw()
      .toBuffer();
    const corners = [raw[0], raw[39], raw[39 * 40], raw[39 * 40 + 39]];
    const isDarkBg = corners.reduce((a, b) => a + b, 0) / 4 < 60;
    const grid = [];
    for (let y = 0; y < 40; y++) {
      const row = [];
      for (let x = 0; x < 40; x++) {
        const v = raw[y * 40 + x]; // 0 (black) .. 255 (white)
        if (isDarkBg) {
          if (v < 25) {
            row.push(0);
          } else {
            const level = Math.max(1, Math.min(6, Math.ceil(((v - 25) / 230) * 6)));
            row.push(level);
          }
        } else {
          // Plain light background (> 232) -> level 0 (empty)
          if (v > 232) {
            row.push(0);
          } else {
            const level = Math.max(1, Math.min(6, Math.ceil(((232 - v) / 232) * 6)));
            row.push(level);
          }
        }
      }
      grid.push(row);
    }
    return grid;
  } catch {
    // Fallback 40x40 geometric portrait silhouette
    const grid = [];
    for (let y = 0; y < 40; y++) {
      const row = [];
      for (let x = 0; x < 40; x++) {
        const dx = x - 19.5;
        const dyHead = y - 14.5;
        const inHead = dx * dx + dyHead * dyHead <= 72;
        const dyBody = y - 36;
        const inBody = (dx * dx) / 180 + (dyBody * dyBody) / 110 <= 1 && y >= 24;
        if (inHead || inBody) {
          const dist = Math.sqrt(dx * dx + (y - 16) * (y - 16));
          const level = Math.max(2, Math.min(6, Math.round(6 - dist / 6)));
          row.push(level);
        } else {
          row.push(0);
        }
      }
      grid.push(row);
    }
    return grid;
  }
}

function getSimpleIcon(name) {
  const slug = name
    .toLowerCase()
    .replace(/\+/g, 'plus')
    .replace(/\./g, 'dot')
    .replace(/[^a-z0-9]/g, '');
  const key = 'si' + slug.charAt(0).toUpperCase() + slug.slice(1);
  if (simpleIcons[key]) return simpleIcons[key];
  const aliases = {
    css3: 'siCss3',
    html5: 'siHtml5',
    nextjs: 'siNextdotjs',
    nodejs: 'siNodedotjs',
    tailwindcss: 'siTailwindcss',
    postgresql: 'siPostgresql',
    linkedin: 'siLinkedin',
    instagram: 'siInstagram',
    github: 'siGithub',
  };
  if (aliases[slug] && simpleIcons[aliases[slug]]) return simpleIcons[aliases[slug]];
  return null;
}

function fallbackIconPath(name) {
  const s = name.toLowerCase();
  if (s.includes('mail')) {
    return '<path d="M4 6h16v12H4z" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M4 7l8 6 8-6" fill="none" stroke="currentColor" stroke-width="1.8"/>';
  }
  return '<rect x="5" y="5" width="14" height="14" rx="3" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="12" cy="12" r="3" fill="none" stroke="currentColor" stroke-width="1.8"/>';
}

async function renderHeader(themeName, avatarGrid) {
  const t = THEMES[themeName];
  const W = 1280;
  const H = 420;
  const shades7 =
    themeName === 'light'
      ? [t.squares[0], '#F9D8D3', '#F5B0A8', '#EE7B72', '#E1141A', '#B50E13', '#7A070B']
      : [t.squares[0], '#3A1113', '#5A0D12', '#871016', '#B8131A', '#E1141A', '#FF5A5E'];

  const cell = 8;
  const gap = 1;
  const step = cell + gap;
  const ox = 36;
  const oy = 30;

  let avatarRects = '';
  for (let y = 0; y < 40; y++) {
    for (let x = 0; x < 40; x++) {
      const lvl = avatarGrid[y][x];
      const delay = ((x + y) * 0.015).toFixed(3);
      const fill = shades7[lvl];
      avatarRects += `<rect class="sq" style="animation-delay:${delay}s" x="${ox + x * step}" y="${oy + y * step}" width="${cell}" height="${cell}" rx="2" fill="${fill}"/>`;
    }
  }

  // Name in 5x7 pixel font
  const nameUpper = (config.name || 'DEV').toUpperCase().slice(0, 8);
  const cols = nameUpper.length * 6 - 1;
  const gridCols = Math.max(cols + 4, 34);
  const gridRows = 9;
  const nCell = 18;
  const nGap = 3;
  const nStep = nCell + nGap;
  const nx = 440;
  const ny = 58;
  const rand = seededRand(101);

  const startCol = Math.floor((gridCols - cols) / 2);
  const activeSet = new Set();
  for (let i = 0; i < nameUpper.length; i++) {
    const ch = PIXEL_FONT[nameUpper[i]] || PIXEL_FONT[' '];
    for (let r = 0; r < 7; r++) {
      for (let c = 0; c < 5; c++) {
        if (ch[r][c] === '1') {
          activeSet.add(`${startCol + i * 6 + c},${r + 1}`);
        }
      }
    }
  }

  let nameRects = '';
  for (let r = 0; r < gridRows; r++) {
    for (let c = 0; c < gridCols; c++) {
      const isName = activeSet.has(`${c},${r}`);
      const x = nx + c * nStep;
      const y = ny + r * nStep;
      if (isName) {
        const delay = (c * 0.035).toFixed(3);
        nameRects += `<rect class="name-sq" style="animation-delay:${delay}s" x="${x}" y="${y}" width="${nCell}" height="${nCell}" rx="3" fill="${t.accentBright}"/>`;
      } else {
        const bgLvl = rand() < 0.7 ? 0 : 1;
        nameRects += `<rect x="${x}" y="${y}" width="${nCell}" height="${nCell}" rx="3" fill="${t.squares[bgLvl]}" opacity="0.7"/>`;
      }
    }
  }

  const roleText = config.role || '';
  const locText = config.location || '';
  const fontCss = await fontFaceCss(roleText + locText + config.name);

  const css = `
    ${fontCss}
    .sq { animation: pop 12s infinite; }
    .name-sq { animation: nameBuild 12s infinite; }
    @keyframes pop {
      0%, 100% { opacity: 1; }
      5% { opacity: 0.15; }
      18%, 88% { opacity: 1; }
      95% { opacity: 0.15; }
    }
    @keyframes nameBuild {
      0%, 100% { opacity: 1; }
      6% { opacity: 0.15; }
      20%, 88% { opacity: 1; }
      95% { opacity: 0.15; }
    }
  `;

  const body = `
    <rect x="1" y="1" width="${W - 2}" height="${H - 2}" rx="14" fill="${t.card}" stroke="${t.border}" stroke-width="2"/>
    ${avatarRects}
    ${nameRects}
    <text x="${nx}" y="305" font-size="22" font-weight="700" fill="${t.text}">${esc(roleText)}</text>
    <rect x="${nx}" y="330" width="12" height="12" rx="2" fill="${t.accent}"/>
    <text x="${nx + 22}" y="341" font-size="16" fill="${t.secondary}">${esc(locText)}</text>
  `;

  return wrapSvg({ width: W, height: H, css, body, label: `${config.name} header` });
}

async function renderAbout(themeName) {
  const t = THEMES[themeName];
  const W = 1280;
  const rows = config.about || [];
  const H = 96 + rows.length * 46;
  const allText = 'about git log --graph (HEAD -> main) ' + rows.map((r) => r.message + r.date + shortHash(r.message)).join(' ');
  const fontCss = await fontFaceCss(allText);

  let commits = '';
  rows.forEach((row, i) => {
    const y = 92 + i * 46;
    const hash = shortHash(row.message);
    const head = i === 0 ? ' (HEAD -> main)' : '';
    const delay = (i * 0.22).toFixed(2);
    commits += `
      <g class="row" style="animation-delay:${delay}s">
        <rect x="44" y="${y - 10}" width="12" height="12" rx="2" fill="${i === 0 ? t.accentBright : t.accent}"/>
        <text x="72" y="${y}" font-size="15" fill="${t.secondary}">${esc(hash)}</text>
        <text x="150" y="${y}" font-size="15" font-weight="700" fill="${t.accentBright}">${esc(head)}</text>
        <text x="${i === 0 ? 295 : 150}" y="${y}" font-size="15" fill="${t.text}">${esc(row.message)}</text>
        <text x="${W - 44}" y="${y}" font-size="14" text-anchor="end" fill="${t.secondary}">${esc(row.date)}</text>
      </g>
    `;
  });

  const lineH = Math.max(0, (rows.length - 1) * 46);
  const css = `
    ${fontCss}
    .row { animation: fadeRow 12s infinite; }
    .branch { stroke-dasharray: ${lineH}; animation: drawLine 12s infinite; }
    @keyframes fadeRow {
      0%, 100% { opacity: 1; }
      6% { opacity: 0; }
      20%, 88% { opacity: 1; }
      95% { opacity: 0; }
    }
    @keyframes drawLine {
      0%, 100% { stroke-dashoffset: 0; }
      6% { stroke-dashoffset: ${lineH}; }
      22%, 88% { stroke-dashoffset: 0; }
      95% { stroke-dashoffset: ${lineH}; }
    }
  `;

  const body = `
    <rect x="1" y="1" width="${W - 2}" height="${H - 2}" rx="14" fill="${t.card}" stroke="${t.border}" stroke-width="2"/>
    <rect x="28" y="24" width="12" height="12" rx="2" fill="${t.accent}"/>
    <text x="50" y="35" font-size="15" font-weight="700" fill="${t.text}">about</text>
    <text x="115" y="35" font-size="14" fill="${t.secondary}">git log --graph</text>
    <line class="branch" x1="50" y1="92" x2="50" y2="${92 + lineH}" stroke="${t.accent}" stroke-width="2.5"/>
    ${commits}
  `;

  return wrapSvg({ width: W, height: H, css, body, label: 'About git log' });
}

async function renderStack(themeName) {
  const t = THEMES[themeName];
  const W = 1280;
  const items = (config.stack || []).slice(0, 16);
  const cols = 8;
  const rows = Math.ceil(items.length / cols) || 1;
  const H = 86 + rows * 124;
  const allText = `stack ls ~/stack | wc -l ${items.length} ` + items.join(' ');
  const fontCss = await fontFaceCss(allText);

  let tiles = '';
  items.forEach((name, i) => {
    const col = i % cols;
    const row = Math.floor(i / cols);
    const x = 36 + col * 152;
    const y = 70 + row * 122;
    const icon = getSimpleIcon(name);
    const iconSvg = icon
      ? `<svg x="${x + 52}" y="${y + 22}" width="36" height="36" viewBox="0 0 24 24"><path d="${icon.path}" fill="#${icon.hex}"/></svg>`
      : `<svg x="${x + 52}" y="${y + 22}" width="36" height="36" viewBox="0 0 24 24" color="${t.accentBright}">${fallbackIconPath(name)}</svg>`;
    const delay = (i * 0.08).toFixed(2);
    tiles += `
      <g class="tile" style="animation-delay:${delay}s">
        <rect x="${x}" y="${y}" width="140" height="108" rx="10" fill="${t.tile}" stroke="${t.border}" stroke-width="1.5"/>
        ${iconSvg}
        <text x="${x + 70}" y="${y + 88}" font-size="13" text-anchor="middle" fill="${t.text}">${esc(name)}</text>
      </g>
    `;
  });

  const css = `
    ${fontCss}
    .tile { animation: tileIn 12s infinite; }
    @keyframes tileIn {
      0%, 100% { opacity: 1; }
      5% { opacity: 0; }
      18%, 88% { opacity: 1; }
      95% { opacity: 0; }
    }
  `;

  const body = `
    <rect x="1" y="1" width="${W - 2}" height="${H - 2}" rx="14" fill="${t.card}" stroke="${t.border}" stroke-width="2"/>
    <rect x="28" y="24" width="12" height="12" rx="2" fill="${t.accent}"/>
    <text x="50" y="35" font-size="15" font-weight="700" fill="${t.text}">stack</text>
    <text x="115" y="35" font-size="14" fill="${t.secondary}">ls ~/stack | wc -l ${items.length}</text>
    ${tiles}
  `;

  return wrapSvg({ width: W, height: H, css, body, label: 'Tech stack' });
}

async function renderStats(themeName) {
  const t = THEMES[themeName];
  const W = 630;
  const H = 340;
  const metrics = [
    { label: 'Commits', value: githubData.commits ?? 0 },
    { label: 'PRs', value: githubData.pullRequests ?? 0 },
    { label: 'Issues', value: githubData.issues ?? 0 },
    { label: 'Stars', value: githubData.stars ?? 0 },
    { label: 'Repos', value: githubData.repos ?? 0 },
  ];
  const sampleLabel = isSample ? 'Sample data' : '';
  const fontCss = await fontFaceCss('stats ' + sampleLabel + metrics.map((m) => m.label + m.value).join(' '));

  const maxBlocks = 10;
  const blockW = 54;
  const blockH = 14;
  const gap = 4;
  const baseY = 278;

  let towers = '';
  metrics.forEach((m, i) => {
    const x = 58 + i * 112;
    const blocks = m.value <= 0 ? 1 : Math.min(maxBlocks, Math.max(1, Math.round(Math.log10(m.value + 1) * 3.5)));
    for (let b = 0; b < blocks; b++) {
      const y = baseY - (b + 1) * (blockH + gap);
      const shadeIdx = Math.min(4, Math.max(1, Math.ceil(((b + 1) / blocks) * 4)));
      const delay = (i * 0.12 + b * 0.05).toFixed(2);
      towers += `<rect class="blk" style="animation-delay:${delay}s" x="${x}" y="${y}" width="${blockW}" height="${blockH}" rx="3" fill="${t.squares[shadeIdx]}"/>`;
    }
    const topY = baseY - blocks * (blockH + gap) - 10;
    towers += `<text x="${x + blockW / 2}" y="${topY}" font-size="15" font-weight="700" text-anchor="middle" fill="${t.text}">${m.value}</text>`;
    towers += `<text x="${x + blockW / 2}" y="308" font-size="13" text-anchor="middle" fill="${t.secondary}">${esc(m.label)}</text>`;
  });

  const css = `
    ${fontCss}
    .blk { animation: dropIn 12s infinite; }
    @keyframes dropIn {
      0%, 100% { opacity: 1; }
      5% { opacity: 0; }
      18%, 88% { opacity: 1; }
      95% { opacity: 0; }
    }
  `;

  const body = `
    <rect x="1" y="1" width="${W - 2}" height="${H - 2}" rx="14" fill="${t.card}" stroke="${t.border}" stroke-width="2"/>
    <rect x="28" y="24" width="12" height="12" rx="2" fill="${t.accent}"/>
    <text x="50" y="35" font-size="15" font-weight="700" fill="${t.text}">stats</text>
    ${isSample ? `<text x="${W - 28}" y="35" font-size="12" text-anchor="end" fill="${t.secondary}">Sample data</text>` : ''}
    ${towers}
  `;

  return wrapSvg({ width: W, height: H, css, body, label: 'GitHub stats' });
}

async function renderLanguages(themeName) {
  const t = THEMES[themeName];
  const W = 630;
  const H = 340;
  const langs = (githubData.languages || []).slice(0, 5);
  const totalSize = langs.reduce((s, l) => s + l.size, 0) || 1;
  const entries = langs.map((l, idx) => ({
    name: l.name,
    pct: Math.max(1, Math.round((l.size / totalSize) * 100)),
    color: l.color || t.squares[Math.min(4, idx + 1)],
  }));
  // Normalize to 100
  const sumPct = entries.reduce((s, e) => s + e.pct, 0);
  if (entries.length && sumPct !== 100) {
    entries[0].pct = Math.max(1, entries[0].pct + (100 - sumPct));
  }

  const cells = [];
  for (const e of entries) {
    for (let k = 0; k < e.pct && cells.length < 100; k++) cells.push(e.color);
  }
  while (cells.length < 100) cells.push(t.squares[0]);

  const sampleLabel = isSample ? 'Sample data' : '';
  const fontCss = await fontFaceCss('languages % ' + sampleLabel + entries.map((e) => e.name + e.pct).join(' '));

  let grid = '';
  for (let i = 0; i < 100; i++) {
    const r = Math.floor(i / 10);
    const c = i % 10;
    const x = 36 + c * 24;
    const y = 66 + r * 24;
    const delay = (i * 0.012).toFixed(3);
    grid += `<rect class="lsq" style="animation-delay:${delay}s" x="${x}" y="${y}" width="20" height="20" rx="3" fill="${cells[i]}"/>`;
  }

  let legend = '';
  entries.forEach((e, i) => {
    const y = 92 + i * 44;
    legend += `
      <rect x="310" y="${y - 12}" width="14" height="14" rx="3" fill="${e.color}"/>
      <text x="334" y="${y}" font-size="14" fill="${t.text}">${esc(e.name)}</text>
      <text x="${W - 36}" y="${y}" font-size="14" font-weight="700" text-anchor="end" fill="${t.secondary}">${e.pct}%</text>
    `;
  });

  const css = `
    ${fontCss}
    .lsq { animation: fillSq 12s infinite; }
    @keyframes fillSq {
      0%, 100% { opacity: 1; }
      5% { opacity: 0.15; }
      20%, 88% { opacity: 1; }
      95% { opacity: 0.15; }
    }
  `;

  const body = `
    <rect x="1" y="1" width="${W - 2}" height="${H - 2}" rx="14" fill="${t.card}" stroke="${t.border}" stroke-width="2"/>
    <rect x="28" y="24" width="12" height="12" rx="2" fill="${t.accent}"/>
    <text x="50" y="35" font-size="15" font-weight="700" fill="${t.text}">languages</text>
    ${isSample ? `<text x="${W - 28}" y="35" font-size="12" text-anchor="end" fill="${t.secondary}">Sample data</text>` : ''}
    ${grid}
    ${legend}
  `;

  return wrapSvg({ width: W, height: H, css, body, label: 'Top languages' });
}

function computeStreaks(weeks) {
  const days = weeks.flatMap((w) => w.contributionDays || []);
  let longest = 0;
  let longestStart = '';
  let longestEnd = '';
  let cur = 0;
  let curStart = '';
  const longestDates = new Set();
  let bestRange = [];
  let tempRange = [];

  for (const d of days) {
    if (d.contributionCount > 0) {
      if (cur === 0) curStart = d.date;
      cur++;
      tempRange.push(d.date);
      if (cur > longest) {
        longest = cur;
        longestStart = curStart;
        longestEnd = d.date;
        bestRange = [...tempRange];
      }
    } else {
      cur = 0;
      tempRange = [];
    }
  }
  for (const dt of bestRange) longestDates.add(dt);

  let currentStreak = 0;
  for (let i = days.length - 1; i >= 0; i--) {
    if (days[i].contributionCount > 0) currentStreak++;
    else if (i < days.length - 1) break;
  }

  return { longest, longestStart, longestEnd, currentStreak, longestDates };
}

async function renderStreak(themeName) {
  const t = THEMES[themeName];
  const W = 1280;
  const H = 260;
  const cal = githubData.calendar || { totalContributions: 0, weeks: [] };
  const weeks = cal.weeks || [];
  const { longest, longestStart, longestEnd, currentStreak, longestDates } = computeStreaks(weeks);
  const sampleLabel = isSample ? 'Sample data' : '';
  const allText = `streak Total Current Longest days ${cal.totalContributions} ${currentStreak} ${longest} ${longestStart} ${longestEnd} ${sampleLabel}`;
  const fontCss = await fontFaceCss(allText);

  const cell = 13;
  const gap = 3;
  const step = cell + gap;
  let graph = '';
  let streakStep = 0;

  weeks.slice(-53).forEach((w, wi) => {
    (w.contributionDays || []).forEach((d, di) => {
      const x = 36 + wi * step;
      const y = 74 + di * step;
      const cnt = d.contributionCount || 0;
      const lvl = cnt === 0 ? 0 : cnt < 3 ? 1 : cnt < 6 ? 2 : cnt < 10 ? 3 : 4;
      const isLongest = longestDates.has(d.date);
      if (isLongest) {
        const delay = (0.3 + streakStep * 0.03).toFixed(2);
        streakStep++;
        graph += `<rect class="st" style="animation-delay:${delay}s" x="${x}" y="${y}" width="${cell}" height="${cell}" rx="2" fill="${t.accentBright}"/>`;
      } else {
        graph += `<rect x="${x}" y="${y}" width="${cell}" height="${cell}" rx="2" fill="${t.squares[lvl]}"/>`;
      }
    });
  });

  const statsX = 920;
  const css = `
    ${fontCss}
    .st { animation: streakPop 12s infinite; }
    @keyframes streakPop {
      0%, 100% { opacity: 1; }
      6% { opacity: 0.2; }
      24%, 88% { opacity: 1; }
      95% { opacity: 0.2; }
    }
  `;

  const body = `
    <rect x="1" y="1" width="${W - 2}" height="${H - 2}" rx="14" fill="${t.card}" stroke="${t.border}" stroke-width="2"/>
    <rect x="28" y="24" width="12" height="12" rx="2" fill="${t.accent}"/>
    <text x="50" y="35" font-size="15" font-weight="700" fill="${t.text}">streak</text>
    ${isSample ? `<text x="${W - 28}" y="35" font-size="12" text-anchor="end" fill="${t.secondary}">Sample data</text>` : ''}
    ${graph}
    <text x="${statsX}" y="92" font-size="13" fill="${t.secondary}">Total contributions</text>
    <text x="${statsX}" y="118" font-size="24" font-weight="700" fill="${t.text}">${cal.totalContributions}</text>
    <text x="${statsX}" y="152" font-size="13" fill="${t.secondary}">Current streak</text>
    <text x="${statsX}" y="176" font-size="20" font-weight="700" fill="${t.text}">${currentStreak} days</text>
    <text x="${statsX}" y="208" font-size="13" fill="${t.secondary}">Longest streak</text>
    <text x="${statsX}" y="232" font-size="20" font-weight="700" fill="${t.accentBright}">${longest} days</text>
    <text x="${statsX + 120}" y="232" font-size="12" fill="${t.secondary}">${esc(longestStart)} - ${esc(longestEnd)}</text>
  `;

  return wrapSvg({ width: W, height: H, css, body, label: 'Contribution streak' });
}

async function renderProjectsHeading(themeName) {
  const t = THEMES[themeName];
  const W = 1280;
  const H = 68;
  const fontCss = await fontFaceCss('projects ls ~/projects');
  const css = `${fontCss}`;
  const body = `
    <rect x="1" y="1" width="${W - 2}" height="${H - 2}" rx="14" fill="${t.card}" stroke="${t.border}" stroke-width="2"/>
    <rect x="28" y="28" width="12" height="12" rx="2" fill="${t.accent}"/>
    <text x="50" y="39" font-size="15" font-weight="700" fill="${t.text}">projects</text>
    <text x="145" y="39" font-size="14" fill="${t.secondary}">ls ~/projects</text>
  `;
  return wrapSvg({ width: W, height: H, css, body, label: 'Projects heading' });
}

async function renderProject(themeName, proj, idx) {
  const t = THEMES[themeName];
  const W = 630;
  const H = 190;
  const tags = (proj.tags || []).slice(0, 3);
  const allText = `${proj.name} ${proj.description} ${proj.language} ${tags.join(' ')}`;
  const fontCss = await fontFaceCss(allText);

  let tagSvg = '';
  let tx = 28;
  for (const tag of tags) {
    const tw = tag.length * 9 + 20;
    tagSvg += `<rect x="${tx}" y="138" width="${tw}" height="26" rx="6" fill="${t.tile}" stroke="${t.border}" stroke-width="1"/>`;
    tagSvg += `<text x="${tx + 10}" y="155" font-size="12" fill="${t.secondary}">${esc(tag)}</text>`;
    tx += tw + 10;
  }

  const css = `
    ${fontCss}
    .pcard { animation: cardPop 12s infinite; animation-delay: ${(idx * 0.12).toFixed(2)}s; }
    @keyframes cardPop {
      0%, 100% { opacity: 1; }
      5% { opacity: 0.25; }
      18%, 88% { opacity: 1; }
      95% { opacity: 0.25; }
    }
  `;

  const body = `
    <g class="pcard">
      <rect x="1" y="1" width="${W - 2}" height="${H - 2}" rx="14" fill="${t.card}" stroke="${t.border}" stroke-width="2"/>
      <rect x="28" y="28" width="10" height="10" rx="2" fill="${t.accent}"/>
      <text x="48" y="38" font-size="18" font-weight="700" fill="${t.text}">${esc(proj.name)}</text>
      <circle cx="${W - 110}" cy="33" r="5" fill="${t.accentBright}"/>
      <text x="${W - 98}" y="38" font-size="13" fill="${t.secondary}">${esc(proj.language)}</text>
      <text x="28" y="82" font-size="14" fill="${t.secondary}">${esc(proj.description.slice(0, 68))}</text>
      ${tagSvg}
    </g>
  `;

  return wrapSvg({ width: W, height: H, css, body, label: `Project ${proj.name}` });
}

async function renderLink(themeName, link, idx) {
  const t = THEMES[themeName];
  const W = 305;
  const H = 76;
  const fontCss = await fontFaceCss(link.label);
  const icon = getSimpleIcon(link.icon || link.label);
  const iconSvg = icon
    ? `<svg x="26" y="23" width="28" height="28" viewBox="0 0 24 24"><path d="${icon.path}" fill="${t.text}"/></svg>`
    : `<svg x="26" y="23" width="28" height="28" viewBox="0 0 24 24" color="${t.text}">${fallbackIconPath(link.label)}</svg>`;

  const css = `
    ${fontCss}
    .lbtn { animation: btnPop 12s infinite; animation-delay: ${(idx * 0.1).toFixed(2)}s; }
    @keyframes btnPop {
      0%, 100% { opacity: 1; }
      5% { opacity: 0.3; }
      18%, 88% { opacity: 1; }
      95% { opacity: 0.3; }
    }
  `;

  const body = `
    <g class="lbtn">
      <rect x="1" y="1" width="${W - 2}" height="${H - 2}" rx="14" fill="${t.card}" stroke="${t.border}" stroke-width="2"/>
      ${iconSvg}
      <text x="70" y="44" font-size="16" font-weight="700" fill="${t.text}">${esc(link.label)}</text>
    </g>
  `;

  return wrapSvg({ width: W, height: H, css, body, label: link.label });
}

async function renderFooter(themeName) {
  const t = THEMES[themeName];
  const W = 1280;
  const H = 96;
  const fontCss = await fontFaceCss('git push origin main Everything up-to-date');
  const bars = 28;
  let barRects = '';
  for (let i = 0; i < bars; i++) {
    const x = 320 + i * 22;
    const delay = (i * 0.04).toFixed(2);
    barRects += `<rect class="fbar" style="animation-delay:${delay}s" x="${x}" y="41" width="16" height="14" rx="2" fill="${t.squares[Math.min(4, Math.floor(i / 6) + 1)]}"/>`;
  }

  const css = `
    ${fontCss}
    .fbar { animation: barFill 12s infinite; }
    .done { animation: doneIn 12s infinite; }
    @keyframes barFill {
      0%, 100% { opacity: 1; }
      5% { opacity: 0.15; }
      22%, 88% { opacity: 1; }
      95% { opacity: 0.15; }
    }
    @keyframes doneIn {
      0%, 100% { opacity: 1; }
      5%, 18% { opacity: 0; }
      26%, 88% { opacity: 1; }
      95% { opacity: 0; }
    }
  `;

  const body = `
    <rect x="1" y="1" width="${W - 2}" height="${H - 2}" rx="14" fill="${t.card}" stroke="${t.border}" stroke-width="2"/>
    <rect x="28" y="42" width="12" height="12" rx="2" fill="${t.accent}"/>
    <text x="50" y="53" font-size="15" font-weight="700" fill="${t.text}">git push origin main</text>
    ${barRects}
    <text class="done" x="${W - 28}" y="53" font-size="14" font-weight="700" text-anchor="end" fill="${t.accentBright}">Everything up-to-date</text>
  `;

  return wrapSvg({ width: W, height: H, css, body, label: 'Footer git push' });
}

function pictureTag(name, alt, width) {
  return `<picture>
  <source media="(prefers-color-scheme: dark)" srcset="profile/cards/${name}-dark.svg" />
  <source media="(prefers-color-scheme: light)" srcset="profile/cards/${name}-light.svg" />
  <img alt="${esc(alt)}" src="profile/cards/${name}-dark.svg" width="${width}" />
</picture>`;
}

await fs.mkdir(cardsDir, { recursive: true });
const avatarGrid = await loadAvatarGrid();

const writes = [];
for (const theme of ['light', 'dark']) {
  writes.push(fs.writeFile(path.join(cardsDir, `header-${theme}.svg`), await renderHeader(theme, avatarGrid)));
  writes.push(fs.writeFile(path.join(cardsDir, `about-${theme}.svg`), await renderAbout(theme)));
  writes.push(fs.writeFile(path.join(cardsDir, `stack-${theme}.svg`), await renderStack(theme)));
  writes.push(fs.writeFile(path.join(cardsDir, `stats-${theme}.svg`), await renderStats(theme)));
  writes.push(fs.writeFile(path.join(cardsDir, `languages-${theme}.svg`), await renderLanguages(theme)));
  writes.push(fs.writeFile(path.join(cardsDir, `streak-${theme}.svg`), await renderStreak(theme)));
  writes.push(fs.writeFile(path.join(cardsDir, `projects-heading-${theme}.svg`), await renderProjectsHeading(theme)));

  const projects = (config.projects || []).slice(0, 4);
  for (let i = 0; i < projects.length; i++) {
    writes.push(fs.writeFile(path.join(cardsDir, `project-${i + 1}-${theme}.svg`), await renderProject(theme, projects[i], i)));
  }

  const links = (config.links || []).slice(0, 4);
  for (let i = 0; i < links.length; i++) {
    writes.push(fs.writeFile(path.join(cardsDir, `link-${i + 1}-${theme}.svg`), await renderLink(theme, links[i], i)));
  }

  writes.push(fs.writeFile(path.join(cardsDir, `footer-${theme}.svg`), await renderFooter(theme)));
}

await Promise.all(writes);

const projects = (config.projects || []).slice(0, 4);
const links = (config.links || []).slice(0, 4);

const readme = `<div align="center">

${pictureTag('header', `${config.name} GitHub profile header`, '100%')}

${pictureTag('about', 'About git log', '100%')}

${pictureTag('stack', 'Tech stack', '100%')}

${pictureTag('stats', 'GitHub stats', '49%')}
${pictureTag('languages', 'Top languages', '49%')}

${pictureTag('streak', 'Contribution streak', '100%')}

${pictureTag('projects-heading', 'Projects', '100%')}

${projects.map((p, i) => `<a href="${esc(p.url)}">${pictureTag(`project-${i + 1}`, p.name, '49%')}</a>`).join('\n')}

${links.map((l, i) => `<a href="${esc(l.url)}">${pictureTag(`link-${i + 1}`, l.label, '23%')}</a>`).join('\n')}

${pictureTag('footer', 'git push origin main', '100%')}

</div>
`;

await fs.writeFile(path.join(rootDir, 'README.md'), readme);

const previewHtml = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>${esc(config.username)} — Profile Cards Preview</title>
  <style>
    body { font-family: system-ui, sans-serif; margin: 0; padding: 24px; background: #0d1117; color: #e6edf3; }
    .toolbar { max-width: 896px; margin: 0 auto 20px; display: flex; gap: 12px; align-items: center; }
    button { padding: 8px 14px; border-radius: 8px; border: 1px solid #30363d; background: #161b22; color: inherit; cursor: pointer; }
    .readme { max-width: 896px; margin: 0 auto; display: flex; flex-direction: column; gap: 10px; }
    .row { display: flex; gap: 10px; flex-wrap: wrap; justify-content: space-between; }
    .w100 { width: 100%; }
    .w49 { width: 49%; }
    .w23 { width: 23.5%; }
    img { display: block; width: 100%; height: auto; }
    body.light { background: #ffffff; color: #1f2328; }
    body.light button { background: #f6f8fa; border-color: #d0d7de; }
  </style>
</head>
<body>
  <div class="toolbar">
    <strong>${esc(config.username)}</strong>
    <button onclick="setTheme('dark')">Dark</button>
    <button onclick="setTheme('light')">Light</button>
  </div>
  <div class="readme" id="readme"></div>
  <script>
    function setTheme(t) {
      document.body.className = t === 'light' ? 'light' : '';
      const r = document.getElementById('readme');
      r.innerHTML = \`
        <img class="w100" src="cards/header-\${t}.svg" />
        <img class="w100" src="cards/about-\${t}.svg" />
        <img class="w100" src="cards/stack-\${t}.svg" />
        <div class="row">
          <img class="w49" src="cards/stats-\${t}.svg" />
          <img class="w49" src="cards/languages-\${t}.svg" />
        </div>
        <img class="w100" src="cards/streak-\${t}.svg" />
        <img class="w100" src="cards/projects-heading-\${t}.svg" />
        <div class="row">
          ${projects.map((_, i) => `<img class="w49" src="cards/project-${i + 1}-\${t}.svg" />`).join('')}
        </div>
        <div class="row">
          ${links.map((_, i) => `<img class="w23" src="cards/link-${i + 1}-\${t}.svg" />`).join('')}
        </div>
        <img class="w100" src="cards/footer-\${t}.svg" />
      \`;
    }
    setTheme('dark');
  </script>
</body>
</html>`;

await fs.writeFile(path.join(__dirname, 'preview.html'), previewHtml);
console.log(`Rendered ${writes.length} SVG cards into profile/cards/, updated README.md, and wrote profile/preview.html`);
