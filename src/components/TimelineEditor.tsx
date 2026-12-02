import React, { useRef, useState } from 'react';
import {
  Copy,
  Film,
  Music,
  Plus,
  Scissors,
  Sparkles,
  Subtitles,
  Trash2,
  Type as TypeIcon,
  Wand2,
} from 'lucide-react';
import { Project, Scene } from '../types/studio';
import { formatTimecode } from '../utils/timelineUtils';

interface TimelineEditorProps {
  project: Project;
  currentTime: number;
  selectedSceneId: string;
  onSeek: (time: number) => void;
  onSelectScene: (id: string) => void;
  onSplitScene: (id: string) => void;
  onDuplicateScene: (id: string) => void;
  onDeleteScene: (id: string) => void;
  onAddScene: () => void;
  onResizeScene: (id: string, newDuration: number) => void;
  onReorderScenes: (sourceId: string, targetId: string) => void;
}

export const TimelineEditor: React.FC<TimelineEditorProps> = ({
  project,
  currentTime,
  selectedSceneId,
  onSeek,
  onSelectScene,
  onSplitScene,
  onDuplicateScene,
  onDeleteScene,
  onAddScene,
  onResizeScene,
  onReorderScenes,
}) => {
  const [zoomPxPerSec, setZoomPxPerSec] = useState(52);
  const [dragSourceId, setDragSourceId] = useState<string | null>(null);
  const trackAreaRef = useRef<HTMLDivElement | null>(null);

  const totalWidth = Math.max(760, Math.ceil((project.duration + 2) * zoomPxPerSec));

  const handleRulerSeek = (clientX: number) => {
    const el = trackAreaRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const offsetX = clientX - rect.left + el.scrollLeft;
    const sec = Math.max(0, Math.min(project.duration, offsetX / zoomPxPerSec));
    onSeek(Number(sec.toFixed(2)));
  };

  const startResize = (e: React.MouseEvent, scene: Scene) => {
    e.stopPropagation();
    const startX = e.clientX;
    const initialDur = scene.end - scene.start;

    const onMove = (ev: MouseEvent) => {
      const dx = ev.clientX - startX;
      const deltaSec = dx / zoomPxPerSec;
      const nextDur = Math.max(0.8, Math.min(20, Number((initialDur + deltaSec).toFixed(2))));
      onResizeScene(scene.id, nextDur);
    };

    const onUp = () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };

    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  const tickStep = zoomPxPerSec >= 70 ? 1 : 2;
  const ticks: number[] = [];
  for (let s = 0; s <= Math.ceil(project.duration + 1); s += tickStep) {
    ticks.push(s);
  }

  return (
    <section className="h-[248px] shrink-0 border-t border-white/10 bg-[#0E1117] flex flex-col select-none">
      {/* Timeline Toolbar */}
      <div className="h-9 px-3 border-b border-white/10 bg-[#12151E] flex items-center justify-between gap-4 shrink-0">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => onSplitScene(selectedSceneId)}
            className="flex items-center gap-1 px-2 py-1 text-xs text-slate-300 hover:text-white hover:bg-white/5 rounded transition-colors cursor-pointer"
          >
            <Scissors className="w-3.5 h-3.5" />
            Split
          </button>
          <button
            type="button"
            onClick={() => onDuplicateScene(selectedSceneId)}
            className="flex items-center gap-1 px-2 py-1 text-xs text-slate-300 hover:text-white hover:bg-white/5 rounded transition-colors cursor-pointer"
          >
            <Copy className="w-3.5 h-3.5" />
            Duplicate
          </button>
          <button
            type="button"
            onClick={() => onDeleteScene(selectedSceneId)}
            disabled={project.scenes.length <= 1}
            className="flex items-center gap-1 px-2 py-1 text-xs text-slate-300 hover:text-rose-400 disabled:text-slate-600 hover:bg-white/5 rounded transition-colors cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Delete
          </button>
          <div className="w-px h-4 bg-white/10 mx-1" />
          <button
            type="button"
            onClick={onAddScene}
            className="flex items-center gap-1 px-2 py-1 text-xs font-medium text-amber-400 hover:bg-amber-500/10 rounded transition-colors cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Scene
          </button>
        </div>

        <div className="flex items-center gap-4 text-xs text-slate-400">
          <span className="hidden sm:inline">Drag blocks to reorder · Drag right edge to resize</span>
          <div className="flex items-center gap-2">
            <span>Zoom</span>
            <input
              type="range"
              min={28}
              max={110}
              value={zoomPxPerSec}
              onChange={(e) => setZoomPxPerSec(Number(e.target.value))}
              className="studio-slider w-24"
            />
          </div>
        </div>
      </div>

      {/* Track Labels + Scrollable Tracks */}
      <div className="flex-1 flex min-h-0 overflow-hidden">
        {/* Left Track Headers */}
        <div className="w-28 shrink-0 border-r border-white/10 bg-[#10131A] flex flex-col text-[11px] font-medium text-slate-400">
          <div className="h-6 border-b border-white/10 px-2.5 flex items-center font-mono-tabular text-slate-300">
            {formatTimecode(currentTime)}
          </div>
          <div className="h-8 border-b border-white/5 px-2.5 flex items-center gap-1.5">
            <Film className="w-3 h-3 text-sky-400" /> VIDEO
          </div>
          <div className="h-10 border-b border-white/5 px-2.5 flex items-center gap-1.5">
            <TypeIcon className="w-3 h-3 text-amber-400" /> TEXT
          </div>
          <div className="h-7 border-b border-white/5 px-2.5 flex items-center gap-1.5">
            <Subtitles className="w-3 h-3 text-emerald-400" /> CAPTIONS
          </div>
          <div className="h-6 border-b border-white/5 px-2.5 flex items-center gap-1.5">
            <Sparkles className="w-3 h-3 text-violet-400" /> EFFECTS
          </div>
          <div className="h-6 border-b border-white/5 px-2.5 flex items-center gap-1.5">
            <Wand2 className="w-3 h-3 text-slate-400" /> TRANS
          </div>
          <div className="h-8 px-2.5 flex items-center gap-1.5">
            <Music className="w-3 h-3 text-teal-400" /> AUDIO
          </div>
        </div>

        {/* Scrollable Multi-Track Canvas */}
        <div ref={trackAreaRef} className="flex-1 overflow-x-auto overflow-y-hidden relative bg-[#0B0D12]">
          <div className="relative h-full" style={{ width: totalWidth }}>
            {/* Time Ruler */}
            <div
              onMouseDown={(e) => handleRulerSeek(e.clientX)}
              className="h-6 border-b border-white/10 bg-[#12161F] relative cursor-pointer"
            >
              {ticks.map((sec) => (
                <div
                  key={sec}
                  className="absolute top-0 bottom-0 border-l border-white/15 pl-1 text-[10px] font-mono-tabular text-slate-400 flex items-center"
                  style={{ left: sec * zoomPxPerSec }}
                >
                  {sec}s
                </div>
              ))}
            </div>

            {/* Track 1: VIDEO */}
            <div className="h-8 border-b border-white/5 relative">
              {project.scenes.map((scene) => {
                const left = scene.start * zoomPxPerSec;
                const width = Math.max(24, (scene.end - scene.start) * zoomPxPerSec - 2);
                const isSelected = scene.id === selectedSceneId;
                return (
                  <button
                    key={scene.id}
                    type="button"
                    onClick={() => {
                      onSelectScene(scene.id);
                      onSeek(scene.start);
                    }}
                    style={{ left, width }}
                    className={`absolute top-1 bottom-1 rounded text-left px-2 text-[11px] truncate border transition-colors cursor-pointer ${
                      scene.visual.visualType === 'typography'
                        ? 'bg-slate-800/70 text-slate-300 border-white/10'
                        : 'bg-sky-950/70 text-sky-200 border-sky-500/30'
                    } ${isSelected ? 'ring-1 ring-amber-400' : ''}`}
                  >
                    {scene.visual.visualType === 'typography'
                      ? 'Typography BG'
                      : scene.visual.visualType.replace('_', ' ')}
                  </button>
                );
              })}
            </div>

            {/* Track 2: TEXT (Primary Interactive Scene Blocks) */}
            <div className="h-10 border-b border-white/5 relative">
              {project.scenes.map((scene, idx) => {
                const left = scene.start * zoomPxPerSec;
                const width = Math.max(30, (scene.end - scene.start) * zoomPxPerSec - 2);
                const isSelected = scene.id === selectedSceneId;
                return (
                  <div
                    key={scene.id}
                    draggable
                    onDragStart={() => setDragSourceId(scene.id)}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={() => {
                      if (dragSourceId) onReorderScenes(dragSourceId, scene.id);
                      setDragSourceId(null);
                    }}
                    onClick={() => {
                      onSelectScene(scene.id);
                      onSeek(scene.start);
                    }}
                    style={{ left, width }}
                    className={`absolute top-1 bottom-1 rounded px-2 flex items-center justify-between gap-1 cursor-pointer border transition-colors ${
                      isSelected
                        ? 'bg-amber-500/20 border-amber-400 text-amber-100'
                        : 'bg-[#191E2A] border-white/10 text-slate-200 hover:border-white/25'
                    }`}
                  >
                    <div className="min-w-0 flex items-center gap-1.5">
                      <span className="font-mono-tabular text-[10px] text-amber-400 shrink-0">
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                      <span className="text-xs truncate">{scene.text || 'Empty scene'}</span>
                    </div>
                    {/* Resize handle */}
                    <div
                      onMouseDown={(e) => startResize(e, scene)}
                      title="Drag to adjust duration"
                      className="w-1.5 h-5 rounded-sm bg-white/20 hover:bg-amber-400 cursor-ew-resize shrink-0"
                    />
                  </div>
                );
              })}
            </div>

            {/* Track 3: CAPTIONS */}
            <div className="h-7 border-b border-white/5 relative">
              {project.captions.enabled &&
                project.scenes.map((scene) => {
                  if (!scene.voiceText?.trim() && !scene.text?.trim()) return null;
                  const left = scene.start * zoomPxPerSec;
                  const width = Math.max(24, (scene.end - scene.start) * zoomPxPerSec - 2);
                  return (
                    <div
                      key={scene.id}
                      onClick={() => {
                        onSelectScene(scene.id);
                        onSeek(scene.start);
                      }}
                      style={{ left, width }}
                      className="absolute top-1 bottom-1 rounded bg-emerald-950/60 border border-emerald-500/25 px-2 flex items-center text-[10px] text-emerald-200 truncate cursor-pointer"
                    >
                      {project.captions.preset}: {scene.voiceText || scene.text}
                    </div>
                  );
                })}
            </div>

            {/* Track 4: EFFECTS */}
            <div className="h-6 border-b border-white/5 relative">
              {project.scenes.map((scene) => {
                const left = scene.start * zoomPxPerSec;
                const width = Math.max(24, (scene.end - scene.start) * zoomPxPerSec - 2);
                return (
                  <div
                    key={scene.id}
                    style={{ left, width }}
                    className="absolute top-1 bottom-1 rounded bg-violet-950/50 border border-violet-500/20 px-1.5 flex items-center text-[10px] text-violet-200 truncate"
                  >
                    {scene.animation.animationIn.replace(/_/g, ' ')}
                  </div>
                );
              })}
            </div>

            {/* Track 5: TRANSITIONS */}
            <div className="h-6 border-b border-white/5 relative">
              {project.scenes.map((scene, idx) => {
                if (idx === 0 || scene.transition.type === 'none') return null;
                const left = Math.max(0, scene.start * zoomPxPerSec - 18);
                return (
                  <div
                    key={scene.id}
                    style={{ left, width: 36 }}
                    title={`Transition: ${scene.transition.type}`}
                    className="absolute top-1 bottom-1 rounded bg-slate-800 border border-white/15 flex items-center justify-center text-[9px] text-slate-300 truncate px-1"
                  >
                    {scene.transition.type.slice(0, 5)}
                  </div>
                );
              })}
            </div>

            {/* Track 6: AUDIO */}
            <div className="h-8 relative flex items-center">
              {project.scenes.map((scene) => {
                const left = scene.start * zoomPxPerSec;
                const width = Math.max(24, (scene.end - scene.start) * zoomPxPerSec - 2);
                const hasVoice = Boolean(scene.voiceText?.trim());
                return (
                  <div
                    key={scene.id}
                    style={{ left, width }}
                    className={`absolute top-1 bottom-1 rounded px-1.5 flex items-center gap-0.5 overflow-hidden border ${
                      hasVoice
                        ? 'bg-teal-950/60 border-teal-500/30'
                        : 'bg-slate-900/60 border-white/10'
                    }`}
                  >
                    {/* Subtle audio cadence bars */}
                    {Array.from({ length: Math.max(3, Math.floor(width / 7)) }).map((_, i) => {
                      const h = hasVoice ? 25 + ((i * 37 + scene.text.length * 13) % 65) : 14;
                      return (
                        <div
                          key={i}
                          className={`w-[3px] rounded-full shrink-0 ${hasVoice ? 'bg-teal-400/75' : 'bg-slate-600/40'}`}
                          style={{ height: `${h}%` }}
                        />
                      );
                    })}
                  </div>
                );
              })}
            </div>

            {/* Playhead Needle */}
            <div
              className="absolute top-0 bottom-0 w-px bg-amber-400 pointer-events-none z-20"
              style={{ left: currentTime * zoomPxPerSec }}
            >
              <div className="w-2.5 h-2.5 bg-amber-400 rotate-45 -translate-x-[4.5px] -translate-y-0.5" />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
