import { MOTION } from '@/theme';

type StaggerTiming = {
  stepMs?: number;
  maxSteps?: number;
};

/** How long the item at `index` waits before it fades in: one step per place, capped so a long list never drags. */
export const staggerDelay = (index: number, { stepMs = MOTION.reveal.stepMs, maxSteps = MOTION.reveal.maxSteps }: StaggerTiming = {}): number =>
  Math.min(Math.max(index, 0), maxSteps) * stepMs;

/**
 * Gives each key its place in the batch it arrived with. Keys seen before keep their place; keys that are new
 * on this pass are numbered from 0 in order, so rows that load later stagger from the start instead of from
 * their position under everything already on screen.
 */
export const assignStaggerIndexes = (keys: readonly string[], known: ReadonlyMap<string, number>): Map<string, number> => {
  const next = new Map<string, number>();
  let fresh = 0;

  keys.forEach((key) => {
    const seen = known.get(key);

    if (seen !== undefined) {
      next.set(key, seen);

      return;
    }

    next.set(key, fresh);
    fresh += 1;
  });

  return next;
};

type LayoutStyle = {
  flex?: number;
  flexGrow?: number;
  flexShrink?: number;
  flexBasis?: number | string;
  minHeight?: number | string;
  maxHeight?: number | string;
  marginTop?: 'auto';
  marginBottom?: 'auto';
};

const COPIED = ['flex', 'flexGrow', 'flexShrink', 'flexBasis', 'minHeight', 'maxHeight'] as const;

/**
 * The parts of a child's style that decide how it sits in its parent's column. A wrapper that fades the child in
 * takes these on, so a scroll area keeps shrinking to fit and a footer pushed down with an auto margin stays down.
 */
export const wrapperLayout = (style: unknown): LayoutStyle => {
  if (!style || typeof style !== 'object' || Array.isArray(style)) {
    return {};
  }

  const source = style as Record<string, unknown>;
  const layout: Record<string, unknown> = {};

  COPIED.forEach((name) => {
    const value = source[name];

    if (typeof value === 'number' || typeof value === 'string') {
      layout[name] = value;
    }
  });

  if (source.marginTop === 'auto') {
    layout.marginTop = 'auto';
  }

  if (source.marginBottom === 'auto') {
    layout.marginBottom = 'auto';
  }

  return layout as LayoutStyle;
};
