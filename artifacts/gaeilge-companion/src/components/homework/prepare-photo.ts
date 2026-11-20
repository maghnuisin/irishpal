/** Optionally compress an already accepted photo; never upload or change the original. */
const MAX_EDGE = 2400;

export async function preparePhoto(file: File, signal?: AbortSignal): Promise<Blob> {
  signal?.throwIfAborted();
  // Small compressed photos already upload quickly; avoid needless recompression.
  if (file.size <= 450_000) return file;
  let url: string | undefined;
  try {
    url = URL.createObjectURL(file);
    const image = new Image();
    image.src = url;
    await image.decode();
    signal?.throwIfAborted();
    const { naturalWidth: width, naturalHeight: height } = image;
    if (width <= 0 || height <= 0) return file;
    const scale = Math.min(1, MAX_EDGE / Math.max(width, height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(width * scale));
    canvas.height = Math.max(1, Math.round(height * scale));
    const ctx = canvas.getContext('2d');
    if (!ctx) return file;
    // White background preserves transparent worksheet scans when converting to JPEG.
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
    const compressed = await new Promise<Blob | null>(resolve => {
      canvas.toBlob(resolve, 'image/jpeg', 0.88);
    });
    signal?.throwIfAborted();
    // Never replace the source with an empty, unexpected or larger upload.
    return compressed?.type === 'image/jpeg' && compressed.size > 0 && compressed.size < file.size
      ? compressed : file;
  } catch {
    signal?.throwIfAborted();
    // Local decoding/encoding can fail even when FileReader can read the source.
    // Compression is a speed improvement, not a requirement for a supported photo.
    return file;
  } finally {
    if (url) URL.revokeObjectURL(url);
  }
}
