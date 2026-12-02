import { ArrayBufferTarget, Muxer } from 'mp4-muxer';
import { ASPECT_RATIO_DIMENSIONS, ExportConfig, ExportProgress, MediaAsset, Project } from '../types/studio';
import { createMediaCache, renderProjectFrame } from './renderer';

function resolveExportDimensions(project: Project, config: ExportConfig): { width: number; height: number } {
  const base = ASPECT_RATIO_DIMENSIONS[project.aspectRatio];
  const scale = config.resolution === '720p' ? 720 / 1080 : 1;
  // H.264 requires even dimensions
  const width = Math.round((base.width * scale) / 2) * 2;
  const height = Math.round((base.height * scale) / 2) * 2;
  return { width, height };
}

async function preloadProjectMedia(project: Project, assetUrlLookup: Map<string, string>) {
  const cache = createMediaCache();
  const urls = new Set<string>();

  if (project.brandKit.logoUrl) urls.add(project.brandKit.logoUrl);
  for (const scene of project.scenes) {
    const u = (scene.visual.assetId ? assetUrlLookup.get(scene.visual.assetId) : undefined) || scene.visual.imageUrl;
    if (u && scene.visual.visualType !== 'user_video') urls.add(u);
  }

  await Promise.all(
    Array.from(urls).map(
      (url) =>
        new Promise<void>((resolve) => {
          const img = new Image();
          img.crossOrigin = 'anonymous';
          img.onload = () => {
            cache.images.set(url, img);
            resolve();
          };
          img.onerror = () => resolve();
          img.src = url;
        })
    )
  );

  return cache;
}

async function renderMixedAudioBuffer(
  project: Project,
  assets: MediaAsset[],
  totalDuration: number
): Promise<AudioBuffer | null> {
  try {
    const sampleRate = 48000;
    const totalSamples = Math.max(sampleRate, Math.ceil(totalDuration * sampleRate));
    const offline = new OfflineAudioContext(2, totalSamples, sampleRate);

    const voiceAsset = assets.find((a) => a.id === project.audio.voiceAssetId);
    const musicAsset = assets.find((a) => a.id === project.audio.musicAssetId);

    const decodeFromUrl = async (url: string): Promise<AudioBuffer | null> => {
      try {
        const resp = await fetch(url);
        const arr = await resp.arrayBuffer();
        return await offline.decodeAudioData(arr);
      } catch {
        return null;
      }
    };

    if (voiceAsset) {
      const buf = await decodeFromUrl(voiceAsset.url);
      if (buf) {
        const src = offline.createBufferSource();
        src.buffer = buf;
        const gain = offline.createGain();
        gain.gain.value = project.audio.voiceVolume;
        src.connect(gain);
        gain.connect(offline.destination);
        src.start(0);
      }
    }

    if (musicAsset && project.audio.musicEnabled && !project.audio.noMusicMode) {
      const buf = await decodeFromUrl(musicAsset.url);
      if (buf) {
        const src = offline.createBufferSource();
        src.buffer = buf;
        src.loop = true;
        const gain = offline.createGain();
        gain.gain.setValueAtTime(project.audio.musicVolume, 0);

        // Apply speech ducking curve per scene
        for (const scene of project.scenes) {
          const speaking = Boolean(scene.voiceText?.trim()) && scene.role !== 'pause';
          const level = speaking ? project.audio.musicVolume * (1 - project.audio.duckingAmount) : project.audio.musicVolume;
          gain.gain.setTargetAtTime(Math.max(0.02, level), scene.start, 0.12);
        }

        src.connect(gain);
        gain.connect(offline.destination);
        src.start(0);
      }
    }

    // Subtle synthesized typography SFX cues
    if (project.audio.sfxEnabled) {
      for (const scene of project.scenes) {
        if (scene.sfxCue && scene.sfxCue !== 'none') {
          const osc = offline.createOscillator();
          const gain = offline.createGain();
          const t = scene.start;
          osc.type = scene.sfxCue === 'pulse' ? 'sine' : 'triangle';
          osc.frequency.setValueAtTime(scene.sfxCue === 'chime' ? 660 : 180, t);
          osc.frequency.exponentialRampToValueAtTime(scene.sfxCue === 'chime' ? 880 : 90, t + 0.25);
          gain.gain.setValueAtTime(0.001, t);
          gain.gain.linearRampToValueAtTime(project.audio.sfxVolume * 0.14, t + 0.03);
          gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.28);
          osc.connect(gain);
          gain.connect(offline.destination);
          osc.start(t);
          osc.stop(t + 0.3);
        }
      }
    }

    return await offline.startRendering();
  } catch {
    return null;
  }
}

export async function exportProjectVideo(
  project: Project,
  assets: MediaAsset[],
  config: ExportConfig,
  onProgress: (progress: ExportProgress) => void
): Promise<ExportProgress> {
  const { width, height } = resolveExportDimensions(project, config);
  const fps = config.quality === 'draft' ? 24 : 30;
  const duration = Math.max(1, project.duration);
  const totalFrames = Math.ceil(duration * fps);

  const assetUrlLookup = new Map<string, string>(assets.map((a) => [a.id, a.url]));

  onProgress({ stage: 'Analyzing audio...', percent: 8, complete: false });
  const mixedAudio = await renderMixedAudioBuffer(project, assets, duration);

  onProgress({ stage: 'Creating scenes...', percent: 18, complete: false });
  const mediaCache = await preloadProjectMedia(project, assetUrlLookup);

  onProgress({ stage: 'Generating typography...', percent: 26, complete: false });
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Failed to initialize rendering canvas context.');
  }

  // Prefer deterministic WebCodecs + MP4 Muxer when supported
  const supportsWebCodecs =
    typeof VideoEncoder !== 'undefined' && typeof VideoFrame !== 'undefined';

  if (supportsWebCodecs) {
    try {
      const muxerTarget = new ArrayBufferTarget();
      let hasAudioTrack = false;

      if (mixedAudio && typeof AudioEncoder !== 'undefined' && typeof AudioData !== 'undefined') {
        try {
          const audioSupport = await AudioEncoder.isConfigSupported({
            codec: 'mp4a.40.2',
            numberOfChannels: 2,
            sampleRate: 48000,
            bitrate: 128000,
          });
          hasAudioTrack = Boolean(audioSupport.supported);
        } catch {
          hasAudioTrack = false;
        }
      }

      const muxer = new Muxer({
        target: muxerTarget,
        video: {
          codec: 'avc',
          width,
          height,
        },
        ...(hasAudioTrack
          ? {
              audio: {
                codec: 'aac',
                numberOfChannels: 2,
                sampleRate: 48000,
              },
            }
          : {}),
        fastStart: 'in-memory',
      });

      const videoEncoder = new VideoEncoder({
        output: (chunk, meta) => muxer.addVideoChunk(chunk, meta),
        error: (err) => {
          throw err;
        },
      });

      const videoBitrate = config.quality === 'draft' ? 2_500_000 : config.resolution === '1080p' ? 6_500_000 : 4_000_000;
      const codecCandidate = 'avc1.420028';
      const supportCheck = await VideoEncoder.isConfigSupported({
        codec: codecCandidate,
        width,
        height,
        bitrate: videoBitrate,
        framerate: fps,
      });

      if (!supportCheck.supported) {
        throw new Error('H.264 WebCodecs profile not supported; falling back to MediaRecorder.');
      }

      videoEncoder.configure({
        codec: codecCandidate,
        width,
        height,
        bitrate: videoBitrate,
        framerate: fps,
      });

      onProgress({ stage: 'Rendering animations...', percent: 35, complete: false });

      for (let f = 0; f < totalFrames; f++) {
        const t = f / fps;
        renderProjectFrame(ctx, width, height, project, t, mediaCache, assetUrlLookup, false);
        const timestampUs = Math.round((f / fps) * 1_000_000);
        const frame = new VideoFrame(canvas, { timestamp: timestampUs, duration: Math.round(1_000_000 / fps) });
        videoEncoder.encode(frame, { keyFrame: f % (fps * 2) === 0 });
        frame.close();

        if (f % 6 === 0) {
          const pct = 35 + Math.round((f / totalFrames) * 45);
          onProgress({ stage: 'Rendering animations...', percent: pct, complete: false });
          await new Promise((r) => setTimeout(r, 0));
        }
      }

      onProgress({ stage: 'Mixing audio...', percent: 84, complete: false });
      await videoEncoder.flush();
      videoEncoder.close();

      if (hasAudioTrack && mixedAudio) {
        const audioEncoder = new AudioEncoder({
          output: (chunk, meta) => muxer.addAudioChunk(chunk, meta),
          error: (err) => console.warn('AudioEncoder warning:', err),
        });
        audioEncoder.configure({
          codec: 'mp4a.40.2',
          numberOfChannels: 2,
          sampleRate: 48000,
          bitrate: 128000,
        });

        const ch0 = mixedAudio.getChannelData(0);
        const ch1 = mixedAudio.numberOfChannels > 1 ? mixedAudio.getChannelData(1) : ch0;
        const chunkFrames = 48000; // 1s chunks
        for (let offset = 0; offset < ch0.length; offset += chunkFrames) {
          const len = Math.min(chunkFrames, ch0.length - offset);
          const planar = new Float32Array(len * 2);
          planar.set(ch0.subarray(offset, offset + len), 0);
          planar.set(ch1.subarray(offset, offset + len), len);
          const audioData = new AudioData({
            format: 'f32-planar',
            sampleRate: 48000,
            numberOfFrames: len,
            numberOfChannels: 2,
            timestamp: Math.round((offset / 48000) * 1_000_000),
            data: planar,
          });
          audioEncoder.encode(audioData);
          audioData.close();
        }
        await audioEncoder.flush();
        audioEncoder.close();
      }

      onProgress({ stage: 'Exporting video...', percent: 95, complete: false });
      muxer.finalize();
      const { buffer } = muxerTarget;
      const blob = new Blob([buffer], { type: 'video/mp4' });
      const downloadUrl = URL.createObjectURL(blob);
      const safeName = project.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'motioncraft-video';
      const finalResult: ExportProgress = {
        stage: 'Export complete',
        percent: 100,
        complete: true,
        downloadUrl,
        fileName: `${safeName}-${config.resolution}.mp4`,
        fileSizeBytes: blob.size,
        mimeType: 'video/mp4',
      };
      onProgress(finalResult);
      return finalResult;
    } catch {
      // Fall through cleanly to MediaRecorder fallback
    }
  }

  // Fallback: Real-time MediaRecorder capture
  onProgress({ stage: 'Rendering animations...', percent: 40, complete: false });
  const stream = canvas.captureStream(fps);
  const preferredMime = MediaRecorder.isTypeSupported('video/mp4')
    ? 'video/mp4'
    : MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
      ? 'video/webm;codecs=vp9'
      : 'video/webm';

  const recorder = new MediaRecorder(stream, {
    mimeType: preferredMime,
    videoBitsPerSecond: config.quality === 'draft' ? 2_500_000 : 5_000_000,
  });

  const chunks: BlobPart[] = [];
  recorder.ondataavailable = (ev) => {
    if (ev.data.size > 0) chunks.push(ev.data);
  };

  const stopped = new Promise<void>((resolve) => {
    recorder.onstop = () => resolve();
  });

  recorder.start(250);
  const startPerf = performance.now();

  for (let f = 0; f < totalFrames; f++) {
    const targetSec = f / fps;
    renderProjectFrame(ctx, width, height, project, targetSec, mediaCache, assetUrlLookup, false);
    const pct = 40 + Math.round((f / totalFrames) * 52);
    if (f % 5 === 0) onProgress({ stage: 'Rendering animations...', percent: pct, complete: false });

    const elapsedMs = performance.now() - startPerf;
    const waitMs = Math.max(0, targetSec * 1000 - elapsedMs);
    await new Promise((r) => setTimeout(r, waitMs));
  }

  onProgress({ stage: 'Exporting video...', percent: 96, complete: false });
  recorder.stop();
  await stopped;

  const blob = new Blob(chunks, { type: preferredMime });
  const ext = preferredMime.includes('mp4') ? 'mp4' : 'webm';
  const downloadUrl = URL.createObjectURL(blob);
  const safeName = project.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'motioncraft-video';

  const finalResult: ExportProgress = {
    stage: 'Export complete',
    percent: 100,
    complete: true,
    downloadUrl,
    fileName: `${safeName}-${config.resolution}.${ext}`,
    fileSizeBytes: blob.size,
    mimeType: preferredMime,
  };
  onProgress(finalResult);
  return finalResult;
}
