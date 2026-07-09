const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const SIZE = 256;
const iconPath = path.join(__dirname, '..', 'assets', 'icon.ico');

function createBitmap() {
  const rowSize = Math.ceil((SIZE * 32) / 32) * 4;
  const pixelDataSize = rowSize * SIZE;
  const andMaskRow = Math.ceil(SIZE / 32) * 4;
  const andMaskSize = andMaskRow * SIZE;
  const pixelData = Buffer.alloc(pixelDataSize + andMaskSize);

  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const cx = x - SIZE / 2;
      const cy = y - SIZE / 2;
      const dist = Math.sqrt(cx * cx + cy * cy);
      const offset = y * rowSize + x * 4;
      if (dist < SIZE * 0.42) {
        pixelData[offset] = 252;
        pixelData[offset + 1] = 92;
        pixelData[offset + 2] = 124;
        pixelData[offset + 3] = 255;
      } else if (dist < SIZE * 0.48) {
        pixelData[offset] = 124;
        pixelData[offset + 1] = 92;
        pixelData[offset + 2] = 252;
        pixelData[offset + 3] = 255;
      } else {
        pixelData[offset] = 10;
        pixelData[offset + 1] = 10;
        pixelData[offset + 2] = 15;
        pixelData[offset + 3] = 0;
      }
    }
  }

  return pixelData;
}

function createIco() {
  const bmpData = createBitmap();
  const headerSize = 40;
  const imageSize = headerSize + bmpData.length;
  const dibHeader = Buffer.alloc(headerSize);
  dibHeader.writeUInt32LE(headerSize, 0);
  dibHeader.writeInt32LE(SIZE, 4);
  dibHeader.writeInt32LE(SIZE * 2, 8);
  dibHeader.writeUInt16LE(1, 12);
  dibHeader.writeUInt16LE(32, 14);
  dibHeader.writeUInt32LE(0, 16);
  dibHeader.writeUInt32LE(bmpData.length, 20);
  dibHeader.writeInt32LE(0, 24);
  dibHeader.writeInt32LE(0, 28);
  dibHeader.writeUInt32LE(0, 32);
  dibHeader.writeUInt32LE(0, 36);

  const imageData = Buffer.concat([dibHeader, bmpData]);
  const dirEntry = Buffer.alloc(16);
  dirEntry.writeUInt8(SIZE === 256 ? 0 : SIZE, 0);
  dirEntry.writeUInt8(SIZE === 256 ? 0 : SIZE, 1);
  dirEntry.writeUInt8(0, 2);
  dirEntry.writeUInt8(0, 3);
  dirEntry.writeUInt16LE(1, 4);
  dirEntry.writeUInt16LE(32, 6);
  dirEntry.writeUInt32LE(imageData.length, 8);
  dirEntry.writeUInt32LE(6 + 16, 12);

  const ico = Buffer.concat([Buffer.from([0, 0, 1, 0, 1, 0]), dirEntry, imageData]);
  fs.writeFileSync(iconPath, ico);
  console.log('Icon created at', iconPath);
}

createIco();
