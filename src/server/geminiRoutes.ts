import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import express, { Request, Response } from 'express';

const router = express.Router();

function getAiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function formatAiError(error: unknown): { status: number; message: string } {
  const raw = error instanceof Error ? error.message : String(error ?? 'Unknown AI error');
  const lower = raw.toLowerCase();

  if (lower.includes('api_key_invalid') || lower.includes('permission_denied') || lower.includes('403')) {
    return {
      status: 403,
      message: 'Your Gemini API key appears invalid or lacks permission. Please verify it in Settings > Secrets.',
    };
  }
  if (lower.includes('resource_exhausted') || lower.includes('429') || lower.includes('quota')) {
    return {
      status: 429,
      message: 'AI rate limit or quota reached. Please wait a moment and try again, or check Settings > Secrets.',
    };
  }
  if (lower.includes('404') || lower.includes('not_found')) {
    return {
      status: 404,
      message: 'The requested AI model is currently unavailable. Please try again shortly.',
    };
  }
  if (lower.includes('payload') || lower.includes('too large') || lower.includes('413')) {
    return {
      status: 413,
      message: 'The uploaded media file is too large for direct analysis. Try a shorter clip or compressed file.',
    };
  }
  return {
    status: 500,
    message: 'AI processing encountered an unexpected error. Please verify your input and try again.',
  };
}

const SCENE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    id: { type: Type.STRING },
    role: { type: Type.STRING, description: 'hook | body | emphasis | cta | pause' },
    start: { type: Type.NUMBER },
    end: { type: Type.NUMBER },
    voiceText: { type: Type.STRING },
    text: { type: Type.STRING },
    emphasisWords: { type: Type.ARRAY, items: { type: Type.STRING } },
    emotionalIntensity: { type: Type.NUMBER },
    visualType: {
      type: Type.STRING,
      description: 'typography | user_image | user_video | ai_visual | motion_graphic | abstract',
    },
    visualPrompt: { type: Type.STRING },
    cameraMovement: {
      type: Type.STRING,
      description: 'none | slow_zoom_in | slow_zoom_out | pan_left | pan_right | drift',
    },
    patternOverlay: {
      type: Type.STRING,
      description: 'none | grain | grid | radial_glow | vignette | geometric',
    },
    fontFamily: { type: Type.STRING },
    fontSize: { type: Type.NUMBER },
    fontWeight: { type: Type.NUMBER },
    textColor: { type: Type.STRING },
    highlightColor: { type: Type.STRING },
    position: { type: Type.STRING, description: 'top | center | bottom' },
    alignment: { type: Type.STRING, description: 'left | center | right' },
    animationScope: { type: Type.STRING, description: 'sentence | word | character' },
    animationIn: {
      type: Type.STRING,
      description:
        'fade_in | slide_left | slide_right | slide_up | slide_down | scale_in | pop | typewriter | word_by_word | letter_by_letter | character_stagger | mask_reveal | blur_to_sharp | tracking_expansion | tracking_contraction | bounce | elastic | highlight_sweep | underline_animation | text_splitting | text_morphing | emphasis',
    },
    animationOut: { type: Type.STRING, description: 'fade_out | scale_out | slide_up | slide_left' },
    animationDuration: { type: Type.NUMBER },
    emphasisAnimation: {
      type: Type.STRING,
      description: 'none | scale_pop | glow_pulse | highlight_sweep | underline_draw | color_shift',
    },
    transitionType: {
      type: Type.STRING,
      description: 'none | crossfade | slide_left | slide_up | zoom_blur | wipe | film_flash',
    },
    transitionDuration: { type: Type.NUMBER },
    sfxCue: { type: Type.STRING, description: 'none | whoosh | rise | chime | pulse | click' },
    backgroundColor: { type: Type.STRING },
  },
  required: [
    'id',
    'role',
    'start',
    'end',
    'voiceText',
    'text',
    'emphasisWords',
    'emotionalIntensity',
    'visualType',
    'visualPrompt',
    'cameraMovement',
    'patternOverlay',
    'fontFamily',
    'fontSize',
    'fontWeight',
    'textColor',
    'highlightColor',
    'position',
    'alignment',
    'animationScope',
    'animationIn',
    'animationOut',
    'animationDuration',
    'emphasisAnimation',
    'transitionType',
    'transitionDuration',
    'sfxCue',
    'backgroundColor',
  ],
};

function normalizeSceneFromAi(raw: Record<string, unknown>, idx: number, brandKit?: Record<string, unknown>) {
  const start = typeof raw.start === 'number' && Number.isFinite(raw.start) ? Math.max(0, raw.start) : idx * 3.5;
  const end =
    typeof raw.end === 'number' && Number.isFinite(raw.end) && raw.end > start + 0.5 ? raw.end : start + 3.5;

  const bg =
    typeof raw.backgroundColor === 'string' && raw.backgroundColor.startsWith('#')
      ? raw.backgroundColor
      : (brandKit?.backgroundColor as string) || '#0C0E13';

  const textColor =
    typeof raw.textColor === 'string' && raw.textColor.startsWith('#')
      ? raw.textColor
      : (brandKit?.primaryColor as string) || '#F5F2EB';

  const highlightColor =
    typeof raw.highlightColor === 'string' && raw.highlightColor.startsWith('#')
      ? raw.highlightColor
      : (brandKit?.accentColor as string) || '#D99B52';

  return {
    id: typeof raw.id === 'string' && raw.id ? raw.id : `scene_${String(idx + 1).padStart(2, '0')}`,
    role: (['hook', 'body', 'emphasis', 'cta', 'pause'].includes(String(raw.role))
      ? raw.role
      : 'body') as 'hook' | 'body' | 'emphasis' | 'cta' | 'pause',
    start: Number(start.toFixed(2)),
    end: Number(end.toFixed(2)),
    voiceText: String(raw.voiceText ?? raw.text ?? ''),
    text: String(raw.text ?? raw.voiceText ?? ''),
    emphasisWords: Array.isArray(raw.emphasisWords) ? raw.emphasisWords.map(String) : [],
    emotionalIntensity:
      typeof raw.emotionalIntensity === 'number' ? Math.min(1, Math.max(0, raw.emotionalIntensity)) : 0.65,
    typography: {
      fontFamily: String(raw.fontFamily || brandKit?.headingFont || 'Playfair Display'),
      fontSize: typeof raw.fontSize === 'number' ? Math.min(120, Math.max(28, raw.fontSize)) : 64,
      fontWeight: typeof raw.fontWeight === 'number' ? raw.fontWeight : 600,
      textColor,
      highlightColor,
      highlightBgColor: `${highlightColor}26`,
      alignment: (['left', 'center', 'right'].includes(String(raw.alignment)) ? raw.alignment : 'center') as
        | 'left'
        | 'center'
        | 'right',
      position: (['top', 'center', 'bottom'].includes(String(raw.position)) ? raw.position : 'center') as
        | 'top'
        | 'center'
        | 'bottom',
      tracking: 0,
      lineHeight: 1.24,
      uppercase: false,
      emphasisFontFamily: String(brandKit?.headingFont || raw.fontFamily || 'Playfair Display'),
      emphasisScale: 1.15,
    },
    animation: {
      scope: (['sentence', 'word', 'character'].includes(String(raw.animationScope))
        ? raw.animationScope
        : 'word') as 'sentence' | 'word' | 'character',
      animationIn: String(raw.animationIn || 'word_by_word'),
      animationOut: String(raw.animationOut || 'fade_out'),
      duration: typeof raw.animationDuration === 'number' ? Math.min(2.5, Math.max(0.3, raw.animationDuration)) : 0.9,
      emphasisAnimation: String(raw.emphasisAnimation || 'highlight_sweep'),
      staggerDelay: 0.08,
    },
    visual: {
      visualType: String(raw.visualType || 'typography'),
      assetId: undefined as string | undefined,
      imageUrl: undefined as string | undefined,
      visualPrompt: String(raw.visualPrompt || 'Minimal obsidian backdrop with subtle radial lighting.'),
      visualTreatment: raw.visualType === 'typography' ? 'clean' : 'dark_scrim',
      cameraMovement: String(raw.cameraMovement || 'slow_zoom_in'),
      backgroundColor: bg,
      backgroundGradient: `radial-gradient(circle at 50% 45%, #1A1D26 0%, ${bg} 78%)`,
      patternOverlay: String(raw.patternOverlay || 'radial_glow'),
    },
    transition: {
      type: String(raw.transitionType || 'crossfade'),
      duration: typeof raw.transitionDuration === 'number' ? Math.min(1.2, Math.max(0.15, raw.transitionDuration)) : 0.45,
    },
    effects: {
      opacity: 1,
      blur: 0,
      scale: 1,
      rotation: 0,
      shadow: 0.45,
      glow: 0.16,
      filmGrain: 0.16,
    },
    sfxCue: String(raw.sfxCue || 'whoosh'),
  };
}

router.get('/health', (_req: Request, res: Response) => {
  const ai = getAiClient();
  res.json({ ok: true, aiConfigured: Boolean(ai) });
});

router.post('/ai/transcribe-analyze', async (req: Request, res: Response) => {
  const ai = getAiClient();
  if (!ai) {
    res.status(400).json({
      error: 'Gemini API key is not configured. Please add GEMINI_API_KEY in Settings > Secrets.',
    });
    return;
  }

  try {
    const {
      audioBase64,
      audioMimeType,
      audioDuration,
      script,
      direction,
      brandKit,
      referenceProfile,
      aspectRatio,
      targetDuration,
    } = req.body ?? {};

    let transcript = typeof script === 'string' ? script.trim() : '';

    if (typeof audioBase64 === 'string' && audioBase64.length > 0) {
      if (typeof audioMimeType !== 'string' || !audioMimeType.startsWith('audio/')) {
        res.status(400).json({ error: 'Unsupported audio file format. Please upload MP3, WAV, M4A, or WebM audio.' });
        return;
      }

      const transcribeResp = await ai.models.generateContent({
        model: 'gemini-3.5-transcribe',
        contents: {
          parts: [
            {
              inlineData: {
                mimeType: audioMimeType,
                data: audioBase64,
              },
            },
            {
              text: 'Transcribe this voice-over audio verbatim with accurate punctuation and natural sentence breaks.',
            },
          ],
        },
      });
      transcript = (transcribeResp.text ?? '').trim() || transcript;
    }

    if (!transcript) {
      res.status(400).json({ error: 'Please upload a voice-over audio file or enter a script to analyze.' });
      return;
    }

    const durationHint =
      typeof audioDuration === 'number' && audioDuration > 1
        ? audioDuration
        : typeof targetDuration === 'number' && targetDuration > 2
          ? targetDuration
          : Math.max(12, Math.min(60, Math.round(transcript.split(/\s+/).length * 0.45)));

    const modestConstraint = direction?.modestMode
      ? 'CRITICAL MODEST CONTENT MODE: Do NOT include human faces, revealing imagery, or inappropriate scenes. Prefer typography-only scenes, empty architectural interiors, objects, nature, books, light shadows, and abstract motion graphics.'
      : '';

    const refInstruction = referenceProfile
      ? `Follow this Reference Video editing profile: pacing=${referenceProfile.pacing}, avgSceneDuration=${referenceProfile.avgSceneDuration}s, typographyStyle=${referenceProfile.typography}, transition=${referenceProfile.transitionStyle}, placement=${referenceProfile.typographyPlacement}.`
      : '';

    const prompt = `Analyze this voice-over transcript and produce a synchronized short-form video storyboard and kinetic typography timeline.

Transcript:
"""
${transcript}
"""

Target total duration: ${durationHint} seconds.
Aspect ratio: ${aspectRatio || '9:16'}.
Tone: ${direction?.tone || 'Emotional'}.
Visual style: ${direction?.visualStyle || 'Minimal'}.
Typography style: ${direction?.typographyStyle || 'Cinematic'}.
Brand colors: background=${brandKit?.backgroundColor || '#0C0E13'}, primary=${brandKit?.primaryColor || '#F5F2EB'}, accent=${brandKit?.accentColor || '#D99B52'}.
Brand heading font: ${brandKit?.headingFont || 'Playfair Display'}.
${modestConstraint}
${refInstruction}

Instructions:
1. Divide the transcript into natural sentences/beats with accurate contiguous timestamps from 0 to ${durationHint} seconds.
2. Identify the HOOK scene, EMPHASIS beats, natural PAUSE moments, and closing CTA.
3. For each scene, pick 1-2 emphasisWords that carry emotional or semantic weight.
4. Decide whether each scene works best as 'typography' (pure kinetic type, do NOT force visuals into every scene), 'motion_graphic', or 'ai_visual', and write a grounded visualPrompt based strictly on the script meaning.
5. Vary kinetic animations thoughtfully (word_by_word, blur_to_sharp, mask_reveal, tracking_expansion, slide_up, character_stagger, scale_in).`;

    const analysisResp = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: prompt,
      config: {
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            hook: { type: Type.STRING },
            cta: { type: Type.STRING },
            overallTone: { type: Type.STRING },
            pacing: { type: Type.STRING },
            keywords: { type: Type.ARRAY, items: { type: Type.STRING } },
            detectedPauses: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  start: { type: Type.NUMBER },
                  end: { type: Type.NUMBER },
                  reason: { type: Type.STRING },
                },
              },
            },
            scenes: {
              type: Type.ARRAY,
              items: SCENE_SCHEMA,
            },
          },
          required: ['hook', 'cta', 'overallTone', 'pacing', 'keywords', 'detectedPauses', 'scenes'],
        },
      },
    });

    const parsed = JSON.parse((analysisResp.text ?? '{}').trim());
    const scenes = Array.isArray(parsed.scenes)
      ? parsed.scenes.map((s: Record<string, unknown>, idx: number) => normalizeSceneFromAi(s, idx, brandKit))
      : [];

    if (scenes.length === 0) {
      res.status(500).json({ error: 'Could not segment the transcript into scenes. Please try refining the script.' });
      return;
    }

    res.json({
      transcript,
      hook: parsed.hook || scenes[0].text,
      cta: parsed.cta || scenes[scenes.length - 1].text,
      overallTone: parsed.overallTone || direction?.tone || 'Emotional',
      pacing: parsed.pacing || 'Medium',
      keywords: Array.isArray(parsed.keywords) ? parsed.keywords : [],
      detectedPauses: Array.isArray(parsed.detectedPauses) ? parsed.detectedPauses : [],
      scenes,
    });
  } catch (error) {
    const mapped = formatAiError(error);
    res.status(mapped.status).json({ error: mapped.message });
  }
});

router.post('/ai/director', async (req: Request, res: Response) => {
  const ai = getAiClient();
  if (!ai) {
    res.status(400).json({
      error: 'Gemini API key is not configured. Please add GEMINI_API_KEY in Settings > Secrets.',
    });
    return;
  }

  try {
    const { directorPrompt, script, direction, brandKit, aspectRatio, availableAssets } = req.body ?? {};
    if (typeof directorPrompt !== 'string' || !directorPrompt.trim()) {
      res.status(400).json({ error: 'Please enter a creative direction prompt for the AI Director.' });
      return;
    }

    const assetList = Array.isArray(availableAssets)
      ? availableAssets.map((a: { id: string; name: string; category: string }) => `${a.id}: ${a.name} (${a.category})`).join(', ')
      : 'None';

    const prompt = `You are MotionCraft AI Director — an award-winning short-form motion typography and video director.
Create a complete scene-by-scene storyboard and timeline JSON based on the user's creative instruction and script.

Creative Instruction:
"${directorPrompt.trim()}"

${script ? `User Script:\n"""\n${script}\n"""` : 'No fixed script provided; write a compelling, natural spoken script matching the creative instruction.'}

Creative Direction Settings:
- Aspect Ratio: ${aspectRatio || '9:16'}
- Tone: ${direction?.tone || 'Emotional'}
- Visual Style: ${direction?.visualStyle || 'Minimal'}
- Typography Style: ${direction?.typographyStyle || 'Cinematic'}
- Modest Content Mode: ${direction?.modestMode ? 'ENABLED (NO human faces, NO revealing imagery; prefer typography-only, architecture, objects, nature, light, abstract graphics)' : 'Disabled'}
- Brand Kit Palette: bg=${brandKit?.backgroundColor || '#0C0E13'}, primary=${brandKit?.primaryColor || '#F5F2EB'}, accent=${brandKit?.accentColor || '#D99B52'}
- Brand Heading Font: ${brandKit?.headingFont || 'Playfair Display'}
- Uploaded Assets Available: ${assetList}

Rules:
- Every visual decision must directly reflect the meaning of the spoken script.
- Include strong kinetic typography scenes ('typography') and intentional visual scenes ('ai_visual' or 'motion_graphic'). Do not force imagery into every scene.
- Ensure contiguous timestamps starting at 0.0 seconds.`;

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: prompt,
      config: {
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            projectName: { type: Type.STRING },
            script: { type: Type.STRING },
            scenes: { type: Type.ARRAY, items: SCENE_SCHEMA },
          },
          required: ['projectName', 'script', 'scenes'],
        },
      },
    });

    const parsed = JSON.parse((response.text ?? '{}').trim());
    const scenes = Array.isArray(parsed.scenes)
      ? parsed.scenes.map((s: Record<string, unknown>, idx: number) => normalizeSceneFromAi(s, idx, brandKit))
      : [];

    res.json({
      projectName: parsed.projectName || 'Directed Project',
      script: parsed.script || script || '',
      scenes,
    });
  } catch (error) {
    const mapped = formatAiError(error);
    res.status(mapped.status).json({ error: mapped.message });
  }
});

router.post('/ai/analyze-reference', async (req: Request, res: Response) => {
  const ai = getAiClient();
  if (!ai) {
    res.status(400).json({
      error: 'Gemini API key is not configured. Please add GEMINI_API_KEY in Settings > Secrets.',
    });
    return;
  }

  try {
    const { frames, duration, width, height } = req.body ?? {};
    if (!Array.isArray(frames) || frames.length === 0) {
      res.status(400).json({ error: 'No reference video frames were provided for analysis.' });
      return;
    }

    const imageParts = frames.slice(0, 8).map((f: string) => ({
      inlineData: {
        mimeType: 'image/jpeg',
        data: f.replace(/^data:image\/\w+;base64,/, ''),
      },
    }));

    const textPart = {
      text: `Analyze these chronological frames sampled from a reference video (duration: ${duration || 'unknown'}s, resolution: ${width || '?'}x${height || '?'}).
Extract ONLY the general editing language, visual rhythm, typography treatment, transition style, color treatment, and pacing so we can recreate a fresh original video inspired by its editing style without copying any copyrighted content.
Return structured JSON.`,
    };

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: { parts: [...imageParts, textPart] },
      config: {
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            pacing: { type: Type.STRING, description: 'Fast | Medium | Slow' },
            typography: { type: Type.STRING, description: 'Minimal | Bold | Kinetic | Editorial | Clean | Cinematic' },
            avgSceneDuration: { type: Type.NUMBER },
            cutFrequency: { type: Type.STRING },
            transitionStyle: {
              type: Type.STRING,
              description: 'none | crossfade | slide_left | slide_up | zoom_blur | wipe | film_flash',
            },
            captionStyle: {
              type: Type.STRING,
              description: 'Minimal | Bold | Cinematic | Editorial | Social Media | Kinetic | Premium',
            },
            colorTreatment: { type: Type.STRING },
            cameraMovement: {
              type: Type.STRING,
              description: 'none | slow_zoom_in | slow_zoom_out | pan_left | pan_right | drift',
            },
            visualIntensity: { type: Type.STRING, description: 'Low | Medium | High' },
            typographyPlacement: { type: Type.STRING, description: 'top | center | bottom' },
            summary: { type: Type.STRING },
          },
          required: [
            'pacing',
            'typography',
            'avgSceneDuration',
            'cutFrequency',
            'transitionStyle',
            'captionStyle',
            'colorTreatment',
            'cameraMovement',
            'visualIntensity',
            'typographyPlacement',
            'summary',
          ],
        },
      },
    });

    const profile = JSON.parse((response.text ?? '{}').trim());
    res.json({ profile });
  } catch (error) {
    const mapped = formatAiError(error);
    res.status(mapped.status).json({ error: mapped.message });
  }
});

router.post('/ai/command', async (req: Request, res: Response) => {
  const ai = getAiClient();
  if (!ai) {
    res.status(400).json({
      error: 'Gemini API key is not configured. Please add GEMINI_API_KEY in Settings > Secrets.',
    });
    return;
  }

  try {
    const { command, project } = req.body ?? {};
    if (typeof command !== 'string' || !command.trim() || !project || !Array.isArray(project.scenes)) {
      res.status(400).json({ error: 'Please provide a command and a valid project timeline.' });
      return;
    }

    const compactScenes = project.scenes.map((s: Record<string, unknown>, idx: number) => ({
      index: idx + 1,
      id: s.id,
      role: s.role,
      start: s.start,
      end: s.end,
      voiceText: s.voiceText,
      text: s.text,
      emphasisWords: s.emphasisWords,
      emotionalIntensity: s.emotionalIntensity,
      visual: s.visual,
      typography: s.typography,
      animation: s.animation,
      transition: s.transition,
      sfxCue: s.sfxCue,
    }));

    const prompt = `You are MotionCraft AI Editor Assistant. Modify ONLY what the user requested in the existing timeline, keeping all unrelated scenes and properties intact!
User Command: "${command.trim()}"

Brand Kit: ${JSON.stringify(project.brandKit)}
Direction: ${JSON.stringify(project.direction)}
Current Scenes:
${JSON.stringify(compactScenes)}

Instructions:
- If the user asks to change a specific scene (e.g. "Change Scene 3 to typography only"), only modify that scene.
- If the user asks to "Remove all human faces", convert any face-oriented visualPrompts/visualTypes to modest architectural, object, or typography-only scenes and set modestModeNote.
- If the user asks to "Use the brand colors", apply Brand Kit primaryColor, accentColor, backgroundColor across scenes without altering scene text or timing.
- If the user asks to "Slow down the transitions", increase transitionDuration and shift to smoother crossfade transitions.
- Return the complete updated array of scenes (same count unless explicitly asked to add/remove) plus a concise 1-sentence changeSummary.`;

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: prompt,
      config: {
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            changeSummary: { type: Type.STRING },
            enableModestMode: { type: Type.BOOLEAN },
            scenes: { type: Type.ARRAY, items: SCENE_SCHEMA },
          },
          required: ['changeSummary', 'scenes'],
        },
      },
    });

    const parsed = JSON.parse((response.text ?? '{}').trim());
    const scenes = Array.isArray(parsed.scenes)
      ? parsed.scenes.map((s: Record<string, unknown>, idx: number) => {
          const normalized = normalizeSceneFromAi(s, idx, project.brandKit);
          const prev = project.scenes[idx];
          if (prev?.visual?.assetId && normalized.visual.visualType !== 'typography' && prev.visual.visualType === normalized.visual.visualType) {
            return {
              ...normalized,
              visual: {
                ...normalized.visual,
                assetId: prev.visual.assetId,
                imageUrl: prev.visual.imageUrl,
              },
            };
          }
          return normalized;
        })
      : project.scenes;

    res.json({
      changeSummary: parsed.changeSummary || 'Timeline updated.',
      enableModestMode: Boolean(parsed.enableModestMode),
      scenes,
    });
  } catch (error) {
    const mapped = formatAiError(error);
    res.status(mapped.status).json({ error: mapped.message });
  }
});

router.post('/ai/regenerate-scene', async (req: Request, res: Response) => {
  const ai = getAiClient();
  if (!ai) {
    res.status(400).json({
      error: 'Gemini API key is not configured. Please add GEMINI_API_KEY in Settings > Secrets.',
    });
    return;
  }

  try {
    const { scene, mode, direction, brandKit } = req.body ?? {};
    if (!scene || typeof mode !== 'string') {
      res.status(400).json({ error: 'Scene data and regeneration mode are required.' });
      return;
    }

    const prompt = `Regenerate ONLY this single scene according to mode="${mode}". Keep its id ("${scene.id}"), start (${scene.start}), end (${scene.end}), and voiceText ("${scene.voiceText}") unchanged unless typography optimization helps clarity.

Mode Guide:
- visual: Refresh visualType, visualPrompt, cameraMovement, patternOverlay based on the script.
- typography: Refresh fontFamily, fontSize, fontWeight, emphasisWords, alignment, tracking.
- cinematic: Deep moody film treatment, slow zoom/drift, serif/editorial typography, crossfade, subtle blur_to_sharp.
- minimal: Clean negative space, high restraint, typography-forward, calm timing.
- emotional: Stronger emphasisWords, expressive highlightColor, deliberate blur_to_sharp or word_by_word reveal.
- dynamic: Energetic kinetic pop/character_stagger/slide_up, tighter animationDuration, zoom_blur or slide transition.
- typography_only: Set visualType="typography", clean backgroundGradient/patternOverlay, remove imagery reliance.

Modest Content Mode: ${direction?.modestMode ? 'ENABLED (NO human faces)' : 'Disabled'}
Brand Kit: ${JSON.stringify(brandKit)}
Current Scene: ${JSON.stringify(scene)}`;

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: prompt,
      config: {
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        responseMimeType: 'application/json',
        responseSchema: SCENE_SCHEMA,
      },
    });

    const parsed = JSON.parse((response.text ?? '{}').trim());
    const updated = normalizeSceneFromAi(parsed, 0, brandKit);
    updated.id = scene.id;
    updated.start = scene.start;
    updated.end = scene.end;
    if (mode !== 'typography_only' && mode !== 'visual' && scene.visual?.imageUrl) {
      updated.visual.imageUrl = scene.visual.imageUrl;
      updated.visual.assetId = scene.visual.assetId;
    }

    res.json({ scene: updated });
  } catch (error) {
    const mapped = formatAiError(error);
    res.status(mapped.status).json({ error: mapped.message });
  }
});

router.post('/ai/tts', async (req: Request, res: Response) => {
  const ai = getAiClient();
  if (!ai) {
    res.status(400).json({
      error: 'Gemini API key is not configured. Please add GEMINI_API_KEY in Settings > Secrets.',
    });
    return;
  }

  try {
    const { text, voiceName, toneStyle } = req.body ?? {};
    if (typeof text !== 'string' || !text.trim()) {
      res.status(400).json({ error: 'Script text is required to synthesize a voice-over.' });
      return;
    }

    const allowedVoices = ['Puck', 'Charon', 'Kore', 'Fenrir', 'Zephyr'];
    const selectedVoice = allowedVoices.includes(String(voiceName)) ? String(voiceName) : 'Charon';
    const styleHint =
      typeof toneStyle === 'string' && toneStyle.trim()
        ? `${toneStyle.trim()}, calm measured pacing with natural pauses`
        : 'Warm, grounded, cinematic documentary narrator with natural pauses';

    const response = await ai.models.generateContent({
      model: 'gemini-3.8-flash-lite-tts',
      contents: [
        {
          role: 'user',
          parts: [
            {
              text: text.trim().slice(0, 2000),
              speechMetadata: {
                style: styleHint,
              },
            },
          ],
        },
      ],
      config: {
        responseModalities: ['AUDIO'],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: { voiceName: selectedVoice },
          },
        },
      },
    });

    const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
    if (!base64Audio) {
      res.status(500).json({ error: 'Voice-over synthesis did not return audio data.' });
      return;
    }

    res.json({
      audioDataUrl: `data:audio/wav;base64,${base64Audio}`,
      voiceName: selectedVoice,
    });
  } catch (error) {
    const mapped = formatAiError(error);
    res.status(mapped.status).json({ error: mapped.message });
  }
});

export default router;
