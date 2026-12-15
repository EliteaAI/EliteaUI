// A number from whatever the answer holds: a missing or not numeric value is 0
export const toNumber = value => Number(value) || 0;

// Two digits after the point everywhere, K from a thousand, M from a million
export const int = value => Math.round(toNumber(value)).toLocaleString('en-US');

export const short = value => {
  const v = toNumber(value);
  const size = Math.abs(v);
  if (size >= 999995) return `${(v / 1e6).toFixed(2)}M`;
  if (size >= 1000) return `${(v / 1e3).toFixed(2)}K`;
  return int(v);
};

export const money = value => {
  const v = toNumber(value);
  if (v === 0) return '$0.00';
  if (v < 0.01) return '< $0.01';
  return v < 1000 ? `$${v.toFixed(2)}` : `$${short(v)}`;
};

export const share = (part, total) => (total > 0 ? (part / total) * 100 : 0);

export const percent = value => `${value >= 10 || value === 0 ? Math.round(value) : value.toFixed(1)}%`;

export const axisMoney = value => `$${Number(value).toFixed(value >= 10 ? 0 : 2)}`;

// kind: cost (a rise is a warning), good (a rise is good news)
export const delta = (current, previous, kind = 'good') => {
  if (!previous && !current) return { text: '—', tone: 'flat', arrow: '' };
  if (!previous) return { text: 'New', tone: 'new', arrow: '' };
  const ratio = current / previous;
  const change = (ratio - 1) * 100;
  if (Math.abs(change) < 1) return { text: 'no change', tone: 'flat', arrow: '' };
  const text =
    ratio >= 2
      ? `×${ratio < 10 ? ratio.toFixed(1).replace(/\.0$/, '') : Math.round(ratio)}`
      : `${change > 0 ? '+' : '−'}${Math.abs(Math.round(change))}%`;
  if (change > 0) return { text, tone: kind === 'cost' ? 'up' : 'good', arrow: '▲ ' };
  return { text, tone: kind === 'cost' ? 'down' : 'flat', arrow: '▼ ' };
};

// A change from delta() in the shape of Usage's delta chip (UsageDeltaChip)
export const toChipDelta = (change, withArrow = true) => ({
  direction: change.tone,
  label: change.text,
  glyph: withArrow ? change.arrow.trim() : '',
});

export const duration = ms => {
  const v = toNumber(ms);
  if (!v) return '—';
  if (v >= 60000) return `${(v / 60000).toFixed(1)} min`;
  if (v >= 1000) return `${(v / 1000).toFixed(1)} s`;
  return `${Math.round(v)} ms`;
};
