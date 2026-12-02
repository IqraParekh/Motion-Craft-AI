import { ASPECT_RATIO_DIMENSIONS, CaptionPreset, Project, Scene } from '../types/studio';
import { clamp01, computeKineticTransform, easeInOutCubic } from './animations';

export interface MediaCache {
  images: Map<string, HTMLImageElement>;
  videos: Map<string, HTMLVideoElement>;
}

export function createMediaCache(): MediaCache {
  return {
    images: new Map(),
    videos: new Map(),
  };
}

export function loadImageCached(cache: MediaCache, url: string): HTMLImageElement | null {
  if (!url) return null;
  const existing = cache.images.get(url);
  if (existing) {
    return existing.complete && existing.naturalWidth > 0 ? existing : null;
  }
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.src = url;
  cache.images.set(url, img);
  return null;
}

export function getVideoCached(cache: MediaCache, url: string): HTMLVideoElement | null {
  if (!url) return null;
  const existing = cache.videos.get(url);
  if (existing) return existing;
  const vid = document.createElement('video');
  vid.crossOrigin = 'anonymous';
  vid.muted = true;
  vid.playsInline = true;
  vid.loop = true;
  vid.preload = 'auto';
  vid.src = url;
  cache.videos.set(url, vid);
  return vid;
}

interface WordToken {
  text: string;
  isEmphasis: boolean;
  index: number;
}

function tokenizeWords(text: string, emphasisWords: string[]): WordToken[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lowerFull = text.toLowerCase();
  const emphasisWordFlags = new Array(words.length).fill(false);

  for (const phrase of emphasisWords) {
    const cleanPhrase = phrase.trim().toLowerCase();
    if (!cleanPhrase) continue;
    const phraseTokens = cleanPhrase.split(/\s+/);
    for (let i = 0; i <= words.length - phraseTokens.length; i++) {
      let match = true;
      for (let j = 0; j < phraseTokens.length; j++) {
        const cleanedWord = words[i + j].toLowerCase().replace(/[^a-z0-9']/g, '');
        const cleanedTarget = phraseTokens[j].replace(/[^a-z0-9']/g, '');
        if (!cleanedWord.includes(cleanedTarget) && cleanedWord !== cleanedTarget) {
          match = false;
          break;
        }
      }
      if (match) {
        for (let j = 0; j < phraseTokens.length; j++) {
          emphasisWordFlags[i + j] = true;
        }
      }
    }
    if (!lowerFull.includes(cleanPhrase)) {
      // Fallback single token match
      words.forEach((w, idx) => {
        if (w.toLowerCase().replace(/[^a-z0-9']/g, '') === cleanPhrase.replace(/[^a-z0-9']/g, '')) {
          emphasisWordFlags[idx] = true;
        }
      });
    }
  }

  return words.map((w, idx) => ({
    text: w,
    isEmphasis: emphasisWordFlags[idx],
    index: idx,
  }));
}

function drawCoverMedia(
  ctx: CanvasRenderingContext2D,
  media: HTMLImageElement | HTMLVideoElement,
  mediaW: number,
  mediaH: number,
  canvasW: number,
  canvasH: number,
  cameraMovement: Scene['visual']['cameraMovement'],
  progress: number
) {
  if (!mediaW || !mediaH) return;
  const mediaAspect = mediaW / mediaH;
  const canvasAspect = canvasW / canvasH;

  let drawW = canvasW;
  let drawH = canvasH;
  if (mediaAspect > canvasAspect) {
    drawH = canvasH;
    drawW = canvasH * mediaAspect;
  } else {
    drawW = canvasW;
    drawH = canvasW / mediaAspect;
  }

  let scale = 1.06;
  let panX = 0;
  let panY = 0;

  switch (cameraMovement) {
    case 'slow_zoom_in':
      scale = 1.0 + progress * 0.1;
      break;
    case 'slow_zoom_out':
      scale = 1.12 - progress * 0.1;
      break;
    case 'pan_left':
      scale = 1.1;
      panX = (0.5 - progress) * canvasW * 0.06;
      break;
    case 'pan_right':
      scale = 1.1;
      panX = (progress - 0.5) * canvasW * 0.06;
      break;
    case 'drift':
      scale = 1.08;
      panX = Math.sin(progress * Math.PI) * canvasW * 0.03;
      panY = Math.cos(progress * Math.PI) * canvasH * 0.02;
      break;
    case 'none':
    default:
      scale = 1.0;
      break;
  }

  const finalW = drawW * scale;
  const finalH = drawH * scale;
  const dx = (canvasW - finalW) / 2 + panX;
  const dy = (canvasH - finalH) / 2 + panY;

  ctx.drawImage(media, dx, dy, finalW, finalH);
}

function drawPatternOverlay(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  pattern: Scene['visual']['patternOverlay'],
  accentColor: string,
  elapsed: number,
  filmGrainAmount: number
) {
  if (pattern === 'radial_glow') {
    const grad = ctx.createRadialGradient(
      width * 0.5,
      height * 0.42,
      width * 0.05,
      width * 0.5,
      height * 0.48,
      width * 0.72
    );
    grad.addColorStop(0, `${accentColor}24`);
    grad.addColorStop(0.55, `${accentColor}0A`);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);
  } else if (pattern === 'grid') {
    ctx.save();
    ctx.strokeStyle = 'rgba(255,255,255,0.045)';
    ctx.lineWidth = 1;
    const step = Math.round(width / 12);
    for (let x = step; x < width; x += step) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
      ctx.stroke();
    }
    for (let y = step; y < height; y += step) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
      ctx.stroke();
    }
    ctx.restore();
  } else if (pattern === 'geometric') {
    ctx.save();
    ctx.strokeStyle = `${accentColor}26`;
    ctx.lineWidth = 1.5;
    const drift = Math.sin(elapsed * 0.8) * 18;
    ctx.beginPath();
    ctx.arc(width * 0.5, height * 0.5 + drift, width * 0.34, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.06)';
    ctx.beginPath();
    ctx.moveTo(width * 0.14, height * 0.24 - drift * 0.4);
    ctx.lineTo(width * 0.86, height * 0.24 - drift * 0.4);
    ctx.moveTo(width * 0.14, height * 0.76 + drift * 0.4);
    ctx.lineTo(width * 0.86, height * 0.76 + drift * 0.4);
    ctx.stroke();
    ctx.restore();
  } else if (pattern === 'vignette') {
    const vig = ctx.createRadialGradient(width / 2, height / 2, width * 0.25, width / 2, height / 2, Math.max(width, height) * 0.72);
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, 'rgba(0,0,0,0.68)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, width, height);
  }

  // Subtle deterministic film grain specks
  if (filmGrainAmount > 0.02) {
    ctx.save();
    const count = Math.round(filmGrainAmount * 140);
    const seedBase = Math.floor(elapsed * 24);
    for (let i = 0; i < count; i++) {
      const s1 = Math.sin((i + 1) * 12.9898 + seedBase * 78.233) * 43758.5453;
      const s2 = Math.sin((i + 1) * 93.9898 + seedBase * 19.133) * 24634.6345;
      const rx = (s1 - Math.floor(s1)) * width;
      const ry = (s2 - Math.floor(s2)) * height;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.04)';
      ctx.fillRect(rx, ry, 2, 2);
    }
    ctx.restore();
  }
}

function renderSceneLayer(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  scene: Scene,
  project: Project,
  globalTime: number,
  mediaCache: MediaCache,
  assetUrlLookup: Map<string, string>
) {
  const duration = Math.max(0.2, scene.end - scene.start);
  const elapsed = Math.max(0, globalTime - scene.start);
  const progress = clamp01(elapsed / duration);

  ctx.save();
  ctx.globalAlpha = clamp01(scene.effects.opacity);

  // Scene-level spatial transforms
  if (scene.effects.scale !== 1 || scene.effects.rotation !== 0) {
    ctx.translate(width / 2, height / 2);
    ctx.scale(scene.effects.scale, scene.effects.scale);
    ctx.rotate((scene.effects.rotation * Math.PI) / 180);
    ctx.translate(-width / 2, -height / 2);
  }

  if (scene.effects.blur > 0) {
    ctx.filter = `blur(${scene.effects.blur}px)`;
  }

  // 1. Background fill
  ctx.fillStyle = scene.visual.backgroundColor || project.brandKit.backgroundColor || '#0C0E13';
  ctx.fillRect(0, 0, width, height);

  // Subtle ambient gradient
  const baseGrad = ctx.createLinearGradient(0, 0, 0, height);
  baseGrad.addColorStop(0, 'rgba(255,255,255,0.035)');
  baseGrad.addColorStop(0.5, 'rgba(0,0,0,0)');
  baseGrad.addColorStop(1, 'rgba(0,0,0,0.35)');
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, width, height);

  // 2. Visual asset / motion graphic layer
  const resolvedUrl =
    (scene.visual.assetId ? assetUrlLookup.get(scene.visual.assetId) : undefined) || scene.visual.imageUrl;

  if (scene.visual.visualType !== 'typography' && resolvedUrl) {
    const isVideo = scene.visual.visualType === 'user_video' || resolvedUrl.endsWith('.mp4') || resolvedUrl.endsWith('.webm');
    if (isVideo) {
      const vid = getVideoCached(mediaCache, resolvedUrl);
      if (vid && vid.readyState >= 2) {
        drawCoverMedia(ctx, vid, vid.videoWidth, vid.videoHeight, width, height, scene.visual.cameraMovement, progress);
      }
    } else {
      const img = loadImageCached(mediaCache, resolvedUrl);
      if (img) {
        drawCoverMedia(ctx, img, img.naturalWidth, img.naturalHeight, width, height, scene.visual.cameraMovement, progress);
      }
    }

    // Contrast scrim over photography/video
    if (scene.visual.visualTreatment === 'dark_scrim' || scene.visual.visualTreatment === 'blur_backdrop') {
      const scrim = ctx.createLinearGradient(0, 0, 0, height);
      scrim.addColorStop(0, 'rgba(8, 10, 14, 0.56)');
      scrim.addColorStop(0.5, 'rgba(8, 10, 14, 0.68)');
      scrim.addColorStop(1, 'rgba(8, 10, 14, 0.82)');
      ctx.fillStyle = scrim;
      ctx.fillRect(0, 0, width, height);
    }
  } else if (scene.visual.visualType === 'motion_graphic' || scene.visual.visualType === 'abstract') {
    // Architectural motion lines
    ctx.save();
    ctx.strokeStyle = `${scene.typography.highlightColor}33`;
    ctx.lineWidth = 2;
    const sweep = Math.sin(progress * Math.PI) * 35;
    ctx.strokeRect(width * 0.1, height * 0.14 + sweep * 0.25, width * 0.8, height * 0.72 - sweep * 0.5);
    ctx.restore();
  }

  ctx.filter = 'none';

  // 3. Pattern & grain overlay
  drawPatternOverlay(
    ctx,
    width,
    height,
    scene.visual.patternOverlay,
    scene.typography.highlightColor || project.brandKit.accentColor,
    elapsed,
    scene.effects.filmGrain
  );

  // 4. Kinetic Typography Engine
  const scaleFactor = width / 1080;
  const displayRaw = scene.typography.uppercase ? scene.text.toUpperCase() : scene.text;
  const tokens = tokenizeWords(displayRaw, scene.emphasisWords || []);

  if (tokens.length > 0) {
    const maxTextWidth = width * 0.8;
    const baseFontSize = Math.round(scene.typography.fontSize * scaleFactor);
    const lineHeightPx = baseFontSize * scene.typography.lineHeight;

    // Measure & wrap words into lines
    interface MeasuredToken extends WordToken {
      width: number;
      fontSize: number;
      fontFamily: string;
      fontWeight: number;
    }

    const measuredTokens: MeasuredToken[] = tokens.map((tok) => {
      const fSize = tok.isEmphasis ? Math.round(baseFontSize * (scene.typography.emphasisScale || 1.15)) : baseFontSize;
      const fFamily = tok.isEmphasis ? scene.typography.emphasisFontFamily || scene.typography.fontFamily : scene.typography.fontFamily;
      const fWeight = tok.isEmphasis ? Math.min(800, scene.typography.fontWeight + 100) : scene.typography.fontWeight;
      ctx.font = `${fWeight} ${fSize}px "${fFamily}", "Plus Jakarta Sans", sans-serif`;
      const spaceW = ctx.measureText(' ').width;
      const wordW = ctx.measureText(tok.text).width + scene.typography.tracking * scaleFactor * tok.text.length;
      return {
        ...tok,
        width: wordW + spaceW * 0.9,
        fontSize: fSize,
        fontFamily: fFamily,
        fontWeight: fWeight,
      };
    });

    const lines: MeasuredToken[][] = [];
    let currentLine: MeasuredToken[] = [];
    let currentLineWidth = 0;

    for (const mt of measuredTokens) {
      if (currentLine.length > 0 && currentLineWidth + mt.width > maxTextWidth) {
        lines.push(currentLine);
        currentLine = [mt];
        currentLineWidth = mt.width;
      } else {
        currentLine.push(mt);
        currentLineWidth += mt.width;
      }
    }
    if (currentLine.length > 0) lines.push(currentLine);

    const totalTextHeight = lines.length * lineHeightPx;
    let startY = height * 0.5 - totalTextHeight / 2 + baseFontSize * 0.8;
    if (scene.typography.position === 'top') {
      startY = height * 0.22;
    } else if (scene.typography.position === 'bottom') {
      startY = height * 0.68 - totalTextHeight;
    }

    // Sentence-level transform if scope is 'sentence'
    const sentenceTransform =
      scene.animation.scope === 'sentence'
        ? computeKineticTransform(
            scene.animation.animationIn,
            scene.animation.animationOut,
            elapsed,
            duration,
            scene.animation.duration,
            0,
            1,
            0,
            false,
            scene.animation.emphasisAnimation
          )
        : null;

    lines.forEach((line, lineIdx) => {
      const lineWidth = line.reduce((acc, item) => acc + item.width, 0);
      let cursorX = width / 2 - lineWidth / 2;
      if (scene.typography.alignment === 'left') cursorX = width * 0.1;
      if (scene.typography.alignment === 'right') cursorX = width * 0.9 - lineWidth;

      const lineY = startY + lineIdx * lineHeightPx;

      line.forEach((tok) => {
        const wordTransform =
          scene.animation.scope === 'sentence'
            ? sentenceTransform!
            : computeKineticTransform(
                scene.animation.animationIn,
                scene.animation.animationOut,
                elapsed,
                duration,
                scene.animation.duration,
                tok.index,
                measuredTokens.length,
                scene.animation.staggerDelay,
                tok.isEmphasis,
                scene.animation.emphasisAnimation
              );

        if (wordTransform.opacity <= 0.01) {
          cursorX += tok.width;
          return;
        }

        ctx.save();
        const wordCenterX = cursorX + tok.width * 0.45;
        const wordCenterY = lineY - tok.fontSize * 0.3;

        ctx.globalAlpha *= wordTransform.opacity;
        if (wordTransform.blur > 0.2) {
          ctx.filter = `blur(${wordTransform.blur.toFixed(1)}px)`;
        }

        ctx.translate(wordCenterX + wordTransform.offsetX * scaleFactor, wordCenterY + wordTransform.offsetY * scaleFactor);
        ctx.scale(wordTransform.scale, wordTransform.scale);
        ctx.translate(-wordCenterX, -wordCenterY);

        // Mask reveal clip
        if (wordTransform.maskRevealRatio < 0.99) {
          const clipH = tok.fontSize * 1.4;
          ctx.beginPath();
          ctx.rect(
            cursorX - 10,
            lineY - tok.fontSize + (1 - wordTransform.maskRevealRatio) * clipH,
            tok.width + 20,
            clipH * wordTransform.maskRevealRatio
          );
          ctx.clip();
        }

        // Emphasis highlight background sweep
        if (tok.isEmphasis && wordTransform.highlightSweepRatio > 0.02) {
          const padX = 10 * scaleFactor;
          const bgW = (tok.width - 8 * scaleFactor) * wordTransform.highlightSweepRatio;
          ctx.fillStyle = scene.typography.highlightBgColor || `${scene.typography.highlightColor}33`;
          ctx.fillRect(cursorX - padX * 0.5, lineY - tok.fontSize * 0.9, bgW + padX, tok.fontSize * 1.15);
        }

        ctx.font = `${tok.fontWeight} ${tok.fontSize}px "${tok.fontFamily}", "Plus Jakarta Sans", sans-serif`;
        ctx.fillStyle = tok.isEmphasis ? scene.typography.highlightColor : scene.typography.textColor;

        if (scene.effects.shadow > 0) {
          ctx.shadowColor = `rgba(0,0,0,${Math.min(0.85, scene.effects.shadow)})`;
          ctx.shadowBlur = 18 * scaleFactor;
          ctx.shadowOffsetY = 4 * scaleFactor;
        }
        if (tok.isEmphasis && scene.effects.glow > 0) {
          ctx.shadowColor = `${scene.typography.highlightColor}99`;
          ctx.shadowBlur = 24 * scene.effects.glow * scaleFactor;
        }

        const renderedWord =
          wordTransform.visibleCharRatio < 0.99
            ? tok.text.slice(0, Math.max(1, Math.ceil(tok.text.length * wordTransform.visibleCharRatio)))
            : tok.text;

        if (scene.animation.scope === 'character') {
          let charX = cursorX;
          for (let ci = 0; ci < renderedWord.length; ci++) {
            const ch = renderedWord[ci];
            const charTr = computeKineticTransform(
              scene.animation.animationIn,
              scene.animation.animationOut,
              elapsed,
              duration,
              scene.animation.duration,
              tok.index * 5 + ci,
              measuredTokens.length * 5,
              0.025,
              tok.isEmphasis,
              scene.animation.emphasisAnimation
            );
            ctx.save();
            ctx.globalAlpha *= charTr.opacity;
            ctx.fillText(ch, charX + charTr.offsetX * scaleFactor, lineY + charTr.offsetY * scaleFactor);
            charX += ctx.measureText(ch).width + (scene.typography.tracking + charTr.trackingDelta) * scaleFactor;
            ctx.restore();
          }
        } else {
          ctx.fillText(renderedWord, cursorX, lineY);
        }

        // Emphasis underline draw
        if (tok.isEmphasis && wordTransform.underlineRatio > 0.02) {
          const lineW = (tok.width - 10 * scaleFactor) * wordTransform.underlineRatio;
          ctx.fillStyle = scene.typography.highlightColor;
          ctx.fillRect(cursorX, lineY + 10 * scaleFactor, lineW, Math.max(2, 3.5 * scaleFactor));
        }

        ctx.restore();
        cursorX += tok.width;
      });
    });
  }

  ctx.restore();
}

function renderCaptions(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  scene: Scene,
  project: Project,
  globalTime: number
) {
  if (!project.captions.enabled) return;
  const spoken = (scene.voiceText || scene.text || '').trim();
  if (!spoken) return;

  const scaleFactor = width / 1080;
  const words = spoken.split(/\s+/).filter(Boolean);
  if (words.length === 0) return;

  const sceneDur = Math.max(0.2, scene.end - scene.start);
  const progress = clamp01((globalTime - scene.start) / sceneDur);
  const activeIdx = Math.min(words.length - 1, Math.floor(progress * words.length));

  const preset: CaptionPreset = project.captions.preset;
  const fontFamily = project.captions.useBrandColors
    ? project.brandKit.captionFont || project.captions.fontFamily
    : project.captions.fontFamily;
  const baseColor = project.captions.useBrandColors
    ? project.brandKit.primaryColor
    : project.captions.textColor;
  const accentColor = project.captions.useBrandColors
    ? project.brandKit.accentColor
    : project.captions.highlightColor;

  let fontSize = Math.round(project.captions.fontSize * scaleFactor);
  let fontWeight = 600;
  let uppercase = false;
  let bgBox = 'rgba(10, 12, 16, 0.72)';

  if (preset === 'Minimal') {
    fontWeight = 500;
    bgBox = 'rgba(0, 0, 0, 0)';
  } else if (preset === 'Bold' || preset === 'Social Media') {
    fontWeight = 800;
    fontSize = Math.round(fontSize * 1.15);
    uppercase = preset === 'Bold';
    bgBox = 'rgba(12, 14, 18, 0.82)';
  } else if (preset === 'Cinematic' || preset === 'Editorial') {
    fontWeight = 500;
    fontSize = Math.round(fontSize * 0.94);
    bgBox = 'rgba(8, 10, 13, 0.58)';
  } else if (preset === 'Kinetic' || preset === 'Premium') {
    fontWeight = 700;
    bgBox = 'rgba(14, 16, 22, 0.78)';
  }

  let visibleWords: Array<{ word: string; active: boolean; isKw: boolean }> = [];
  const lowerEmphasis = (scene.emphasisWords || []).map((w) => w.toLowerCase());

  if (project.captions.mode === 'word') {
    const chunkSize = 4;
    const chunkStart = Math.floor(activeIdx / chunkSize) * chunkSize;
    visibleWords = words.slice(chunkStart, chunkStart + chunkSize).map((w, i) => {
      const idx = chunkStart + i;
      const isKw = project.captions.highlightKeywords && lowerEmphasis.some((em) => em.includes(w.toLowerCase().replace(/[^a-z0-9]/g, '')));
      return { word: uppercase ? w.toUpperCase() : w, active: idx === activeIdx, isKw };
    });
  } else {
    visibleWords = words.slice(0, 10).map((w, idx) => {
      const isKw = project.captions.highlightKeywords && lowerEmphasis.some((em) => em.includes(w.toLowerCase().replace(/[^a-z0-9]/g, '')));
      return { word: uppercase ? w.toUpperCase() : w, active: idx === activeIdx, isKw };
    });
  }

  ctx.save();
  ctx.font = `${fontWeight} ${fontSize}px "${fontFamily}", "DM Sans", sans-serif`;
  const spaceW = ctx.measureText(' ').width;
  const totalW = visibleWords.reduce((acc, item) => acc + ctx.measureText(item.word).width + spaceW, -spaceW);

  const margin = project.captions.safeAreaMargin * scaleFactor;
  let y = height - margin;
  if (project.captions.position === 'top') y = margin + fontSize;
  if (project.captions.position === 'center') y = height * 0.56;

  const padX = 22 * scaleFactor;
  const padY = 12 * scaleFactor;
  const boxW = Math.min(width * 0.88, totalW + padX * 2);
  const boxH = fontSize * 1.4 + padY * 2;
  const boxX = width / 2 - boxW / 2;
  const boxY = y - fontSize - padY * 0.75;

  if (bgBox !== 'rgba(0, 0, 0, 0)') {
    ctx.fillStyle = bgBox;
    ctx.beginPath();
    ctx.roundRect(boxX, boxY, boxW, boxH, 10 * scaleFactor);
    ctx.fill();
  }

  let curX = width / 2 - Math.min(width * 0.84, totalW) / 2;
  visibleWords.forEach((item) => {
    ctx.fillStyle = item.active || item.isKw ? accentColor : baseColor;
    ctx.shadowColor = 'rgba(0,0,0,0.7)';
    ctx.shadowBlur = 8 * scaleFactor;
    ctx.fillText(item.word, curX, y);
    curX += ctx.measureText(item.word).width + spaceW;
  });

  ctx.restore();
}

function renderBrandLogo(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  project: Project,
  mediaCache: MediaCache
) {
  const { logoUrl, logoPosition } = project.brandKit;
  if (!logoUrl || logoPosition === 'none') return;
  const img = loadImageCached(mediaCache, logoUrl);
  if (!img) return;

  const scaleFactor = width / 1080;
  const maxLogoW = 120 * scaleFactor;
  const ratio = img.naturalWidth / Math.max(1, img.naturalHeight);
  const drawW = maxLogoW;
  const drawH = maxLogoW / ratio;
  const pad = 48 * scaleFactor;

  let x = pad;
  let y = pad;
  if (logoPosition === 'top-right') {
    x = width - drawW - pad;
    y = pad;
  } else if (logoPosition === 'bottom-left') {
    x = pad;
    y = height - drawH - pad;
  } else if (logoPosition === 'bottom-right') {
    x = width - drawW - pad;
    y = height - drawH - pad;
  }

  ctx.save();
  ctx.globalAlpha = 0.88;
  ctx.drawImage(img, x, y, drawW, drawH);
  ctx.restore();
}

export function renderProjectFrame(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  project: Project,
  globalTime: number,
  mediaCache: MediaCache,
  assetUrlLookup: Map<string, string>,
  showSafeGuides = false
) {
  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = project.brandKit.backgroundColor || '#0C0E13';
  ctx.fillRect(0, 0, width, height);

  const scenes = project.scenes;
  if (scenes.length === 0) return;

  let activeIdx = scenes.findIndex((s) => globalTime >= s.start && globalTime < s.end);
  if (activeIdx === -1) {
    activeIdx = globalTime >= scenes[scenes.length - 1].end ? scenes.length - 1 : 0;
  }
  const activeScene = scenes[activeIdx];
  const prevScene = activeIdx > 0 ? scenes[activeIdx - 1] : null;

  // Transition overlap rendering
  const transDur = activeScene.transition.type !== 'none' ? activeScene.transition.duration : 0;
  const timeInScene = globalTime - activeScene.start;
  const inTransition = prevScene && transDur > 0 && timeInScene >= 0 && timeInScene < transDur;

  if (inTransition && prevScene) {
    const t = easeInOutCubic(timeInScene / transDur);
    const tType = activeScene.transition.type;

    if (tType === 'crossfade') {
      renderSceneLayer(ctx, width, height, prevScene, project, globalTime, mediaCache, assetUrlLookup);
      ctx.save();
      ctx.globalAlpha = t;
      renderSceneLayer(ctx, width, height, activeScene, project, globalTime, mediaCache, assetUrlLookup);
      ctx.restore();
    } else if (tType === 'slide_left') {
      ctx.save();
      ctx.translate(-width * t, 0);
      renderSceneLayer(ctx, width, height, prevScene, project, globalTime, mediaCache, assetUrlLookup);
      ctx.restore();
      ctx.save();
      ctx.translate(width * (1 - t), 0);
      renderSceneLayer(ctx, width, height, activeScene, project, globalTime, mediaCache, assetUrlLookup);
      ctx.restore();
    } else if (tType === 'slide_up') {
      ctx.save();
      ctx.translate(0, -height * t);
      renderSceneLayer(ctx, width, height, prevScene, project, globalTime, mediaCache, assetUrlLookup);
      ctx.restore();
      ctx.save();
      ctx.translate(0, height * (1 - t));
      renderSceneLayer(ctx, width, height, activeScene, project, globalTime, mediaCache, assetUrlLookup);
      ctx.restore();
    } else if (tType === 'wipe') {
      renderSceneLayer(ctx, width, height, prevScene, project, globalTime, mediaCache, assetUrlLookup);
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, width * t, height);
      ctx.clip();
      renderSceneLayer(ctx, width, height, activeScene, project, globalTime, mediaCache, assetUrlLookup);
      ctx.restore();
    } else if (tType === 'zoom_blur') {
      ctx.save();
      ctx.globalAlpha = 1 - t;
      ctx.filter = `blur(${(t * 8).toFixed(1)}px)`;
      renderSceneLayer(ctx, width, height, prevScene, project, globalTime, mediaCache, assetUrlLookup);
      ctx.restore();
      ctx.save();
      ctx.globalAlpha = t;
      ctx.filter = `blur(${((1 - t) * 8).toFixed(1)}px)`;
      renderSceneLayer(ctx, width, height, activeScene, project, globalTime, mediaCache, assetUrlLookup);
      ctx.restore();
    } else if (tType === 'film_flash') {
      renderSceneLayer(ctx, width, height, t < 0.5 ? prevScene : activeScene, project, globalTime, mediaCache, assetUrlLookup);
      const flashAlpha = Math.sin(t * Math.PI) * 0.75;
      ctx.fillStyle = `rgba(255,250,240,${flashAlpha})`;
      ctx.fillRect(0, 0, width, height);
    } else {
      renderSceneLayer(ctx, width, height, activeScene, project, globalTime, mediaCache, assetUrlLookup);
    }
  } else {
    renderSceneLayer(ctx, width, height, activeScene, project, globalTime, mediaCache, assetUrlLookup);
  }

  // Captions & Brand Logo
  renderCaptions(ctx, width, height, activeScene, project, globalTime);
  renderBrandLogo(ctx, width, height, project, mediaCache);

  // Optional Safe-Area Guides in Preview
  if (showSafeGuides) {
    const dim = ASPECT_RATIO_DIMENSIONS[project.aspectRatio];
    const sx = width / dim.width;
    ctx.save();
    ctx.strokeStyle = 'rgba(245, 158, 11, 0.32)';
    ctx.setLineDash([6, 6]);
    ctx.lineWidth = 1.5;
    ctx.strokeRect(64 * sx, 110 * sx, width - 128 * sx, height - 240 * sx);
    ctx.restore();
  }
}
