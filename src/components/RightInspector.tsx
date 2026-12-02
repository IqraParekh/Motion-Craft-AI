import React, { useState } from 'react';
import { RefreshCw, Volume2, Wand2 } from 'lucide-react';
import {
  AnimationScope,
  CameraMovement,
  EmphasisAnimationType,
  KineticAnimationType,
  MediaAsset,
  PatternOverlay,
  Scene,
  SfxCue,
  STUDIO_FONTS,
  TransitionType,
  VisualType,
} from '../types/studio';

interface RightInspectorProps {
  scene: Scene | undefined;
  sceneIndex: number;
  assets: MediaAsset[];
  isRegenerating: boolean;
  onUpdateScene: (sceneId: string, updater: (prev: Scene) => Scene) => void;
  onResizeScene: (sceneId: string, newDuration: number) => void;
  onRegenerateScene: (
    sceneId: string,
    mode:
      | 'visual'
      | 'typography'
      | 'cinematic'
      | 'minimal'
      | 'emotional'
      | 'dynamic'
      | 'typography_only'
  ) => Promise<void>;
  onTestSfx: (cue: SfxCue) => void;
}

type InspectorTab = 'scene' | 'type' | 'motion' | 'visual' | 'audio';

const ANIMATIONS_IN: KineticAnimationType[] = [
  'fade_in',
  'slide_left',
  'slide_right',
  'slide_up',
  'slide_down',
  'scale_in',
  'pop',
  'typewriter',
  'word_by_word',
  'letter_by_letter',
  'character_stagger',
  'mask_reveal',
  'blur_to_sharp',
  'tracking_expansion',
  'tracking_contraction',
  'bounce',
  'elastic',
  'highlight_sweep',
  'underline_animation',
  'text_splitting',
  'text_morphing',
  'emphasis',
];

const ANIMATIONS_OUT: KineticAnimationType[] = ['fade_out', 'scale_out', 'slide_up', 'slide_left'];

const EMPHASIS_ANIMS: EmphasisAnimationType[] = [
  'none',
  'scale_pop',
  'glow_pulse',
  'highlight_sweep',
  'underline_draw',
  'color_shift',
];

const TRANSITIONS: TransitionType[] = [
  'none',
  'crossfade',
  'slide_left',
  'slide_up',
  'zoom_blur',
  'wipe',
  'film_flash',
];

const REGEN_OPTIONS: Array<{
  mode: 'visual' | 'typography' | 'cinematic' | 'minimal' | 'emotional' | 'dynamic' | 'typography_only';
  label: string;
}> = [
  { mode: 'visual', label: 'Regenerate Visual' },
  { mode: 'typography', label: 'Regenerate Typography' },
  { mode: 'cinematic', label: 'Make More Cinematic' },
  { mode: 'minimal', label: 'Make More Minimal' },
  { mode: 'emotional', label: 'Make More Emotional' },
  { mode: 'dynamic', label: 'Make More Dynamic' },
  { mode: 'typography_only', label: 'Typography Only' },
];

export const RightInspector: React.FC<RightInspectorProps> = ({
  scene,
  sceneIndex,
  assets,
  isRegenerating,
  onUpdateScene,
  onResizeScene,
  onRegenerateScene,
  onTestSfx,
}) => {
  const [tab, setTab] = useState<InspectorTab>('scene');
  const [showRegenMenu, setShowRegenMenu] = useState(false);

  if (!scene) {
    return (
      <aside className="w-[316px] shrink-0 border-l border-white/10 bg-[#0F1219] p-6 text-xs text-slate-400">
        Select a scene on the timeline to edit its properties.
      </aside>
    );
  }

  const duration = Number((scene.end - scene.start).toFixed(2));
  const visualAssets = assets.filter(
    (a) => a.category === 'image' || a.category === 'video' || a.category === 'bg_video'
  );

  return (
    <aside className="w-[316px] shrink-0 border-l border-white/10 bg-[#0F1219] flex flex-col h-full min-h-0">
      {/* Header + Regenerate Scene Menu */}
      <div className="h-11 px-3.5 border-b border-white/10 flex items-center justify-between gap-2 shrink-0 relative">
        <div className="min-w-0">
          <div className="text-xs font-semibold text-white truncate">
            Scene {String(sceneIndex + 1).padStart(2, '0')} · {scene.role}
          </div>
          <div className="text-[10px] font-mono-tabular text-slate-400">
            {scene.start.toFixed(1)}s – {scene.end.toFixed(1)}s ({duration.toFixed(1)}s)
          </div>
        </div>

        <div className="relative shrink-0">
          <button
            type="button"
            disabled={isRegenerating}
            onClick={() => setShowRegenMenu((v) => !v)}
            className="flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-medium bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border border-amber-500/30 rounded transition-colors cursor-pointer"
          >
            {isRegenerating ? (
              <RefreshCw className="w-3 h-3 animate-spin" />
            ) : (
              <Wand2 className="w-3 h-3" />
            )}
            Regenerate Scene
          </button>

          {showRegenMenu && (
            <div className="absolute right-0 top-full mt-1 w-48 bg-[#171B24] border border-white/10 rounded-md shadow-xl py-1 z-40">
              {REGEN_OPTIONS.map((opt) => (
                <button
                  key={opt.mode}
                  type="button"
                  onClick={() => {
                    setShowRegenMenu(false);
                    void onRegenerateScene(scene.id, opt.mode);
                  }}
                  className="w-full text-left px-3 py-1.5 text-xs text-slate-200 hover:bg-amber-500/15 hover:text-amber-300 transition-colors cursor-pointer"
                >
                  {opt.label}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Inspector Tabs */}
      <div className="grid grid-cols-5 border-b border-white/10 bg-[#0B0D12] shrink-0">
        {(
          [
            ['scene', 'Scene'],
            ['type', 'Type'],
            ['motion', 'Motion'],
            ['visual', 'Visual'],
            ['audio', 'Audio'],
          ] as Array<[InspectorTab, string]>
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`py-2 text-[11px] font-medium border-b-2 transition-colors cursor-pointer ${
              tab === id
                ? 'border-amber-400 text-amber-300 bg-white/5'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Inspector Controls */}
      <div className="flex-1 overflow-y-auto p-3.5 space-y-4">
        {tab === 'scene' && (
          <>
            <div>
              <div className="flex justify-between text-[11px] text-slate-400 mb-1">
                <span>Scene Duration (seconds)</span>
                <span className="font-mono-tabular text-slate-200">{duration.toFixed(1)}s</span>
              </div>
              <input
                type="range"
                min={0.8}
                max={15}
                step={0.2}
                value={duration}
                onChange={(e) => onResizeScene(scene.id, Number(e.target.value))}
                className="studio-slider w-full"
              />
            </div>

            <div>
              <label className="block text-[11px] text-slate-400 mb-1">On-Screen Kinetic Text</label>
              <textarea
                rows={3}
                value={scene.text}
                onChange={(e) =>
                  onUpdateScene(scene.id, (s) => ({ ...s, text: e.target.value }))
                }
                className="w-full bg-[#151922] border border-white/10 rounded p-2 text-xs text-slate-100 outline-none focus:border-amber-500/60"
              />
            </div>

            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Voice-Over Line (Sync & Captions)</label>
              <textarea
                rows={2}
                value={scene.voiceText}
                onChange={(e) =>
                  onUpdateScene(scene.id, (s) => ({ ...s, voiceText: e.target.value }))
                }
                className="w-full bg-[#151922] border border-white/10 rounded p-2 text-xs text-slate-100 outline-none focus:border-amber-500/60"
              />
            </div>

            <div>
              <label className="block text-[11px] text-slate-400 mb-1">
                Emphasis Words (comma-separated)
              </label>
              <input
                type="text"
                value={scene.emphasisWords.join(', ')}
                onChange={(e) =>
                  onUpdateScene(scene.id, (s) => ({
                    ...s,
                    emphasisWords: e.target.value
                      .split(',')
                      .map((w) => w.trim())
                      .filter(Boolean),
                  }))
                }
                className="w-full bg-[#151922] border border-white/10 rounded px-2.5 py-1.5 text-xs text-slate-100 outline-none focus:border-amber-500/60"
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Position</label>
                <select
                  value={scene.typography.position}
                  onChange={(e) =>
                    onUpdateScene(scene.id, (s) => ({
                      ...s,
                      typography: {
                        ...s.typography,
                        position: e.target.value as 'top' | 'center' | 'bottom',
                      },
                    }))
                  }
                  className="w-full bg-[#151922] border border-white/10 rounded px-2 py-1.5 text-xs text-slate-200 outline-none"
                >
                  <option value="top">Top</option>
                  <option value="center">Center</option>
                  <option value="bottom">Bottom</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Alignment</label>
                <select
                  value={scene.typography.alignment}
                  onChange={(e) =>
                    onUpdateScene(scene.id, (s) => ({
                      ...s,
                      typography: {
                        ...s.typography,
                        alignment: e.target.value as 'left' | 'center' | 'right',
                      },
                    }))
                  }
                  className="w-full bg-[#151922] border border-white/10 rounded px-2 py-1.5 text-xs text-slate-200 outline-none"
                >
                  <option value="left">Left</option>
                  <option value="center">Center</option>
                  <option value="right">Right</option>
                </select>
              </div>
            </div>
          </>
        )}

        {tab === 'type' && (
          <>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Font Family</label>
              <select
                value={scene.typography.fontFamily}
                onChange={(e) =>
                  onUpdateScene(scene.id, (s) => ({
                    ...s,
                    typography: { ...s.typography, fontFamily: e.target.value },
                  }))
                }
                className="w-full bg-[#151922] border border-white/10 rounded px-2.5 py-1.5 text-xs text-slate-200 outline-none"
              >
                {STUDIO_FONTS.map((f) => (
                  <option key={f} value={f}>
                    {f}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <div className="flex justify-between text-[11px] text-slate-400 mb-1">
                  <span>Font Size</span>
                  <span className="font-mono-tabular">{scene.typography.fontSize}px</span>
                </div>
                <input
                  type="range"
                  min={28}
                  max={120}
                  value={scene.typography.fontSize}
                  onChange={(e) =>
                    onUpdateScene(scene.id, (s) => ({
                      ...s,
                      typography: { ...s.typography, fontSize: Number(e.target.value) },
                    }))
                  }
                  className="studio-slider w-full"
                />
              </div>

              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Weight</label>
                <select
                  value={scene.typography.fontWeight}
                  onChange={(e) =>
                    onUpdateScene(scene.id, (s) => ({
                      ...s,
                      typography: { ...s.typography, fontWeight: Number(e.target.value) },
                    }))
                  }
                  className="w-full bg-[#151922] border border-white/10 rounded px-2 py-1 text-xs text-slate-200 outline-none"
                >
                  <option value={400}>Regular 400</option>
                  <option value={500}>Medium 500</option>
                  <option value={600}>SemiBold 600</option>
                  <option value={700}>Bold 700</option>
                  <option value={800}>ExtraBold 800</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Text Color</label>
                <div className="flex items-center gap-1.5 bg-[#151922] border border-white/10 rounded px-2 py-1">
                  <input
                    type="color"
                    value={scene.typography.textColor}
                    onChange={(e) =>
                      onUpdateScene(scene.id, (s) => ({
                        ...s,
                        typography: { ...s.typography, textColor: e.target.value },
                      }))
                    }
                    className="w-5 h-5 bg-transparent border-0 cursor-pointer"
                  />
                  <span className="font-mono-tabular text-[11px] text-slate-300">
                    {scene.typography.textColor}
                  </span>
                </div>
              </div>
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Highlight Color</label>
                <div className="flex items-center gap-1.5 bg-[#151922] border border-white/10 rounded px-2 py-1">
                  <input
                    type="color"
                    value={scene.typography.highlightColor}
                    onChange={(e) =>
                      onUpdateScene(scene.id, (s) => ({
                        ...s,
                        typography: {
                          ...s.typography,
                          highlightColor: e.target.value,
                          highlightBgColor: `${e.target.value}29`,
                        },
                      }))
                    }
                    className="w-5 h-5 bg-transparent border-0 cursor-pointer"
                  />
                  <span className="font-mono-tabular text-[11px] text-slate-300">
                    {scene.typography.highlightColor}
                  </span>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <div className="flex justify-between text-[11px] text-slate-400 mb-1">
                  <span>Tracking</span>
                  <span className="font-mono-tabular">{scene.typography.tracking}</span>
                </div>
                <input
                  type="range"
                  min={-3}
                  max={10}
                  step={0.5}
                  value={scene.typography.tracking}
                  onChange={(e) =>
                    onUpdateScene(scene.id, (s) => ({
                      ...s,
                      typography: { ...s.typography, tracking: Number(e.target.value) },
                    }))
                  }
                  className="studio-slider w-full"
                />
              </div>
              <div>
                <div className="flex justify-between text-[11px] text-slate-400 mb-1">
                  <span>Line Height</span>
                  <span className="font-mono-tabular">{scene.typography.lineHeight.toFixed(2)}</span>
                </div>
                <input
                  type="range"
                  min={1.0}
                  max={1.8}
                  step={0.04}
                  value={scene.typography.lineHeight}
                  onChange={(e) =>
                    onUpdateScene(scene.id, (s) => ({
                      ...s,
                      typography: { ...s.typography, lineHeight: Number(e.target.value) },
                    }))
                  }
                  className="studio-slider w-full"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Emphasis Font</label>
                <select
                  value={scene.typography.emphasisFontFamily}
                  onChange={(e) =>
                    onUpdateScene(scene.id, (s) => ({
                      ...s,
                      typography: { ...s.typography, emphasisFontFamily: e.target.value },
                    }))
                  }
                  className="w-full bg-[#151922] border border-white/10 rounded px-2 py-1.5 text-xs text-slate-200 outline-none"
                >
                  {STUDIO_FONTS.map((f) => (
                    <option key={f} value={f}>
                      {f}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <div className="flex justify-between text-[11px] text-slate-400 mb-1">
                  <span>Emphasis Scale</span>
                  <span className="font-mono-tabular">{scene.typography.emphasisScale.toFixed(2)}x</span>
                </div>
                <input
                  type="range"
                  min={1.0}
                  max={1.45}
                  step={0.02}
                  value={scene.typography.emphasisScale}
                  onChange={(e) =>
                    onUpdateScene(scene.id, (s) => ({
                      ...s,
                      typography: { ...s.typography, emphasisScale: Number(e.target.value) },
                    }))
                  }
                  className="studio-slider w-full"
                />
              </div>
            </div>

            <label className="flex items-center justify-between text-xs text-slate-300 cursor-pointer">
              <span>All Uppercase</span>
              <input
                type="checkbox"
                checked={scene.typography.uppercase}
                onChange={(e) =>
                  onUpdateScene(scene.id, (s) => ({
                    ...s,
                    typography: { ...s.typography, uppercase: e.target.checked },
                  }))
                }
                className="accent-amber-500 cursor-pointer"
              />
            </label>
          </>
        )}

        {tab === 'motion' && (
          <>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Animation Target Scope</label>
              <div className="grid grid-cols-3 gap-1 bg-[#151922] p-1 rounded border border-white/10">
                {(['sentence', 'word', 'character'] as AnimationScope[]).map((sc) => (
                  <button
                    key={sc}
                    type="button"
                    onClick={() =>
                      onUpdateScene(scene.id, (s) => ({
                        ...s,
                        animation: { ...s.animation, scope: sc },
                      }))
                    }
                    className={`py-1 text-xs capitalize rounded transition-colors cursor-pointer ${
                      scene.animation.scope === sc
                        ? 'bg-amber-500 text-slate-950 font-semibold'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    {sc}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Animation In</label>
              <select
                value={scene.animation.animationIn}
                onChange={(e) =>
                  onUpdateScene(scene.id, (s) => ({
                    ...s,
                    animation: {
                      ...s.animation,
                      animationIn: e.target.value as KineticAnimationType,
                    },
                  }))
                }
                className="w-full bg-[#151922] border border-white/10 rounded px-2.5 py-1.5 text-xs text-slate-200 outline-none capitalize"
              >
                {ANIMATIONS_IN.map((a) => (
                  <option key={a} value={a}>
                    {a.replace(/_/g, ' ')}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Animation Out</label>
              <select
                value={scene.animation.animationOut}
                onChange={(e) =>
                  onUpdateScene(scene.id, (s) => ({
                    ...s,
                    animation: {
                      ...s.animation,
                      animationOut: e.target.value as KineticAnimationType,
                    },
                  }))
                }
                className="w-full bg-[#151922] border border-white/10 rounded px-2.5 py-1.5 text-xs text-slate-200 outline-none capitalize"
              >
                {ANIMATIONS_OUT.map((a) => (
                  <option key={a} value={a}>
                    {a.replace(/_/g, ' ')}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Emphasis Word Motion</label>
              <select
                value={scene.animation.emphasisAnimation}
                onChange={(e) =>
                  onUpdateScene(scene.id, (s) => ({
                    ...s,
                    animation: {
                      ...s.animation,
                      emphasisAnimation: e.target.value as EmphasisAnimationType,
                    },
                  }))
                }
                className="w-full bg-[#151922] border border-white/10 rounded px-2.5 py-1.5 text-xs text-slate-200 outline-none capitalize"
              >
                {EMPHASIS_ANIMS.map((ea) => (
                  <option key={ea} value={ea}>
                    {ea.replace(/_/g, ' ')}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <div className="flex justify-between text-[11px] text-slate-400 mb-1">
                <span>Animation Duration</span>
                <span className="font-mono-tabular">{scene.animation.duration.toFixed(2)}s</span>
              </div>
              <input
                type="range"
                min={0.25}
                max={2.4}
                step={0.05}
                value={scene.animation.duration}
                onChange={(e) =>
                  onUpdateScene(scene.id, (s) => ({
                    ...s,
                    animation: { ...s.animation, duration: Number(e.target.value) },
                  }))
                }
                className="studio-slider w-full"
              />
            </div>

            <div>
              <div className="flex justify-between text-[11px] text-slate-400 mb-1">
                <span>Word/Char Stagger</span>
                <span className="font-mono-tabular">{scene.animation.staggerDelay.toFixed(2)}s</span>
              </div>
              <input
                type="range"
                min={0.01}
                max={0.22}
                step={0.01}
                value={scene.animation.staggerDelay}
                onChange={(e) =>
                  onUpdateScene(scene.id, (s) => ({
                    ...s,
                    animation: { ...s.animation, staggerDelay: Number(e.target.value) },
                  }))
                }
                className="studio-slider w-full"
              />
            </div>
          </>
        )}

        {tab === 'visual' && (
          <>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Visual Mode</label>
              <select
                value={scene.visual.visualType}
                onChange={(e) =>
                  onUpdateScene(scene.id, (s) => ({
                    ...s,
                    visual: { ...s.visual, visualType: e.target.value as VisualType },
                  }))
                }
                className="w-full bg-[#151922] border border-white/10 rounded px-2.5 py-1.5 text-xs text-slate-200 outline-none"
              >
                <option value="typography">Typography Only</option>
                <option value="ai_visual">AI Curated Visual</option>
                <option value="user_image">User Image</option>
                <option value="user_video">User Video</option>
                <option value="motion_graphic">Motion Graphic</option>
                <option value="abstract">Abstract Backdrop</option>
              </select>
            </div>

            {scene.visual.visualType !== 'typography' && (
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Visual Asset</label>
                <select
                  value={scene.visual.assetId || ''}
                  onChange={(e) => {
                    const asset = visualAssets.find((a) => a.id === e.target.value);
                    onUpdateScene(scene.id, (s) => ({
                      ...s,
                      visual: {
                        ...s.visual,
                        assetId: asset?.id,
                        imageUrl: asset?.url,
                      },
                    }));
                  }}
                  className="w-full bg-[#151922] border border-white/10 rounded px-2.5 py-1.5 text-xs text-slate-200 outline-none"
                >
                  <option value="">Procedural Backdrop</option>
                  {visualAssets.map((va) => (
                    <option key={va.id} value={va.id}>
                      {va.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div>
              <label className="block text-[11px] text-slate-400 mb-1">AI Visual Prompt</label>
              <textarea
                rows={2}
                value={scene.visual.visualPrompt}
                onChange={(e) =>
                  onUpdateScene(scene.id, (s) => ({
                    ...s,
                    visual: { ...s.visual, visualPrompt: e.target.value },
                  }))
                }
                className="w-full bg-[#151922] border border-white/10 rounded p-2 text-xs text-slate-200 outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Camera Motion</label>
                <select
                  value={scene.visual.cameraMovement}
                  onChange={(e) =>
                    onUpdateScene(scene.id, (s) => ({
                      ...s,
                      visual: {
                        ...s.visual,
                        cameraMovement: e.target.value as CameraMovement,
                      },
                    }))
                  }
                  className="w-full bg-[#151922] border border-white/10 rounded px-2 py-1.5 text-xs text-slate-200 outline-none"
                >
                  <option value="none">None</option>
                  <option value="slow_zoom_in">Slow Zoom In</option>
                  <option value="slow_zoom_out">Slow Zoom Out</option>
                  <option value="pan_left">Pan Left</option>
                  <option value="pan_right">Pan Right</option>
                  <option value="drift">Subtle Drift</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Overlay Pattern</label>
                <select
                  value={scene.visual.patternOverlay}
                  onChange={(e) =>
                    onUpdateScene(scene.id, (s) => ({
                      ...s,
                      visual: {
                        ...s.visual,
                        patternOverlay: e.target.value as PatternOverlay,
                      },
                    }))
                  }
                  className="w-full bg-[#151922] border border-white/10 rounded px-2 py-1.5 text-xs text-slate-200 outline-none"
                >
                  <option value="none">None</option>
                  <option value="radial_glow">Radial Glow</option>
                  <option value="vignette">Vignette</option>
                  <option value="geometric">Geometric</option>
                  <option value="grid">Subtle Grid</option>
                  <option value="grain">Film Grain</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Background Color</label>
              <div className="flex items-center gap-2 bg-[#151922] border border-white/10 rounded px-2 py-1">
                <input
                  type="color"
                  value={scene.visual.backgroundColor}
                  onChange={(e) =>
                    onUpdateScene(scene.id, (s) => ({
                      ...s,
                      visual: { ...s.visual, backgroundColor: e.target.value },
                    }))
                  }
                  className="w-5 h-5 bg-transparent border-0 cursor-pointer"
                />
                <span className="font-mono-tabular text-xs text-slate-300">
                  {scene.visual.backgroundColor}
                </span>
              </div>
            </div>

            {/* Scene Effects Sliders */}
            <div className="space-y-2.5 pt-2 border-t border-white/10">
              {(
                [
                  ['opacity', 'Opacity', 0.1, 1, 0.05],
                  ['blur', 'Blur (px)', 0, 12, 0.5],
                  ['scale', 'Scale', 0.8, 1.3, 0.02],
                  ['rotation', 'Rotation (deg)', -15, 15, 1],
                  ['shadow', 'Shadow', 0, 1, 0.05],
                  ['glow', 'Glow', 0, 1, 0.05],
                  ['filmGrain', 'Film Grain', 0, 0.6, 0.02],
                ] as const
              ).map(([field, label, min, max, step]) => (
                <div key={field}>
                  <div className="flex justify-between text-[11px] text-slate-400 mb-0.5">
                    <span>{label}</span>
                    <span className="font-mono-tabular">{scene.effects[field]}</span>
                  </div>
                  <input
                    type="range"
                    min={min}
                    max={max}
                    step={step}
                    value={scene.effects[field]}
                    onChange={(e) =>
                      onUpdateScene(scene.id, (s) => ({
                        ...s,
                        effects: { ...s.effects, [field]: Number(e.target.value) },
                      }))
                    }
                    className="studio-slider w-full"
                  />
                </div>
              ))}
            </div>
          </>
        )}

        {tab === 'audio' && (
          <>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Scene Entry Transition</label>
              <select
                value={scene.transition.type}
                onChange={(e) =>
                  onUpdateScene(scene.id, (s) => ({
                    ...s,
                    transition: {
                      ...s.transition,
                      type: e.target.value as TransitionType,
                    },
                  }))
                }
                className="w-full bg-[#151922] border border-white/10 rounded px-2.5 py-1.5 text-xs text-slate-200 outline-none capitalize"
              >
                {TRANSITIONS.map((t) => (
                  <option key={t} value={t}>
                    {t.replace(/_/g, ' ')}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <div className="flex justify-between text-[11px] text-slate-400 mb-1">
                <span>Transition Duration</span>
                <span className="font-mono-tabular">{scene.transition.duration.toFixed(2)}s</span>
              </div>
              <input
                type="range"
                min={0.15}
                max={1.2}
                step={0.05}
                value={scene.transition.duration}
                onChange={(e) =>
                  onUpdateScene(scene.id, (s) => ({
                    ...s,
                    transition: { ...s.transition, duration: Number(e.target.value) },
                  }))
                }
                className="studio-slider w-full"
              />
            </div>

            <div className="border-t border-white/10 pt-3 space-y-2">
              <label className="block text-[11px] text-slate-400">Typography Sound Effect Cue</label>
              <div className="flex items-center gap-2">
                <select
                  value={scene.sfxCue}
                  onChange={(e) =>
                    onUpdateScene(scene.id, (s) => ({
                      ...s,
                      sfxCue: e.target.value as SfxCue,
                    }))
                  }
                  className="flex-1 bg-[#151922] border border-white/10 rounded px-2.5 py-1.5 text-xs text-slate-200 outline-none capitalize"
                >
                  <option value="none">None</option>
                  <option value="whoosh">Subtle Whoosh</option>
                  <option value="rise">Cinematic Rise</option>
                  <option value="chime">Soft Chime</option>
                  <option value="pulse">Low Pulse</option>
                  <option value="click">Crisp Type Click</option>
                </select>
                <button
                  type="button"
                  onClick={() => onTestSfx(scene.sfxCue)}
                  className="p-2 bg-white/5 hover:bg-white/10 border border-white/10 rounded text-slate-200 cursor-pointer"
                  title="Preview sound effect"
                >
                  <Volume2 className="w-3.5 h-3.5 text-amber-400" />
                </button>
              </div>
            </div>
          </>
        )}
      </div>
    </aside>
  );
};
