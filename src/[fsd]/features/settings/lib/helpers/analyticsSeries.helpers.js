// Weeks end on the last day of the range: the newest one is always whole
const weekSlices = length => {
  const slices = [];
  for (let end = length; end > 0; end -= 7) slices.unshift([Math.max(0, end - 7), end]);
  return slices;
};

const addUp = values =>
  Array.isArray(values[0])
    ? values[0].map((_, i) => values.reduce((total, v) => total + v[i], 0))
    : values.reduce((total, v) => total + v, 0);

export const groupSeries = ({ dates, series, grain }) => {
  if (grain !== 'week') return { dates: dates.map(d => [d]), series };
  const slices = weekSlices(dates.length);
  return {
    dates: slices.map(([start, end]) => dates.slice(start, end)),
    series: slices.map(([start, end]) => addUp(series.slice(start, end))),
  };
};

// The smallest round step (1, 2, 2.5, 5 × 10^k) that covers max in at most five steps
export const niceTicks = max => {
  if (max <= 0) return [0, 1];
  const power = 10 ** Math.floor(Math.log10(max / 5));
  const step = [1, 2, 2.5, 5, 10, 20].map(f => f * power).find(s => Math.ceil(max / s - 1e-9) <= 5);
  const count = Math.max(2, Math.ceil(max / step - 1e-9));
  return Array.from({ length: count + 1 }, (_, i) => step * i);
};
