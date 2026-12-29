
import { readFile, writeFile, mkdir, readdir, access } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import sharp from 'sharp';

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '..');

const config = JSON.parse(
  await readFile(join(here, 'config.json'), 'utf8')
);

const cardsDir = join(here, 'cards');
await mkdir(cardsDir, { recursive: true });

// GitHub data or clearly labelled sample data
let live = null;

try {
  live = JSON.parse(
    await readFile(join(here, 'data', 'github.json'), 'utf8')
  );
} catch {}

const sample = !live || live.source !== 'github';

const data = live || {
  source: 'sample',
  stats: {
    commits: 126,
    prs: 8,
    issues: 5,
    stars: 34,
    repos: 14
  },
  calendar: {
    totalContributions: 126,
    weeks: []
  },
  languages: [
    { name: 'Python', percent: 42 },
    { name: 'JavaScript', percent: 28 },
    { name: 'TypeScript', percent: 12 },
    { name: 'Java', percent: 8 },
    { name: 'CSS', percent: 6 },
    { name: 'Other', percent: 4 }
  ],
  commits: []
};

data.stats ||= {
  commits: 0,
  prs: 0,
  issues: 0,
  stars: 0,
  repos: 0
};

data.calendar ||= {
  totalContributions: 0,
  weeks: []
};

data.languages ||= [];

// COLOURS
const light = {
  bg: '#FBF3EC',
  border: '#EAD3CC',
  text: '#1E0B0C',
  muted: '#7A5E5A',
  shades: [
    '#F1E2DD',
    '#F7C6BF',
    '#F5A39B',
    '#F08A80',
    '#E95A58',
    '#E1141A',
    '#9A0B10'
  ],
  accent: '#E1141A'
};

const dark = {
  bg: '#140A0B',
  border: '#2E1A1C',
  text: '#FBF3EC',
  muted: '#A98F8B',
  shades: [
    '#24100F',
    '#5A0D12',
    '#7C1016',
    '#9A1218',
    '#C8141B',
    '#E1141A',
    '#FF5A5E'
  ],
  accent: '#FF5A5E'
};

// HELPERS
const esc = value =>
  String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;');

const hash = value =>
  createHash('sha1')
    .update(String(value))
    .digest('hex')
    .slice(0, 7);

const rect = (x, y, w, h, fill, rx = 5, extra = '') =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${fill}" ${extra}/>` ;

const txt = (
  x,
  y,
  value,
  size = 16,
  color = 'var(--text)',
  extra = ''
) =>
  `<text x="${x}" y="${y}" font-size="${size}" fill="${color}" ${extra}>${esc(value)}</text>`;

// SIMPLE ICONS
let simpleIcons = {};

try {
  simpleIcons = await import('simple-icons');
} catch {}

function logo(name, x, y, size = 20, color = 'var(--text)') {
  const keys = {
    'Node.js': 'siNodedotjs',
    'C++': 'siCplusplus',
    C: 'siC',
    JavaScript: 'siJavascript',
    React: 'siReact',
    Express: 'siExpress',
    MongoDB: 'siMongodb',
    MySQL: 'siMysql',
    FastAPI: 'siFastapi',
    TensorFlow: 'siTensorflow',
    PyTorch: 'siPytorch',
    LangChain: 'siLangchain',
    Git: 'siGit',
    Docker: 'siDocker',
    Python: 'siPython',
    Java: 'siOpenjdk',
    GitHub: 'siGithub',
    LinkedIn: 'siLinkedin',
    TypeScript: 'siTypescript'
  };

  const item = simpleIcons[
    keys[name] || `si${name.replace(/[^a-z0-9]/gi, '')}`
  ];

  if (item?.path) {
    return `
      <svg x="${x}" y="${y}"
        width="${size}" height="${size}"
        viewBox="0 0 24 24"
        fill="${color}">
        <path d="${item.path}"/>
      </svg>
    `;
  }

  return `
    <g transform="translate(${x} ${y})"
      stroke="${color}" stroke-width="1.8" fill="none">
      <rect x="2" y="2" width="${size - 4}"
        height="${size - 4}" rx="4"/>
      <path d="M5 10h${size - 10}M5 14h${size - 10}"/>
    </g>
  `;
}

// FONT
let subsetFont = null;

try {
  const mod = await import('subset-font');
  subsetFont = mod.default || mod;
} catch {}

let fontSource = null;

for (const candidate of [
  join(root, 'node_modules', '@fontsource',
    'jetbrains-mono', 'files',
    'jetbrains-mono-latin-400-normal.woff2'),
  join(here, 'fonts', 'jetbrains-mono-latin-400-normal.woff2'),
  join(here, 'fonts', 'preview-mono.ttf')
]) {
  try {
    fontSource = await readFile(candidate);
    break;
  } catch {}
}

if (!fontSource) {
  throw new Error(
    'JetBrains Mono font not found. Check npm dependencies.'
  );
}

// SVG ANIMATION
function makeFrame(width, height, theme, body, label, fontBase64) {
  const css = `
    @font-face {
      font-family: JetBrainsMono;
      src: url(data:font/woff2;base64,${fontBase64});
    }

    :root {
      --bg:${theme.bg};
      --border:${theme.border};
      --text:${theme.text};
      --muted:${theme.muted};
      --accent:${theme.accent};
    }

    * { box-sizing:border-box; }

    text {
      font-family:JetBrainsMono,monospace;
      letter-spacing:-.35px;
    }

    .card {
      fill:var(--bg);
      stroke:var(--border);
      stroke-width:2;
    }

    .tile {
      transform-box:fill-box;
      transform-origin:center;
      animation:cycle 12s infinite;
      animation-delay:var(--d,0s);
    }

    .flip {
      animation-name:flipCycle;
    }

    @keyframes cycle {
      0%,3% {opacity:1;transform:scale(1)}
      7% {opacity:0;transform:scale(.72)}
      20%,78% {opacity:1;transform:scale(1)}
      88% {opacity:0;transform:scale(.72)}
      100% {opacity:1;transform:scale(1)}
    }

    @keyframes flipCycle {
      0%,3% {opacity:1;transform:rotateY(0)}
      7% {opacity:0;transform:rotateY(90deg)}
      20%,78% {opacity:1;transform:rotateY(0)}
      88% {opacity:0;transform:rotateY(90deg)}
      100% {opacity:1;transform:rotateY(0)}
    }

    .sweep {
      animation:sweep 12s ease-in-out infinite;
      transform-box:fill-box;
    }

    @keyframes sweep {
      0%,18% {transform:translateX(-280px);opacity:0}
      27% {opacity:.28}
      45% {transform:translateX(420px);opacity:0}
      100% {transform:translateX(420px);opacity:0}
    }

    @media(prefers-reduced-motion:reduce) {
      .tile,.sweep {
        animation:none!important;
        opacity:1!important;
        transform:none!important;
      }
      .sweep {display:none}
    }
  `;

  return `
    <svg xmlns="http://www.w3.org/2000/svg"
      width="${width}" height="${height}"
      viewBox="0 0 ${width} ${height}"
      role="img" aria-label="${esc(label)}">

      <defs>
        <linearGradient id="glow" x1="0" x2="1">
          <stop offset="0" stop-color="white" stop-opacity="0"/>
          <stop offset=".5" stop-color="white" stop-opacity=".75"/>
          <stop offset="1" stop-color="white" stop-opacity="0"/>
        </linearGradient>
        <style>${css}</style>
      </defs>

      ${rect(
        1, 1, width - 2, height - 2,
        theme.bg, 18,
        `class="card" stroke="${theme.border}"`
      )}

      ${body}
    </svg>
  `;
}

async function saveCard(
  name, width, height, theme, body, label, usedText = ''
) {
  let font = fontSource;

  if (subsetFont) {
    try {
      font = await subsetFont(
        fontSource,
        usedText || label,
        { targetFormat: 'woff2' }
      );
    } catch {}
  }

  const svg = makeFrame(
    width,
    height,
    theme,
    body,
    label,
    Buffer.from(font).toString('base64')
  );

  await writeFile(
    join(cardsDir, `${name}.svg`),
    svg,
    'utf8'
  );
}

// PROFILE PHOTO
// Your actual image filename is avatar.png.

const photoCandidates = [
  config.photo ? resolve(here, config.photo) : null,
  resolve(here, 'avatar.png'),
  resolve(root, 'avatar.png'),
  resolve(here, 'photo.png'),
  resolve(here, 'photo.jpg')
].filter(Boolean);

let photoPath = null;

for (const candidate of photoCandidates) {
  try {
    await access(candidate);
    photoPath = candidate;
    break;
  } catch {}
}

if (!photoPath) {
  throw new Error(
    `Profile photo not found. Put avatar.png in ${here}`
  );
}

let portraitPixels;

try {
  portraitPixels = await sharp(photoPath)
    .resize(40, 40, {
      fit: 'cover',
      position: sharp.strategy.attention
    })
    .greyscale()
    .normalise()
    .sharpen({
      sigma: 1.1,
      m1: 1,
      m2: 2
    })
    .raw()
    .toBuffer();
} catch (error) {
  throw new Error(
    `Could not process ${photoPath}: ${error.message}`
  );
}

console.log(`Using profile photo: ${photoPath}`);

function portraitGrid(theme) {
  let output = '';

  for (let y = 0; y < 40; y++) {
    for (let x = 0; x < 40; x++) {
      const luminance = portraitPixels[y * 40 + x];

      const contrast = Math.max(
        0,
        Math.min(255, (luminance - 128) * 1.3 + 128)
      );

      const level = Math.max(
        0,
        Math.min(6, Math.round((255 - contrast) / 42.5))
      );

      const delay =
        ((x + y * 40) % 1600) / 1600 * 1.2;

      output += `
        <rect class="tile"
          style="--d:${delay.toFixed(3)}s"
          x="${x * 7.6}"
          y="${y * 7.6}"
          width="6.1"
          height="6.1"
          rx="1.5"
          fill="${theme.shades[level]}"/>
      `;
    }
  }

  return output;
}

// PIXEL FONT
const glyphs = {
  A:['01110','10001','10001','11111','10001','10001','10001'],
  B:['11110','10001','10001','11110','10001','10001','11110'],
  C:['01111','10000','10000','10000','10000','10000','01111'],
  D:['11110','10001','10001','10001','10001','10001','11110'],
  E:['11111','10000','10000','11110','10000','10000','11111'],
  F:['11111','10000','10000','11110','10000','10000','10000'],
  G:['01111','10000','10000','10111','10001','10001','01111'],
  H:['10001','10001','10001','11111','10001','10001','10001'],
  I:['11111','00100','00100','00100','00100','00100','11111'],
  J:['00111','00010','00010','00010','10010','10010','01100'],
  K:['10001','10010','10100','11000','10100','10010','10001'],
  L:['10000','10000','10000','10000','10000','10000','11111'],
  M:['10001','11011','10101','10101','10001','10001','10001'],
  N:['10001','11001','11001','10101','10011','10011','10001'],
  O:['01110','10001','10001','10001','10001','10001','01110'],
  P:['11110','10001','10001','11110','10000','10000','10000'],
  Q:['01110','10001','10001','10001','10101','10010','01101'],
  R:['11110','10001','10001','11110','10100','10010','10001'],
  S:['01111','10000','10000','01110','00001','00001','11110'],
  T:['11111','00100','00100','00100','00100','00100','00100'],
  U:['10001','10001','10001','10001','10001','10001','01110'],
  V:['10001','10001','10001','10001','10001','01010','00100'],
  W:['10001','10001','10001','10101','10101','10101','01010'],
  X:['10001','10001','01010','00100','01010','10001','10001'],
  Y:['10001','10001','01010','00100','00100','00100','00100'],
  Z:['11111','00001','00010','00100','01000','10000','11111'],
  ' ':['00000','00000','00000','00000','00000','00000','00000']
};

function pixelName(theme) {
  const name = String(
    config.shortName || 'SUDHANSHU'
  ).toUpperCase();

  const cell = 13;
  const gap = 3;

  let output = '';
  let index = 0;

  for (const letter of name) {
    const glyph = glyphs[letter] || glyphs[' '];

    for (let row = 0; row < 7; row++) {
      for (let col = 0; col < 5; col++) {
        const on = glyph[row][col] === '1';

        const x =
          index * (5 * cell + gap) + col * cell;

        const y = row * cell;

        const noise =
          ((index * 37 + row * 19 + col * 11) % 100) / 100;

        const fill = on
          ? theme.shades[5]
          : (noise > 0.72 ? theme.shades[0] : theme.bg);

        output += `
          <rect class="tile"
            style="--d:${((index * 35 + row * 5 + col) * .002).toFixed(3)}s"
            x="${x}" y="${y}"
            width="10" height="10"
            rx="2" fill="${fill}"/>
        `;
      }
    }

    index++;
  }

  return output;
}

// --------------------------------------------------
// 1. HEADER CARD
// --------------------------------------------------

async function renderHeader(theme, mode) {
  const name = config.name || 'Sudhanshu Sekhar Moharana';
  const role = config.role ||
    'CSE Student · AI/ML Enthusiast · Full-Stack Developer';
  const location = config.location || 'Sambalpur, India';

  const portrait = portraitGrid(theme);

  const pixels = pixelName(theme);

  const body = `
    <g transform="translate(65 85)">
      ${portrait}
    </g>

    <g transform="translate(430 105)">
      ${pixels}
    </g>

    <rect class="sweep"
      x="430" y="90"
      width="250" height="125"
      fill="url(#glow)"
      opacity=".25"/>

    ${txt(430, 275, name, 25, 'var(--text)',
      'font-weight="bold"')}

    ${txt(430, 325, role, 17, 'var(--muted)')}

    ${txt(430, 365, `⌖ ${location}`, 16, 'var(--muted)')}

    ${txt(65, 390,
      'BUILDING WITH CURIOSITY · SHIPPING WITH PURPOSE',
      11, 'var(--muted)')}

    ${txt(1190, 390, '01 / 09', 11, 'var(--muted)',
      'text-anchor="end"')}
  `;

  await saveCard(
    `header-${mode}`,
    1280, 420,
    theme, body,
    `${name} profile header`,
    `${name} ${role} ${location}`
  );
}

// --------------------------------------------------
// 2. ABOUT / GIT COMMIT LOG
// --------------------------------------------------

async function renderAbout(theme, mode) {
  const commits = config.about || [
    'Building innovative projects and improving my portfolio',
    'Learning advanced AI and full-stack development',
    'Shipped academic and personal software projects',
    'Started my development journey in 2024'
  ];

  const dates = [
    'Today',
    'This week',
    'Last month',
    '2024'
  ];

  let body = `
    ${txt(55, 65, '$ git log --graph --oneline', 23,
      'var(--text)', 'font-weight="bold"')}
    ${txt(55, 95, 'RECENT DEVELOPMENT HISTORY', 11,
      'var(--muted)')}
  `;

  body += `
    <path d="M75 135 V440"
      stroke="${theme.accent}"
      stroke-width="3"
      fill="none"/>
  `;

  commits.slice(0, 4).forEach((message, i) => {
    const y = 150 + i * 85;
    const shortHash = hash(message);

    const date = dates[i] || '';

    body += `
      <circle class="tile"
        style="--d:${i * 0.25}s"
        cx="75" cy="${y - 5}"
        r="7" fill="${theme.accent}"/>

      ${txt(105, y, shortHash, 13, 'var(--accent)')}

      ${txt(190, y, message, 15, 'var(--text)')}

      ${txt(105, y + 25,
        i === 0 ? '(HEAD -> main)' : date,
        11, 'var(--muted)')}
    `;
  });

  const bodyEnd = `
    ${txt(55, 485, 'END OF COMMIT HISTORY', 11,
      'var(--muted)')}
  `;

  await saveCard(
    `about-${mode}`,
    1280, 520,
    theme,
    body + bodyEnd,
    'About me as a git commit log',
    commits.join(' ')
  );
}

// --------------------------------------------------
// 3. TECHNOLOGY STACK
// --------------------------------------------------

async function renderStack(theme, mode) {
  const stack = (config.stack || [
    'C++',
    'Python',
    'Java',
    'JavaScript',
    'React',
    'Node.js',
    'Express',
    'MongoDB',
    'MySQL',
    'FastAPI',
    'TensorFlow',
    'Git',
    'Docker',
    'LangChain',
    'TypeScript',
    'GitHub'
  ]).slice(0, 16);

  let body = `
    ${txt(45, 60, 'TECHNOLOGY STACK', 23,
      'var(--text)', 'font-weight="bold"')}
    ${txt(45, 85, 'TOOLS I WORK WITH', 11,
      'var(--muted)')}
  `;

  stack.forEach((item, i) => {
    const col = i % 8;
    const row = Math.floor(i / 8);

    const x = 45 + col * 151;
    const y = 120 + row * 125;

    body += `
      <g class="tile"
        style="--d:${i * 0.12}s">

        ${rect(x, y, 132, 100,
          theme.bg, 10,
          `stroke="${theme.border}"`)}

        ${logo(item, x + 54, y + 17, 25)}

        ${txt(x + 66, y + 72,
          item, 13, 'var(--text)',
          'text-anchor="middle"')}
      </g>
    `;
  });

  await saveCard(
    `stack-${mode}`,
    1280, 365,
    theme, body,
    'Technology stack',
    stack.join(' ')
  );
}

// --------------------------------------------------
// 4. GITHUB STATISTICS
// --------------------------------------------------

async function renderStats(theme, mode) {
  const stats = [
    { name: 'COMMITS', value: Number(data.stats.commits || 0) },
    { name: 'PULL REQUESTS', value: Number(data.stats.prs || 0) },
    { name: 'ISSUES', value: Number(data.stats.issues || 0) },
    { name: 'STARS', value: Number(data.stats.stars || 0) },
    { name: 'REPOSITORIES', value: Number(data.stats.repos || 0) }
  ];

  const max = Math.max(1, ...stats.map(s => s.value));

  let body = `
    ${txt(30, 48, 'GITHUB ACTIVITY', 19,
      'var(--text)', 'font-weight="bold"')}
  `;

  if (sample) {
    body += `
      ${txt(30, 75, 'SAMPLE DATA', 10,
        'var(--accent)')}
    `;
  }

  stats.forEach((item, i) => {
    const x = 48 + i * 112;
    const baseY = 335;
    const towerHeight = item.value > 0
      ? 35 + Math.log1p(item.value) /
        Math.log1p(max) * 150
      : 0;

    const blocks = Math.max(
      0,
      Math.ceil(towerHeight / 13)
    );

    for (let j = 0; j < blocks; j++) {
      const y = baseY - (j + 1) * 13;

      body += `
        <rect class="tile"
          style="--d:${(i * 0.15 + j * 0.035).toFixed(3)}s"
          x="${x}" y="${y}"
          width="48" height="10"
          rx="2"
          fill="${theme.shades[
            Math.min(6, 2 + Math.floor(j / 3))
          ]}"/>
      `;
    }

    body += `
      ${txt(x + 24, baseY - towerHeight - 16,
        item.value.toLocaleString(), 18,
        'var(--text)', 'text-anchor="middle" font-weight="bold"')}

      ${txt(x + 24, 365, item.name, 9,
        'var(--muted)', 'text-anchor="middle"')}
    `;
  });

  await saveCard(
    `stats-${mode}`,
    630, 405,
    theme, body,
    'GitHub activity statistics',
    stats.map(s => s.name).join(' ')
  );
}

// --------------------------------------------------
// 5. PROGRAMMING LANGUAGES
// --------------------------------------------------

async function renderLanguages(theme, mode) {
  let languages = data.languages;

  if (!Array.isArray(languages)) {
    languages = Object.entries(languages || {}).map(
      ([name, percent]) => ({ name, percent })
    );
  }

  languages = languages
    .map(item => ({
      name: item.name,
      percent: Number(item.percent ?? item.percentage ?? 0)
    }))
    .filter(item => item.percent > 0)
    .sort((a, b) => b.percent - a.percent)
    .slice(0, 6);

  const total = languages.reduce(
    (sum, item) => sum + item.percent, 0
  );

  let cells = [];

  if (total > 0) {
    languages.forEach((item, i) => {
      const count = Math.round(
        item.percent / total * 100
      );

      for (let j = 0; j < count; j++) {
        cells.push(i);
      }
    });
  }

  while (cells.length < 100) {
    cells.push(-1);
  }

  cells = cells.slice(0, 100);

  let body = `
    ${txt(30, 48, 'LANGUAGES', 19,
      'var(--text)', 'font-weight="bold"')}
  `;

  if (sample) {
    body += `
      ${txt(30, 70, 'SAMPLE DATA', 9,
        'var(--accent)')}
    `;
  }

  cells.forEach((languageIndex, i) => {
    const x = 32 + (i % 10) * 18;
    const y = 100 + Math.floor(i / 10) * 18;

    const fill = languageIndex < 0
      ? theme.shades[0]
      : theme.shades[
          Math.min(6, languageIndex + 2)
        ];

    body += `
      <rect class="tile"
        style="--d:${(i * 0.006).toFixed(3)}s"
        x="${x}" y="${y}"
        width="13" height="13"
        rx="2" fill="${fill}"/>
    `;
  });

  languages.forEach((item, i) => {
    const x = 245;
    const y = 110 + i * 43;

    body += `
      <circle cx="${x}" cy="${y - 4}"
        r="5"
        fill="${theme.shades[Math.min(6, i + 2)]}"/>

      ${txt(x + 15, y, item.name, 11,
        'var(--text)')}

      ${txt(590, y, `${item.percent.toFixed(1)}%`, 10,
        'var(--muted)', 'text-anchor="end"')}
    `;
  });

  if (!languages.length) {
    body += txt(245, 140,
      'No language data available yet', 12,
      'var(--muted)');
  }

  await saveCard(
    `languages-${mode}`,
    630, 300,
    theme, body,
    'Programming language distribution',
    languages.map(x => x.name).join(' ')
  );
}

// --------------------------------------------------
// 6. CONTRIBUTION STREAK
// --------------------------------------------------

async function renderStreak(theme, mode) {
  const weeks = data.calendar.weeks || [];

  const days = weeks.flatMap(week =>
    Array.isArray(week) ? week : (week.contributionDays || [])
  ).slice(-371);

  const contributions = Number(
    data.calendar.totalContributions || 0
  );

  const today = new Date();
  const dates = days.map(day => ({
    count: Number(day.contributionCount || day.count || 0),
    date: day.date || ''
  }));

  let longest = 0;
  let current = 0;
  let run = 0;
  let bestEnd = -1;

  dates.forEach((day, i) => {
    if (day.count > 0) {
      run++;

      if (run > longest) {
        longest = run;
        bestEnd = i;
      }
    } else {
      run = 0;
    }
  });

  for (let i = dates.length - 1; i >= 0; i--) {
    if (dates[i].count > 0) current++;
    else break;
  }

  const bestStart = Math.max(0, bestEnd - longest + 1);

  let body = `
    ${txt(45, 65, 'CONTRIBUTION ACTIVITY', 22,
      'var(--text)', 'font-weight="bold"')}
    ${txt(45, 92, 'LAST 12 MONTHS', 11,
      'var(--muted)')}
  `;

  if (sample || !days.length) {
    body += txt(45, 125,
      'Contribution calendar unavailable — sample data',
      11, 'var(--accent)');
  }

  const gridDays = days.length
    ? days
    : Array.from({ length: 364 }, (_, i) => ({
        contributionCount: i % 7 === 0 ? 2 : 0,
        date: ''
      }));

  gridDays.slice(-364).forEach((day, i) => {
    const count = Number(
      day.contributionCount || day.count || 0
    );

    const x = 45 + Math.floor(i / 7) * 17;
    const y = 150 + (i % 7) * 17;

    const level = count === 0 ? 0 :
      count < 3 ? 2 :
      count < 6 ? 3 :
      count < 10 ? 4 : 6;

    const isLongest =
      i >= bestStart &&
      i <= bestEnd &&
      longest > 0;

    body += `
      <rect class="tile"
        style="--d:${(i * .002).toFixed(3)}s"
        x="${x}" y="${y}"
        width="12" height="12"
        rx="2"
        fill="${isLongest ? theme.shades[6] : theme.shades[level]}"/>
    `;
  });

  const rightX = 790;

  body += `
    ${txt(rightX, 165, 'TOTAL CONTRIBUTIONS', 12,
      'var(--muted)')}

    ${txt(rightX, 205, contributions.toLocaleString(), 31,
      'var(--text)', 'font-weight="bold"')}

    ${txt(rightX, 260, 'CURRENT STREAK', 12,
      'var(--muted)')}

    ${txt(rightX, 300, `${current} days`, 25,
      'var(--text)', 'font-weight="bold"')}

    ${txt(rightX, 355, 'LONGEST STREAK', 12,
      'var(--muted)')}

    ${txt(rightX, 395, `${longest} days`, 25,
      'var(--text)', 'font-weight="bold"')}

    ${txt(rightX, 435,
      longest > 0 && dates[bestEnd]
        ? `${dates[bestStart]?.date || ''} — ${dates[bestEnd]?.date || ''}`
        : 'No streak date available',
      10, 'var(--muted)')}
  `;

  await saveCard(
    `streak-${mode}`,
    1280, 480,
    theme, body,
    'Contribution calendar and streak',
    'contributions current streak longest streak'
  );
}

// --------------------------------------------------
// GENERATE FIRST SIX CARDS
// --------------------------------------------------

for (const [mode, theme] of [
  ['light', light],
  ['dark', dark]
]) {
  console.log(`Rendering ${mode} cards...`);

  await renderHeader(theme, mode);
  await renderAbout(theme, mode);
  await renderStack(theme, mode);
  await renderStats(theme, mode);
  await renderLanguages(theme, mode);
  await renderStreak(theme, mode);
}

// --------------------------------------------------
// 7. PROJECT HEADING
// --------------------------------------------------

async function renderProjectsHeading(theme, mode) {
  const body = `
    ${txt(45, 75, 'SELECTED PROJECTS', 25,
      'var(--text)', 'font-weight="bold"')}

    ${txt(45, 110,
      'A FEW THINGS I HAVE BUILT', 12,
      'var(--muted)')}

    ${txt(1180, 110, '04 PROJECTS', 12,
      'var(--accent)', 'text-anchor="end"')}
  `;

  await saveCard(
    `projects-heading-${mode}`,
    1280, 145,
    theme, body,
    'Selected projects',
    'Selected projects'
  );
}

// --------------------------------------------------
// 8. INDIVIDUAL PROJECT CARDS
// --------------------------------------------------

const defaultProjects = [
  {
    name: 'DocuMind-AI',
    url: 'https://github.com/MoharanaSudhanshu/DocuMind-AI',
    description: 'A document intelligence app that turns uploaded PDFs into conversational, searchable knowledge.',
    language: 'Python',
    tags: ['AI', 'RAG', 'FastAPI']
  },
  {
    name: 'DriveEase',
    url: 'https://github.com/MoharanaSudhanshu/DriveEase',
    description: 'A MERN car-rental platform with REST APIs and streamlined booking management.',
    language: 'JavaScript',
    tags: ['MERN', 'REST API', 'MongoDB']
  },
  {
    name: 'PROTECTSCAN',
    url: 'https://github.com/MoharanaSudhanshu/PROTECTSCAN',
    description: 'Privacy-focused deep-learning workflow for mammogram analysis and explainable predictions.',
    language: 'Python',
    tags: ['CNN', 'Deep Learning', 'Grad-CAM']
  },
  {
    name: 'Heart-Disease-Prediction',
    url: 'https://github.com/MoharanaSudhanshu/Heart-Disease-Prediction',
    description: 'A machine-learning system that predicts heart-disease risk from clinical attributes.',
    language: 'Python',
    tags: ['ML', 'Flask', 'Prediction']
  }
];

const projects = (
  config.projects?.length
    ? config.projects
    : defaultProjects
).slice(0, 4);

async function renderProject(project, index, theme, mode) {
  const body = `
    ${txt(35, 55, `PROJECT 0${index + 1}`, 10,
      'var(--accent)')}

    ${txt(35, 105, project.name, 23,
      'var(--text)', 'font-weight="bold"')}

    ${txt(35, 145,
      project.description || '', 12,
      'var(--muted)')}

    <circle cx="42" cy="190" r="6"
      fill="${theme.accent}"/>

    ${txt(57, 195,
      project.language || 'Other', 12,
      'var(--text)')}
  `;

  const tags = (project.tags || []).slice(0, 3);

  tags.forEach((tag, i) => {
    const x = 35 + i * 150;

    body += `
      ${rect(x, 215, 135, 30,
        theme.bg, 8,
        `stroke="${theme.border}"`)}

      ${txt(x + 67, 235, tag, 10,
        'var(--muted)', 'text-anchor="middle"')}
    `;
  });

  await saveCard(
    `project-${index + 1}-${mode}`,
    630, 275,
    theme, body,
    project.name,
    `${project.name} ${project.description || ''} ${(project.tags || []).join(' ')}`
  );
}

// --------------------------------------------------
// 9. SOCIAL LINK CARDS
// --------------------------------------------------

const defaultLinks = [
  {
    name: 'Instagram',
    url: 'https://instagram.com/moharanasudhanshu'
  },
  {
    name: 'GitHub',
    url: 'https://github.com/MoharanaSudhanshu'
  },
  {
    name: 'LinkedIn',
    url: 'https://linkedin.com/in/sudhanshu-sekhar-moharana-518b85290'
  },
  {
    name: 'Email',
    url: 'mailto:YOUR_EMAIL'
  }
];

const links = config.links
  ? [
      { name: 'Instagram', url: config.links.instagram },
      { name: 'GitHub', url: config.links.github },
      { name: 'LinkedIn', url: config.links.linkedin },
      { name: 'Email', url: config.links.email }
    ]
  : defaultLinks;

async function renderLink(link, index, theme, mode) {
  const body = `
    ${logo(link.name, 22, 28, 23)}

    ${txt(58, 45, link.name, 14,
      'var(--text)', 'font-weight="bold"')}

    ${txt(58, 66, 'CONNECT WITH ME', 8,
      'var(--muted)')}

    ${txt(265, 45, '↗', 18,
      'var(--accent)', 'text-anchor="end"')}
  `;

  await saveCard(
    `link-${index + 1}-${mode}`,
    290, 90,
    theme, body,
    `${link.name} profile link`,
    link.name
  );
}

// --------------------------------------------------
// 10. FOOTER
// --------------------------------------------------

async function renderFooter(theme, mode) {
  let body = `
    ${txt(45, 65, '$ git push origin main', 19,
      'var(--text)', 'font-weight="bold"')}
  `;

  for (let i = 0; i < 48; i++) {
    body += `
      <rect class="tile"
        style="--d:${(i * .025).toFixed(3)}s"
        x="${45 + i * 22}"
        y="95"
        width="15"
        height="15"
        rx="3"
        fill="${theme.shades[2 + (i % 5)]}"/>
    `;
  }

  body += `
    ${txt(45, 150, 'Everything up-to-date', 13,
      'var(--muted)')}

    ${txt(1180, 150, 'END OF TRANSMISSION', 10,
      'var(--accent)', 'text-anchor="end"')}
  `;

  await saveCard(
    `footer-${mode}`,
    1280, 180,
    theme, body,
    'Git push completed',
    'git push origin main Everything up-to-date'
  );
}

// --------------------------------------------------
// GENERATE REMAINING CARDS
// --------------------------------------------------

for (const [mode, theme] of [
  ['light', light],
  ['dark', dark]
]) {
  await renderProjectsHeading(theme, mode);

  for (let i = 0; i < projects.length; i++) {
    await renderProject(projects[i], i, theme, mode);
  }

  for (let i = 0; i < links.length; i++) {
    await renderLink(links[i], i, theme, mode);
  }

  await renderFooter(theme, mode);
}

// --------------------------------------------------
// 11. README GENERATOR
// --------------------------------------------------

function picture(name, alt, width = '100%') {
  return `
<picture>
  <source
    media="(prefers-color-scheme: dark)"
    srcset="profile/cards/${name}-dark.svg"
  />
  <img
    src="profile/cards/${name}-light.svg"
    alt="${esc(alt)}"
    width="${width}"
  />
</picture>
`;
}

let readme = `
${picture('header', 'Sudhanshu Sekhar Moharana profile header')}

${picture('about', 'About me as a git commit log')}

${picture('stack', 'Technology stack')}

<table>
<tr>
<td width="50%">
${picture('stats', 'GitHub activity statistics')}
</td>
<td width="50%">
${picture('languages', 'Programming language distribution')}
</td>
</tr>
</table>

${picture('streak', 'Contribution calendar and streak')}

${picture('projects-heading', 'Selected projects')}

<table>
<tr>
`;

for (let i = 0; i < projects.length; i++) {
  const project = projects[i];

  if (i === 2) {
    readme += `
</tr>
<tr>
`;
  }

  readme += `
<td width="50%">
<a href="${esc(project.url || '#')}">
${picture(
  `project-${i + 1}`,
  `${project.name}: ${project.description || ''}`
)}
</a>
</td>
`;

  if (i % 2 === 1 && i !== projects.length - 1) {
    readme += '</tr><tr>';
  }
}

readme += `
</tr>
</table>

<table>
<tr>
`;

for (let i = 0; i < links.length; i++) {
  const link = links[i];

  readme += `
<td width="25%">
<a href="${esc(link.url || '#')}">
${picture(`link-${i + 1}`, `${link.name} profile link`)}
</a>
</td>
`;
}

readme += `
</tr>
</table>

${picture('footer', 'Git push completed')}
`;

await writeFile(
  join(root, 'README.md'),
  readme.trim() + '\n',
  'utf8'
);

// --------------------------------------------------
// 12. VALIDATE GENERATED SVG FILES
// --------------------------------------------------

const generatedFiles = await readdir(cardsDir);
const svgFiles = generatedFiles.filter(
  file => file.endsWith('.svg')
);

if (!svgFiles.length) {
  throw new Error('No SVG cards were generated.');
}

for (const file of svgFiles) {
  const svg = await readFile(
    join(cardsDir, file),
    'utf8'
  );

  if (
    !svg.includes('<svg') ||
    !svg.includes('</svg>') ||
    !svg.includes('<style>')
  ) {
    throw new Error(`Invalid SVG structure: ${file}`);
  }

  try {
    await sharp(Buffer.from(svg)).metadata();
  } catch (error) {
    throw new Error(
      `SVG validation failed for ${file}: ${error.message}`
    );
  }
}

console.log('----------------------------------');
console.log('PROFILE CARD RENDERING COMPLETED');
console.log('----------------------------------');
console.log(`Generated SVG files: ${svgFiles.length}`);
console.log(`Sample data: ${sample ? 'YES' : 'NO'}`);
console.log('README.md generated successfully.');
console.log('----------------------------------');
