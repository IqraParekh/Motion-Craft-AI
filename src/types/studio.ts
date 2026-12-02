export type ProjectType =
  | 'AI Video Generator'
  | 'Voice-over Reel'
  | 'Reference Video Recreation'
  | 'Social Media Reel'
  | 'Typography Video'
  | 'Promotional Video';

export type AspectRatio = '9:16' | '1:1' | '16:9' | '4:5';

export type PlatformPreset =
  | 'Instagram Reel'
  | 'Instagram Post'
  | 'YouTube'
  | 'YouTube Shorts'
  | 'TikTok';

export type ToneStyle =
  | 'Emotional'
  | 'Educational'
  | 'Cinematic'
  | 'Minimal'
  | 'Professional'
  | 'Energetic'
  | 'Calm'
  | 'Premium'
  | 'Storytelling';

export type VisualStyle =
  | 'Minimal'
  | 'Cinematic'
  | 'Editorial'
  | 'Modern'
  | 'Islamic'
  | 'Corporate'
  | 'Documentary'
  | 'Luxury';

export type TypographyStyle =
  | 'Minimal'
  | 'Bold'
  | 'Kinetic'
  | 'Editorial'
  | 'Clean'
  | 'Cinematic';

export type KineticAnimationType =
  | 'fade_in'
  | 'fade_out'
  | 'slide_left'
  | 'slide_right'
  | 'slide_up'
  | 'slide_down'
  | 'scale_in'
  | 'scale_out'
  | 'pop'
  | 'typewriter'
  | 'word_by_word'
  | 'letter_by_letter'
  | 'character_stagger'
  | 'mask_reveal'
  | 'blur_to_sharp'
  | 'tracking_expansion'
  | 'tracking_contraction'
  | 'bounce'
  | 'elastic'
  | 'highlight_sweep'
  | 'underline_animation'
  | 'text_splitting'
  | 'text_morphing'
  | 'emphasis';

export type AnimationScope = 'sentence' | 'word' | 'character';

export type EmphasisAnimationType =
  | 'none'
  | 'scale_pop'
  | 'glow_pulse'
  | 'highlight_sweep'
  | 'underline_draw'
  | 'color_shift';

export type TransitionType =
  | 'none'
  | 'crossfade'
  | 'slide_left'
  | 'slide_up'
  | 'zoom_blur'
  | 'wipe'
  | 'film_flash';

export type VisualType =
  | 'typography'
  | 'user_image'
  | 'user_video'
  | 'ai_visual'
  | 'motion_graphic'
  | 'abstract';

export type CameraMovement =
  | 'none'
  | 'slow_zoom_in'
  | 'slow_zoom_out'
  | 'pan_left'
  | 'pan_right'
  | 'drift';

export type PatternOverlay =
  | 'none'
  | 'grain'
  | 'grid'
  | 'radial_glow'
  | 'vignette'
  | 'geometric';

export type SfxCue = 'none' | 'whoosh' | 'rise' | 'chime' | 'pulse' | 'click';

export type CaptionPreset =
  | 'Minimal'
  | 'Bold'
  | 'Cinematic'
  | 'Editorial'
  | 'Social Media'
  | 'Kinetic'
  | 'Premium';

export type AssetCategory =
  | 'voice'
  | 'reference'
  | 'video'
  | 'image'
  | 'logo'
  | 'bg_video'
  | 'music'
  | 'sfx';

export interface MediaAsset {
  id: string;
  name: string;
  category: AssetCategory;
  url: string;
  mimeType: string;
  duration?: number;
  size: number;
  width?: number;
  height?: number;
  thumbnailUrl?: string;
}

export interface BrandKit {
  logoUrl?: string;
  logoPosition: 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right' | 'none';
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  backgroundColor: string;
  headingFont: string;
  bodyFont: string;
  captionFont: string;
  brandStyle: VisualStyle;
}

export interface AudioSettings {
  musicEnabled: boolean;
  sfxEnabled: boolean;
  voiceEnhancement: boolean;
  noMusicMode: boolean;
  voiceVolume: number;
  musicVolume: number;
  sfxVolume: number;
  duckingAmount: number;
  voiceAssetId?: string;
  musicAssetId?: string;
  ambientAssetId?: string;
}

export interface CaptionSettings {
  enabled: boolean;
  preset: CaptionPreset;
  mode: 'word' | 'sentence';
  highlightKeywords: boolean;
  position: 'bottom' | 'center' | 'top';
  safeAreaMargin: number;
  fontFamily: string;
  fontSize: number;
  textColor: string;
  highlightColor: string;
  useBrandColors: boolean;
}

export interface SceneTypography {
  fontFamily: string;
  fontSize: number;
  fontWeight: number;
  textColor: string;
  highlightColor: string;
  highlightBgColor: string;
  alignment: 'left' | 'center' | 'right';
  position: 'top' | 'center' | 'bottom';
  tracking: number;
  lineHeight: number;
  uppercase: boolean;
  emphasisFontFamily: string;
  emphasisScale: number;
}

export interface SceneAnimation {
  scope: AnimationScope;
  animationIn: KineticAnimationType;
  animationOut: KineticAnimationType;
  duration: number;
  emphasisAnimation: EmphasisAnimationType;
  staggerDelay: number;
}

export interface SceneVisual {
  visualType: VisualType;
  assetId?: string;
  imageUrl?: string;
  visualPrompt: string;
  visualTreatment: 'dark_scrim' | 'blur_backdrop' | 'clean' | 'split' | 'frame';
  cameraMovement: CameraMovement;
  backgroundColor: string;
  backgroundGradient: string;
  patternOverlay: PatternOverlay;
}

export interface SceneEffects {
  opacity: number;
  blur: number;
  scale: number;
  rotation: number;
  shadow: number;
  glow: number;
  filmGrain: number;
}

export interface Scene {
  id: string;
  role: 'hook' | 'body' | 'emphasis' | 'cta' | 'pause';
  start: number;
  end: number;
  voiceText: string;
  text: string;
  emphasisWords: string[];
  emotionalIntensity: number;
  typography: SceneTypography;
  animation: SceneAnimation;
  visual: SceneVisual;
  transition: {
    type: TransitionType;
    duration: number;
  };
  effects: SceneEffects;
  sfxCue: SfxCue;
}

export interface ReferenceStyleProfile {
  pacing: 'Fast' | 'Medium' | 'Slow';
  typography: TypographyStyle;
  avgSceneDuration: number;
  cutFrequency: string;
  transitionStyle: TransitionType;
  captionStyle: CaptionPreset;
  colorTreatment: string;
  cameraMovement: CameraMovement;
  visualIntensity: 'Low' | 'Medium' | 'High';
  typographyPlacement: 'top' | 'center' | 'bottom';
  summary: string;
}

export interface CreativeDirection {
  tone: ToneStyle;
  visualStyle: VisualStyle;
  typographyStyle: TypographyStyle;
  modestMode: boolean;
  directorPrompt: string;
  script: string;
}

export interface Project {
  id: string;
  name: string;
  projectType: ProjectType;
  aspectRatio: AspectRatio;
  platformPreset: PlatformPreset;
  duration: number;
  createdAt: string;
  updatedAt: string;
  direction: CreativeDirection;
  brandKit: BrandKit;
  audio: AudioSettings;
  captions: CaptionSettings;
  referenceProfile?: ReferenceStyleProfile;
  scenes: Scene[];
}

export interface VoiceAnalysisResult {
  transcript: string;
  hook: string;
  cta: string;
  detectedPauses: Array<{ start: number; end: number; reason: string }>;
  keywords: string[];
  overallTone: ToneStyle;
  pacing: 'Fast' | 'Medium' | 'Slow';
  scenes: Scene[];
}

export type TemplateCategory =
  | 'FUAD'
  | 'Educational'
  | 'Islamic'
  | 'Corporate'
  | 'Announcement'
  | 'Quote'
  | 'Storytelling'
  | 'Podcast'
  | 'Webinar'
  | 'Product'
  | 'Emotional'
  | 'Promotional';

export interface StudioTemplate {
  id: string;
  name: string;
  category: TemplateCategory;
  description: string;
  aspectRatio: AspectRatio;
  tone: ToneStyle;
  visualStyle: VisualStyle;
  typographyStyle: TypographyStyle;
  modestRecommended: boolean;
  palette: {
    background: string;
    primary: string;
    secondary: string;
    accent: string;
  };
  fonts: {
    heading: string;
    body: string;
    caption: string;
  };
  defaultAnimationIn: KineticAnimationType;
  defaultTransition: TransitionType;
  captionPreset: CaptionPreset;
  sampleHook: string;
}

export interface ExportConfig {
  format: 'mp4';
  resolution: '1080p' | '720p';
  quality: 'draft' | 'final';
}

export interface ExportProgress {
  stage: string;
  percent: number;
  complete: boolean;
  error?: string;
  downloadUrl?: string;
  fileName?: string;
  fileSizeBytes?: number;
  mimeType?: string;
}

export const ASPECT_RATIO_DIMENSIONS: Record<
  AspectRatio,
  { width: number; height: number; label: string; preset: PlatformPreset }
> = {
  '9:16': { width: 1080, height: 1920, label: '1080 × 1920', preset: 'Instagram Reel' },
  '1:1': { width: 1080, height: 1080, label: '1080 × 1080', preset: 'Instagram Post' },
  '16:9': { width: 1920, height: 1080, label: '1920 × 1080', preset: 'YouTube' },
  '4:5': { width: 1080, height: 1350, label: '1080 × 1350', preset: 'Instagram Post' },
};

export const PLATFORM_PRESET_MAP: Record<PlatformPreset, AspectRatio> = {
  'Instagram Reel': '9:16',
  'Instagram Post': '4:5',
  YouTube: '16:9',
  'YouTube Shorts': '9:16',
  TikTok: '9:16',
};

export const STUDIO_FONTS = [
  'Plus Jakarta Sans',
  'Outfit',
  'Playfair Display',
  'Cormorant Garamond',
  'Oswald',
  'DM Sans',
  'JetBrains Mono',
];
