import { useCallback, useEffect, useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, X } from 'lucide-react';
import { LeftPanelTab, LeftSidebar } from './components/LeftSidebar';
import { ExportModal, JsonModal, NewProjectModal } from './components/Modals';
import { RightInspector } from './components/RightInspector';
import { TimelineEditor } from './components/TimelineEditor';
import { TopBar } from './components/TopBar';
import { VideoPreview } from './components/VideoPreview';
import { BUILT_IN_ASSETS, createDemoProject } from './data/demoProject';
import { StudioAudioEngine } from './engine/audioEngine';
import { exportProjectVideo } from './engine/exporter';
import {
  extractVideoFrames,
  fileToBase64,
  getAudioDuration,
  getImageDimensions,
} from './engine/videoUtils';
import {
  analyzeReferenceVideo,
  executeAiCommand,
  regenerateSingleScene,
  runAiDirector,
  serializeAssetsForPrompt,
  synthesizeVoiceOver,
  transcribeAndAnalyze,
} from './services/aiService';
import {
  ASPECT_RATIO_DIMENSIONS,
  AssetCategory,
  AspectRatio,
  BrandKit,
  ExportConfig,
  ExportProgress,
  MediaAsset,
  PlatformPreset,
  Project,
  ProjectType,
  Scene,
  SfxCue,
  StudioTemplate,
  ToneStyle,
  TypographyStyle,
  VisualStyle,
} from './types/studio';
import {
  applyBrandKitToProject,
  applyTemplateToProject,
  createBlankScene,
  deleteSceneById,
  duplicateSceneById,
  recalcTimelineDurations,
  reorderScenesById,
  splitSceneAtTime,
} from './utils/timelineUtils';

const STORAGE_KEY = 'motioncraft_ai_projects_v1';

interface ToastBanner {
  id: string;
  kind: 'info' | 'error';
  message: string;
}

function loadInitialProjects(): Project[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch {
    // Fallback to demo project
  }
  return [createDemoProject()];
}

export default function App() {
  const [projects, setProjects] = useState<Project[]>(loadInitialProjects);
  const [activeProjectId, setActiveProjectId] = useState<string>(() => loadInitialProjects()[0].id);

  const project = projects.find((p) => p.id === activeProjectId) || projects[0];

  const [undoStack, setUndoStack] = useState<Project[]>([]);
  const [redoStack, setRedoStack] = useState<Project[]>([]);

  const [assets, setAssets] = useState<MediaAsset[]>(BUILT_IN_ASSETS);
  const [leftTab, setLeftTab] = useState<LeftPanelTab>('director');
  const [selectedSceneId, setSelectedSceneId] = useState<string>(project.scenes[0]?.id || 'scene_01');
  const [currentTime, setCurrentTime] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [isFullscreenPreview, setIsFullscreenPreview] = useState<boolean>(false);

  const [isBusy, setIsBusy] = useState<boolean>(false);
  const [busyMessage, setBusyMessage] = useState<string>('');
  const [isCommandRunning, setIsCommandRunning] = useState<boolean>(false);
  const [isRegeneratingScene, setIsRegeneratingScene] = useState<boolean>(false);

  const [newProjectOpen, setNewProjectOpen] = useState<boolean>(false);
  const [exportOpen, setExportOpen] = useState<boolean>(false);
  const [jsonOpen, setJsonOpen] = useState<boolean>(false);
  const [isExporting, setIsExporting] = useState<boolean>(false);
  const [exportProgress, setExportProgress] = useState<ExportProgress | null>(null);
  const [toast, setToast] = useState<ToastBanner | null>(null);

  const audioEngineRef = useRef<StudioAudioEngine | null>(null);
  const lastVoiceFileRef = useRef<{ file: File; assetId: string } | null>(null);

  const showToast = useCallback((kind: 'info' | 'error', message: string) => {
    setToast({ id: Date.now().toString(), kind, message });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 5500);
    return () => clearTimeout(timer);
  }, [toast]);

  // Persist projects cleanly
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(projects));
    } catch {
      // Ignore storage quota issues
    }
  }, [projects]);

  // Keep selectedSceneId valid
  useEffect(() => {
    if (!project.scenes.some((s) => s.id === selectedSceneId)) {
      setSelectedSceneId(project.scenes[0]?.id || '');
    }
  }, [project, selectedSceneId]);

  const commitProjectUpdate = useCallback(
    (updater: (prev: Project) => Project, recordHistory = true) => {
      setProjects((prevList) =>
        prevList.map((p) => {
          if (p.id !== project.id) return p;
          const next = updater(p);
          if (recordHistory) {
            setUndoStack((u) => [...u.slice(-39), p]);
            setRedoStack([]);
          }
          return { ...next, updatedAt: new Date().toISOString() };
        })
      );
    },
    [project.id]
  );

  const handleUndo = () => {
    if (undoStack.length === 0) return;
    const previous = undoStack[undoStack.length - 1];
    setUndoStack((u) => u.slice(0, -1));
    setRedoStack((r) => [...r, project]);
    setProjects((list) => list.map((p) => (p.id === project.id ? previous : p)));
  };

  const handleRedo = () => {
    if (redoStack.length === 0) return;
    const next = redoStack[redoStack.length - 1];
    setRedoStack((r) => r.slice(0, -1));
    setUndoStack((u) => [...u, project]);
    setProjects((list) => list.map((p) => (p.id === project.id ? next : p)));
  };

  // Sync audio engine sources when active audio assets change
  useEffect(() => {
    if (!audioEngineRef.current) {
      audioEngineRef.current = new StudioAudioEngine();
    }
    const voiceUrl = assets.find((a) => a.id === project.audio.voiceAssetId)?.url;
    const musicUrl = assets.find((a) => a.id === project.audio.musicAssetId)?.url;
    audioEngineRef.current.syncSources(voiceUrl, musicUrl);
  }, [assets, project.audio.voiceAssetId, project.audio.musicAssetId]);

  // Playback animation loop
  useEffect(() => {
    if (!isPlaying) {
      audioEngineRef.current?.pausePlayback();
      return;
    }

    audioEngineRef.current?.startPlayback(currentTime, project.audio);
    let rafId = 0;
    let lastTs = performance.now();

    const step = (now: number) => {
      const dt = Math.min(0.1, (now - lastTs) / 1000);
      lastTs = now;
      setCurrentTime((prev) => {
        const next = prev + dt;
        if (next >= project.duration) {
          setIsPlaying(false);
          return 0;
        }
        const activeScene = project.scenes.find((s) => next >= s.start && next < s.end);
        audioEngineRef.current?.tick(next, activeScene, project.audio);
        return Number(next.toFixed(3));
      });
      rafId = requestAnimationFrame(step);
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isPlaying, project.duration, project.scenes]);

  const handleSeek = (sec: number) => {
    const clamped = Math.max(0, Math.min(project.duration, sec));
    setCurrentTime(clamped);
    audioEngineRef.current?.seek(clamped);
  };

  const handleTogglePlay = () => {
    if (currentTime >= project.duration - 0.05) {
      setCurrentTime(0);
    }
    setIsPlaying((p) => !p);
  };

  const handleRestart = () => {
    setIsPlaying(false);
    setCurrentTime(0);
    audioEngineRef.current?.seek(0);
  };

  const handlePrevScene = () => {
    const idx = project.scenes.findIndex((s) => currentTime >= s.start && currentTime < s.end);
    const targetIdx = idx > 0 ? idx - 1 : 0;
    const target = project.scenes[targetIdx];
    if (target) {
      setSelectedSceneId(target.id);
      handleSeek(target.start);
    }
  };

  const handleNextScene = () => {
    const idx = project.scenes.findIndex((s) => currentTime >= s.start && currentTime < s.end);
    const targetIdx = idx >= 0 && idx < project.scenes.length - 1 ? idx + 1 : project.scenes.length - 1;
    const target = project.scenes[targetIdx];
    if (target) {
      setSelectedSceneId(target.id);
      handleSeek(target.start);
    }
  };

  // Upload asset handler with validation
  const handleUploadAsset = async (category: AssetCategory, file: File) => {
    const maxBytes = 40 * 1024 * 1024;
    if (file.size > maxBytes) {
      showToast('error', `File "${file.name}" exceeds the 40MB studio upload limit.`);
      return;
    }

    const validAudio = file.type.startsWith('audio/');
    const validVideo = file.type.startsWith('video/');
    const validImage = file.type.startsWith('image/');

    if ((category === 'voice' || category === 'music' || category === 'sfx') && !validAudio) {
      showToast('error', `Unsupported audio file "${file.name}". Please upload MP3, WAV, M4A, or WebM.`);
      return;
    }
    if ((category === 'image' || category === 'logo') && !validImage) {
      showToast('error', `Unsupported image file "${file.name}". Please upload PNG, JPG, WebP, or SVG.`);
      return;
    }
    if ((category === 'video' || category === 'bg_video' || category === 'reference') && !validVideo) {
      showToast('error', `Unsupported video file "${file.name}". Please upload MP4, WebM, or MOV.`);
      return;
    }

    const url = URL.createObjectURL(file);
    let duration: number | undefined;
    let width: number | undefined;
    let height: number | undefined;

    if (validAudio) {
      duration = await getAudioDuration(file);
    } else if (validImage) {
      const dims = await getImageDimensions(url);
      width = dims.width;
      height = dims.height;
    }

    const asset: MediaAsset = {
      id: `asset_${Date.now().toString(36)}`,
      name: file.name,
      category,
      url,
      mimeType: file.type,
      duration,
      size: file.size,
      width,
      height,
      thumbnailUrl: validImage ? url : undefined,
    };

    setAssets((prev) => [asset, ...prev]);

    if (category === 'voice') {
      lastVoiceFileRef.current = { file, assetId: asset.id };
      commitProjectUpdate((p) => ({
        ...p,
        audio: { ...p.audio, voiceAssetId: asset.id },
      }));
      showToast('info', `Voice-over "${file.name}" attached. Click "Analyze & Sync" to generate scenes.`);
    } else if (category === 'music') {
      commitProjectUpdate((p) => ({
        ...p,
        audio: { ...p.audio, musicAssetId: asset.id, musicEnabled: true, noMusicMode: false },
      }));
      showToast('info', `Music "${file.name}" added with automatic speech ducking.`);
    } else if (category === 'logo') {
      commitProjectUpdate((p) => ({
        ...p,
        brandKit: {
          ...p.brandKit,
          logoUrl: url,
          logoPosition: p.brandKit.logoPosition === 'none' ? 'top-right' : p.brandKit.logoPosition,
        },
      }));
      showToast('info', `Brand logo "${file.name}" applied.`);
    } else if (category === 'reference') {
      showToast('info', `Reference video "${file.name}" uploaded. Click "Analyze Reference" in AI Director.`);
    } else {
      showToast('info', `Asset "${file.name}" added to your project library.`);
    }
  };

  const handleAttachAssetToScene = (asset: MediaAsset) => {
    if (asset.category === 'voice') {
      commitProjectUpdate((p) => ({ ...p, audio: { ...p.audio, voiceAssetId: asset.id } }));
      showToast('info', `Set "${asset.name}" as active voice-over track.`);
      return;
    }
    if (asset.category === 'music') {
      commitProjectUpdate((p) => ({
        ...p,
        audio: { ...p.audio, musicAssetId: asset.id, musicEnabled: true, noMusicMode: false },
      }));
      showToast('info', `Set "${asset.name}" as background music.`);
      return;
    }
    if (asset.category === 'logo') {
      commitProjectUpdate((p) => ({
        ...p,
        brandKit: { ...p.brandKit, logoUrl: asset.url },
      }));
      showToast('info', `Updated brand logo.`);
      return;
    }

    const isVideo = asset.category === 'video' || asset.category === 'bg_video';
    commitProjectUpdate((p) => ({
      ...p,
      scenes: p.scenes.map((s) =>
        s.id === selectedSceneId
          ? {
              ...s,
              visual: {
                ...s.visual,
                visualType: isVideo ? 'user_video' : 'user_image',
                assetId: asset.id,
                imageUrl: asset.url,
                visualTreatment: 'dark_scrim',
              },
            }
          : s
      ),
    }));
    showToast('info', `Attached "${asset.name}" to the selected scene.`);
  };

  const handleAnalyzeScriptOrVoice = async () => {
    setIsBusy(true);
    setBusyMessage('Analyzing audio & script...');
    try {
      let audioBase64: string | undefined;
      let audioMimeType: string | undefined;
      let audioDuration: number | undefined;

      if (lastVoiceFileRef.current && lastVoiceFileRef.current.assetId === project.audio.voiceAssetId) {
        const f = lastVoiceFileRef.current.file;
        if (f.size <= 18 * 1024 * 1024) {
          audioBase64 = await fileToBase64(f);
          audioMimeType = f.type;
          audioDuration = await getAudioDuration(f);
        } else {
          showToast('error', 'Audio file is larger than 18MB for inline AI transcription; analyzing your script instead.');
        }
      }

      const result = await transcribeAndAnalyze({
        audioBase64,
        audioMimeType,
        audioDuration,
        script: project.direction.script,
        direction: project.direction,
        brandKit: project.brandKit,
        referenceProfile: project.referenceProfile,
        aspectRatio: project.aspectRatio,
      });

      const recalced = recalcTimelineDurations(result.scenes);
      commitProjectUpdate((p) => ({
        ...p,
        duration: recalced.duration,
        direction: { ...p.direction, script: result.transcript },
        scenes: recalced.scenes,
      }));
      setSelectedSceneId(recalced.scenes[0]?.id || '');
      setCurrentTime(0);
      showToast('info', `Generated ${recalced.scenes.length} synchronized scenes (${recalced.duration.toFixed(1)}s).`);
    } catch (e) {
      showToast('error', e instanceof Error ? e.message : 'Failed to analyze script or voice-over.');
    } finally {
      setIsBusy(false);
      setBusyMessage('');
    }
  };

  const handleRunDirector = async () => {
    setIsBusy(true);
    setBusyMessage('Directing storyboard...');
    try {
      const res = await runAiDirector({
        directorPrompt: project.direction.directorPrompt,
        script: project.direction.script,
        direction: project.direction,
        brandKit: project.brandKit,
        aspectRatio: project.aspectRatio,
        availableAssets: serializeAssetsForPrompt(assets),
      });

      const recalced = recalcTimelineDurations(res.scenes);
      commitProjectUpdate((p) => ({
        ...p,
        name: res.projectName || p.name,
        duration: recalced.duration,
        direction: { ...p.direction, script: res.script || p.direction.script },
        scenes: recalced.scenes,
      }));
      setSelectedSceneId(recalced.scenes[0]?.id || '');
      setCurrentTime(0);
      showToast('info', `AI Director built ${recalced.scenes.length} scenes.`);
    } catch (e) {
      showToast('error', e instanceof Error ? e.message : 'AI Director could not build the timeline.');
    } finally {
      setIsBusy(false);
      setBusyMessage('');
    }
  };

  const handleAnalyzeReference = async (assetId?: string) => {
    const refAsset = assets.find((a) => a.id === assetId) || assets.find((a) => a.category === 'reference');
    if (!refAsset) {
      showToast('error', 'Please upload a reference video first to analyze its editing style.');
      return;
    }

    setIsBusy(true);
    setBusyMessage('Analyzing reference...');
    try {
      const resp = await fetch(refAsset.url);
      const blob = await resp.blob();
      const file = new File([blob], refAsset.name, { type: refAsset.mimeType || 'video/mp4' });
      const extracted = await extractVideoFrames(file, 6);
      const { profile } = await analyzeReferenceVideo(extracted);

      commitProjectUpdate((p) => ({
        ...p,
        referenceProfile: profile,
        captions: { ...p.captions, preset: profile.captionStyle },
      }));
      showToast('info', `Reference analyzed: ${profile.pacing} pacing · ${profile.typography} typography.`);
    } catch (e) {
      showToast('error', e instanceof Error ? e.message : 'Could not analyze reference video.');
    } finally {
      setIsBusy(false);
      setBusyMessage('');
    }
  };

  const handleSynthesizeVoice = async () => {
    const scriptText =
      project.direction.script.trim() || project.scenes.map((s) => s.voiceText || s.text).join(' ');
    if (!scriptText.trim()) {
      showToast('error', 'Please enter a script before synthesizing an AI voice-over.');
      return;
    }

    setIsBusy(true);
    setBusyMessage('Synthesizing voice...');
    try {
      const { audioDataUrl } = await synthesizeVoiceOver({
        text: scriptText,
        voiceName: 'Charon',
        toneStyle: project.direction.tone,
      });

      const res = await fetch(audioDataUrl);
      const blob = await res.blob();
      const dur = await getAudioDuration(blob);
      const voiceAsset: MediaAsset = {
        id: `voice_ai_${Date.now().toString(36)}`,
        name: `${project.name} (AI Voice).wav`,
        category: 'voice',
        url: audioDataUrl,
        mimeType: 'audio/wav',
        duration: dur,
        size: blob.size,
      };
      setAssets((prev) => [voiceAsset, ...prev]);
      commitProjectUpdate((p) => ({
        ...p,
        audio: { ...p.audio, voiceAssetId: voiceAsset.id },
      }));
      showToast('info', `AI Voice-Over synthesized (${dur.toFixed(1)}s) and synced to audio track.`);
    } catch (e) {
      showToast('error', e instanceof Error ? e.message : 'Failed to synthesize voice-over.');
    } finally {
      setIsBusy(false);
      setBusyMessage('');
    }
  };

  const handleRunAiCommand = async (command: string) => {
    setIsCommandRunning(true);
    try {
      const res = await executeAiCommand({ command, project });
      const recalced = recalcTimelineDurations(res.scenes);
      commitProjectUpdate((p) => ({
        ...p,
        duration: recalced.duration,
        direction: {
          ...p.direction,
          modestMode: res.enableModestMode ? true : p.direction.modestMode,
        },
        scenes: recalced.scenes,
      }));
      showToast('info', res.changeSummary);
    } catch (e) {
      showToast('error', e instanceof Error ? e.message : 'Could not apply AI command.');
    } finally {
      setIsCommandRunning(false);
    }
  };

  const handleRegenerateScene = async (
    sceneId: string,
    mode:
      | 'visual'
      | 'typography'
      | 'cinematic'
      | 'minimal'
      | 'emotional'
      | 'dynamic'
      | 'typography_only'
  ) => {
    const target = project.scenes.find((s) => s.id === sceneId);
    if (!target) return;
    setIsRegeneratingScene(true);
    try {
      const { scene: updated } = await regenerateSingleScene({
        scene: target,
        mode,
        direction: project.direction,
        brandKit: project.brandKit,
      });
      commitProjectUpdate((p) => ({
        ...p,
        scenes: p.scenes.map((s) => (s.id === sceneId ? updated : s)),
      }));
      showToast('info', `Scene regenerated (${mode.replace('_', ' ')}).`);
    } catch (e) {
      showToast('error', e instanceof Error ? e.message : 'Failed to regenerate scene.');
    } finally {
      setIsRegeneratingScene(false);
    }
  };

  const handleCreateNewProject = async (params: {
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
  }) => {
    const base = createDemoProject();
    const newId = `proj_${Date.now().toString(36)}`;
    let voiceAssetId: string | undefined;
    let audioBase64: string | undefined;
    let audioMimeType: string | undefined;
    let audioDuration: number | undefined;

    if (params.voiceFile) {
      const url = URL.createObjectURL(params.voiceFile);
      audioDuration = await getAudioDuration(params.voiceFile);
      const va: MediaAsset = {
        id: `asset_${Date.now().toString(36)}_v`,
        name: params.voiceFile.name,
        category: 'voice',
        url,
        mimeType: params.voiceFile.type,
        duration: audioDuration,
        size: params.voiceFile.size,
      };
      setAssets((prev) => [va, ...prev]);
      voiceAssetId = va.id;
      lastVoiceFileRef.current = { file: params.voiceFile, assetId: va.id };
      if (params.voiceFile.size <= 18 * 1024 * 1024) {
        audioBase64 = await fileToBase64(params.voiceFile);
        audioMimeType = params.voiceFile.type;
      }
    }

    let referenceProfile = undefined;
    if (params.referenceFile) {
      const url = URL.createObjectURL(params.referenceFile);
      const ra: MediaAsset = {
        id: `asset_${Date.now().toString(36)}_r`,
        name: params.referenceFile.name,
        category: 'reference',
        url,
        mimeType: params.referenceFile.type,
        size: params.referenceFile.size,
      };
      setAssets((prev) => [ra, ...prev]);
      if (params.autoAnalyze) {
        try {
          const frames = await extractVideoFrames(params.referenceFile, 5);
          const analyzed = await analyzeReferenceVideo(frames);
          referenceProfile = analyzed.profile;
        } catch {
          // Continue without reference profile if extraction fails
        }
      }
    }

    let scenes: Scene[] = [createBlankScene()];
    let script = params.script.trim();

    if (params.autoAnalyze && (script || audioBase64)) {
      const analyzed = await transcribeAndAnalyze({
        audioBase64,
        audioMimeType,
        audioDuration,
        script,
        direction: {
          tone: params.tone,
          visualStyle: params.visualStyle,
          typographyStyle: params.typographyStyle,
          modestMode: params.modestMode,
          directorPrompt: `Create a ${params.projectType} with ${params.tone} tone.`,
          script,
        },
        brandKit: base.brandKit,
        referenceProfile,
        aspectRatio: params.aspectRatio,
      });
      scenes = analyzed.scenes;
      script = analyzed.transcript;
    }

    const recalced = recalcTimelineDurations(scenes);
    const created: Project = {
      ...base,
      id: newId,
      name: params.name,
      projectType: params.projectType,
      aspectRatio: params.aspectRatio,
      platformPreset: params.platformPreset,
      duration: recalced.duration,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      direction: {
        tone: params.tone,
        visualStyle: params.visualStyle,
        typographyStyle: params.typographyStyle,
        modestMode: params.modestMode,
        directorPrompt: `Create a ${params.projectType} with ${params.tone} tone and ${params.typographyStyle} kinetic typography.`,
        script,
      },
      audio: {
        ...base.audio,
        voiceAssetId,
        noMusicMode: params.modestMode,
        musicEnabled: !params.modestMode,
      },
      referenceProfile,
      scenes: recalced.scenes,
    };

    setProjects((prev) => [created, ...prev]);
    setActiveProjectId(created.id);
    setSelectedSceneId(created.scenes[0]?.id || '');
    setCurrentTime(0);
    setUndoStack([]);
    setRedoStack([]);
    showToast('info', `Project "${created.name}" created with ${created.scenes.length} scenes.`);
  };

  const handleStartExport = async (config: ExportConfig) => {
    setIsExporting(true);
    setExportProgress({ stage: 'Preparing render...', percent: 2, complete: false });
    try {
      const result = await exportProjectVideo(project, assets, config, (prog) => {
        setExportProgress(prog);
      });
      setExportProgress(result);
    } catch (e) {
      setExportProgress({
        stage: 'Rendering failed',
        percent: 0,
        complete: false,
        error: e instanceof Error ? e.message : 'An error occurred while rendering video.',
      });
    } finally {
      setIsExporting(false);
    }
  };

  const selectedSceneIdx = Math.max(
    0,
    project.scenes.findIndex((s) => s.id === selectedSceneId)
  );
  const selectedScene = project.scenes[selectedSceneIdx];

  return (
    <div className="h-screen w-screen overflow-hidden flex flex-col bg-[#0B0D11] text-[#E6E8EC]">
      <TopBar
        project={project}
        canUndo={undoStack.length > 0}
        canRedo={redoStack.length > 0}
        isCommandRunning={isCommandRunning}
        onRenameProject={(name) => commitProjectUpdate((p) => ({ ...p, name }), false)}
        onChangeAspectRatio={(aspectRatio: AspectRatio) =>
          commitProjectUpdate((p) => ({
            ...p,
            aspectRatio,
            platformPreset: ASPECT_RATIO_DIMENSIONS[aspectRatio].preset,
          }))
        }
        onUndo={handleUndo}
        onRedo={handleRedo}
        onRunCommand={handleRunAiCommand}
        onOpenNewProject={() => setNewProjectOpen(true)}
        onOpenJson={() => setJsonOpen(true)}
        onToggleFullscreenPreview={() => setIsFullscreenPreview((v) => !v)}
        onOpenExport={() => {
          setExportProgress(null);
          setExportOpen(true);
        }}
      />

      {/* Toast Notification */}
      {toast && (
        <div
          role="status"
          className={`fixed top-16 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-lg border shadow-2xl flex items-center gap-2.5 text-xs max-w-lg ${
            toast.kind === 'error'
              ? 'bg-rose-950/95 border-rose-500/40 text-rose-100'
              : 'bg-[#171C26]/95 border-amber-500/40 text-slate-100'
          }`}
        >
          {toast.kind === 'error' ? (
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
          ) : (
            <CheckCircle2 className="w-4 h-4 text-amber-400 shrink-0" />
          )}
          <span className="leading-snug">{toast.message}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            className="text-slate-400 hover:text-white ml-1 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Main Studio Workspace */}
      <div className="flex-1 flex min-h-0 overflow-hidden">
        <LeftSidebar
          activeTab={leftTab}
          onSelectTab={setLeftTab}
          project={project}
          projects={projects}
          assets={assets}
          isBusy={isBusy}
          busyMessage={busyMessage}
          onSelectProject={(id) => {
            setIsPlaying(false);
            setActiveProjectId(id);
            setCurrentTime(0);
          }}
          onOpenNewProject={() => setNewProjectOpen(true)}
          onLoadDemo={() => {
            const demo = createDemoProject();
            setProjects((prev) => {
              const filtered = prev.filter((p) => p.id !== demo.id);
              return [demo, ...filtered];
            });
            setActiveProjectId(demo.id);
            setSelectedSceneId(demo.scenes[0].id);
            setCurrentTime(0);
            setIsPlaying(false);
            showToast('info', 'Loaded Demo Project: "Marriage & Expectations".');
          }}
          onUploadAsset={handleUploadAsset}
          onAttachAssetToScene={handleAttachAssetToScene}
          onUpdateScript={(script) =>
            commitProjectUpdate((p) => ({ ...p, direction: { ...p.direction, script } }), false)
          }
          onAnalyzeScriptOrVoice={handleAnalyzeScriptOrVoice}
          onUpdateDirection={(patch) =>
            commitProjectUpdate((p) => ({ ...p, direction: { ...p.direction, ...patch } }))
          }
          onRunDirector={handleRunDirector}
          onAnalyzeReference={handleAnalyzeReference}
          onSynthesizeVoice={handleSynthesizeVoice}
          onApplyTemplate={(tpl: StudioTemplate) => {
            commitProjectUpdate((p) => applyTemplateToProject(p, tpl));
            showToast('info', `Applied "${tpl.name}" template while preserving your script & timing.`);
          }}
          onUpdateBrandKit={(kit: BrandKit) =>
            commitProjectUpdate((p) => ({ ...p, brandKit: kit }), false)
          }
          onApplyBrandKit={(kit: BrandKit) => {
            commitProjectUpdate((p) => applyBrandKitToProject(p, kit));
            showToast('info', 'Applied Brand Kit typography & colors across all scenes.');
          }}
          onUpdateAudioSettings={(patch) =>
            commitProjectUpdate((p) => ({ ...p, audio: { ...p.audio, ...patch } }))
          }
          onUpdateCaptionSettings={(patch) =>
            commitProjectUpdate((p) => ({ ...p, captions: { ...p.captions, ...patch } }))
          }
        />

        {/* Center Preview + Bottom Timeline */}
        <div className="flex-1 flex flex-col min-w-0 min-h-0">
          <VideoPreview
            project={project}
            assets={assets}
            currentTime={currentTime}
            isPlaying={isPlaying}
            selectedSceneId={selectedSceneId}
            isFullscreen={isFullscreenPreview}
            onCloseFullscreen={() => setIsFullscreenPreview(false)}
            onTogglePlay={handleTogglePlay}
            onRestart={handleRestart}
            onPrevScene={handlePrevScene}
            onNextScene={handleNextScene}
            onToggleMuteAudio={() =>
              commitProjectUpdate((p) => ({
                ...p,
                audio: {
                  ...p.audio,
                  voiceVolume: p.audio.voiceVolume > 0 ? 0 : 1,
                },
              }))
            }
          />

          <TimelineEditor
            project={project}
            currentTime={currentTime}
            selectedSceneId={selectedSceneId}
            onSeek={handleSeek}
            onSelectScene={setSelectedSceneId}
            onSplitScene={(id) =>
              commitProjectUpdate((p) => {
                const scenes = splitSceneAtTime(p.scenes, id, currentTime);
                const recalced = recalcTimelineDurations(scenes);
                return { ...p, scenes: recalced.scenes, duration: recalced.duration };
              })
            }
            onDuplicateScene={(id) =>
              commitProjectUpdate((p) => {
                const scenes = duplicateSceneById(p.scenes, id);
                const recalced = recalcTimelineDurations(scenes);
                return { ...p, scenes: recalced.scenes, duration: recalced.duration };
              })
            }
            onDeleteScene={(id) =>
              commitProjectUpdate((p) => {
                const scenes = deleteSceneById(p.scenes, id);
                const recalced = recalcTimelineDurations(scenes);
                return { ...p, scenes: recalced.scenes, duration: recalced.duration };
              })
            }
            onAddScene={() =>
              commitProjectUpdate((p) => {
                const last = p.scenes[p.scenes.length - 1];
                const newScene = createBlankScene(last);
                const recalced = recalcTimelineDurations([...p.scenes, newScene]);
                setSelectedSceneId(newScene.id);
                return { ...p, scenes: recalced.scenes, duration: recalced.duration };
              })
            }
            onResizeScene={(id, newDuration) =>
              commitProjectUpdate((p) => {
                const updated = p.scenes.map((s) =>
                  s.id === id ? { ...s, end: Number((s.start + newDuration).toFixed(2)) } : s
                );
                const recalced = recalcTimelineDurations(updated);
                return { ...p, scenes: recalced.scenes, duration: recalced.duration };
              }, false)
            }
            onReorderScenes={(srcId, dstId) =>
              commitProjectUpdate((p) => {
                const scenes = reorderScenesById(p.scenes, srcId, dstId);
                const recalced = recalcTimelineDurations(scenes);
                return { ...p, scenes: recalced.scenes, duration: recalced.duration };
              })
            }
          />
        </div>

        <RightInspector
          scene={selectedScene}
          sceneIndex={selectedSceneIdx}
          assets={assets}
          isRegenerating={isRegeneratingScene}
          onUpdateScene={(id, updater) =>
            commitProjectUpdate((p) => ({
              ...p,
              scenes: p.scenes.map((s) => (s.id === id ? updater(s) : s)),
            }))
          }
          onResizeScene={(id, newDuration) =>
            commitProjectUpdate((p) => {
              const updated = p.scenes.map((s) =>
                s.id === id ? { ...s, end: Number((s.start + newDuration).toFixed(2)) } : s
              );
              const recalced = recalcTimelineDurations(updated);
              return { ...p, scenes: recalced.scenes, duration: recalced.duration };
            })
          }
          onRegenerateScene={handleRegenerateScene}
          onTestSfx={(cue: SfxCue) => {
            if (!audioEngineRef.current) audioEngineRef.current = new StudioAudioEngine();
            audioEngineRef.current.playSfx(cue, project.audio.sfxVolume);
          }}
        />
      </div>

      {/* Studio Modals */}
      <NewProjectModal
        open={newProjectOpen}
        onClose={() => setNewProjectOpen(false)}
        onCreateProject={handleCreateNewProject}
      />

      <ExportModal
        open={exportOpen}
        project={project}
        progress={exportProgress}
        isExporting={isExporting}
        onClose={() => setExportOpen(false)}
        onStartExport={handleStartExport}
      />

      <JsonModal
        open={jsonOpen}
        project={project}
        onClose={() => setJsonOpen(false)}
        onApplyJson={(updated) => {
          const recalced = recalcTimelineDurations(updated.scenes);
          commitProjectUpdate(() => ({
            ...updated,
            scenes: recalced.scenes,
            duration: recalced.duration,
          }));
          showToast('info', 'Timeline updated from JSON.');
        }}
      />
    </div>
  );
}
