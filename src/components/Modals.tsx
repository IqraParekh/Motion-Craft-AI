import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Download,
  Loader2,
  ShieldCheck,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import {
  ASPECT_RATIO_DIMENSIONS,
  AspectRatio,
  ExportConfig,
  ExportProgress,
  PLATFORM_PRESET_MAP,
  PlatformPreset,
  Project,
  ProjectType,
  ToneStyle,
  TypographyStyle,
  VisualStyle,
} from '../types/studio';

/* ==================== NEW PROJECT WORKFLOW MODAL ==================== */
interface NewProjectModalProps {
  open: boolean;
  onClose: () => void;
  onCreateProject: (params: {
    name: string;
    projectType: ProjectType;
    aspectRatio: AspectRatio;
    platformPreset: PlatformPreset;
    tone: ToneStyle;
    visualStyle: VisualStyle;
    typographyStyle: TypographyStyle;
    modestMode: boolean;
    script: string;
    voiceFile?: File;
    referenceFile?: File;
    autoAnalyze: boolean;
  }) => Promise<void>;
}

const PROJECT_TYPES: ProjectType[] = [
  'AI Video Generator',
  'Voice-over Reel',
  'Reference Video Recreation',
  'Social Media Reel',
  'Typography Video',
  'Promotional Video',
];

export const NewProjectModal: React.FC<NewProjectModalProps> = ({
  open,
  onClose,
  onCreateProject,
}) => {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [name, setName] = useState('Untitled Reel');
  const [projectType, setProjectType] = useState<ProjectType>('Voice-over Reel');
  const [platformPreset, setPlatformPreset] = useState<PlatformPreset>('Instagram Reel');
  const [aspectRatio, setAspectRatio] = useState<AspectRatio>('9:16');
  const [script, setScript] = useState('');
  const [voiceFile, setVoiceFile] = useState<File | undefined>();
  const [referenceFile, setReferenceFile] = useState<File | undefined>();
  const [tone, setTone] = useState<ToneStyle>('Emotional');
  const [visualStyle, setVisualStyle] = useState<VisualStyle>('Minimal');
  const [typographyStyle, setTypographyStyle] = useState<TypographyStyle>('Cinematic');
  const [modestMode, setModestMode] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [err, setErr] = useState('');

  if (!open) return null;

  const handleCreate = async (autoAnalyze: boolean) => {
    setSubmitting(true);
    setErr('');
    try {
      await onCreateProject({
        name: name.trim() || 'Untitled Reel',
        projectType,
        aspectRatio,
        platformPreset,
        tone,
        visualStyle,
        typographyStyle,
        modestMode,
        script,
        voiceFile,
        referenceFile,
        autoAnalyze,
      });
      setStep(1);
      onClose();
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Failed to create project.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-2xl bg-[#12161F] border border-white/10 rounded-xl shadow-2xl overflow-hidden flex flex-col">
        <div className="px-6 py-4 border-b border-white/10 flex items-center justify-between">
          <div>
            <h3 className="text-sm font-semibold text-white">New MotionCraft Project</h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Step {step} of 3 · {step === 1 ? 'Project Format' : step === 2 ? 'Assets & Script' : 'Creative Direction'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-white rounded cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-5 max-h-[70vh] overflow-y-auto">
          {err && (
            <div className="p-3 rounded-md bg-rose-500/15 border border-rose-500/30 text-xs text-rose-200">
              {err}
            </div>
          )}

          {step === 1 && (
            <>
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">Project Name</label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full bg-[#181D29] border border-white/10 rounded-md px-3 py-2 text-sm text-white outline-none focus:border-amber-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">Project Type</label>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {PROJECT_TYPES.map((pt) => (
                    <button
                      key={pt}
                      type="button"
                      onClick={() => setProjectType(pt)}
                      className={`p-2.5 text-left text-xs rounded-md border transition-colors cursor-pointer ${
                        projectType === pt
                          ? 'bg-amber-500/15 border-amber-500 text-amber-300 font-semibold'
                          : 'bg-[#181D29] border-white/10 text-slate-300 hover:border-white/25'
                      }`}
                    >
                      {pt}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">Platform Preset</label>
                  <select
                    value={platformPreset}
                    onChange={(e) => {
                      const preset = e.target.value as PlatformPreset;
                      setPlatformPreset(preset);
                      setAspectRatio(PLATFORM_PRESET_MAP[preset]);
                    }}
                    className="w-full bg-[#181D29] border border-white/10 rounded-md px-3 py-2 text-xs text-white outline-none"
                  >
                    {(Object.keys(PLATFORM_PRESET_MAP) as PlatformPreset[]).map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">Aspect Ratio</label>
                  <select
                    value={aspectRatio}
                    onChange={(e) => setAspectRatio(e.target.value as AspectRatio)}
                    className="w-full bg-[#181D29] border border-white/10 rounded-md px-3 py-2 text-xs text-white outline-none"
                  >
                    {(Object.keys(ASPECT_RATIO_DIMENSIONS) as AspectRatio[]).map((r) => (
                      <option key={r} value={r}>
                        {r} · {ASPECT_RATIO_DIMENSIONS[r].label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </>
          )}

          {step === 2 && (
            <>
              <div className="grid grid-cols-2 gap-3">
                <label className="p-4 border border-dashed border-white/20 hover:border-amber-500/60 rounded-md bg-[#181D29] flex flex-col items-center gap-1.5 cursor-pointer text-center">
                  <Upload className="w-4 h-4 text-amber-400" />
                  <span className="text-xs font-medium text-slate-200">
                    {voiceFile ? voiceFile.name : 'Upload Voice-Over (Optional)'}
                  </span>
                  <span className="text-[11px] text-slate-400">MP3, WAV, M4A, WebM</span>
                  <input
                    type="file"
                    accept="audio/*"
                    className="hidden"
                    onChange={(e) => setVoiceFile(e.target.files?.[0])}
                  />
                </label>

                <label className="p-4 border border-dashed border-white/20 hover:border-amber-500/60 rounded-md bg-[#181D29] flex flex-col items-center gap-1.5 cursor-pointer text-center">
                  <Upload className="w-4 h-4 text-sky-400" />
                  <span className="text-xs font-medium text-slate-200">
                    {referenceFile ? referenceFile.name : 'Reference Video (Optional)'}
                  </span>
                  <span className="text-[11px] text-slate-400">Analyze pacing & style</span>
                  <input
                    type="file"
                    accept="video/*"
                    className="hidden"
                    onChange={(e) => setReferenceFile(e.target.files?.[0])}
                  />
                </label>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Paste Script Manually (or let AI transcribe your uploaded voice-over)
                </label>
                <textarea
                  rows={5}
                  value={script}
                  onChange={(e) => setScript(e.target.value)}
                  placeholder="Example: Consistency isn't loud. It's built in the quiet hours when nobody is watching..."
                  className="w-full bg-[#181D29] border border-white/10 rounded-md p-3 text-xs text-white outline-none focus:border-amber-500 leading-relaxed"
                />
              </div>
            </>
          )}

          {step === 3 && (
            <>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">Tone</label>
                  <select
                    value={tone}
                    onChange={(e) => setTone(e.target.value as ToneStyle)}
                    className="w-full bg-[#181D29] border border-white/10 rounded-md px-2.5 py-2 text-xs text-white outline-none"
                  >
                    {['Emotional', 'Educational', 'Cinematic', 'Minimal', 'Professional', 'Energetic', 'Calm', 'Premium', 'Storytelling'].map((t) => (
                      <option key={t} value={t}>{t}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">Visual Style</label>
                  <select
                    value={visualStyle}
                    onChange={(e) => setVisualStyle(e.target.value as VisualStyle)}
                    className="w-full bg-[#181D29] border border-white/10 rounded-md px-2.5 py-2 text-xs text-white outline-none"
                  >
                    {['Minimal', 'Cinematic', 'Editorial', 'Modern', 'Islamic', 'Corporate', 'Documentary', 'Luxury'].map((v) => (
                      <option key={v} value={v}>{v}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">Typography</label>
                  <select
                    value={typographyStyle}
                    onChange={(e) => setTypographyStyle(e.target.value as TypographyStyle)}
                    className="w-full bg-[#181D29] border border-white/10 rounded-md px-2.5 py-2 text-xs text-white outline-none"
                  >
                    {['Minimal', 'Bold', 'Kinetic', 'Editorial', 'Clean', 'Cinematic'].map((ts) => (
                      <option key={ts} value={ts}>{ts}</option>
                    ))}
                  </select>
                </div>
              </div>

              <label className="p-3.5 rounded-md bg-[#181D29] border border-white/10 flex items-center justify-between cursor-pointer">
                <div>
                  <div className="text-xs font-semibold text-white flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4 text-amber-400" />
                    Enable Modest Content Mode
                  </div>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    Prefer typography, environments, architecture, and voice-only sound design without human faces.
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={modestMode}
                  onChange={(e) => setModestMode(e.target.checked)}
                  className="accent-amber-500 w-4 h-4 cursor-pointer"
                />
              </label>
            </>
          )}
        </div>

        <div className="px-6 py-4 border-t border-white/10 bg-[#0F1219] flex items-center justify-between">
          {step > 1 ? (
            <button
              type="button"
              onClick={() => setStep((s) => (s === 3 ? 2 : 1))}
              className="px-4 py-2 text-xs font-medium text-slate-300 hover:text-white bg-white/5 rounded-md cursor-pointer"
            >
              Back
            </button>
          ) : (
            <div />
          )}

          <div className="flex items-center gap-2">
            {step < 3 ? (
              <button
                type="button"
                onClick={() => setStep((s) => (s === 1 ? 2 : 3))}
                className="px-4 py-2 text-xs font-semibold bg-amber-500 hover:bg-amber-400 text-slate-950 rounded-md cursor-pointer"
              >
                Continue
              </button>
            ) : (
              <>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => void handleCreate(false)}
                  className="px-4 py-2 text-xs font-medium bg-white/5 hover:bg-white/10 border border-white/10 text-slate-200 rounded-md cursor-pointer"
                >
                  Create Blank Timeline
                </button>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => void handleCreate(true)}
                  className="px-4 py-2 text-xs font-semibold bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-slate-950 rounded-md flex items-center gap-1.5 cursor-pointer"
                >
                  {submitting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                  {submitting ? 'Analyzing & Building...' : 'Analyze & Generate Timeline'}
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

/* ==================== EXPORT MODAL ==================== */
interface ExportModalProps {
  open: boolean;
  project: Project;
  progress: ExportProgress | null;
  isExporting: boolean;
  onClose: () => void;
  onStartExport: (config: ExportConfig) => Promise<void>;
}

export const ExportModal: React.FC<ExportModalProps> = ({
  open,
  project,
  progress,
  isExporting,
  onClose,
  onStartExport,
}) => {
  const [resolution, setResolution] = useState<'1080p' | '720p'>('1080p');
  const [quality, setQuality] = useState<'draft' | 'final'>('final');

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-[#12161F] border border-white/10 rounded-xl shadow-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between">
          <div>
            <h3 className="text-sm font-semibold text-white">Export Video</h3>
            <p className="text-xs text-slate-400">
              {project.name} · {project.aspectRatio} · {project.duration.toFixed(1)}s
            </p>
          </div>
          <button
            type="button"
            disabled={isExporting}
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-white rounded cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Resolution</label>
              <select
                value={resolution}
                disabled={isExporting}
                onChange={(e) => setResolution(e.target.value as '1080p' | '720p')}
                className="w-full bg-[#181D29] border border-white/10 rounded px-2.5 py-2 text-xs text-white outline-none"
              >
                <option value="1080p">1080p (Full HD)</option>
                <option value="720p">720p (Fast HD)</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Render Mode</label>
              <select
                value={quality}
                disabled={isExporting}
                onChange={(e) => setQuality(e.target.value as 'draft' | 'final')}
                className="w-full bg-[#181D29] border border-white/10 rounded px-2.5 py-2 text-xs text-white outline-none"
              >
                <option value="final">Final Render (30fps)</option>
                <option value="draft">Draft Preview (24fps)</option>
              </select>
            </div>
          </div>

          {progress && (
            <div className="p-3.5 rounded-md bg-[#181D29] border border-white/10 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-200 font-medium flex items-center gap-1.5">
                  {progress.complete ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                  ) : (
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-amber-400" />
                  )}
                  {progress.stage}
                </span>
                <span className="font-mono-tabular text-amber-400">{progress.percent}%</span>
              </div>
              <div className="w-full h-1.5 bg-white/10 rounded-full overflow-hidden">
                <div
                  className="h-full bg-amber-500 transition-all duration-200"
                  style={{ width: `${progress.percent}%` }}
                />
              </div>
              {progress.error && (
                <div className="text-xs text-rose-300 pt-1">{progress.error}</div>
              )}
              {progress.complete && progress.downloadUrl && (
                <a
                  href={progress.downloadUrl}
                  download={progress.fileName || 'motioncraft-video.mp4'}
                  className="mt-2 w-full py-2 px-3 bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-semibold rounded-md flex items-center justify-center gap-1.5 transition-colors"
                >
                  <Download className="w-3.5 h-3.5" />
                  Download {progress.fileName} (
                  {((progress.fileSizeBytes || 0) / (1024 * 1024)).toFixed(2)} MB)
                </a>
              )}
            </div>
          )}
        </div>

        <div className="px-5 py-3.5 border-t border-white/10 bg-[#0F1219] flex justify-end gap-2">
          <button
            type="button"
            disabled={isExporting}
            onClick={onClose}
            className="px-4 py-2 text-xs font-medium text-slate-300 hover:text-white bg-white/5 rounded-md cursor-pointer"
          >
            Close
          </button>
          <button
            type="button"
            disabled={isExporting}
            onClick={() => void onStartExport({ format: 'mp4', resolution, quality })}
            className="px-4 py-2 text-xs font-semibold bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-slate-950 rounded-md flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            {isExporting ? 'Rendering...' : 'Render MP4'}
          </button>
        </div>
      </div>
    </div>
  );
};

/* ==================== TIMELINE JSON INSPECTOR MODAL ==================== */
interface JsonModalProps {
  open: boolean;
  project: Project;
  onClose: () => void;
  onApplyJson: (updatedProject: Project) => void;
}

export const JsonModal: React.FC<JsonModalProps> = ({ open, project, onClose, onApplyJson }) => {
  const [rawJson, setRawJson] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (open) {
      setRawJson(JSON.stringify(project, null, 2));
      setError('');
    }
  }, [open, project]);

  if (!open) return null;

  const handleSave = () => {
    try {
      const parsed = JSON.parse(rawJson);
      if (!parsed || !Array.isArray(parsed.scenes) || parsed.scenes.length === 0) {
        setError('Invalid timeline JSON: must include a non-empty "scenes" array.');
        return;
      }
      onApplyJson(parsed as Project);
      onClose();
    } catch {
      setError('Syntax error in JSON. Please check commas, quotes, and brackets.');
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-3xl h-[80vh] bg-[#12161F] border border-white/10 rounded-xl shadow-2xl flex flex-col overflow-hidden">
        <div className="px-5 py-3.5 border-b border-white/10 flex items-center justify-between">
          <div>
            <h3 className="text-sm font-semibold text-white">Timeline Project JSON</h3>
            <p className="text-xs text-slate-400">
              Live internal representation consumed by the rendering engine.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-white rounded cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 p-4 flex flex-col min-h-0 gap-2">
          {error && (
            <div className="p-2.5 rounded bg-rose-500/15 border border-rose-500/30 text-xs text-rose-200">
              {error}
            </div>
          )}
          <textarea
            value={rawJson}
            onChange={(e) => setRawJson(e.target.value)}
            spellCheck={false}
            className="flex-1 w-full bg-[#0A0C10] border border-white/10 rounded-md p-3 font-mono-tabular text-xs text-slate-200 outline-none focus:border-amber-500 resize-none"
          />
        </div>

        <div className="px-5 py-3.5 border-t border-white/10 bg-[#0F1219] flex justify-end gap-2">
          <button
            type="button"
            onClick={() => void navigator.clipboard.writeText(rawJson)}
            className="px-3.5 py-2 text-xs font-medium text-slate-300 hover:text-white bg-white/5 rounded-md cursor-pointer"
          >
            Copy JSON
          </button>
          <button
            type="button"
            onClick={handleSave}
            className="px-4 py-2 text-xs font-semibold bg-amber-500 hover:bg-amber-400 text-slate-950 rounded-md cursor-pointer"
          >
            Apply JSON to Timeline
          </button>
        </div>
      </div>
    </div>
  );
};
