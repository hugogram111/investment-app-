export function trend(value: number) {
  return !Number.isFinite(value) || value === 0 ? '#475569' : value > 0 ? '#047857' : '#c52838';
}
