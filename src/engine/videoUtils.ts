export interface ExtractedVideoInfo {
  duration: number;
  width: number;
  height: number;
  frames: string[];
}

export async function extractVideoFrames(file: File, sampleCount = 6): Promise<ExtractedVideoInfo> {
  const objectUrl = URL.createObjectURL(file);
  const video = document.createElement('video');
  video.muted = true;
  video.playsInline = true;
  video.preload = 'metadata';
  video.src = objectUrl;

  try {
    await new Promise<void>((resolve, reject) => {
      video.onloadedmetadata = () => resolve();
      video.onerror = () => reject(new Error('Unsupported video codec or corrupted video file.'));
    });

    const duration = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : 10;
    const width = video.videoWidth || 1080;
    const height = video.videoHeight || 1920;

    const canvas = document.createElement('canvas');
    const targetW = 360;
    const targetH = Math.max(180, Math.round((targetW * height) / Math.max(1, width)));
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D context is unavailable in this browser.');

    const frames: string[] = [];
    const count = Math.min(8, Math.max(2, sampleCount));

    for (let i = 0; i < count; i++) {
      const targetTime = Math.min(duration - 0.1, (duration / count) * (i + 0.35));
      video.currentTime = Math.max(0, targetTime);
      await new Promise<void>((resolve) => {
        const onSeeked = () => {
          video.removeEventListener('seeked', onSeeked);
          resolve();
        };
        video.addEventListener('seeked', onSeeked);
        setTimeout(resolve, 650);
      });
      ctx.drawImage(video, 0, 0, targetW, targetH);
      frames.push(canvas.toDataURL('image/jpeg', 0.72));
    }

    return { duration, width, height, frames };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export async function getAudioDuration(file: File | Blob): Promise<number> {
  const url = URL.createObjectURL(file);
  const audio = document.createElement('audio');
  audio.preload = 'metadata';
  audio.src = url;
  try {
    return await new Promise<number>((resolve) => {
      audio.onloadedmetadata = () => {
        resolve(Number.isFinite(audio.duration) ? audio.duration : 15);
      };
      audio.onerror = () => resolve(15);
    });
  } finally {
    URL.revokeObjectURL(url);
  }
}

export async function getImageDimensions(url: string): Promise<{ width: number; height: number }> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve({ width: img.naturalWidth, height: img.naturalHeight });
    img.onerror = () => resolve({ width: 1080, height: 1920 });
    img.src = url;
  });
}

export function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const res = String(reader.result || '');
      const idx = res.indexOf(',');
      resolve(idx >= 0 ? res.slice(idx + 1) : res);
    };
    reader.onerror = () => reject(new Error('Failed to read uploaded file.'));
    reader.readAsDataURL(file);
  });
}
