// Custom geometric envelope & ruler icon for sg-singpost-size.
import { deflateSync, crc32 } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';

function number(n) {
  const b = Buffer.alloc(4);
  b.writeUInt32BE(n);
  return b;
}

function chunk(type, data) {
  const input = Buffer.concat([Buffer.from(type), data]);
  return Buffer.concat([number(data.length), input, number(crc32(input))]);
}

function distToSegment(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len2 = dx * dx + dy * dy;
  if (len2 === 0) return Math.hypot(px - x1, py - y1);
  const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / len2));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

mkdirSync('icons', { recursive: true });
for (const n of [180, 192, 512]) {
  const data = Buffer.alloc((n * 3 + 1) * n);
  const stroke = n * 0.032;
  // Envelope rectangle normalized coordinates
  const left = n * 0.20, right = n * 0.80;
  const top = n * 0.28, bottom = n * 0.68;
  const midX = n * 0.50, flapY = n * 0.49;
  // Ruler bar underneath envelope
  const ruleY = n * 0.78;
  const tickH = n * 0.05;

  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const px = x + 0.5;
      const py = y + 0.5;

      const dTop = distToSegment(px, py, left, top, right, top);
      const dBot = distToSegment(px, py, left, bottom, right, bottom);
      const dLeft = distToSegment(px, py, left, top, left, bottom);
      const dRight = distToSegment(px, py, right, top, right, bottom);
      const dFlapL = distToSegment(px, py, left, top + n * 0.04, midX, flapY);
      const dFlapR = distToSegment(px, py, right, top + n * 0.04, midX, flapY);

      const dRule = distToSegment(px, py, left, ruleY, right, ruleY);
      const dTickL = distToSegment(px, py, left, ruleY - tickH, left, ruleY + tickH * 0.4);
      const dTickM = distToSegment(px, py, midX, ruleY - tickH * 0.7, midX, ruleY + tickH * 0.3);
      const dTickR = distToSegment(px, py, right, ruleY - tickH, right, ruleY + tickH * 0.4);

      const minD = Math.min(dTop, dBot, dLeft, dRight, dFlapL, dFlapR, dRule, dTickL, dTickM, dTickR);
      const ink = minD <= stroke;
      data.writeUIntBE(ink ? 0xf5f3ec : 0x2f5746, y * (n * 3 + 1) + 1 + x * 3, 3);
    }
  }

  const png = Buffer.concat([
    Buffer.from('89504e470d0a1a0a', 'hex'),
    chunk('IHDR', Buffer.concat([number(n), number(n), Buffer.from([8, 2, 0, 0, 0])])),
    chunk('IDAT', deflateSync(data)),
    chunk('IEND', Buffer.alloc(0))
  ]);
  writeFileSync('icons/app-' + n + '.png', png);
}
