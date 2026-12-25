/*
 * Shared Motion (motion-v) transition presets aligned with Arc UI spring physics
 * and Material Design 3 Expressive timing.
 */
export const SPRING_PILL = {
  type: 'spring' as const,
  visualDuration: 0.24,
  bounce: 0.12
}

export const SPRING_FOLD = {
  type: 'spring' as const,
  visualDuration: 0.26,
  bounce: 0
}

export const SPRING_POPOVER = {
  type: 'spring' as const,
  visualDuration: 0.26,
  bounce: 0.1
}

export const EASE_REVEAL = {
  duration: 0.42,
  ease: [0.2, 0, 0, 1] as [number, number, number, number]
}
