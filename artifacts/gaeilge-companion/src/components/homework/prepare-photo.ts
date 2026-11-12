/** Prepare large gallery photos locally; never upload or change the original file. */
const MAX_EDGE = 2400;

export async function preparePhoto(file: File, signal?: AbortSignal): Promise<Blob> {
  signal?.throwIfAborted();
  // Small compressed photos already upload quickly; avoid needless recompression.
  if (file.size <= 450_000) return file;
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    signal?.throwIfAborted();
    const scale = Math.min(1, MAX_EDGE / Math.max(image.naturalWidth, image.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Photo preparation is unavailable.');
    // White background preserves transparent worksheet scans when converting to JPEG.
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
    const compressed = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error('Photo preparation failed.')), 'image/jpeg', 0.88);
    });
    signal?.throwIfAborted();
    // Never replace the source with a larger upload.
    return compressed.size < file.size ? compressed : file;
  } finally {
    URL.revokeObjectURL(url);
  }
}
