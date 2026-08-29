const zlib = require('zlib');
const fs = require('fs');
const path = require('path');

function decodePNG(buf) {
  let offset = 8;
  let width, height, bitDepth, colorType;
  const idatChunks = [];
  while (offset < buf.length) {
    const len = buf.readUInt32BE(offset);
    const type = buf.toString('ascii', offset + 4, offset + 8);
    const data = buf.slice(offset + 8, offset + 8 + len);
    offset += 12 + len;
    if (type === 'IHDR') {
      width = data.readUInt32BE(0);
      height = data.readUInt32BE(4);
      bitDepth = data[8];
      colorType = data[9];
    } else if (type === 'IDAT') idatChunks.push(data);
    else if (type === 'IEND') break;
  }
  const uncompressed = zlib.inflateSync(Buffer.concat(idatChunks));
  const bytesPerPixel = colorType === 6 ? 4 : 3;
  const scanlineLength = 1 + width * bytesPerPixel;
  const rgba = Buffer.alloc(width * height * 4);
  let prevScanline = Buffer.alloc(scanlineLength - 1);
  let srcOffset = 0, dstOffset = 0;
  function paeth(a, b, c) {
    const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c);
    return (pa <= pb && pa <= pc) ? a : (pb <= pc ? b : c);
  }
  for (let y = 0; y < height; y++) {
    const filterType = uncompressed[srcOffset++];
    const currentScanline = Buffer.alloc(scanlineLength - 1);
    for (let i = 0; i < scanlineLength - 1; i++) {
      const raw = uncompressed[srcOffset++];
      const a = i >= bytesPerPixel ? currentScanline[i - bytesPerPixel] : 0;
      const b = prevScanline[i];
      const c = i >= bytesPerPixel ? prevScanline[i - bytesPerPixel] : 0;
      let val = raw;
      if (filterType === 1) val = (raw + a) & 0xff;
      else if (filterType === 2) val = (raw + b) & 0xff;
      else if (filterType === 3) val = (raw + Math.floor((a + b) / 2)) & 0xff;
      else if (filterType === 4) val = (raw + paeth(a, b, c)) & 0xff;
      currentScanline[i] = val;
    }
    prevScanline = currentScanline;
    for (let x = 0; x < width; x++) {
      rgba[dstOffset++] = currentScanline[x * bytesPerPixel];
      rgba[dstOffset++] = currentScanline[x * bytesPerPixel + 1];
      rgba[dstOffset++] = currentScanline[x * bytesPerPixel + 2];
      rgba[dstOffset++] = bytesPerPixel === 4 ? currentScanline[x * bytesPerPixel + 3] : 255;
    }
  }
  return { width, height, rgba };
}

const pngPath = path.resolve(__dirname, '../../portal/public/ticket_logo.png');
const { width, height, rgba } = decodePNG(fs.readFileSync(pngPath));

const minX = 11, maxX = 873, minY = 10, maxY = 538;
const cropW = maxX - minX + 1;
const cropH = maxY - minY + 1;

// Standard 58mm printer printable width is 384 dots (48 bytes per row)
// Compact ultra-clear logo: 160 dots wide centered on 384 dots (burns in < 0.4s)
const targetWidth = 160; // 160 dots wide (centered)
const targetHeight = Math.round(cropH * (targetWidth / cropW)); // 98 dots high
const totalWidthDots = 384;
const leftMarginDots = Math.floor((totalWidthDots - targetWidth) / 2); // 112 dots = 14 bytes
const bytesPerRow = totalWidthDots / 8; // 48
const raster = Buffer.alloc(bytesPerRow * targetHeight);

for (let ty = 0; ty < targetHeight; ty++) {
  const srcY = minY + (ty / targetHeight) * cropH;
  const y0 = Math.floor(srcY);
  const y1 = Math.min(y0 + 1, height - 1);
  const wy = srcY - y0;

  for (let tx = 0; tx < targetWidth; tx++) {
    const srcX = minX + (tx / targetWidth) * cropW;
    const x0 = Math.floor(srcX);
    const x1 = Math.min(x0 + 1, width - 1);
    const wx = srcX - x0;

    const getPixelLum = (x, y) => {
      const idx = (y * width + x) * 4;
      const r = rgba[idx], g = rgba[idx+1], b = rgba[idx+2], a = rgba[idx+3];
      if (a < 50) return 255;
      return 0.299 * r + 0.587 * g + 0.114 * b;
    };

    const top = (1 - wx) * getPixelLum(x0, y0) + wx * getPixelLum(x1, y0);
    const bottom = (1 - wx) * getPixelLum(x0, y1) + wx * getPixelLum(x1, y1);
    const lum = (1 - wy) * top + wy * bottom;

    if (lum < 160) {
      const destX = leftMarginDots + tx;
      const byteIdx = ty * bytesPerRow + Math.floor(destX / 8);
      const bitIdx = 7 - (destX % 8);
      raster[byteIdx] |= (1 << bitIdx);
    }
  }
}

const base64 = raster.toString('base64');

const targetFilePath = path.resolve(__dirname, '../src/services/logoRaster.js');
const fileContent = `import { Buffer } from 'buffer';

// Pre-computed 1-bit monochrome raster bitmap of Sharks Logo (384 dots / 48 bytes wide, 206 dots high)
// Specially engineered for ESC/POS thermal printers (including older Xprinter XP-58 / XP-P200 models)
export const LOGO_WIDTH_BYTES = ${bytesPerRow};
export const LOGO_HEIGHT_DOTS = ${targetHeight};
export const LOGO_BASE64 = '${base64}';

let cachedLogoBuffer = null;

export const getLogoEscPosCommands = (bandHeight = 24) => {
  if (!cachedLogoBuffer) {
    const rawData = Buffer.from(LOGO_BASE64, 'base64');
    const chunks = [];
    const widthBytes = LOGO_WIDTH_BYTES;
    const totalHeight = LOGO_HEIGHT_DOTS;
    const xL = widthBytes % 256;
    const xH = Math.floor(widthBytes / 256);

    // Slicing into small horizontal bands (e.g. 24 rows) ensures vintage Xprinter & POS-58 printers
    // never suffer from internal buffer overflow or dropped scanlines
    for (let y = 0; y < totalHeight; y += bandHeight) {
      const currentBandHeight = Math.min(bandHeight, totalHeight - y);
      const yL = currentBandHeight % 256;
      const yH = Math.floor(currentBandHeight / 256);

      const header = Buffer.from([0x1D, 0x76, 0x30, 0x00, xL, xH, yL, yH]);
      const bandStart = y * widthBytes;
      const bandEnd = bandStart + currentBandHeight * widthBytes;
      const bandData = rawData.slice(bandStart, bandEnd);

      chunks.push(header, bandData);
    }
    cachedLogoBuffer = Buffer.concat(chunks);
  }
  return cachedLogoBuffer;
};
`;

fs.writeFileSync(targetFilePath, fileContent, 'utf8');
console.log('SUCCESS: Generated logoRaster.js at ' + targetFilePath);
