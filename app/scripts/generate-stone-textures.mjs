import { deflateSync } from "node:zlib";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const outputDirectory = join(dirname(fileURLToPath(import.meta.url)), "..", "src", "assets", "textures", "block");
mkdirSync(outputDirectory, { recursive: true });

const stones = [
  ["granite", [151, 103, 87], [205, 151, 128], [91, 65, 61]],
  ["andesite", [125, 127, 126], [174, 177, 174], [80, 84, 85]],
  ["diorite", [186, 184, 178], [231, 229, 220], [111, 113, 112]],
  ["limestone", [177, 168, 132], [218, 207, 166], [117, 111, 88]],
  ["marble", [205, 204, 199], [239, 237, 229], [145, 156, 164]],
  ["slate", [75, 87, 96], [111, 126, 132], [44, 52, 61]],
];

const crcTable = Array.from({ length: 256 }, (_, value) => {
  let crc = value; for (let bit = 0; bit < 8; bit++) crc = (crc & 1) ? 0xedb88320 ^ (crc >>> 1) : crc >>> 1; return crc >>> 0;
});
const crc32 = (data) => { let crc = 0xffffffff; for (const byte of data) crc = crcTable[(crc ^ byte) & 255] ^ (crc >>> 8); return (crc ^ 0xffffffff) >>> 0; };
const chunk = (name, data) => {
  const type = Buffer.from(name); const length = Buffer.alloc(4); length.writeUInt32BE(data.length); const checksum = Buffer.alloc(4); checksum.writeUInt32BE(crc32(Buffer.concat([type, data])));
  return Buffer.concat([length, type, data, checksum]);
};
const hash = (x, y, seed) => { let value = Math.imul(x + seed, 0x45d9f3b) ^ Math.imul(y - seed, 0x27d4eb2d); value = Math.imul(value ^ (value >>> 15), 0x45d9f3b); return (value ^ (value >>> 16)) >>> 0; };
const mix = (a, b, amount) => a.map((value, index) => Math.round(value + (b[index] - value) * amount));

for (let stoneIndex = 0; stoneIndex < stones.length; stoneIndex++) {
  const [name, base, light, dark] = stones[stoneIndex]; const rows = [];
  for (let y = 0; y < 16; y++) {
    const row = Buffer.alloc(1 + 16 * 4); row[0] = 0;
    for (let x = 0; x < 16; x++) {
      const coarse = hash(x >> 1, y >> 1, stoneIndex * 97 + 11) / 0xffffffff; const fine = hash(x, y, stoneIndex * 193 + 29) / 0xffffffff;
      let color = mix(dark, light, Math.max(0.12, Math.min(0.88, coarse * 0.62 + fine * 0.38)));
      if (name === "marble" && Math.abs(((x * 0.42 + y * 0.73 + coarse * 3.2) % 5) - 2.5) < 0.42) color = mix(color, dark, 0.32);
      if (name === "slate" && (y + Math.floor(coarse * 3)) % 5 === 0) color = mix(color, dark, 0.28);
      if (fine > 0.91) color = light; else if (fine < 0.08) color = dark; else color = mix(base, color, 0.58);
      const offset = 1 + x * 4; row[offset] = color[0]; row[offset + 1] = color[1]; row[offset + 2] = color[2]; row[offset + 3] = 255;
    }
    rows.push(row);
  }
  const header = Buffer.alloc(13); header.writeUInt32BE(16, 0); header.writeUInt32BE(16, 4); header[8] = 8; header[9] = 6;
  const png = Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]), chunk("IHDR", header), chunk("IDAT", deflateSync(Buffer.concat(rows))), chunk("IEND", Buffer.alloc(0))]);
  writeFileSync(join(outputDirectory, `${name}.png`), png);
}
