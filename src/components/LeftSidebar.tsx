import React, { useState } from 'react';
import {
  Clapperboard,
  FolderOpen,
  ImagePlus,
  LayoutTemplate,
  Mic,
  Palette,
  RefreshCw,
  Settings,
  ShieldCheck,
  Sparkles,
  Upload,
  Video,
  Volume2,
} from 'lucide-react';
import {
  AssetCategory,
  BrandKit,
  CaptionPreset,
  MediaAsset,
  Project,
  ReferenceStyleProfile,
  STUDIO_FONTS,
  StudioTemplate,
  TemplateCategory,
  ToneStyle,
  TypographyStyle,
  VisualStyle,
} from '../types/studio';
import { STUDIO_TEMPLATES } from '../data/templates';

export type LeftPanelTab = 'projects' | 'assets' | 'director' | 'templates' | 'brand' | 'settings';

interface LeftSidebarProps {
  activeTab: LeftPanelTab;
  onSelectTab: (tab: LeftPanelTab) => void;
  project: Project;
  projects: Project[];
  assets: MediaAsset[];
  isBusy: boolean;
  busyMessage: string;
  onSelectProject: (id: string) => void;
  onOpenNewProject: () => void;
  onLoadDemo: () => void;
  onUploadAsset: (category: AssetCategory, file: File) => Promise<void>;
  onAttachAssetToScene: (asset: MediaAsset) => void;
  onUpdateScript: (script: string) => void;
  onAnalyzeScriptOrVoice: () => Promise<void>;
  onUpdateDirection: (patch: Partial<Project['direction']>) => void;
  onRunDirector: () => Promise<void>;
  onAnalyzeReference: (assetId?: string) => Promise<void>;
  onSynthesizeVoice: () => Promise<void>;
  onApplyTemplate: (template: StudioTemplate) => void;
  onUpdateBrandKit: (kit: BrandKit) => void;
  onApplyBrandKit: (kit: BrandKit) => void;
  onUpdateAudioSettings: (patch: Partial<Project['audio']>) => void;
  onUpdateCaptionSettings: (patch: Partial<Project['captions']>) => void;
}

const NAV_ITEMS: Array<{ id: LeftPanelTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'projects', label: 'Projects', icon: FolderOpen },
  { id: 'assets', label: 'Assets', icon: ImagePlus },
  { id: 'director', label: 'AI Director', icon: Clapperboard },
  { id: 'templates', label: 'Templates', icon: LayoutTemplate },
  { id: 'brand', label: 'Brand Kit', icon: Palette },
  { id: 'settings', label: 'Settings', icon: Settings },
];

const TONES: ToneStyle[] = [
  'Emotional',
  'Educational',
  'Cinematic',
  'Minimal',
  'Professional',
  'Energetic',
  'Calm',
  'Premium',
  'Storytelling',
];

const VISUAL_STYLES: VisualStyle[] = [
  'Minimal',
  'Cinematic',
  'Editorial',
  'Modern',
  'Islamic',
  'Corporate',
  'Documentary',
  'Luxury',
];

const TYPE_STYLES: TypographyStyle[] = ['Minimal', 'Bold', 'Kinetic', 'Editorial', 'Clean', 'Cinematic'];

const CAPTION_PRESETS: CaptionPreset[] = [
  'Minimal',
  'Bold',
  'Cinematic',
  'Editorial',
  'Social Media',
  'Kinetic',
  'Premium',
];

const TEMPLATE_CATEGORIES: Array<'All' | TemplateCategory> = [
  'All',
  'FUAD',
  'Educational',
  'Islamic',
  'Corporate',
  'Announcement',
  'Quote',
  'Storytelling',
  'Podcast',
  'Webinar',
  'Product',
  'Emotional',
  'Promotional',
];

export const LeftSidebar: React.FC<LeftSidebarProps> = ({
  activeTab,
  onSelectTab,
  project,
  projects,
  assets,
  isBusy,
  busyMessage,
  onSelectProject,
  onOpenNewProject,
  onLoadDemo,
  onUploadAsset,
  onAttachAssetToScene,
  onUpdateScript,
  onAnalyzeScriptOrVoice,
  onUpdateDirection,
  onRunDirector,
  onAnalyzeReference,
  onSynthesizeVoice,
  onApplyTemplate,
  onUpdateBrandKit,
  onApplyBrandKit,
  onUpdateAudioSettings,
  onUpdateCaptionSettings,
}) => {
  const [templateFilter, setTemplateFilter] = useState<'All' | TemplateCategory>('All');
  const [uploadCat, setUploadCat] = useState<AssetCategory>('voice');

  const referenceAssets = assets.filter((a) => a.category === 'reference');
  const voiceAssets = assets.filter((a) => a.category === 'voice');
  const musicAssets = assets.filter((a) => a.category === 'music');

  const filteredTemplates =
    templateFilter === 'All'
      ? STUDIO_TEMPLATES
      : STUDIO_TEMPLATES.filter((t) => t.category === templateFilter);

  const handleFileInput = async (e: React.ChangeEvent<HTMLInputElement>, cat: AssetCategory) => {
    const file = e.target.files?.[0];
    if (!file) return;
    await onUploadAsset(cat, file);
    e.target.value = '';
  };

  return (
    <aside className="flex shrink-0 border-r border-white/10 bg-[#0E1117] h-full min-h-0">
      {/* Narrow Icon Rail */}
      <nav className="w-[70px] shrink-0 border-r border-white/10 bg-[#0B0D12] flex flex-col items-center py-2.5 gap-1">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectTab(item.id)}
              className={`w-14 py-2 rounded-md flex flex-col items-center gap-1 transition-colors cursor-pointer ${
                active
                  ? 'bg-amber-500/15 text-amber-400'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-white/5'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span className="text-[10px] font-medium leading-none whitespace-nowrap">{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Panel Drawer */}
      <div className="w-[296px] shrink-0 flex flex-col min-h-0 bg-[#0F1219]">
        <div className="h-10 px-4 border-b border-white/10 flex items-center justify-between shrink-0">
          <h2 className="text-xs font-semibold text-slate-200 tracking-wide">
            {NAV_ITEMS.find((n) => n.id === activeTab)?.label}
          </h2>
          {isBusy && (
            <span className="text-[11px] text-amber-400 flex items-center gap-1">
              <RefreshCw className="w-3 h-3 animate-spin" />
              {busyMessage || 'Working...'}
            </span>
          )}
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-5">
          {/* PROJECTS TAB */}
          {activeTab === 'projects' && (
            <>
              <div className="space-y-2">
                <button
                  type="button"
                  onClick={onOpenNewProject}
                  className="w-full py-2 px-3 bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-semibold rounded-md transition-colors cursor-pointer"
                >
                  Create New Project
                </button>
                <button
                  type="button"
                  onClick={onLoadDemo}
                  className="w-full py-2 px-3 bg-white/5 hover:bg-white/10 border border-white/10 text-slate-200 text-xs font-medium rounded-md transition-colors cursor-pointer"
                >
                  Load Demo: Marriage & Expectations
                </button>
              </div>

              <div className="space-y-2">
                <div className="text-xs font-medium text-slate-400">Saved Projects</div>
                <div className="space-y-1.5">
                  {projects.map((p) => {
                    const active = p.id === project.id;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => onSelectProject(p.id)}
                        className={`w-full text-left p-2.5 rounded-md border transition-colors cursor-pointer ${
                          active
                            ? 'bg-amber-500/12 border-amber-500/40 text-white'
                            : 'bg-[#151922] border-white/5 text-slate-300 hover:border-white/15'
                        }`}
                      >
                        <div className="text-xs font-semibold truncate">{p.name}</div>
                        <div className="text-[11px] text-slate-400 mt-0.5 flex items-center gap-1.5">
                          <span>{p.projectType}</span>
                          <span aria-hidden="true">·</span>
                          <span>{p.aspectRatio}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono-tabular">{p.duration.toFixed(1)}s</span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </>
          )}

          {/* ASSETS TAB */}
          {activeTab === 'assets' && (
            <>
              <div className="space-y-2">
                <div className="text-xs font-medium text-slate-300">Upload Media Asset</div>
                <div className="grid grid-cols-2 gap-1.5">
                  {(
                    [
                      ['voice', 'Voice-over'],
                      ['reference', 'Reference Video'],
                      ['video', 'Video Clip'],
                      ['image', 'Image'],
                      ['logo', 'Brand Logo'],
                      ['bg_video', 'BG Video'],
                      ['music', 'Music'],
                      ['sfx', 'Sound FX'],
                    ] as Array<[AssetCategory, string]>
                  ).map(([cat, label]) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setUploadCat(cat)}
                      className={`px-2 py-1.5 text-[11px] rounded border text-left transition-colors cursor-pointer ${
                        uploadCat === cat
                          ? 'border-amber-500/60 bg-amber-500/15 text-amber-300 font-medium'
                          : 'border-white/10 bg-[#151922] text-slate-300 hover:border-white/20'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                <label className="mt-2 flex flex-col items-center justify-center gap-1.5 py-4 px-3 border border-dashed border-white/20 hover:border-amber-500/60 rounded-md bg-[#131720] cursor-pointer transition-colors">
                  <Upload className="w-4 h-4 text-amber-400" />
                  <span className="text-xs font-medium text-slate-200">
                    Upload {uploadCat.replace('_', ' ')} file
                  </span>
                  <span className="text-[11px] text-slate-400">Audio, Video, PNG/JPG/SVG</span>
                  <input
                    type="file"
                    className="hidden"
                    accept={
                      uploadCat === 'voice' || uploadCat === 'music' || uploadCat === 'sfx'
                        ? 'audio/*'
                        : uploadCat === 'image' || uploadCat === 'logo'
                          ? 'image/*'
                          : 'video/*'
                    }
                    onChange={(e) => void handleFileInput(e, uploadCat)}
                  />
                </label>
              </div>

              <div className="border-t border-white/10 pt-4 space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-medium text-slate-300">Voice-Over Script</label>
                  <span className="text-[11px] text-slate-400">
                    {project.direction.script.trim().split(/\s+/).filter(Boolean).length} words
                  </span>
                </div>
                <textarea
                  rows={4}
                  value={project.direction.script}
                  onChange={(e) => onUpdateScript(e.target.value)}
                  placeholder="Paste or type your voice-over script here..."
                  className="w-full bg-[#151922] border border-white/10 focus:border-amber-500/60 rounded-md p-2.5 text-xs text-slate-100 placeholder:text-slate-500 outline-none resize-none leading-relaxed"
                />
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => void onAnalyzeScriptOrVoice()}
                    className="py-2 px-2.5 bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-slate-950 text-xs font-semibold rounded-md transition-colors cursor-pointer"
                  >
                    Analyze & Sync
                  </button>
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => void onSynthesizeVoice()}
                    className="py-2 px-2.5 bg-white/5 hover:bg-white/10 border border-white/10 text-slate-200 text-xs font-medium rounded-md flex items-center justify-center gap-1 transition-colors cursor-pointer"
                  >
                    <Mic className="w-3.5 h-3.5 text-amber-400" />
                    AI Voice
                  </button>
                </div>
              </div>

              <div className="border-t border-white/10 pt-4 space-y-2">
                <div className="text-xs font-medium text-slate-400">Project Library ({assets.length})</div>
                <div className="space-y-1.5">
                  {assets.map((asset) => (
                    <div
                      key={asset.id}
                      className="p-2 rounded-md bg-[#151922] border border-white/5 flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0 flex items-center gap-2">
                        {asset.thumbnailUrl ? (
                          <img
                            src={asset.thumbnailUrl}
                            alt={asset.name}
                            referrerPolicy="no-referrer"
                            className="w-8 h-8 rounded object-cover shrink-0 bg-slate-800"
                          />
                        ) : (
                          <div className="w-8 h-8 rounded bg-white/5 flex items-center justify-center shrink-0">
                            {asset.category === 'voice' || asset.category === 'music' || asset.category === 'sfx' ? (
                              <Volume2 className="w-4 h-4 text-teal-400" />
                            ) : (
                              <Video className="w-4 h-4 text-sky-400" />
                            )}
                          </div>
                        )}
                        <div className="min-w-0">
                          <div className="text-xs text-slate-200 truncate">{asset.name}</div>
                          <div className="text-[10px] text-slate-400 capitalize">
                            {asset.category.replace('_', ' ')}
                            {asset.duration ? ` · ${asset.duration.toFixed(1)}s` : ''}
                          </div>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => onAttachAssetToScene(asset)}
                        className="px-2 py-1 text-[11px] font-medium bg-white/5 hover:bg-amber-500/20 text-amber-300 rounded shrink-0 cursor-pointer"
                      >
                        Use
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}

          {/* AI DIRECTOR TAB */}
          {activeTab === 'director' && (
            <>
              <div className="space-y-2">
                <label className="text-xs font-medium text-slate-300">Creative Director Prompt</label>
                <textarea
                  rows={4}
                  value={project.direction.directorPrompt}
                  onChange={(e) => onUpdateDirection({ directorPrompt: e.target.value })}
                  placeholder="Create a 30 second FUAD Reel. Make it emotionally serious, premium and minimal..."
                  className="w-full bg-[#151922] border border-white/10 focus:border-amber-500/60 rounded-md p-2.5 text-xs text-slate-100 outline-none resize-none leading-relaxed"
                />
              </div>

              <div className="grid grid-cols-1 gap-2.5">
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">Tone</label>
                  <select
                    value={project.direction.tone}
                    onChange={(e) => onUpdateDirection({ tone: e.target.value as ToneStyle })}
                    className="w-full bg-[#151922] border border-white/10 rounded px-2.5 py-1.5 text-xs text-slate-200 outline-none"
                  >
                    {TONES.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">Visual Style</label>
                  <select
                    value={project.direction.visualStyle}
                    onChange={(e) => onUpdateDirection({ visualStyle: e.target.value as VisualStyle })}
                    className="w-full bg-[#151922] border border-white/10 rounded px-2.5 py-1.5 text-xs text-slate-200 outline-none"
                  >
                    {VISUAL_STYLES.map((v) => (
                      <option key={v} value={v}>
                        {v}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">Typography Style</label>
                  <select
                    value={project.direction.typographyStyle}
                    onChange={(e) => onUpdateDirection({ typographyStyle: e.target.value as TypographyStyle })}
                    className="w-full bg-[#151922] border border-white/10 rounded px-2.5 py-1.5 text-xs text-slate-200 outline-none"
                  >
                    {TYPE_STYLES.map((ts) => (
                      <option key={ts} value={ts}>
                        {ts}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Modest Content Mode */}
              <div className="p-3 rounded-md bg-[#151922] border border-white/10 flex items-start justify-between gap-3">
                <div>
                  <div className="text-xs font-medium text-slate-200 flex items-center gap-1.5">
                    <ShieldCheck className="w-3.5 h-3.5 text-amber-400" />
                    Modest Content Mode
                  </div>
                  <p className="text-[11px] text-slate-400 mt-1 leading-snug">
                    Avoids faces & music; prioritizes typography, architecture, objects, and light.
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={project.direction.modestMode}
                  onChange={(e) => {
                    onUpdateDirection({ modestMode: e.target.checked });
                    if (e.target.checked) {
                      onUpdateAudioSettings({ noMusicMode: true, musicEnabled: false });
                    }
                  }}
                  className="mt-1 accent-amber-500 w-4 h-4 cursor-pointer"
                />
              </div>

              <button
                type="button"
                disabled={isBusy}
                onClick={() => void onRunDirector()}
                className="w-full py-2.5 px-3 bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-slate-950 text-xs font-semibold rounded-md flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                Generate Storyboard & Timeline
              </button>

              {/* Reference Video Analyzer */}
              <div className="border-t border-white/10 pt-4 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-200">Reference Video Analyzer</span>
                  {referenceAssets.length === 0 && (
                    <label className="text-[11px] text-amber-400 hover:underline cursor-pointer">
                      Upload Video
                      <input
                        type="file"
                        accept="video/*"
                        className="hidden"
                        onChange={(e) => void handleFileInput(e, 'reference')}
                      />
                    </label>
                  )}
                </div>

                {referenceAssets.length > 0 && (
                  <div className="text-[11px] text-slate-400 truncate">
                    Loaded: {referenceAssets[0].name}
                  </div>
                )}

                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => void onAnalyzeReference(referenceAssets[0]?.id)}
                  className="w-full py-2 px-3 bg-white/5 hover:bg-white/10 border border-white/10 text-slate-200 text-xs font-medium rounded-md transition-colors cursor-pointer"
                >
                  Analyze Reference
                </button>

                {project.referenceProfile && (
                  <ReferenceProfileReadout profile={project.referenceProfile} />
                )}
              </div>
            </>
          )}

          {/* TEMPLATES TAB */}
          {activeTab === 'templates' && (
            <>
              <div className="flex flex-wrap gap-1">
                {TEMPLATE_CATEGORIES.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setTemplateFilter(cat)}
                    className={`px-2 py-1 text-[11px] rounded transition-colors cursor-pointer ${
                      templateFilter === cat
                        ? 'bg-amber-500 text-slate-950 font-semibold'
                        : 'bg-[#151922] text-slate-300 hover:text-white'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>

              <div className="space-y-2.5">
                {filteredTemplates.map((tpl) => (
                  <div
                    key={tpl.id}
                    className="p-3 rounded-md bg-[#151922] border border-white/10 space-y-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-xs font-semibold text-slate-100">{tpl.name}</div>
                        <div className="text-[11px] text-slate-400 mt-0.5">
                          {tpl.category} · {tpl.aspectRatio} · {tpl.captionPreset}
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <span
                          className="w-3 h-3 rounded-sm border border-white/20"
                          style={{ backgroundColor: tpl.palette.background }}
                        />
                        <span
                          className="w-3 h-3 rounded-sm border border-white/20"
                          style={{ backgroundColor: tpl.palette.accent }}
                        />
                      </div>
                    </div>
                    <p className="text-[11px] text-slate-400 leading-relaxed">{tpl.description}</p>
                    <button
                      type="button"
                      onClick={() => onApplyTemplate(tpl)}
                      className="w-full py-1.5 text-xs font-medium bg-white/5 hover:bg-amber-500 hover:text-slate-950 text-slate-200 border border-white/10 rounded transition-colors cursor-pointer"
                    >
                      Apply Template Style
                    </button>
                  </div>
                ))}
              </div>
            </>
          )}

          {/* BRAND KIT TAB */}
          {activeTab === 'brand' && (
            <>
              <div className="space-y-3">
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1.5">Brand Logo</label>
                  <div className="flex items-center gap-2">
                    <label className="flex-1 py-2 px-3 bg-[#151922] hover:bg-white/5 border border-white/10 rounded text-xs text-slate-200 text-center cursor-pointer">
                      Upload Logo (PNG/SVG)
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => void handleFileInput(e, 'logo')}
                      />
                    </label>
                    {project.brandKit.logoUrl && (
                      <img
                        src={project.brandKit.logoUrl}
                        alt="Brand logo"
                        referrerPolicy="no-referrer"
                        className="w-9 h-9 object-contain bg-black rounded border border-white/10 p-1"
                      />
                    )}
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">Logo Position</label>
                  <select
                    value={project.brandKit.logoPosition}
                    onChange={(e) =>
                      onUpdateBrandKit({
                        ...project.brandKit,
                        logoPosition: e.target.value as BrandKit['logoPosition'],
                      })
                    }
                    className="w-full bg-[#151922] border border-white/10 rounded px-2.5 py-1.5 text-xs text-slate-200 outline-none"
                  >
                    <option value="top-left">Top Left</option>
                    <option value="top-right">Top Right</option>
                    <option value="bottom-left">Bottom Left</option>
                    <option value="bottom-right">Bottom Right</option>
                    <option value="none">Hidden</option>
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  {(
                    [
                      ['primaryColor', 'Primary Text'],
                      ['secondaryColor', 'Secondary'],
                      ['accentColor', 'Accent'],
                      ['backgroundColor', 'Background'],
                    ] as const
                  ).map(([key, label]) => (
                    <div key={key}>
                      <label className="block text-[11px] text-slate-400 mb-1">{label}</label>
                      <div className="flex items-center gap-1.5 bg-[#151922] border border-white/10 rounded px-2 py-1">
                        <input
                          type="color"
                          value={project.brandKit[key]}
                          onChange={(e) =>
                            onUpdateBrandKit({ ...project.brandKit, [key]: e.target.value })
                          }
                          className="w-5 h-5 bg-transparent border-0 cursor-pointer"
                        />
                        <span className="font-mono-tabular text-[11px] text-slate-300">
                          {project.brandKit[key]}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="space-y-2">
                  {(
                    [
                      ['headingFont', 'Heading Font'],
                      ['bodyFont', 'Body Font'],
                      ['captionFont', 'Caption Font'],
                    ] as const
                  ).map(([key, label]) => (
                    <div key={key}>
                      <label className="block text-[11px] text-slate-400 mb-1">{label}</label>
                      <select
                        value={project.brandKit[key]}
                        onChange={(e) =>
                          onUpdateBrandKit({ ...project.brandKit, [key]: e.target.value })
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
                  ))}
                </div>

                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">Brand Style</label>
                  <select
                    value={project.brandKit.brandStyle}
                    onChange={(e) =>
                      onUpdateBrandKit({
                        ...project.brandKit,
                        brandStyle: e.target.value as VisualStyle,
                      })
                    }
                    className="w-full bg-[#151922] border border-white/10 rounded px-2.5 py-1.5 text-xs text-slate-200 outline-none"
                  >
                    {VISUAL_STYLES.map((vs) => (
                      <option key={vs} value={vs}>
                        {vs}
                      </option>
                    ))}
                  </select>
                </div>

                <button
                  type="button"
                  onClick={() => onApplyBrandKit(project.brandKit)}
                  className="w-full py-2 px-3 bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-semibold rounded-md transition-colors cursor-pointer"
                >
                  Apply Brand Kit to Project
                </button>
              </div>
            </>
          )}

          {/* SETTINGS TAB (Captions & Audio Engine) */}
          {activeTab === 'settings' && (
            <>
              {/* Caption Engine */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-200">Caption Engine</span>
                  <input
                    type="checkbox"
                    checked={project.captions.enabled}
                    onChange={(e) => onUpdateCaptionSettings({ enabled: e.target.checked })}
                    className="accent-amber-500 w-4 h-4 cursor-pointer"
                  />
                </div>

                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">Caption Preset</label>
                  <select
                    value={project.captions.preset}
                    onChange={(e) => onUpdateCaptionSettings({ preset: e.target.value as CaptionPreset })}
                    className="w-full bg-[#151922] border border-white/10 rounded px-2.5 py-1.5 text-xs text-slate-200 outline-none"
                  >
                    {CAPTION_PRESETS.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">Mode</label>
                    <select
                      value={project.captions.mode}
                      onChange={(e) =>
                        onUpdateCaptionSettings({ mode: e.target.value as 'word' | 'sentence' })
                      }
                      className="w-full bg-[#151922] border border-white/10 rounded px-2 py-1.5 text-xs text-slate-200 outline-none"
                    >
                      <option value="word">Word-by-Word</option>
                      <option value="sentence">Sentence</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">Position</label>
                    <select
                      value={project.captions.position}
                      onChange={(e) =>
                        onUpdateCaptionSettings({
                          position: e.target.value as 'bottom' | 'center' | 'top',
                        })
                      }
                      className="w-full bg-[#151922] border border-white/10 rounded px-2 py-1.5 text-xs text-slate-200 outline-none"
                    >
                      <option value="bottom">Bottom Safe Area</option>
                      <option value="center">Center</option>
                      <option value="top">Top Safe Area</option>
                    </select>
                  </div>
                </div>

                <div className="flex items-center justify-between text-xs text-slate-300">
                  <span>Highlight Keywords</span>
                  <input
                    type="checkbox"
                    checked={project.captions.highlightKeywords}
                    onChange={(e) => onUpdateCaptionSettings({ highlightKeywords: e.target.checked })}
                    className="accent-amber-500 cursor-pointer"
                  />
                </div>
                <div className="flex items-center justify-between text-xs text-slate-300">
                  <span>Use Brand Colors</span>
                  <input
                    type="checkbox"
                    checked={project.captions.useBrandColors}
                    onChange={(e) => onUpdateCaptionSettings({ useBrandColors: e.target.checked })}
                    className="accent-amber-500 cursor-pointer"
                  />
                </div>
              </div>

              {/* Audio Engine */}
              <div className="border-t border-white/10 pt-4 space-y-3">
                <div className="text-xs font-semibold text-slate-200">Audio Engine</div>

                {(
                  [
                    ['musicEnabled', 'Background Music'],
                    ['sfxEnabled', 'Sound Effects (SFX)'],
                    ['voiceEnhancement', 'Voice Enhancement'],
                    ['noMusicMode', 'No Music Mode (Voice-Only)'],
                  ] as const
                ).map(([field, label]) => (
                  <label
                    key={field}
                    className="flex items-center justify-between text-xs text-slate-300 cursor-pointer"
                  >
                    <span>{label}</span>
                    <input
                      type="checkbox"
                      checked={project.audio[field]}
                      onChange={(e) => {
                        const checked = e.target.checked;
                        if (field === 'noMusicMode' && checked) {
                          onUpdateAudioSettings({ noMusicMode: true, musicEnabled: false });
                        } else if (field === 'musicEnabled' && checked) {
                          onUpdateAudioSettings({ musicEnabled: true, noMusicMode: false });
                        } else {
                          onUpdateAudioSettings({ [field]: checked });
                        }
                      }}
                      className="accent-amber-500 w-4 h-4 cursor-pointer"
                    />
                  </label>
                ))}

                {voiceAssets.length > 0 && (
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">Active Voice Track</label>
                    <select
                      value={project.audio.voiceAssetId || ''}
                      onChange={(e) => onUpdateAudioSettings({ voiceAssetId: e.target.value || undefined })}
                      className="w-full bg-[#151922] border border-white/10 rounded px-2 py-1.5 text-xs text-slate-200 outline-none"
                    >
                      <option value="">None</option>
                      {voiceAssets.map((va) => (
                        <option key={va.id} value={va.id}>
                          {va.name}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {musicAssets.length > 0 && (
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">Active Music Track</label>
                    <select
                      value={project.audio.musicAssetId || ''}
                      onChange={(e) => onUpdateAudioSettings({ musicAssetId: e.target.value || undefined })}
                      className="w-full bg-[#151922] border border-white/10 rounded px-2 py-1.5 text-xs text-slate-200 outline-none"
                    >
                      <option value="">None</option>
                      {musicAssets.map((ma) => (
                        <option key={ma.id} value={ma.id}>
                          {ma.name}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div>
                  <div className="flex justify-between text-[11px] text-slate-400 mb-1">
                    <span>Auto-Duck Under Speech</span>
                    <span className="font-mono-tabular">{Math.round(project.audio.duckingAmount * 100)}%</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={0.95}
                    step={0.05}
                    value={project.audio.duckingAmount}
                    onChange={(e) => onUpdateAudioSettings({ duckingAmount: Number(e.target.value) })}
                    className="studio-slider w-full"
                  />
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </aside>
  );
};

const ReferenceProfileReadout: React.FC<{ profile: ReferenceStyleProfile }> = ({ profile }) => (
  <div className="p-3 rounded-md bg-[#151922] border border-white/10 space-y-2 text-xs">
    <div className="font-semibold text-amber-300">Reference Style Profile</div>
    <div className="grid grid-cols-2 gap-y-1.5 gap-x-2 text-[11px]">
      <span className="text-slate-400">Pacing</span>
      <span className="text-slate-200 font-medium">{profile.pacing}</span>
      <span className="text-slate-400">Typography</span>
      <span className="text-slate-200 font-medium">{profile.typography}</span>
      <span className="text-slate-400">Avg Scene</span>
      <span className="text-slate-200 font-mono-tabular">{profile.avgSceneDuration}s</span>
      <span className="text-slate-400">Transition</span>
      <span className="text-slate-200 font-medium">{profile.transitionStyle}</span>
      <span className="text-slate-400">Captions</span>
      <span className="text-slate-200 font-medium">{profile.captionStyle}</span>
      <span className="text-slate-400">Intensity</span>
      <span className="text-slate-200 font-medium">{profile.visualIntensity}</span>
    </div>
    <p className="text-[11px] text-slate-400 leading-relaxed pt-1 border-t border-white/5">
      {profile.summary}
    </p>
  </div>
);
