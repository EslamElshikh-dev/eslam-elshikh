import { readFile } from "node:fs/promises";
import { crc32 } from "node:zlib";

const pngSignature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

function requireValid(condition, message) {
  if (!condition) throw new Error(`Invalid image metadata: ${message}`);
}

function pngMetadata(bytes) {
  requireValid(bytes.length >= 33, "truncated PNG header");
  requireValid(bytes.readUInt32BE(8) === 13 && bytes.toString("latin1", 12, 16) === "IHDR", "PNG must begin with a 13-byte IHDR");
  const width = bytes.readUInt32BE(16);
  const height = bytes.readUInt32BE(20);
  requireValid(width > 0 && height > 0 && width <= 0x7fffffff && height <= 0x7fffffff, "invalid PNG dimensions");
  const depths = { 0: [1, 2, 4, 8, 16], 2: [8, 16], 3: [1, 2, 4, 8], 4: [8, 16], 6: [8, 16] };
  requireValid(depths[bytes[25]]?.includes(bytes[24]), "invalid PNG color type or bit depth");
  requireValid(bytes[26] === 0 && bytes[27] === 0 && bytes[28] <= 1, "unsupported PNG encoding method");

  let hasImageData = false;
  for (let offset = 8; offset < bytes.length;) {
    requireValid(offset + 12 <= bytes.length, "truncated PNG chunk");
    const length = bytes.readUInt32BE(offset);
    const end = offset + 12 + length;
    requireValid(length <= 0x7fffffff && end <= bytes.length, "truncated PNG chunk data");
    const name = bytes.toString("latin1", offset + 4, offset + 8);
    requireValid(/^[A-Za-z]{4}$/.test(name), "invalid PNG chunk name");
    requireValid(crc32(bytes.subarray(offset + 4, end - 4)) === bytes.readUInt32BE(end - 4), `PNG ${name} checksum mismatch`);
    requireValid(name !== "IHDR" || offset === 8, "duplicate PNG IHDR");
    if (name === "IDAT" && length > 0) hasImageData = true;
    if (name === "IEND") {
      requireValid(length === 0 && end === bytes.length && hasImageData, "invalid PNG image data or trailer");
      return { width, height, type: "image/png" };
    }
    offset = end;
  }
  throw new Error("Invalid image metadata: PNG is missing IEND");
}

function webpChunks(bytes, start = 12, end = bytes.length) {
  const chunks = [];
  for (let offset = start; offset < end;) {
    requireValid(offset + 8 <= end, "truncated WebP chunk header");
    const length = bytes.readUInt32LE(offset + 4);
    const dataEnd = offset + 8 + length;
    const next = dataEnd + (length % 2);
    requireValid(next <= end, "truncated WebP chunk data");
    requireValid(length % 2 === 0 || bytes[dataEnd] === 0, "invalid WebP chunk padding");
    chunks.push({ name: bytes.toString("latin1", offset, offset + 4), data: bytes.subarray(offset + 8, dataEnd) });
    offset = next;
  }
  return chunks;
}

function webpFrame({ name, data }) {
  if (name === "VP8 ") {
    requireValid(data.length > 10, "truncated WebP VP8 frame");
    const tag = data.readUIntLE(0, 3);
    requireValid(!(tag & 1) && ((tag >>> 1) & 7) <= 3 && (tag & 16), "invalid WebP VP8 key frame");
    requireValid(data.subarray(3, 6).equals(Buffer.from([157, 1, 42])), "invalid WebP VP8 frame signature");
    requireValid((tag >>> 5) <= data.length - 10, "truncated WebP VP8 partition");
    const width = data.readUInt16LE(6) & 0x3fff;
    const height = data.readUInt16LE(8) & 0x3fff;
    requireValid(width > 0 && height > 0, "invalid WebP VP8 dimensions");
    return { width, height };
  }
  requireValid(name === "VP8L" && data.length > 5, "missing or truncated WebP VP8L frame");
  requireValid(data[0] === 0x2f && (data[4] & 0xe0) === 0, "invalid WebP VP8L signature or version");
  const bits = data.readUInt32LE(1);
  return { width: (bits & 0x3fff) + 1, height: ((bits >>> 14) & 0x3fff) + 1 };
}

function singleWebpFrame(chunks) {
  const frames = chunks.filter(chunk => chunk.name === "VP8 " || chunk.name === "VP8L");
  requireValid(frames.length === 1, "WebP must contain one bitstream per frame");
  return webpFrame(frames[0]);
}

function webpMetadata(bytes) {
  requireValid(bytes.length >= 20 && bytes.toString("latin1", 8, 12) === "WEBP", "truncated or invalid WebP header");
  requireValid(bytes.readUInt32LE(4) === bytes.length - 8, "WebP RIFF size does not match the file");
  const chunks = webpChunks(bytes);
  const first = chunks[0];
  requireValid(first, "missing WebP image header");
  if (first.name === "VP8 " || first.name === "VP8L") {
    requireValid(chunks.length === 1, "unexpected chunks in simple WebP");
    return { ...webpFrame(first), type: "image/webp" };
  }
  if (first.name !== "VP8X") throw new Error(`Unsupported WebP image header: ${first.name}`);
  requireValid(first.data.length === 10, "invalid WebP VP8X header length");
  const flags = first.data[0];
  requireValid(!(flags & 0xc1) && first.data.readUIntLE(1, 3) === 0, "unsupported WebP VP8X reserved fields");
  requireValid(chunks.filter(chunk => chunk.name === "VP8X").length === 1, "duplicate WebP VP8X header");
  const width = first.data.readUIntLE(4, 3) + 1;
  const height = first.data.readUIntLE(7, 3) + 1;
  requireValid(width * height <= 0xffffffff, "invalid WebP canvas dimensions");
  if (flags & 2) {
    const animation = chunks.filter(chunk => chunk.name === "ANIM");
    const frames = chunks.filter(chunk => chunk.name === "ANMF");
    requireValid(animation.length === 1 && animation[0].data.length === 6 && frames.length > 0, "invalid WebP animation chunks");
    requireValid(chunks.indexOf(animation[0]) < chunks.indexOf(frames[0]), "WebP animation header must precede its frames");
    requireValid(!chunks.some(chunk => chunk.name === "VP8 " || chunk.name === "VP8L"), "unexpected top-level WebP animation bitstream");
    for (const frame of frames) {
      requireValid(frame.data.length >= 24 && !(frame.data[15] & 0xfc), "invalid WebP animation frame header");
      const frameWidth = frame.data.readUIntLE(6, 3) + 1;
      const frameHeight = frame.data.readUIntLE(9, 3) + 1;
      requireValid(frame.data.readUIntLE(0, 3) * 2 + frameWidth <= width && frame.data.readUIntLE(3, 3) * 2 + frameHeight <= height, "WebP animation frame exceeds its canvas");
      const image = singleWebpFrame(webpChunks(frame.data, 16));
      requireValid(image.width === frameWidth && image.height === frameHeight, "WebP animation frame dimensions disagree");
    }
  } else {
    requireValid(!chunks.some(chunk => chunk.name === "ANIM" || chunk.name === "ANMF"), "unexpected WebP animation chunks");
    const image = singleWebpFrame(chunks);
    requireValid(image.width === width && image.height === height, "WebP canvas and bitstream dimensions disagree");
  }
  return { width, height, type: "image/webp" };
}

// Validate metadata headers and container bounds, without decoding compressed pixels.
// Formats: https://www.w3.org/TR/png-3/ and https://developers.google.com/speed/webp/docs/riff_container
export function parseImageMetadata(bytes) {
  if (!Buffer.isBuffer(bytes)) throw new TypeError("Image metadata requires a Buffer");
  if (bytes.subarray(0, 8).equals(pngSignature)) return pngMetadata(bytes);
  if (bytes.toString("latin1", 0, 4) === "RIFF") return webpMetadata(bytes);
  throw new Error("Unsupported image format: expected PNG or WebP");
}

export async function readImageMetadata(filePath) {
  try {
    return parseImageMetadata(await readFile(filePath));
  } catch (error) {
    throw new Error(`Cannot read image metadata for ${filePath}: ${error.message}`, { cause: error });
  }
}
