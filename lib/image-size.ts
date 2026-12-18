import fs from 'fs';
import path from 'path';

/**
 * Real pixel size of an image under public/, read from the file header (PNG, WebP, JPEG) at build
 * time, so og:image:width/height declare what the file really is. Server-only (fs). Null for remote
 * URLs, missing files or an unknown format; callers then leave the size out.
 */
const cache = new Map<string, { width: number; height: number } | null>();

export function getImageSize(url: string): { width: number; height: number } | null {
  if (!url.startsWith('/')) return null;
  if (cache.has(url)) return cache.get(url)!;
  let size: { width: number; height: number } | null = null;
  try {
    size = readSize(fs.readFileSync(path.join(process.cwd(), 'public', url)));
  } catch {
    size = null;
  }
  cache.set(url, size);
  return size;
}

function readSize(buf: Buffer): { width: number; height: number } | null {
  // PNG: IHDR width/height right after the signature.
  if (buf.length > 24 && buf.readUInt32BE(0) === 0x89504e47) {
    return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
  }
  // WebP: lossy (VP8), lossless (VP8L) or extended (VP8X).
  if (buf.length > 30 && buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WEBP') {
    const chunk = buf.toString('ascii', 12, 16);
    if (chunk === 'VP8 ') return { width: buf.readUInt16LE(26) & 0x3fff, height: buf.readUInt16LE(28) & 0x3fff };
    if (chunk === 'VP8L') {
      const bits = buf.readUInt32LE(21);
      return { width: (bits & 0x3fff) + 1, height: ((bits >> 14) & 0x3fff) + 1 };
    }
    if (chunk === 'VP8X') return { width: buf.readUIntLE(24, 3) + 1, height: buf.readUIntLE(27, 3) + 1 };
    return null;
  }
  // JPEG: walk the markers to the first start-of-frame (SOF0–SOF15 except DHT, JPG, DAC).
  if (buf.length > 4 && buf[0] === 0xff && buf[1] === 0xd8) {
    let i = 2;
    while (i + 9 < buf.length) {
      if (buf[i] !== 0xff) { i++; continue; }
      const marker = buf[i + 1];
      if (marker === 0xff) { i++; continue; }
      if (marker === 0xd8 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) { i += 2; continue; }
      if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
        return { height: buf.readUInt16BE(i + 5), width: buf.readUInt16BE(i + 7) };
      }
      i += 2 + buf.readUInt16BE(i + 2);
    }
  }
  return null;
}
