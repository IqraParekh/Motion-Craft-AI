import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Grid,
  Pause,
  Play,
  RotateCcw,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { ASPECT_RATIO_DIMENSIONS, MediaAsset, Project } from '../types/studio';
import { createMediaCache, renderProjectFrame } from '../engine/renderer';
import { formatTimecode } from '../utils/timelineUtils';

interface VideoPreviewProps {
  project: Project;
  assets: MediaAsset[];
  currentTime: number;
  isPlaying: boolean;
  selectedSceneId: string;
  isFullscreen: boolean;
  onCloseFullscreen: () => void;
  onTogglePlay: () => void;
  onRestart: () => void;
  onPrevScene: () => void;
  onNextScene: () => void;
  onToggleMuteAudio: () => void;
}

export const VideoPreview: React.FC<VideoPreviewProps> = ({
  project,
  assets,
  currentTime,
  isPlaying,
  selectedSceneId,
  isFullscreen,
  onCloseFullscreen,
  onTogglePlay,
  onRestart,
  onPrevScene,
  onNextScene,
  onToggleMuteAudio,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const mediaCacheRef = useRef(createMediaCache());
  const [showSafeGuides, setShowSafeGuides] = useState(false);

  const assetUrlLookup = useMemo(() => {
    return new Map(assets.map((a) => [a.id, a.url]));
  }, [assets]);

  const dims = ASPECT_RATIO_DIMENSIONS[project.aspectRatio];

  // Preview canvas internal resolution (crisp yet fast at 540px short edge)
  const renderDims = useMemo(() => {
    const scale = 540 / Math.min(dims.width, dims.height);
    return {
      width: Math.round(dims.width * scale),
      height: Math.round(dims.height * scale),
    };
  }, [dims]);

  // Preload scene images into cache so frames draw immediately
  useEffect(() => {
    const cache = mediaCacheRef.current;
    const urls: string[] = [];
    if (project.brandKit.logoUrl) urls.push(project.brandKit.logoUrl);
    project.scenes.forEach((s) => {
      const u = (s.visual.assetId ? assetUrlLookup.get(s.visual.assetId) : undefined) || s.visual.imageUrl;
      if (u) urls.push(u);
    });
    urls.forEach((url) => {
      if (!cache.images.has(url)) {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => {
          const canvas = canvasRef.current;
          const ctx = canvas?.getContext('2d');
          if (canvas && ctx) {
            renderProjectFrame(ctx, canvas.width, canvas.height, project, currentTime, cache, assetUrlLookup, showSafeGuides);
          }
        };
        img.src = url;
        cache.images.set(url, img);
      }
    });
  }, [project, assetUrlLookup, currentTime, showSafeGuides]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    renderProjectFrame(
      ctx,
      canvas.width,
      canvas.height,
      project,
      currentTime,
      mediaCacheRef.current,
      assetUrlLookup,
      showSafeGuides
    );
  }, [project, currentTime, assetUrlLookup, showSafeGuides, renderDims]);

  const activeSceneIndex = project.scenes.findIndex((s) => currentTime >= s.start && currentTime < s.end);
  const currentSceneIdx = activeSceneIndex >= 0 ? activeSceneIndex : project.scenes.findIndex((s) => s.id === selectedSceneId);
  const activeScene = project.scenes[Math.max(0, currentSceneIdx)];
  const isMuted = project.audio.voiceVolume === 0 && (!project.audio.musicEnabled || project.audio.noMusicMode);

  const stageContent = (
    <div className="flex-1 flex flex-col items-center justify-between bg-[#080A0E] p-4 min-h-0 min-w-0 relative">
      {/* Top Preview Metadata Strip */}
      <div className="w-full flex items-center justify-between text-xs text-slate-400 px-1 shrink-0">
        <div className="flex items-center gap-2 truncate">
          <span className="text-slate-200 font-medium">
            Scene {Math.max(1, currentSceneIdx + 1)} of {project.scenes.length}
          </span>
          <span aria-hidden="true">·</span>
          <span className="capitalize">{activeScene?.role || 'body'}</span>
          <span aria-hidden="true">·</span>
          <span className="truncate">{activeScene?.visual.visualType.replace('_', ' ')}</span>
          {project.direction.modestMode && (
            <>
              <span aria-hidden="true">·</span>
              <span className="text-amber-400/90">Modest Mode</span>
            </>
          )}
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <span className="font-mono-tabular text-slate-400">
            {project.aspectRatio} · {dims.label}
          </span>
          <button
            type="button"
            onClick={() => setShowSafeGuides((v) => !v)}
            title="Toggle safe-area guides"
            className={`p-1.5 rounded border transition-colors cursor-pointer ${
              showSafeGuides
                ? 'border-amber-500/60 bg-amber-500/15 text-amber-300'
                : 'border-white/10 text-slate-400 hover:text-white'
            }`}
          >
            <Grid className="w-3.5 h-3.5" />
          </button>
          {isFullscreen && (
            <button
              type="button"
              onClick={onCloseFullscreen}
              className="px-2.5 py-1 text-xs font-medium bg-white/10 hover:bg-white/20 text-white rounded cursor-pointer"
            >
              Exit Preview
            </button>
          )}
        </div>
      </div>

      {/* Canvas Container */}
      <div className="flex-1 w-full min-h-0 flex items-center justify-center py-3">
        <div
          className="relative shadow-2xl border border-white/10 rounded-md overflow-hidden bg-black flex items-center justify-center"
          style={{
            aspectRatio: `${dims.width} / ${dims.height}`,
            maxHeight: '100%',
            maxWidth: '100%',
            height: dims.height >= dims.width ? '100%' : 'auto',
            width: dims.width > dims.height ? '100%' : 'auto',
          }}
        >
          <canvas
            ref={canvasRef}
            width={renderDims.width}
            height={renderDims.height}
            onClick={onTogglePlay}
            className="w-full h-full object-contain cursor-pointer block"
          />
        </div>
      </div>

      {/* Transport Controls */}
      <div className="w-full max-w-lg flex items-center justify-between gap-4 bg-[#12151D] border border-white/10 rounded-lg px-4 py-2 shrink-0">
        <div className="font-mono-tabular text-xs text-slate-200 min-w-[115px]">
          <span className="text-amber-400 font-semibold">{formatTimecode(currentTime)}</span>
          <span className="text-slate-500"> / {formatTimecode(project.duration)}</span>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onRestart}
            title="Restart"
            aria-label="Restart"
            className="p-2 text-slate-300 hover:text-white hover:bg-white/5 rounded-md transition-colors cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onPrevScene}
            title="Previous Scene"
            aria-label="Previous Scene"
            className="p-2 text-slate-300 hover:text-white hover:bg-white/5 rounded-md transition-colors cursor-pointer"
          >
            <SkipBack className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onTogglePlay}
            title={isPlaying ? 'Pause' : 'Play'}
            aria-label={isPlaying ? 'Pause' : 'Play'}
            className="w-9 h-9 flex items-center justify-center bg-amber-500 hover:bg-amber-400 text-slate-950 rounded-full transition-colors cursor-pointer"
          >
            {isPlaying ? <Pause className="w-4 h-4 fill-current" /> : <Play className="w-4 h-4 fill-current ml-0.5" />}
          </button>
          <button
            type="button"
            onClick={onNextScene}
            title="Next Scene"
            aria-label="Next Scene"
            className="p-2 text-slate-300 hover:text-white hover:bg-white/5 rounded-md transition-colors cursor-pointer"
          >
            <SkipForward className="w-4 h-4" />
          </button>
        </div>

        <div className="flex items-center justify-end gap-2 min-w-[90px]">
          <button
            type="button"
            onClick={onToggleMuteAudio}
            title="Toggle Audio"
            aria-label="Toggle Audio"
            className="p-1.5 text-slate-300 hover:text-white rounded transition-colors cursor-pointer"
          >
            {isMuted ? <VolumeX className="w-4 h-4 text-rose-400" /> : <Volume2 className="w-4 h-4" />}
          </button>
          <span className="text-[11px] text-slate-400">{project.platformPreset}</span>
        </div>
      </div>
    </div>
  );

  if (isFullscreen) {
    return (
      <div className="fixed inset-0 z-50 bg-black/95 flex flex-col">
        {stageContent}
      </div>
    );
  }

  return stageContent;
};
