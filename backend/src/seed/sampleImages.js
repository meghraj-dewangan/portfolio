import sharp from 'sharp';

/** Simple generated artwork so the sample content has pictures without shipping files. */
const toPng = (width, height, body, [from, to]) =>
  sharp(
    Buffer.from(
      `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">
        <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stop-color="${from}"/><stop offset="1" stop-color="${to}"/>
        </linearGradient></defs>
        <rect width="${width}" height="${height}" fill="url(#g)"/>${body}
      </svg>`,
    ),
  )
    .png()
    .toBuffer();

const bar = (x, y, w, h, opacity = 0.9, radius = 8) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${radius}" fill="#ffffff" opacity="${opacity}"/>`;

export function appScreen(colors, layout = 0) {
  const cards = [0, 1, 2]
    .map((i) =>
      layout % 2
        ? bar(520, 250 + i * 140, 820, 116, 0.82, 18)
        : bar(270 + i * 370, 480, 340, 270, 0.82, 22),
    )
    .join('');
  const window = `
    <rect x="200" y="130" width="1200" height="720" rx="30" fill="#0b1120" opacity="0.55"/>
    <circle cx="250" cy="180" r="11" fill="#ff5f57"/><circle cx="286" cy="180" r="11" fill="#febc2e"/><circle cx="322" cy="180" r="11" fill="#28c840"/>
    ${layout % 2 ? bar(260, 250, 220, 560, 0.18, 18) + bar(290, 290, 150, 20) + bar(290, 340, 120, 16, 0.6) + bar(290, 380, 140, 16, 0.6) : bar(270, 250, 520, 46) + bar(270, 320, 720, 22, 0.6) + bar(270, 362, 560, 22, 0.6) + bar(270, 405, 180, 50, 1, 25)}
    ${cards}`;
  return toPng(1600, 1000, window, colors);
}

export const certificateArt = (colors) =>
  toPng(
    1200,
    850,
    `${bar(90, 90, 1020, 670, 0.95, 24)}
     <circle cx="600" cy="270" r="80" fill="${colors[0]}"/>
     <path d="M565 270l26 26 48-52" stroke="#fff" stroke-width="16" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
     <rect x="330" y="420" width="540" height="34" rx="17" fill="#1f2937"/>
     <rect x="400" y="490" width="400" height="20" rx="10" fill="#9ca3af"/>
     <rect x="440" y="534" width="320" height="20" rx="10" fill="#d1d5db"/>
     <rect x="200" y="650" width="260" height="8" rx="4" fill="#374151"/><rect x="740" y="650" width="260" height="8" rx="4" fill="#374151"/>`,
    colors,
  );
