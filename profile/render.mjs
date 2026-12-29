import { readFile, writeFile, mkdir, readdir } from 'node:fs/promises';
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

// Load GitHub data or use clearly labelled sample data.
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

// LIGHT THEME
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

// DARK THEME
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
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${fill}" ${extra}/>`;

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
        fill="${color}"
        aria-hidden="true">
        <path d="${item.path}"/>
      </svg>
    `;
  }

  return `
    <g transform="translate(${x} ${y})"
       stroke="${color}"
       stroke-width="1.8"
       fill="none">
      <rect x="2" y="2"
        width="${size - 4}"
        height="${size - 4}"
        rx="4"/>
      <path d="M5 10h${size - 10}M5 14h${size - 10}"/>
    </g>
  `;
}

// EMBEDDED FONT
let subsetFont = null;

try {
  const mod = await import('subset-font');
  subsetFont = mod.default || mod;
} catch {}

let fontSource = null;

for (const candidate of [
  join(
    root,
    'node_modules',
    '@fontsource',
    'jetbrains-mono',
    'files',
    'jetbrains-mono-latin-400-normal.woff2'
  ),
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
    'JetBrains Mono font not found. Run npm install and check @fontsource/jetbrains-mono.'
  );
}

// SVG TEMPLATE
function makeFrame(width, height, theme, body, label, fontBase64) {

  const css = `
    @font-face {
      font-family: JetBrainsMono;
      src: url(data:font/woff2;base64,${fontBase64}) format('woff2');
      font-weight: 400;
    }

    :root {
      --bg: ${theme.bg};
      --border: ${theme.border};
      --text: ${theme.text};
      --muted: ${theme.muted};
      --accent: ${theme.accent};
    }

    * {
      box-sizing: border-box;
    }

    text {
      font-family: JetBrainsMono, 'DejaVu Sans Mono', monospace;
      letter-spacing: -.35px;
    }

    .card {
      fill: var(--bg);
      stroke: var(--border);
      stroke-width: 2;
    }

    .tile {
      transform-box: fill-box;
      transform-origin: center;
      animation: cycle 12s infinite;
      animation-delay: var(--d, 0s);
    }

    .flip {
      animation-name: flipCycle;
    }

    @keyframes cycle {
      0%, 3% {
        opacity: 1;
        transform: scale(1);
      }

      7% {
        opacity: 0;
        transform: scale(.72);
      }

      20%, 78% {
        opacity: 1;
        transform: scale(1);
      }

      88% {
        opacity: 0;
        transform: scale(.72);
      }

      100% {
        opacity: 1;
        transform: scale(1);
      }
    }

    @keyframes flipCycle {
      0%, 3% {
        opacity: 1;
        transform: rotateY(0);
      }

      7% {
        opacity: 0;
        transform: rotateY(90deg);
      }

      20%, 78% {
        opacity: 1;
        transform: rotateY(0);
      }

      88% {
        opacity: 0;
        transform: rotateY(90deg);
      }

      100% {
        opacity: 1;
        transform: rotateY(0);
      }
    }

    .sweep {
      animation: sweep 12s ease-in-out infinite;
      transform-box: fill-box;
    }

    @keyframes sweep {
      0%, 18% {
        transform: translateX(-280px);
        opacity: 0;
      }

      27% {
        opacity: .28;
      }

      45% {
        transform: translateX(420px);
        opacity: 0;
      }

      100% {
        transform: translateX(420px);
        opacity: 0;
      }
    }

    @media(prefers-reduced-motion: reduce) {
      .tile, .sweep {
        animation: none !important;
        opacity: 1 !important;
        transform: none !important;
      }

      .sweep {
        display: none;
      }
    }
  `;

  return `
    <svg xmlns="http://www.w3.org/2000/svg"
      xmlns:xlink="http://www.w3.org/1999/xlink"
      width="${width}"
      height="${height}"
      viewBox="0 0 ${width} ${height}"
      role="img"
      aria-label="${esc(label)}">

      <defs>
        <linearGradient id="glow" x1="0" x2="1">
          <stop offset="0" stop-color="white" stop-opacity="0"/>
          <stop offset=".5" stop-color="white" stop-opacity=".75"/>
          <stop offset="1" stop-color="white" stop-opacity="0"/>
        </linearGradient>

        <style>${css}</style>
      </defs>

      ${rect(
        1,
        1,
        width - 2,
        height - 2,
        theme.bg,
        18,
        `class="card" stroke="${theme.border}"`
      )}

      ${body}

    </svg>
  `;
}

// SAVE SVG
async function saveCard(
  name,
  width,
  height,
  theme,
  body,
  label,
  usedText = ''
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

// --------------------------------------------------
// IMPROVED PORTRAIT
// --------------------------------------------------

const photoPath = resolve(
  here,
  config.photo || 'avatar.png'
);

let portraitPixels;

try {

  portraitPixels = await sharp(photoPath)
    .resize(40, 40, {
      fit: 'cover',
      position: sharp.strategy.attention
    })
    .greyscale()
    .normalize()
    .sharpen({
      sigma: 1.1,
      m1: 1,
      m2: 2
    })
    .raw()
    .toBuffer();

} catch (error) {

  throw new Error(
    `Could not process profile photo at ${photoPath}: ${error.message}`
  );

}

// Generate 40x40 portrait grid.
function portraitGrid(theme) {

  let output = '';

  for (let y = 0; y < 40; y++) {

    for (let x = 0; x < 40; x++) {

      const luminance = portraitPixels[y * 40 + x];

      const contrast = Math.max(
        0,
        Math.min(
          255,
          (luminance - 128) * 1.3 + 128
        )
      );

      const level = Math.max(
        0,
        Math.min(
          6,
          Math.round((255 - contrast) / 42.5)
        )
      );

      const delay =
        ((x + y * 40) % 1600) / 1600 * 1.2;

      output += `
        <rect
          class="tile"
          style="--d:${delay.toFixed(3)}s"
          x="${x * 7.6}"
          y="${y * 7.6}"
          width="6.1"
          height="6.1"
          rx="1.5"
          fill="${theme.shades[level]}"
        />
      `;
    }
  }

  return output;
}

// --------------------------------------------------
// PIXEL FONT
// --------------------------------------------------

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
          <rect
            class="tile"
            style="--d:${((index * 35 + row * 5 + col) * .002).toFixed(3)}s"
            x="${x}"
            y="${y}"
            width="10"
            height="10"
            rx="2"
            fill="${fill}"
          />
        `;
      }
    }

    index++;
  }

  return output;
}

// README PICTURE HELPER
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

function linkItemsForReadme(links = {}) {

  return [
    { label: 'Instagram', url: links.instagram },
    { label: 'GitHub', url: links.github },
    { label: 'LinkedIn', url: links.linkedin },
    { label: 'Email', url: links.email }
  ];
}

const about = config.about || [];
const projects = (config.projects || []).slice(0, 4);

const linkItems = linkItemsForReadme(
  config.links || {}
);

// --------------------------------------------------
// GENERATE ALL CARDS
// --------------------------------------------------

for (const [mode, theme] of [
  ['light', light],
  ['dark', dark]
]) {

  // 1. HEADER

  let header = `
    <g transform="translate(54 52)">
      ${portraitGrid(theme)}
    </g>
  `;

  header += `
    <g transform="translate(440 88)">
      ${pixelName(theme)}

      <rect
        class="sweep"
        x="-8"
        y="-12"
        width="760"
        height="115"
        fill="url(#glow)"
        pointer-events="none"
      />
    </g>
  `;

  header += txt(
    440,
    225,
    config.name || 'Sudhanshu Sekhar Moharana',
    25,
    'var(--text)',
    'font-weight="700"'
  );

  header += txt(
    440,
    266,
    config.role || 'CSE Student · AI/ML Enthusiast · Full-Stack Developer',
    17,
    'var(--muted)'
  );

  header += txt(
    440,
    302,
    `⌖  ${config.location || 'Odisha, India'}`,
    15,
    'var(--muted)'
  );

  header += txt(
    54,
    390,
    'BUILDING WITH CURIOSITY  ·  SHIPPING WITH PURPOSE',
    12,
    'var(--muted)'
  );

  header += txt(
    1150,
    390,
    '01 / 09',
    12,
    'var(--muted)',
    'text-anchor="end"'
  );

  await saveCard(
    `header-${mode}`,
    1280,
    420,
    theme,
    header,
    `${config.name || 'Sudhanshu'} profile header`,
    `${config.shortName || 'SUDHANSHU'} ${config.name || ''} ${config.role || ''} ${config.location || ''}`
  );

  // 2. ABOUT / GIT LOG

  let aboutBody = txt(
    42,
    48,
    '$ git log --graph --oneline',
    18,
    'var(--text)',
    'font-weight="700"'
  );

  aboutBody += `
    <path
      d="M57 76 V${95 + about.length * 37}"
      stroke="${theme.accent}"
      stroke-width="3"
      stroke-linecap="round"
      stroke-dasharray="4 6"
    />
  `;

  about.forEach((item, i) => {

    const y = 98 + i * 37;

    aboutBody += `
      <circle
        class="tile"
        style="--d:${i * .16}s"
        cx="57"
        cy="${y - 5}"
        r="5"
        fill="${theme.accent}"
      />
    `;

    aboutBody += txt(
      82,
      y,
      hash(`${item.message}${item.date}`),
      13,
      'var(--muted)'
    );

    aboutBody += txt(
      170,
      y,
      `${item.message || ''}${i === 0 ? '  (HEAD -> main)' : ''}`,
      15,
      'var(--text)'
    );

    aboutBody += txt(
      1215,
      y,
      item.date || '',
      12,
      'var(--muted)',
      'text-anchor="end"'
    );

  });

  await saveCard(
    `about-${mode}`,
    1280,
    250,
    theme,
    aboutBody,
    'Git commit log about me',
    about.map(item => `${item.message} ${item.date}`).join(' ')
  );

  // 3. STACK

  let stackBody = txt(
    38,
    42,
    'STACK / TOOLS I USE',
    16,
    'var(--text)',
    'font-weight="700"'
  );

  (config.stack || []).slice(0, 16).forEach((name, i) => {

    const x = 38 + (i % 8) * 150;
    const y = 68 + Math.floor(i / 8) * 88;

    stackBody += `
      <g class="tile flip" style="--d:${i * .09}s">

        ${rect(
          x,
          y,
          130,
          68,
          theme.bg,
          10,
          `stroke="${theme.border}" stroke-width="1.5"`
        )}

        ${logo(
          name,
          x + 13,
          y + 22,
          22,
          theme.text
        )}

        <text
          x="${x + 44}"
          y="${y + 39}"
          font-size="12"
          fill="var(--text)"
        >${esc(name)}</text>

      </g>
    `;

  });

  await saveCard(
    `stack-${mode}`,
    1280,
    260,
    theme,
    stackBody,
    'Technology stack',
    (config.stack || []).join(' ')
  );

  // 4. STATISTICS

  const metrics = [
    ['COMMITS', Number(data.stats.commits || 0)],
    ['PULL REQUESTS', Number(data.stats.prs || 0)],
    ['ISSUES', Number(data.stats.issues || 0)],
    ['STARS', Number(data.stats.stars || 0)],
    ['REPOSITORIES', Number(data.stats.repos || 0)]
  ];

  let statsBody = sample
    ? txt(590, 31, 'SAMPLE DATA', 10, 'var(--muted)', 'text-anchor="end"')
    : '';

  statsBody += txt(
    30,
    42,
    'ACTIVITY / TOTALS',
    15,
    'var(--text)',
    'font-weight="700"'
  );

  const maxMetric = Math.max(
    1,
    ...metrics.map(item => item[1])
  );

  metrics.forEach(([label, value], i) => {

    const x = 32 + i * 119;
    const base = 216;

    const blocks = value === 0
      ? 0
      : Math.max(
          1,
          Math.ceil(
            Math.log1p(value) /
            Math.log1p(maxMetric) * 7
          )
        );

    statsBody += txt(
      x + 34,
      base - blocks * 17 - 13,
      String(value),
      16,
      'var(--text)',
      'text-anchor="middle" font-weight="700"'
    );

    for (let j = 0; j < blocks; j++) {

      statsBody += `
        <rect
          class="tile"
          style="--d:${(i * .12 + j * .06).toFixed(2)}s"
          x="${x + (j % 2) * 3}"
          y="${base - (j + 1) * 17}"
          width="66"
          height="13"
          rx="3"
          fill="${theme.shades[Math.min(6, 1 + Math.floor(j / 2))]}"
        />
      `;

    }

    statsBody += txt(
      x + 34,
      239,
      label,
      9,
      'var(--muted)',
      'text-anchor="middle"'
    );

  });

  await saveCard(
    `stats-${mode}`,
    630,
    260,
    theme,
    statsBody,
    'GitHub activity statistics',
    metrics.map(item => item.join(' ')).join(' ')
  );

  // 5. LANGUAGES

  const languages = (data.languages || []).slice(0, 6);

  let languageBody = txt(
    28,
    40,
    'LANGUAGE MIX',
    15,
    'var(--text)',
    'font-weight="700"'
  );

  if (sample) {
    languageBody += txt(
      590,
      40,
      'SAMPLE DATA',
      10,
      'var(--muted)',
      'text-anchor="end"'
    );
  }

  const languageTotal =
    languages.reduce(
      (sum, item) => sum + Number(item.percent || 0),
      0
    ) || 1;

  const counts = languages.map(item =>
    Math.round(
      Number(item.percent || 0) /
      languageTotal * 100
    )
  );

  if (counts.length) {
    counts[counts.length - 1] +=
      100 - counts.reduce((sum, n) => sum + n, 0);
  }

  const flat = [];

  counts.forEach((count, i) => {
    for (let j = 0; j < count; j++) {
      flat.push(i);
    }
  });

  for (let i = 0; i < 100; i++) {

    const x = 30 + (i % 10) * 19;
    const y = 58 + Math.floor(i / 10) * 18;

    const languageIndex = flat[i] ?? 0;

    languageBody += `
      <rect
        class="tile"
        style="--d:${(i * .008).toFixed(3)}s"
        x="${x}"
        y="${y}"
        width="14"
        height="14"
        rx="2"
        fill="${theme.shades[Math.min(6, 1 + languageIndex)]}"
      />
    `;

  }

  languages.forEach((item, i) => {

    const x = 260 + (i % 2) * 165;
    const y = 83 + Math.floor(i / 2) * 47;

    languageBody += `
      <circle
        cx="${x}"
        cy="${y - 4}"
        r="5"
        fill="${theme.shades[Math.min(6, 1 + i)]}"
      />
    `;

    languageBody += txt(
      x + 13,
      y,
      `${item.name}  ${counts[i] || 0}%`,
      11,
      'var(--muted)'
    );

  });

  await saveCard(
    `languages-${mode}`,
    630,
    260,
    theme,
    languageBody,
    'Programming language distribution',
    languages.map(item => item.name).join(' ')
  );

  // 6. CONTRIBUTION CALENDAR

  const weeks = data.calendar.weeks || [];

  const days = weeks
    .flatMap(week => week.contributionDays || [])
    .slice(-371);

  const fallbackDays = Array.from(
    { length: 364 },
    (_, i) => ({
      date: new Date(
        Date.UTC(2026, 0, 1 + i)
      ).toISOString().slice(0, 10),

      contributionCount:
        i * 7 % 9 === 0
          ? 4
          : i * 3 % 5 === 0
            ? 2
            : 0
    })
  );

  const calendar = days.length
    ? days
    : fallbackDays;

  let streakBody = txt(
    38,
    42,
    'CONTRIBUTION MAP / LAST 12 MONTHS',
    15,
    'var(--text)',
    'font-weight="700"'
  );

  let longest = 0;
  let run = 0;
  let bestEnd = -1;
  let bestStart = -1;

  calendar.forEach((day, i) => {

    if (day.contributionCount > 0) {

      run++;

      if (run > longest) {
        longest = run;
        bestEnd = i;
        bestStart = i - run + 1;
      }

    } else {

      run = 0;

    }

  });

  let currentStreak = 0;

  for (
    let i = calendar.length - 1;
    i >= 0 && calendar[i].contributionCount > 0;
    i--
  ) {
    currentStreak++;
  }

  const longestDates = longest
    ? `${calendar[bestStart]?.date || ''} → ${calendar[bestEnd]?.date || ''}`
    : '—';

  const currentDates = currentStreak
    ? `${calendar[calendar.length - currentStreak]?.date || ''} → ${calendar.at(-1)?.date || ''}`
    : 'No active streak';

  const maxContribution = Math.max(
    1,
    ...calendar.map(day => day.contributionCount)
  );

  calendar.forEach((day, i) => {

    const x = 40 + (i % 53) * 17;
    const y = 65 + Math.floor(i / 53) * 17;

    const level = day.contributionCount === 0
      ? 0
      : Math.min(
          6,
          Math.ceil(
            day.contributionCount /
            maxContribution * 6
          )
        );

    const isLongest =
      bestStart >= 0 &&
      i >= bestStart &&
      i <= bestEnd;

    streakBody += `
      <rect
        class="tile"
        style="--d:${(i * .002).toFixed(3)}s"
        x="${x}"
        y="${y}"
        width="12"
        height="12"
        rx="2"
        fill="${isLongest ? theme.accent : theme.shades[level]}"
      />
    `;

  });

  const totalContributions =
    data.calendar.totalContributions ?? 0;

  streakBody += txt(
    970,
    100,
    String(totalContributions),
    34,
    'var(--text)',
    'font-weight="700"'
  );

  streakBody += txt(
    970,
    126,
    'TOTAL CONTRIBUTIONS',
    11,
    'var(--muted)'
  );

  streakBody += txt(
    970,
    178,
    String(currentStreak),
    30,
    'var(--text)',
    'font-weight="700"'
  );

  streakBody += txt(
    970,
    202,
    'CURRENT STREAK · DAYS',
    11,
    'var(--muted)'
  );

  streakBody += txt(
    970,
    220,
    currentDates,
    9,
    'var(--muted)'
  );

  streakBody += txt(
    970,
    258,
    String(longest),
    27,
    'var(--text)',
    'font-weight="700"'
  );

  streakBody += txt(
    970,
    281,
    'LONGEST STREAK · DAYS',
    11,
    'var(--muted)'
  );

  streakBody += txt(
    970,
    299,
    longestDates,
    9,
    'var(--muted)'
  );

  if (sample || !days.length) {
    streakBody += txt(
      970,
      320,
      'SAMPLE DATA',
      10,
      'var(--muted)'
    );
  }

  await saveCard(
    `streak-${mode}`,
    1280,
    330,
    theme,
    streakBody,
    'Contribution calendar and streak',
    String(totalContributions)
  );

  // 7. PROJECT HEADING

  const projectHeading =
    txt(
      40,
      58,
      'SELECTED PROJECTS',
      22,
      'var(--text)',
      'font-weight="700"'
    ) +
    txt(
      40,
      82,
      'A few things I have been building.',
      12,
      'var(--muted)'
    );

  await saveCard(
    `projects-heading-${mode}`,
    1280,
    110,
    theme,
    projectHeading,
    'Selected projects'
  );

  // INDIVIDUAL PROJECT CARDS

  for (let i = 0; i < projects.length; i++) {

    const project = projects[i];

    let projectBody = txt(
      28,
      45,
      project.name || `Project ${i + 1}`,
      19,
      'var(--text)',
      'font-weight="700"'
    );

    projectBody += txt(
      28,
      83,
      project.description || '',
      12,
      'var(--muted)'
    );

    projectBody += `
      <circle
        cx="34"
        cy="135"
        r="6"
        fill="${project.language === 'JavaScript' ? '#E7C64A' : '#3572A5'}"
      />
    `;

    projectBody += txt(
      50,
      140,
      project.language || 'Code',
      11,
      'var(--text)'
    );

    (project.tags || []).slice(0, 3).forEach((tag, j) => {

      const x = 28 + j * 135;

      projectBody +=
        rect(
          x,
          160,
          122,
          30,
          theme.shades[0],
          7
        ) +
        txt(
          x + 10,
          180,
          tag,
          10,
          theme.text
        );

    });

    projectBody += txt(
      590,
      204,
      'OPEN REPOSITORY  ↗',
      10,
      'var(--muted)',
      'text-anchor="end"'
    );

    await saveCard(
      `project-${i + 1}-${mode}`,
      630,
      225,
      theme,
      projectBody,
      `${project.name}: ${project.description}`,
      `${project.name} ${project.description} ${(project.tags || []).join(' ')}`
    );

  }

  // 8. SOCIAL LINKS

  for (let i = 0; i < linkItems.length; i++) {

    const { label, url } = linkItems[i];

    const mark = ['IG', 'GH', 'in', '@'][i];

    let linkBody = rect(
      2,
      2,
      296,
      86,
      theme.bg,
      12,
      `stroke="${theme.border}" stroke-width="2"`
    );

    linkBody += `
      <circle
        cx="42"
        cy="44"
        r="20"
        fill="${theme.shades[1]}"
      />
    `;

    if (label === 'GitHub') {

      linkBody += logo(
        'GitHub',
        31,
        33,
        22,
        theme.text
      );

    } else if (label === 'LinkedIn') {

      linkBody += logo(
        'LinkedIn',
        31,
        33,
        22,
        theme.text
      );

    } else {

      linkBody += txt(
        42,
        50,
        mark,
        16,
        'var(--text)',
        'text-anchor="middle" font-weight="700"'
      );

    }

    linkBody += txt(
      76,
      40,
      label.toUpperCase(),
      12,
      'var(--text)',
      'font-weight="700"'
    );

    linkBody += txt(
      76,
      60,
      url ? 'OPEN LINK  ↗' : 'ADD URL IN CONFIG',
      9,
      'var(--muted)'
    );

    await saveCard(
      `link-${i + 1}-${mode}`,
      300,
      90,
      theme,
      linkBody,
      `${label} link`,
      `${label} ${url || ''}`
    );

  }

  // 9. FOOTER

  let footer = txt(
    40,
    40,
    '$ git push origin main',
    15,
    'var(--text)'
  );

  for (let i = 0; i < 48; i++) {

    footer += `
      <rect
        class="tile"
        style="--d:${(i * .025).toFixed(3)}s"
        x="${40 + i * 19}"
        y="58"
        width="14"
        height="12"
        rx="2"
        fill="${theme.shades[Math.min(6, 1 + Math.floor(i / 8))]}"
      />
    `;

  }

  footer += txt(
    40,
    103,
    'Everything up-to-date',
    13,
    'var(--muted)'
  );

  await saveCard(
    `footer-${mode}`,
    1280,
    130,
    theme,
    footer,
    'Git push completed'
  );

}

// --------------------------------------------------
// GENERATE README
// --------------------------------------------------

const projectCards = projects.map((project, i) => {

  const card = picture(
    `project-${i + 1}`,
    `${project.name}: ${project.description}`,
    '100%'
  );

  return project.url
    ? `<a href="${esc(project.url)}">${card}</a>`
    : card;

});

const linkCards = linkItems.map((item, i) => {

  const card = picture(
    `link-${i + 1}`,
    `${item.label} profile link`,
    '100%'
  );

  if (!item.url) return card;

  const href =
    item.label === 'Email' &&
    !String(item.url).startsWith('mailto:')
      ? `mailto:${item.url}`
      : item.url;

  return `<a href="${esc(href)}">${card}</a>`;

});

const projectCell = i => projectCards[i] || '';

const readme = `
<!-- Generated by profile/render.mjs. Edit profile/config.json -->

${picture(
  'header',
  `${config.name || 'Sudhanshu'} — ${config.role || 'Developer'}`
)}

${picture(
  'about',
  'About me as a git commit log'
)}

${picture(
  'stack',
  'Technology stack'
)}

<table>
<tr>
<td width="49%">
${picture('stats', 'GitHub activity statistics')}
</td>

<td width="49%">
${picture('languages', 'Programming language distribution')}
</td>
</tr>
</table>

${picture(
  'streak',
  'Contribution calendar and streak'
)}

${picture(
  'projects-heading',
  'Selected projects'
)}

<table>
<tr>
<td width="49%">${projectCell(0)}</td>
<td width="49%">${projectCell(1)}</td>
</tr>

<tr>
<td width="49%">${projectCell(2)}</td>
<td width="49%">${projectCell(3)}</td>
</tr>
</table>

<table>
<tr>
${linkCards.map(card => `<td width="23%">${card}</td>`).join('')}
</tr>
</table>

${picture(
  'footer',
  'Git push completed'
)}
`;

await writeFile(
  join(root, 'README.md'),
  readme,
  'utf8'
);

// VALIDATION SUMMARY

const svgFiles = (await readdir(cardsDir))
  .filter(file => file.endsWith('.svg'));

console.log(
  `Rendered ${svgFiles.length} SVG cards (${sample ? 'sample data' : 'live GitHub data'}).`
);
