import { EmphasisAnimationType, KineticAnimationType } from '../types/studio';

export const clamp01 = (v: number): number => Math.min(1, Math.max(0, v));

export const easeOutCubic = (t: number): number => 1 - Math.pow(1 - clamp01(t), 3);

export const easeInOutCubic = (t: number): number => {
  const x = clamp01(t);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
};

export const easeOutBack = (t: number): number => {
  const x = clamp01(t);
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
};

export const easeOutBounce = (t: number): number => {
  let x = clamp01(t);
  const n1 = 7.5625;
  const d1 = 2.75;
  if (x < 1 / d1) {
    return n1 * x * x;
  } else if (x < 2 / d1) {
    return n1 * (x -= 1.5 / d1) * x + 0.75;
  } else if (x < 2.5 / d1) {
    return n1 * (x -= 2.25 / d1) * x + 0.9375;
  } else {
    return n1 * (x -= 2.625 / d1) * x + 0.984375;
  }
};

export const easeOutElastic = (t: number): number => {
  const x = clamp01(t);
  if (x === 0 || x === 1) return x;
  const c4 = (2 * Math.PI) / 3;
  return Math.pow(2, -10 * x) * Math.sin((x * 10 - 0.75) * c4) + 1;
};

export interface KineticTransform {
  opacity: number;
  offsetX: number;
  offsetY: number;
  scale: number;
  blur: number;
  trackingDelta: number;
  maskRevealRatio: number; // 0..1 vertical/horizontal clip
  highlightSweepRatio: number; // 0..1 background sweep
  underlineRatio: number; // 0..1 underline progress
  visibleCharRatio: number; // 0..1 for typewriter
}

export function computeKineticTransform(
  animIn: KineticAnimationType,
  animOut: KineticAnimationType,
  elapsed: number,
  sceneDuration: number,
  animDuration: number,
  unitIndex: number,
  totalUnits: number,
  staggerDelay: number,
  isEmphasized: boolean,
  emphasisAnim: EmphasisAnimationType
): KineticTransform {
  const safeUnits = Math.max(1, totalUnits);
  const unitStart = Math.min(sceneDuration * 0.45, unitIndex * staggerDelay);
  const localIn = clamp01((elapsed - unitStart) / Math.max(0.18, animDuration));

  const outWindow = Math.min(0.45, sceneDuration * 0.25);
  const outStart = Math.max(0, sceneDuration - outWindow);
  const localOut = elapsed > outStart ? clamp01((elapsed - outStart) / Math.max(0.15, outWindow)) : 0;

  let opacity = 1;
  let offsetX = 0;
  let offsetY = 0;
  let scale = 1;
  let blur = 0;
  let trackingDelta = 0;
  let maskRevealRatio = 1;
  let highlightSweepRatio = 0;
  let underlineRatio = 0;
  let visibleCharRatio = 1;

  const p = easeOutCubic(localIn);

  switch (animIn) {
    case 'fade_in':
      opacity = p;
      break;
    case 'slide_left':
      opacity = p;
      offsetX = (1 - p) * 72;
      break;
    case 'slide_right':
      opacity = p;
      offsetX = (1 - p) * -72;
      break;
    case 'slide_up':
      opacity = p;
      offsetY = (1 - p) * 48;
      break;
    case 'slide_down':
      opacity = p;
      offsetY = (1 - p) * -48;
      break;
    case 'scale_in':
      opacity = p;
      scale = 0.84 + 0.16 * p;
      break;
    case 'pop': {
      const b = easeOutBack(localIn);
      opacity = clamp01(localIn * 2.5);
      scale = 0.55 + 0.45 * b;
      break;
    }
    case 'typewriter':
      opacity = localIn > 0 ? 1 : 0;
      visibleCharRatio = localIn;
      break;
    case 'word_by_word':
      opacity = p;
      offsetY = (1 - p) * 18;
      blur = (1 - p) * 4;
      break;
    case 'letter_by_letter':
    case 'character_stagger': {
      const charWindow = clamp01((elapsed - unitIndex * Math.min(0.045, staggerDelay * 0.55)) / 0.35);
      const cp = easeOutCubic(charWindow);
      opacity = cp;
      offsetY = (1 - cp) * 20;
      scale = 0.9 + 0.1 * cp;
      break;
    }
    case 'mask_reveal':
      opacity = clamp01(localIn * 2);
      maskRevealRatio = easeInOutCubic(localIn);
      offsetY = (1 - p) * 22;
      break;
    case 'blur_to_sharp':
      opacity = p;
      blur = (1 - p) * 14;
      scale = 1.05 - 0.05 * p;
      break;
    case 'tracking_expansion':
      opacity = p;
      trackingDelta = (1 - p) * -6 + p * 3.5;
      break;
    case 'tracking_contraction':
      opacity = p;
      trackingDelta = (1 - p) * 14;
      break;
    case 'bounce':
      opacity = clamp01(localIn * 2);
      offsetY = (1 - easeOutBounce(localIn)) * -55;
      break;
    case 'elastic':
      opacity = clamp01(localIn * 2);
      scale = 0.65 + 0.35 * easeOutElastic(localIn);
      break;
    case 'highlight_sweep':
      opacity = p;
      highlightSweepRatio = easeInOutCubic(clamp01((elapsed - 0.25) / 0.65));
      break;
    case 'underline_animation':
      opacity = p;
      underlineRatio = easeInOutCubic(clamp01((elapsed - 0.25) / 0.65));
      break;
    case 'text_splitting': {
      const dir = unitIndex < safeUnits / 2 ? -1 : 1;
      opacity = p;
      offsetX = (1 - p) * dir * 56;
      break;
    }
    case 'text_morphing':
      opacity = p;
      blur = Math.sin(localIn * Math.PI) * 5;
      scale = 0.92 + 0.08 * p;
      break;
    case 'emphasis':
      opacity = p;
      scale = isEmphasized ? 1 + 0.14 * Math.sin(clamp01(localIn) * Math.PI) : 1;
      break;
    default:
      opacity = p;
  }

  // Apply emphasis micro-animation after entry
  if (isEmphasized && elapsed > 0.2) {
    const emphPhase = clamp01((elapsed - 0.28) / 0.55);
    switch (emphasisAnim) {
      case 'scale_pop':
        scale *= 1 + 0.08 * Math.sin(emphPhase * Math.PI) + 0.04 * emphPhase;
        break;
      case 'glow_pulse':
        scale *= 1 + 0.03 * Math.sin(elapsed * 3.2);
        break;
      case 'highlight_sweep':
        highlightSweepRatio = Math.max(highlightSweepRatio, easeInOutCubic(emphPhase));
        break;
      case 'underline_draw':
        underlineRatio = Math.max(underlineRatio, easeInOutCubic(emphPhase));
        break;
      case 'color_shift':
      case 'none':
      default:
        break;
    }
  }

  // Apply Exit animation
  if (localOut > 0) {
    const outEase = easeInOutCubic(localOut);
    switch (animOut) {
      case 'scale_out':
        opacity *= 1 - outEase;
        scale *= 1 - outEase * 0.18;
        break;
      case 'slide_up':
        opacity *= 1 - outEase;
        offsetY -= outEase * 32;
        break;
      case 'slide_left':
        opacity *= 1 - outEase;
        offsetX -= outEase * 50;
        break;
      case 'fade_out':
      default:
        opacity *= 1 - outEase;
        break;
    }
  }

  return {
    opacity: clamp01(opacity),
    offsetX,
    offsetY,
    scale,
    blur,
    trackingDelta,
    maskRevealRatio,
    highlightSweepRatio,
    underlineRatio,
    visibleCharRatio,
  };
}
