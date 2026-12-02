import { BrandKit, Project, Scene, StudioTemplate } from '../types/studio';

export function formatTimecode(seconds: number): string {
  const safe = Math.max(0, seconds);
  const mins = Math.floor(safe / 60);
  const secs = Math.floor(safe % 60);
  const tenths = Math.floor((safe % 1) * 10);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${tenths}`;
}

export function recalcTimelineDurations(scenes: Scene[]): { scenes: Scene[]; duration: number } {
  let cursor = 0;
  const updated = scenes.map((scene) => {
    const dur = Math.max(0.8, Number((scene.end - scene.start).toFixed(2)));
    const start = Number(cursor.toFixed(2));
    const end = Number((cursor + dur).toFixed(2));
    cursor = end;
    return { ...scene, start, end };
  });
  return { scenes: updated, duration: Number(cursor.toFixed(2)) };
}

export function splitSceneAtTime(scenes: Scene[], sceneId: string, splitTime: number): Scene[] {
  const idx = scenes.findIndex((s) => s.id === sceneId);
  if (idx === -1) return scenes;
  const target = scenes[idx];
  const dur = target.end - target.start;
  if (dur < 1.6) return scenes;

  const localSplit =
    splitTime > target.start + 0.6 && splitTime < target.end - 0.6
      ? splitTime
      : target.start + dur / 2;

  const words = target.text.trim().split(/\s+/);
  const midWord = Math.max(1, Math.floor(words.length / 2));
  const firstText = words.length > 1 ? words.slice(0, midWord).join(' ') : target.text;
  const secondText = words.length > 1 ? words.slice(midWord).join(' ') : target.text;

  const first: Scene = {
    ...target,
    end: Number(localSplit.toFixed(2)),
    text: firstText,
  };

  const second: Scene = {
    ...structuredClone(target),
    id: `scene_${Date.now().toString(36)}`,
    start: Number(localSplit.toFixed(2)),
    text: secondText,
  };

  const next = [...scenes];
  next.splice(idx, 1, first, second);
  return recalcTimelineDurations(next).scenes;
}

export function duplicateSceneById(scenes: Scene[], sceneId: string): Scene[] {
  const idx = scenes.findIndex((s) => s.id === sceneId);
  if (idx === -1) return scenes;
  const copy = structuredClone(scenes[idx]);
  copy.id = `scene_${Date.now().toString(36)}`;
  const next = [...scenes];
  next.splice(idx + 1, 0, copy);
  return recalcTimelineDurations(next).scenes;
}

export function deleteSceneById(scenes: Scene[], sceneId: string): Scene[] {
  if (scenes.length <= 1) return scenes;
  const filtered = scenes.filter((s) => s.id !== sceneId);
  return recalcTimelineDurations(filtered).scenes;
}

export function reorderScenesById(scenes: Scene[], sourceId: string, targetId: string): Scene[] {
  if (sourceId === targetId) return scenes;
  const fromIdx = scenes.findIndex((s) => s.id === sourceId);
  const toIdx = scenes.findIndex((s) => s.id === targetId);
  if (fromIdx === -1 || toIdx === -1) return scenes;
  const next = [...scenes];
  const [moved] = next.splice(fromIdx, 1);
  next.splice(toIdx, 0, moved);
  return recalcTimelineDurations(next).scenes;
}

export function createBlankScene(afterScene?: Scene): Scene {
  const start = afterScene ? afterScene.end : 0;
  return {
    id: `scene_${Date.now().toString(36)}`,
    role: 'body',
    start,
    end: Number((start + 3.0).toFixed(2)),
    voiceText: 'New scene reflection.',
    text: 'New scene reflection.',
    emphasisWords: ['reflection'],
    emotionalIntensity: 0.65,
    typography: afterScene
      ? { ...afterScene.typography }
      : {
          fontFamily: 'Playfair Display',
          fontSize: 64,
          fontWeight: 600,
          textColor: '#F5F2EB',
          highlightColor: '#D99B52',
          highlightBgColor: 'rgba(217, 155, 82, 0.16)',
          alignment: 'center',
          position: 'center',
          tracking: 0,
          lineHeight: 1.24,
          uppercase: false,
          emphasisFontFamily: 'Playfair Display',
          emphasisScale: 1.15,
        },
    animation: {
      scope: 'word',
      animationIn: 'word_by_word',
      animationOut: 'fade_out',
      duration: 0.9,
      emphasisAnimation: 'highlight_sweep',
      staggerDelay: 0.08,
    },
    visual: {
      visualType: 'typography',
      visualPrompt: 'Minimal obsidian frame with subtle warm glow.',
      visualTreatment: 'clean',
      cameraMovement: 'none',
      backgroundColor: afterScene?.visual.backgroundColor || '#0C0E13',
      backgroundGradient: 'radial-gradient(circle at 50% 45%, #1A1D26 0%, #0C0E13 78%)',
      patternOverlay: 'radial_glow',
    },
    transition: {
      type: 'crossfade',
      duration: 0.45,
    },
    effects: {
      opacity: 1,
      blur: 0,
      scale: 1,
      rotation: 0,
      shadow: 0.4,
      glow: 0.15,
      filmGrain: 0.16,
    },
    sfxCue: 'whoosh',
  };
}

export function applyBrandKitToProject(project: Project, kit: BrandKit): Project {
  const scenes = project.scenes.map((scene) => ({
    ...scene,
    typography: {
      ...scene.typography,
      fontFamily: scene.role === 'hook' || scene.role === 'emphasis' ? kit.headingFont : kit.bodyFont,
      emphasisFontFamily: kit.headingFont,
      textColor: kit.primaryColor,
      highlightColor: kit.accentColor,
      highlightBgColor: `${kit.accentColor}26`,
    },
    visual: {
      ...scene.visual,
      backgroundColor: kit.backgroundColor,
    },
  }));

  return {
    ...project,
    brandKit: { ...kit },
    captions: {
      ...project.captions,
      fontFamily: kit.captionFont,
      textColor: kit.primaryColor,
      highlightColor: kit.accentColor,
      useBrandColors: true,
    },
    scenes,
    updatedAt: new Date().toISOString(),
  };
}

export function applyTemplateToProject(project: Project, template: StudioTemplate): Project {
  // Preserves existing scene CONTENT and TIMING while updating STYLE, TYPOGRAPHY, ANIMATION, and CAPTION PRESET
  const scenes = project.scenes.map((scene) => ({
    ...scene,
    typography: {
      ...scene.typography,
      fontFamily: scene.role === 'hook' || scene.role === 'emphasis' ? template.fonts.heading : template.fonts.body,
      emphasisFontFamily: template.fonts.heading,
      textColor: template.palette.primary,
      highlightColor: template.palette.accent,
      highlightBgColor: `${template.palette.accent}26`,
    },
    animation: {
      ...scene.animation,
      animationIn: template.defaultAnimationIn,
    },
    transition: {
      ...scene.transition,
      type: template.defaultTransition,
    },
    visual: {
      ...scene.visual,
      backgroundColor: template.palette.background,
    },
  }));

  return {
    ...project,
    aspectRatio: template.aspectRatio,
    direction: {
      ...project.direction,
      tone: template.tone,
      visualStyle: template.visualStyle,
      typographyStyle: template.typographyStyle,
      modestMode: template.modestRecommended ? true : project.direction.modestMode,
    },
    brandKit: {
      ...project.brandKit,
      backgroundColor: template.palette.background,
      primaryColor: template.palette.primary,
      secondaryColor: template.palette.secondary,
      accentColor: template.palette.accent,
      headingFont: template.fonts.heading,
      bodyFont: template.fonts.body,
      captionFont: template.fonts.caption,
      brandStyle: template.visualStyle,
    },
    captions: {
      ...project.captions,
      preset: template.captionPreset,
      fontFamily: template.fonts.caption,
      textColor: template.palette.primary,
      highlightColor: template.palette.accent,
    },
    scenes,
    updatedAt: new Date().toISOString(),
  };
}
