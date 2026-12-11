// One Image: The Fridge at 3 A.M.
// The onion throws itself a party. Everyone else is crying. Obviously.
// A dependency-free raster cartoon: shapes are stamped into an RGBA buffer
// and encoded as a PNG with node:zlib. No text anywhere in the picture.
import { deflateSync } from "node:zlib";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";

const W = 1024;
const H = 1024;
type Col = [number, number, number, number];
const buf = new Uint8ClampedArray(W * H * 4);

function rgba(r: number, g: number, b: number, a = 255): Col {
  return [r, g, b, a];
}
const INK = rgba(24, 28, 54); // outline navy
const TEAR = rgba(84, 199, 255);
const TEAR_D = rgba(38, 140, 230);
const WHITE = rgba(252, 253, 255);

function px(x: number, y: number, c: Col): void {
  x = Math.round(x);
  y = Math.round(y);
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const i = (y * W + x) * 4;
  const a = c[3] / 255;
  buf[i] = c[0] * a + buf[i] * (1 - a);
  buf[i + 1] = c[1] * a + buf[i + 1] * (1 - a);
  buf[i + 2] = c[2] * a + buf[i + 2] * (1 - a);
  buf[i + 3] = 255;
}

function ellipse(
  cx: number, cy: number, rx: number, ry: number, c: Col, rot = 0,
): void {
  const cos = Math.cos(rot);
  const sin = Math.sin(rot);
  const R = Math.max(rx, ry) + 2;
  for (let y = Math.floor(cy - R); y <= cy + R; y++) {
    for (let x = Math.floor(cx - R); x <= cx + R; x++) {
      const dx = x - cx;
      const dy = y - cy;
      const u = (dx * cos + dy * sin) / rx;
      const v = (-dx * sin + dy * cos) / ry;
      if (u * u + v * v <= 1) px(x, y, c);
    }
  }
}

function rect(x: number, y: number, w: number, h: number, c: Col): void {
  for (let j = Math.floor(y); j < y + h; j++)
    for (let i = Math.floor(x); i < x + w; i++) px(i, j, c);
}

function roundRect(
  x: number, y: number, w: number, h: number, r: number, c: Col,
): void {
  rect(x + r, y, w - 2 * r, h, c);
  rect(x, y + r, w, h - 2 * r, c);
  ellipse(x + r, y + r, r, r, c);
  ellipse(x + w - r, y + r, r, r, c);
  ellipse(x + r, y + h - r, r, r, c);
  ellipse(x + w - r, y + h - r, r, r, c);
}

function polygon(pts: Array<[number, number]>, c: Col): void {
  let minX = 1e9, maxX = -1e9, minY = 1e9, maxY = -1e9;
  for (const [x, y] of pts) {
    minX = Math.min(minX, x); maxX = Math.max(maxX, x);
    minY = Math.min(minY, y); maxY = Math.max(maxY, y);
  }
  for (let y = Math.floor(minY); y <= maxY; y++) {
    for (let x = Math.floor(minX); x <= maxX; x++) {
      let inside = false;
      for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
        const [xi, yi] = pts[i];
        const [xj, yj] = pts[j];
        if (
          yi > y !== yj > y &&
          x < ((xj - xi) * (y - yi)) / (yj - yi) + xi
        ) inside = !inside;
      }
      if (inside) px(x, y, c);
    }
  }
}

// Polygon grown outward from its centroid: a cheap fat outline.
function polygonOutline(pts: Array<[number, number]>, grow: number, c: Col): void {
  let cx = 0, cy = 0;
  for (const [x, y] of pts) { cx += x; cy += y; }
  cx /= pts.length; cy /= pts.length;
  const grown = pts.map(([x, y]): [number, number] => {
    const dx = x - cx, dy = y - cy;
    const d = Math.hypot(dx, dy) || 1;
    return [x + (dx / d) * grow, y + (dy / d) * grow];
  });
  polygon(grown, c);
}

function line(
  x1: number, y1: number, x2: number, y2: number, w: number, c: Col,
): void {
  const steps = Math.max(2, Math.ceil(Math.hypot(x2 - x1, y2 - y1)));
  for (let s = 0; s <= steps; s++) {
    const t = s / steps;
    ellipse(x1 + (x2 - x1) * t, y1 + (y2 - y1) * t, w / 2, w / 2, c);
  }
}

// Arc of an ellipse, angles in radians, stamped with a round brush.
function arc(
  cx: number, cy: number, rx: number, ry: number,
  a0: number, a1: number, w: number, c: Col,
): void {
  const steps = Math.max(8, Math.ceil(Math.abs(a1 - a0) * Math.max(rx, ry)));
  for (let s = 0; s <= steps; s++) {
    const a = a0 + ((a1 - a0) * s) / steps;
    ellipse(cx + Math.cos(a) * rx, cy + Math.sin(a) * ry, w / 2, w / 2, c);
  }
}

// Deterministic confetti scatter.
let seed = 3007;
function rnd(): number {
  seed = (seed * 1103515245 + 12345) % 2147483648;
  return seed / 2147483648;
}

// ---------- backdrop: dark kitchen, fridge interior, bulb glow ----------
for (let y = 0; y < H; y++) {
  for (let x = 0; x < W; x++) {
    const t = y / H;
    px(x, y, rgba(8 + 10 * t, 14 + 16 * t, 38 + 26 * t));
  }
}
// fridge cavity
roundRect(44, 40, 936, 944, 54, rgba(70, 96, 128));
roundRect(64, 60, 896, 904, 42, rgba(22, 52, 88));
for (let y = 60; y < 964; y++) {
  for (let x = 64; x < 960; x++) {
    const d = Math.hypot(x - 512, y - 150) / 900;
    const glow = Math.max(0, 1 - d);
    px(x, y, rgba(255, 214, 120, Math.round(52 * glow * glow)));
  }
}
// side walls shading
rect(64, 60, 26, 904, rgba(10, 26, 52, 120));
rect(934, 60, 26, 904, rgba(10, 26, 52, 120));

// shelves (glass slabs with a bright front edge)
function shelf(y: number): void {
  rect(84, y, 856, 14, rgba(140, 196, 232, 150));
  rect(84, y + 14, 856, 8, rgba(16, 40, 72, 170));
}
shelf(438);
shelf(736);
shelf(946);

// fridge bulb high in the ceiling, short glow ticks (not a sun)
for (let k = 0; k < 10; k++) {
  const a = (k / 10) * Math.PI * 2 + 0.3;
  line(
    512 + Math.cos(a) * 44, 104 + Math.sin(a) * 44,
    512 + Math.cos(a) * 62, 104 + Math.sin(a) * 62,
    8, rgba(255, 205, 84, 190),
  );
}
ellipse(512, 104, 38, 38, rgba(255, 226, 130));
ellipse(512, 104, 27, 27, rgba(255, 244, 190));
rect(494, 58, 36, 22, rgba(120, 132, 150));

// little wall clock top-right: hands at 3:00, no numerals
ellipse(868, 142, 54, 54, INK);
ellipse(868, 142, 46, 46, rgba(238, 244, 252));
line(868, 142, 868, 112, 9, INK); // minute hand up
line(868, 142, 898, 142, 9, INK); // hour hand right = 3
ellipse(868, 142, 8, 8, rgba(230, 70, 80));

// ---------- shared face parts ----------
function tearStream(x: number, y: number, dir: number, len: number): void {
  // a fat wobbling column of tears plus flying droplets
  for (let s = 0; s <= 26; s++) {
    const t = s / 26;
    const cx = x + dir * (10 + 46 * t) + Math.sin(t * 9) * 7;
    const cy = y + len * t;
    const r = 17 - 6 * t;
    ellipse(cx, cy, r, r * 1.25, TEAR);
  }
  ellipse(x + dir * 66, y + len + 26, 15, 22, TEAR_D, dir * 0.4);
  ellipse(x + dir * 34, y + len + 44, 11, 17, TEAR, -dir * 0.3);
  ellipse(x + dir * 88, y + len - 30, 10, 15, TEAR, dir * 0.6);
  ellipse(x + dir * 20, y + 18, 6, 9, WHITE); // sparkle highlight
}

function cryingFace(cx: number, cy: number, s: number): void {
  // squeezed-shut eyes: downward arcs like > < misery
  arc(cx - 34 * s, cy - 6 * s, 20 * s, 15 * s, Math.PI * 0.08, Math.PI * 0.92, 10 * s, INK);
  arc(cx + 34 * s, cy - 6 * s, 20 * s, 15 * s, Math.PI * 0.08, Math.PI * 0.92, 10 * s, INK);
  // wailing open mouth
  ellipse(cx, cy + 38 * s, 21 * s, 27 * s, rgba(96, 30, 44));
  ellipse(cx, cy + 52 * s, 13 * s, 11 * s, rgba(244, 114, 140));
  // the tears themselves, both sides, huge
  tearStream(cx - 52 * s, cy + 2 * s, -1, 118 * s);
  tearStream(cx + 52 * s, cy + 2 * s, 1, 118 * s);
}

function tissue(cx: number, cy: number, s: number): void {
  // crumpled tissue clutched in front
  ellipse(cx - 26 * s, cy, 30 * s, 22 * s, WHITE);
  ellipse(cx + 24 * s, cy - 6 * s, 28 * s, 24 * s, WHITE);
  ellipse(cx, cy + 12 * s, 34 * s, 20 * s, rgba(226, 236, 248));
  arc(cx - 8 * s, cy - 2 * s, 16 * s, 10 * s, 0.2, 2.6, 4 * s, rgba(170, 190, 215));
}

// ---------- the criers ----------
function milkCarton(cx: number, cy: number): void {
  const body: Array<[number, number]> = [
    [cx - 78, cy - 70], [cx + 78, cy - 70], [cx + 78, cy + 128], [cx - 78, cy + 128],
  ];
  polygonOutline(body, 9, INK);
  polygon(body, WHITE);
  // folded gable top
  const gable: Array<[number, number]> = [
    [cx - 78, cy - 70], [cx, cy - 138], [cx + 78, cy - 70],
  ];
  polygonOutline(gable, 9, INK);
  polygon(gable, rgba(214, 232, 250));
  line(cx - 78, cy - 70, cx + 78, cy - 70, 8, rgba(150, 180, 215));
  // blue band + plain round emblem (no lettering)
  rect(cx - 78, cy + 66, 156, 62, rgba(64, 140, 230));
  ellipse(cx, cy + 97, 24, 24, WHITE);
  ellipse(cx, cy + 97, 15, 15, rgba(64, 140, 230));
  cryingFace(cx, cy - 6, 1.0);
  tissue(cx, cy + 128, 1.0);
}

function cheeseWedge(cx: number, cy: number): void {
  const wedge: Array<[number, number]> = [
    [cx - 108, cy + 92], [cx + 112, cy + 92], [cx + 112, cy - 96],
  ];
  polygonOutline(wedge, 10, INK);
  polygon(wedge, rgba(255, 196, 48));
  // holes
  ellipse(cx + 58, cy + 40, 24, 24, rgba(232, 158, 24));
  ellipse(cx - 30, cy + 66, 17, 17, rgba(232, 158, 24));
  ellipse(cx + 76, cy - 34, 15, 15, rgba(232, 158, 24));
  cryingFace(cx + 18, cy + 6, 0.95);
  tissue(cx + 6, cy + 104, 0.95);
}

function egg(cx: number, cy: number): void {
  ellipse(cx, cy, 88, 112, INK);
  ellipse(cx, cy, 79, 103, rgba(253, 248, 238));
  ellipse(cx - 30, cy - 52, 26, 40, rgba(255, 255, 255, 160), -0.4);
  cryingFace(cx, cy - 8, 1.0);
  tissue(cx, cy + 106, 1.0);
}

function carrot(cx: number, cy: number): void {
  // leafy top
  for (const dx of [-34, 0, 34]) {
    line(cx, cy - 96, cx + dx, cy - 168, 17, rgba(52, 176, 84));
    ellipse(cx + dx, cy - 172, 17, 26, rgba(66, 196, 100), dx / 60);
  }
  const body: Array<[number, number]> = [
    [cx - 66, cy - 104], [cx + 66, cy - 104], [cx + 8, cy + 150], [cx - 16, cy + 150],
  ];
  polygonOutline(body, 9, INK);
  polygon(body, rgba(250, 128, 32));
  line(cx - 44, cy - 30, cx - 8, cy - 30, 9, rgba(214, 96, 20));
  line(cx - 30, cy + 34, cx + 2, cy + 34, 9, rgba(214, 96, 20));
  line(cx - 20, cy + 92, cx + 4, cy + 92, 8, rgba(214, 96, 20));
  cryingFace(cx, cy - 44, 0.92);
  tissue(cx - 4, cy + 118, 0.9);
}

function sauceBottle(cx: number, cy: number): void {
  // cap + neck
  roundRect(cx - 30, cy - 168, 60, 42, 10, INK);
  roundRect(cx - 24, cy - 162, 48, 32, 8, rgba(250, 200, 60));
  polygonOutline(
    [[cx - 26, cy - 126], [cx + 26, cy - 126], [cx + 62, cy - 58], [cx - 62, cy - 58]],
    8, INK,
  );
  polygon(
    [[cx - 26, cy - 126], [cx + 26, cy - 126], [cx + 62, cy - 58], [cx - 62, cy - 58]],
    rgba(216, 44, 44),
  );
  roundRect(cx - 70, cy - 66, 140, 196, 34, INK);
  roundRect(cx - 61, cy - 57, 122, 178, 28, rgba(228, 52, 48));
  // blank cream label
  roundRect(cx - 46, cy + 30, 92, 66, 14, rgba(255, 240, 210));
  ellipse(cx, cy + 63, 19, 19, rgba(216, 44, 44));
  cryingFace(cx, cy - 14, 0.9);
  tissue(cx, cy + 128, 0.92);
}

function cakeSlice(cx: number, cy: number): void {
  const slice: Array<[number, number]> = [
    [cx - 112, cy + 78], [cx + 104, cy + 78], [cx + 104, cy - 58], [cx - 112, cy + 30],
  ];
  polygonOutline(slice, 10, INK);
  polygon(slice, rgba(255, 238, 220));
  // sponge layers
  polygon(
    [[cx - 112, cy + 44], [cx + 104, cy + 44], [cx + 104, cy + 78], [cx - 112, cy + 78]],
    rgba(246, 168, 196),
  );
  polygon(
    [[cx - 112, cy + 30], [cx + 104, cy - 58], [cx + 104, cy - 24], [cx - 112, cy + 52]],
    rgba(255, 150, 188),
  );
  // dripping frosting blobs along the slanted top
  for (let k = 0; k < 6; k++) {
    const t = k / 5;
    ellipse(cx - 96 + t * 186, cy + 22 - t * 76, 20, 24, rgba(255, 120, 172));
  }
  // cherry, untouched, on top
  line(cx + 66, cy - 66, cx + 88, cy - 104, 7, rgba(90, 60, 40));
  ellipse(cx + 62, cy - 52, 27, 27, INK);
  ellipse(cx + 62, cy - 52, 21, 21, rgba(222, 32, 64));
  ellipse(cx + 54, cy - 60, 7, 7, WHITE);
  cryingFace(cx - 6, cy + 2, 0.92);
  tissue(cx - 2, cy + 92, 0.92);
}

function pickle(cx: number, cy: number): void {
  ellipse(cx, cy, 52, 104, INK, 0.22);
  ellipse(cx, cy, 43, 95, rgba(74, 160, 70), 0.22);
  for (const [dx, dy] of [[-18, -60], [16, -28], [-14, 6], [18, 42], [-8, 70]]) {
    ellipse(cx + dx, cy + dy, 7, 7, rgba(120, 200, 110));
  }
  cryingFace(cx, cy - 26, 0.78);
  tissue(cx, cy + 96, 0.8);
}

// ---------- confetti behind the star ----------
const confettiCols = [
  rgba(255, 92, 120), rgba(255, 205, 64), rgba(96, 220, 160),
  rgba(110, 180, 255), rgba(200, 140, 255), rgba(255, 150, 80),
];
for (let k = 0; k < 150; k++) {
  const x = 90 + rnd() * 844;
  const y = 90 + rnd() * 840;
  const c = confettiCols[k % confettiCols.length];
  if (k % 3 === 0) ellipse(x, y, 7, 7, c);
  else rect(x, y, 16, 7, c);
}

// ---------- criers first, onion in front of them all ----------
milkCarton(196, 300);
cheeseWedge(822, 322);
egg(176, 588);
carrot(838, 612);
sauceBottle(216, 818);
cakeSlice(818, 826);
pickle(512, 852);

// ---------- THE ONION, guest of honour at its own party ----------
const OX = 512;
const OY = 500;
// raised celebrating arms
line(OX - 150, OY + 30, OX - 252, OY - 96, 30, INK);
line(OX - 150, OY + 30, OX - 252, OY - 96, 19, rgba(196, 150, 210));
line(OX + 150, OY + 30, OX + 252, OY - 96, 30, INK);
line(OX + 150, OY + 30, OX + 252, OY - 96, 19, rgba(196, 150, 210));
ellipse(OX - 258, OY - 104, 24, 24, INK);
ellipse(OX - 258, OY - 104, 17, 17, rgba(238, 214, 240));
ellipse(OX + 258, OY - 104, 24, 24, INK);
ellipse(OX + 258, OY - 104, 17, 17, rgba(238, 214, 240));
// body: big pale-violet bulb, pointed top
ellipse(OX, OY + 26, 196, 202, INK);
ellipse(OX, OY + 26, 185, 191, rgba(242, 226, 246));
polygonOutline([[OX - 92, OY - 128], [OX + 92, OY - 128], [OX, OY - 238]], 8, INK);
polygon([[OX - 92, OY - 128], [OX + 92, OY - 128], [OX, OY - 238]], rgba(242, 226, 246));
// onion layer curves, kept inside the bulb silhouette
for (const off of [52, 104, 148]) {
  arc(OX, OY + 30, off, 180 - off * 0.22, Math.PI * 0.64, Math.PI * 1.36, 7, rgba(198, 152, 216, 170));
  arc(OX, OY + 30, off, 180 - off * 0.22, -Math.PI * 0.36, Math.PI * 0.36, 7, rgba(198, 152, 216, 170));
}
// glossy highlight
ellipse(OX - 96, OY - 66, 34, 62, rgba(255, 255, 255, 150), 0.35);
// little root whiskers at the base
for (const dx of [-52, -18, 18, 52]) {
  line(OX + dx, OY + 208, OX + dx * 1.25, OY + 238, 8, rgba(190, 160, 120));
}
// party hat, tilted, striped
const hat: Array<[number, number]> = [
  [OX - 78, OY - 196], [OX + 66, OY - 226], [OX + 2, OY - 332],
];
polygonOutline(hat, 9, INK);
polygon(hat, rgba(255, 92, 120));
polygon([[OX - 52, OY - 238], [OX + 44, OY - 260], [OX + 28, OY - 288], [OX - 28, OY - 272]], rgba(255, 205, 64));
polygon([[OX - 18, OY - 298], [OX + 22, OY - 310], [OX + 8, OY - 330]], rgba(96, 220, 160));
ellipse(OX + 2, OY - 340, 26, 26, INK);
ellipse(OX + 2, OY - 340, 19, 19, rgba(255, 230, 90));
// proud happy face: shut smiling eyes, open grin, rosy cheeks
arc(OX - 62, OY - 18, 34, 26, Math.PI * 1.08, Math.PI * 1.92, 13, INK);
arc(OX + 62, OY - 18, 34, 26, Math.PI * 1.08, Math.PI * 1.92, 13, INK);
ellipse(OX - 118, OY + 44, 30, 19, rgba(255, 150, 170, 190));
ellipse(OX + 118, OY + 44, 30, 19, rgba(255, 150, 170, 190));
arc(OX, OY + 26, 62, 52, Math.PI * 0.12, Math.PI * 0.88, 14, INK);
ellipse(OX, OY + 62, 40, 26, rgba(120, 36, 54));
ellipse(OX, OY + 74, 26, 15, rgba(244, 114, 140));
rect(OX - 40, OY + 40, 80, 13, WHITE); // top teeth
// party blower in the corner of the grin
line(OX + 52, OY + 58, OX + 150, OY + 84, 13, rgba(255, 205, 64));
arc(OX + 168, OY + 92, 26, 26, -0.4, Math.PI * 1.5, 11, rgba(255, 92, 120));
arc(OX + 168, OY + 92, 13, 13, Math.PI * 0.6, Math.PI * 2.1, 10, rgba(110, 180, 255));

// foreground confetti, sparse so faces stay clean at thumbnail size
for (let k = 0; k < 36; k++) {
  const x = 90 + rnd() * 844;
  const y = 90 + rnd() * 840;
  const c = confettiCols[(k + 2) % confettiCols.length];
  if (k % 3 === 0) ellipse(x, y, 8, 8, c);
  else rect(x, y, 18, 8, c);
}
// puddles of tears on the shelves
for (const [x, y] of [[196, 446], [822, 446], [188, 744], [838, 744], [204, 952], [818, 952]]) {
  ellipse(x, y, 96, 13, rgba(84, 199, 255, 170));
  ellipse(x - 30, y - 3, 34, 6, rgba(190, 235, 255, 200));
}

// ---------- PNG encode (RGBA, filter 0, zlib) ----------
const crcTable = new Int32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  crcTable[n] = c;
}
function crc32(data: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < data.length; i++)
    c = crcTable[(c ^ data[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type: string, data: Buffer): Buffer {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}
const raw = Buffer.alloc(H * (1 + W * 4));
for (let y = 0; y < H; y++) {
  raw[y * (1 + W * 4)] = 0;
  Buffer.from(buf.buffer, y * W * 4, W * 4).copy(raw, y * (1 + W * 4) + 1);
}
const ihdr = Buffer.alloc(13);
ihdr.writeUInt32BE(W, 0);
ihdr.writeUInt32BE(H, 4);
ihdr[8] = 8; // bit depth
ihdr[9] = 6; // RGBA
const png = Buffer.concat([
  Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
  chunk("IHDR", ihdr),
  chunk("IDAT", deflateSync(raw, { level: 9 })),
  chunk("IEND", Buffer.alloc(0)),
]);

const out = process.argv[2] || "/output/entry.png";
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, png);
console.log(`wrote ${out} (${png.length} bytes, ${W}x${H})`);
