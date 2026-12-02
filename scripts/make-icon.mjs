// Renders the app icon (sky, sun, cloud, hills) to app-icon.png with no dependencies.
// `npm run icons` then feeds it to `tauri icon` to produce every platform size.
import { deflateSync, crc32 } from 'node:zlib';
import { writeFileSync } from 'node:fs';

const N = 1024;
const px = Buffer.alloc(N * N * 4);
const mix = (a, b, t) => a + (b - a) * t;
const cl = (v) => Math.max(0, Math.min(1, v));
const dist = (x, y, cx, cy) => Math.hypot(x - cx, y - cy);

function roundedAlpha(x, y, r) {
  const dx = Math.max(Math.abs(x - N / 2) - (N / 2 - r), 0);
  const dy = Math.max(Math.abs(y - N / 2) - (N / 2 - r), 0);
  return cl(r - Math.hypot(dx, dy) + 0.5);
}

const rbox = (x, y, cx, cy, hw, hh) => { const qx = Math.abs(x - cx) - hw, qy = Math.abs(y - cy) - hh; return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - 0 ; };

for (let y = 0; y < N; y++) {
  for (let x = 0; x < N; x++) {
    const t = y / N;
    let c = [mix(43, 255, t * t), mix(111, 179, t), mix(214, 107, t)];
    // sun
    const ds = dist(x, y, 690, 360);
    if (ds < 330) { const g = cl(1 - ds / 330); c = c.map((v, i) => mix(v, [255, 235, 160][i], g * g * 0.7)); }
    if (ds < 150) c = [mix(255, 255, 0), mix(243, 190, ds / 150), mix(176, 60, ds / 150)];
    // hills
    const h1 = 800 + Math.sin(x / 150) * 40 + Math.sin(x / 60) * 10;
    const h2 = 880 + Math.sin(x / 190 + 2) * 36;
    if (y > h2) c = [44, 122, 71];
    else if (y > h1) c = [63, 154, 90];
    // cloud
    const cloud = Math.min(dist(x, y, 360, 520) - 105, dist(x, y, 470, 470) - 130, dist(x, y, 590, 535) - 90,
      rbox(x, y, 470, 565, 190, 0) - 48);
    const a = cl(0.5 - cloud / 2);
    if (a > 0) c = c.map((v) => mix(v, 252, a));
    const i = (y * N + x) * 4;
    px[i] = c[0]; px[i + 1] = c[1]; px[i + 2] = c[2];
    px[i + 3] = Math.round(255 * roundedAlpha(x, y, 230));
  }
}

const raw = Buffer.alloc((N * 4 + 1) * N);
for (let y = 0; y < N; y++) { raw[y * (N * 4 + 1)] = 0; px.copy(raw, y * (N * 4 + 1) + 1, y * N * 4, (y + 1) * N * 4); }
const chunk = (type, data) => {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(body) >>> 0);
  return Buffer.concat([len, body, crc]);
};
const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(N, 0); ihdr.writeUInt32BE(N, 4); ihdr[8] = 8; ihdr[9] = 6;
writeFileSync('app-icon.png', Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]));
console.log('wrote app-icon.png');
