import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { crc32 } from "node:zlib";
import { parseImageMetadata, readImageMetadata } from "./lib/image-metadata.mjs";

const asset = path => new URL(`../assets/${path}`, import.meta.url);
const png = await readFile(asset("og/eslam-elshikh-social-card.png"));
const vp8 = await readFile(asset("projects/alya-home-20261007.webp"));
const vp8l = await readFile(asset("credentials/google-ads-search.webp"));
const vp8x = await readFile(asset("brand/eslam-elshikh-logo-ui-20260827.webp"));

function changed(bytes, change) {
  const copy = Buffer.from(bytes);
  change(copy);
  return copy;
}

function pngHeader(change) {
  return changed(png, copy => {
    change(copy);
    copy.writeUInt32BE(crc32(copy.subarray(12, 29)), 29);
  });
}

function chunk(name, data) {
  const header = Buffer.alloc(8);
  header.write(name, 0, 4, "ascii");
  header.writeUInt32LE(data.length, 4);
  return Buffer.concat([header, data, Buffer.alloc(data.length % 2)]);
}

function webp(...chunks) {
  const payload = Buffer.concat([Buffer.from("WEBP"), ...chunks]);
  const header = Buffer.alloc(8);
  header.write("RIFF");
  header.writeUInt32LE(payload.length, 4);
  return Buffer.concat([header, payload]);
}

test("reads actual PNG, VP8, VP8L and VP8X files, independent of filename conventions", async () => {
  assert.deepEqual(parseImageMetadata(png), { width: 1200, height: 630, type: "image/png" });
  assert.deepEqual(parseImageMetadata(vp8), { width: 1348, height: 926, type: "image/webp" });
  assert.deepEqual(parseImageMetadata(vp8l), { width: 600, height: 464, type: "image/webp" });
  assert.deepEqual(parseImageMetadata(vp8x), { width: 192, height: 192, type: "image/webp" });
  assert.deepEqual(await readImageMetadata(asset("products/tawod-overview-20261010.webp")), { width: 1363, height: 936, type: "image/webp" });
});

test("rejects unsupported signatures and missing files without fallback dimensions", async () => {
  for (const bytes of [Buffer.alloc(0), Buffer.from("GIF89a"), Buffer.from([255, 216, 255]), changed(png, copy => { copy[0] = 0; })]) {
    assert.throws(() => parseImageMetadata(bytes), /Unsupported image format/);
  }
  assert.throws(() => parseImageMetadata("not a buffer"), /requires a Buffer/);
  await assert.rejects(readImageMetadata(asset("does-not-exist.webp")), /Cannot read image metadata.*does-not-exist\.webp.*ENOENT/);
});

test("rejects malformed PNG headers, checksums and incomplete image containers", () => {
  const invalid = [
    png.subarray(0, 20),
    changed(png, copy => { copy.writeUInt32BE(12, 8); }),
    pngHeader(copy => { copy.writeUInt32BE(0, 16); }),
    pngHeader(copy => { copy.writeUInt32BE(0x80000000, 20); }),
    pngHeader(copy => { copy[25] = 7; }),
    pngHeader(copy => { copy[26] = 1; }),
    changed(png, copy => { copy[29] ^= 1; }),
    png.subarray(0, -1),
    png.subarray(0, -12),
    Buffer.concat([png.subarray(0, 33), png.subarray(-12)]),
    Buffer.concat([png, Buffer.from([0])])
  ];
  for (const bytes of invalid) assert.throws(() => parseImageMetadata(bytes), /Invalid image metadata/);
});

test("rejects WebP size, chunk bounds and padding errors", () => {
  const invalid = [
    vp8.subarray(0, 16),
    changed(vp8, copy => { copy.write("WAVE", 8); }),
    changed(vp8, copy => { copy.writeUInt32LE(copy.length, 4); }),
    changed(vp8.subarray(0, -2), copy => { copy.writeUInt32LE(copy.length - 8, 4); }),
    changed(vp8x, copy => { copy[38 + copy.readUInt32LE(34)] = 1; }), // Padding after the odd ALPH payload.
    webp(chunk("VP8X", vp8x.subarray(20, 30))),
    webp(chunk("AV01", Buffer.alloc(12)))
  ];
  for (const bytes of invalid) assert.throws(() => parseImageMetadata(bytes), /Invalid image metadata|Unsupported WebP/);
});

test("rejects invalid VP8 and VP8L frame metadata", () => {
  const invalid = [
    changed(vp8, copy => { copy[20] |= 1; }),
    changed(vp8, copy => { copy[23] = 0; }),
    changed(vp8, copy => { copy.writeUInt16LE(0, 26); }),
    changed(vp8, copy => { copy.writeUIntLE(0xfffff0, 20, 3); }),
    webp(chunk("VP8 ", vp8.subarray(20, 29))),
    changed(vp8l, copy => { copy[20] = 0; }),
    changed(vp8l, copy => { copy[24] |= 0x20; }),
    webp(chunk("VP8L", vp8l.subarray(20, 25)))
  ];
  for (const bytes of invalid) assert.throws(() => parseImageMetadata(bytes), /Invalid image metadata/);
});

test("rejects VP8X canvas discrepancies and missing or duplicate bitstreams", () => {
  const invalid = [
    changed(vp8x, copy => { copy.writeUIntLE(200, 24, 3); }),
    changed(vp8x, copy => { copy[20] |= 0x80; }),
    changed(vp8x, copy => { copy[21] = 1; }),
    changed(vp8x, copy => { copy.fill(255, 24, 30); }),
    webp(chunk("VP8X", vp8x.subarray(20, 29))),
    webp(chunk("VP8X", vp8x.subarray(20, 30)), chunk("VP8X", vp8x.subarray(20, 30))),
    webp(vp8.subarray(12), vp8.subarray(12))
  ];
  for (const bytes of invalid) assert.throws(() => parseImageMetadata(bytes), /Invalid image metadata/);
});

test("reads the VP8X canvas for animation and validates frame bounds", () => {
  const canvas = Buffer.alloc(10);
  canvas[0] = 2;
  canvas.writeUIntLE(65536, 4, 3);
  canvas.writeUIntLE(65534, 7, 3);
  const frame = Buffer.alloc(16);
  frame.writeUIntLE(599, 6, 3);
  frame.writeUIntLE(463, 9, 3);
  const image = webp(chunk("VP8X", canvas), chunk("ANIM", Buffer.alloc(6)), chunk("ANMF", Buffer.concat([frame, vp8l.subarray(12)])));
  assert.deepEqual(parseImageMetadata(image), { width: 65537, height: 65535, type: "image/webp" });
  const tooWide = changed(image, copy => { copy.writeUIntLE(65536, 52, 3); });
  assert.throws(() => parseImageMetadata(tooWide), /exceeds its canvas/);
  const noFrames = webp(chunk("VP8X", canvas), chunk("ANIM", Buffer.alloc(6)));
  assert.throws(() => parseImageMetadata(noFrames), /animation chunks/);
});
