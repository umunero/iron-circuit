export const clamp = (n, a = 0, b = 1) => Math.min(b, Math.max(a, n)),
  mix = (a, b, t) => a + (b - a) * t
