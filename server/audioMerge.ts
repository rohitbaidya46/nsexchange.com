/**
 * Wraps raw L16 mono PCM bytes with a standard 44-byte RIFF WAV header.
 */
export function wrapPcmAsWav(
  pcmData: Buffer,
  sampleRate = 24000,
  numChannels = 1,
  bitsPerSample = 16
): Buffer {
  const byteRate = (sampleRate * numChannels * bitsPerSample) / 8;
  const blockAlign = (numChannels * bitsPerSample) / 8;
  const dataSize = pcmData.length;
  const header = Buffer.alloc(44);

  header.write('RIFF', 0);
  header.writeUInt32LE(36 + dataSize, 4);
  header.write('WAVE', 8);
  header.write('fmt ', 12);
  header.writeUInt32LE(16, 16); // PCM subchunk1 size
  header.writeUInt16LE(1, 20); // AudioFormat 1 = PCM
  header.writeUInt16LE(numChannels, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(byteRate, 28);
  header.writeUInt16LE(blockAlign, 32);
  header.writeUInt16LE(bitsPerSample, 34);
  header.write('data', 36);
  header.writeUInt32LE(dataSize, 40);

  return Buffer.concat([header, pcmData]);
}

function findDataChunkOffset(wav: Buffer): { dataOffset: number; dataSize: number } {
  if (wav.length < 44 || wav.toString('ascii', 0, 4) !== 'RIFF') {
    return { dataOffset: 0, dataSize: wav.length };
  }
  let offset = 12;
  while (offset + 8 <= wav.length) {
    const chunkId = wav.toString('ascii', offset, offset + 4);
    const chunkSize = wav.readUInt32LE(offset + 4);
    if (chunkId === 'data') {
      return {
        dataOffset: offset + 8,
        dataSize: Math.min(chunkSize, wav.length - (offset + 8)),
      };
    }
    offset += 8 + chunkSize + (chunkSize % 2);
  }
  return { dataOffset: 44, dataSize: Math.max(0, wav.length - 44) };
}

/**
 * Merges multiple WAV audio buffers into a single valid WAV buffer.
 */
export function mergeWavBuffers(buffers: Buffer[]): Buffer {
  if (buffers.length === 0) return Buffer.alloc(0);
  if (buffers.length === 1) return buffers[0];

  const first = buffers[0];
  const sampleRate = first.length >= 28 ? first.readUInt32LE(24) : 24000;
  const numChannels = first.length >= 24 ? first.readUInt16LE(22) : 1;
  const bitsPerSample = first.length >= 36 ? first.readUInt16LE(34) : 16;

  const pcmParts = buffers.map((buf) => {
    const { dataOffset, dataSize } = findDataChunkOffset(buf);
    return buf.subarray(dataOffset, dataOffset + dataSize);
  });

  return wrapPcmAsWav(Buffer.concat(pcmParts), sampleRate, numChannels, bitsPerSample);
}

function stripMp3MetadataTags(buf: Buffer): Buffer {
  let start = 0;
  let end = buf.length;

  // Strip ID3v2 header if present
  if (buf.length >= 10 && buf.toString('ascii', 0, 3) === 'ID3') {
    const size =
      ((buf[6] & 0x7f) << 21) |
      ((buf[7] & 0x7f) << 14) |
      ((buf[8] & 0x7f) << 7) |
      (buf[9] & 0x7f);
    start = Math.min(buf.length, 10 + size);
  }

  // Strip trailing ID3v1 tag (128 bytes starting with "TAG")
  if (end - start >= 128 && buf.toString('ascii', end - 128, end - 125) === 'TAG') {
    end -= 128;
  }

  return buf.subarray(start, end);
}

/**
 * Merges multiple MP3 buffers by preserving the first header/frames and stripping
 * duplicate ID3 tags on subsequent chunks.
 */
export function mergeMp3Buffers(buffers: Buffer[]): Buffer {
  if (buffers.length === 0) return Buffer.alloc(0);
  if (buffers.length === 1) return buffers[0];

  const cleaned = buffers.map((buf, idx) =>
    idx === 0 ? buf : stripMp3MetadataTags(buf)
  );
  return Buffer.concat(cleaned);
}
