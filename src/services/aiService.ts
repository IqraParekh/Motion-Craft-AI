import {
  BrandKit,
  CreativeDirection,
  MediaAsset,
  Project,
  ReferenceStyleProfile,
  Scene,
  VoiceAnalysisResult,
} from '../types/studio';

async function postJson<T>(url: string, body: unknown): Promise<T> {
  const resp = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok) {
    throw new Error(data.error || `Request failed (${resp.status}). Please try again.`);
  }
  return data as T;
}

export async function checkAiHealth(): Promise<{ ok: boolean; aiConfigured: boolean }> {
  const resp = await fetch('/api/health');
  if (!resp.ok) return { ok: false, aiConfigured: false };
  return resp.json();
}

export async function transcribeAndAnalyze(params: {
  audioBase64?: string;
  audioMimeType?: string;
  audioDuration?: number;
  script?: string;
  direction: CreativeDirection;
  brandKit: BrandKit;
  referenceProfile?: ReferenceStyleProfile;
  aspectRatio: string;
  targetDuration?: number;
}): Promise<VoiceAnalysisResult> {
  return postJson<VoiceAnalysisResult>('/api/ai/transcribe-analyze', params);
}

export async function runAiDirector(params: {
  directorPrompt: string;
  script?: string;
  direction: CreativeDirection;
  brandKit: BrandKit;
  aspectRatio: string;
  availableAssets: Array<{ id: string; name: string; category: string }>;
}): Promise<{ projectName: string; script: string; scenes: Scene[] }> {
  return postJson('/api/ai/director', params);
}

export async function analyzeReferenceVideo(params: {
  frames: string[];
  duration: number;
  width: number;
  height: number;
}): Promise<{ profile: ReferenceStyleProfile }> {
  return postJson('/api/ai/analyze-reference', params);
}

export async function executeAiCommand(params: {
  command: string;
  project: Project;
}): Promise<{ changeSummary: string; enableModestMode: boolean; scenes: Scene[] }> {
  return postJson('/api/ai/command', params);
}

export async function regenerateSingleScene(params: {
  scene: Scene;
  mode:
    | 'visual'
    | 'typography'
    | 'cinematic'
    | 'minimal'
    | 'emotional'
    | 'dynamic'
    | 'typography_only';
  direction: CreativeDirection;
  brandKit: BrandKit;
}): Promise<{ scene: Scene }> {
  return postJson('/api/ai/regenerate-scene', params);
}

export async function synthesizeVoiceOver(params: {
  text: string;
  voiceName?: 'Puck' | 'Charon' | 'Kore' | 'Fenrir' | 'Zephyr';
  toneStyle?: string;
}): Promise<{ audioDataUrl: string; voiceName: string }> {
  return postJson('/api/ai/tts', params);
}

export function serializeAssetsForPrompt(assets: MediaAsset[]) {
  return assets.map((a) => ({ id: a.id, name: a.name, category: a.category }));
}
