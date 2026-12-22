// La "X" del logo SportX come stringa SVG quadrata (icone app, favicon).
// Stesse forme di src/components/Logo.tsx.
export function logoMarkSvg({ background = "#ffffff", side = 1150 } = {}) {
  const pad = (side - 970) / 2;
  const vx = 70 - pad;
  const vy = 400 - side / 2;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vx} ${vy} ${side} ${side}" width="512" height="512">
<defs>
<linearGradient id="gp" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#036b3a"/><stop offset="1" stop-color="#9966ff"/></linearGradient>
<linearGradient id="or" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffa200"/><stop offset="0.7" stop-color="#ff6b00"/></linearGradient>
<linearGradient id="st" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ff6b00"/><stop offset="1" stop-color="#9966ff"/></linearGradient>
<linearGradient id="ba" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff6b00"/><stop offset="1" stop-color="#9966ff"/></linearGradient>
</defs>
${background === "none" ? "" : `<rect x="${vx}" y="${vy}" width="${side}" height="${side}" fill="${background}"/>`}
<polygon points="271,141 467,141 583,266 491,350 320,203 255,203" fill="#036b3a"/>
<polygon points="480,375 553,441 316,646 83,646" fill="url(#gp)"/>
<polygon points="697,105 1020,105 756,343 1012,565 906,652 470,343" fill="url(#or)"/>
<polygon points="790,578 857,631 827,656 760,603" fill="url(#st)"/>
<polygon points="760,620 825,676 811,688 745,633" fill="url(#st)"/>
<polygon points="597,630 704,630 762,680 585,681" fill="url(#ba)"/>
</svg>`;
}
