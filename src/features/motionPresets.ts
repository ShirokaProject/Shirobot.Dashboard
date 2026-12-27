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

export const EASE_SWAP = {
  duration: 0.18,
  ease: [0.23, 1, 0.32, 1] as [number, number, number, number]
}

/*
 * Asymmetric disclosure/accordion fold aligned with motion.css easings:
 * On collapse, opacity fades out faster than height so content never squishes or races the edge.
 */
export const FOLD_VARIANTS = {
  open: {
    height: 'auto',
    opacity: 1,
    transition: {
      height: { duration: 0.22, ease: [0.23, 1, 0.32, 1] as [number, number, number, number] },
      opacity: { duration: 0.16, ease: [0.23, 1, 0.32, 1] as [number, number, number, number] }
    }
  },
  collapsed: {
    height: 0,
    opacity: 0,
    transition: {
      opacity: { duration: 0.09, ease: [0.3, 0, 1, 1] as [number, number, number, number] },
      height: { duration: 0.18, ease: [0.23, 1, 0.32, 1] as [number, number, number, number] }
    }
  }
}

export const FOLD_CHEVRON_TRANSITION = {
  duration: 0.18,
  ease: [0.23, 1, 0.32, 1] as [number, number, number, number]
}

/* Anchored chart readout enter/exit: snappy ease-out on enter, faster ease-in on exit. */
export const READOUT_VARIANTS = {
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.16, ease: [0.23, 1, 0.32, 1] as [number, number, number, number] }
  },
  hidden: {
    opacity: 0,
    y: -3,
    transition: { duration: 0.11, ease: [0.3, 0, 1, 1] as [number, number, number, number] }
  }
}

/* Material 3 active indicator state machine: unified across nested nav/list items
   with asymmetric fast exit so switching never shows two competing pills. */
export const PILL_FADE_VARIANTS = {
  selected: {
    opacity: 1,
    scaleX: 1,
    scaleY: 1,
    transition: {
      opacity: { duration: 0.16, ease: [0.23, 1, 0.32, 1] as [number, number, number, number] },
      scaleX: { duration: 0.2, ease: [0.23, 1, 0.32, 1] as [number, number, number, number] },
      scaleY: { duration: 0.18, ease: [0.23, 1, 0.32, 1] as [number, number, number, number] }
    }
  },
  idle: {
    opacity: 0,
    scaleX: 0.94,
    scaleY: 0.96,
    transition: {
      opacity: { duration: 0.09, ease: [0.3, 0, 1, 1] as [number, number, number, number] },
      scaleX: { duration: 0.14, ease: [0.23, 1, 0.32, 1] as [number, number, number, number] },
      scaleY: { duration: 0.14, ease: [0.23, 1, 0.32, 1] as [number, number, number, number] }
    }
  }
}
