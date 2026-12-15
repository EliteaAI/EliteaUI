// What the total is made of: one bar, each part's label under its own piece. A label that would run into the one before it
// moves right, the last ones stay inside the card.
import { memo, useLayoutEffect, useMemo, useRef } from 'react';

import { Box, Typography } from '@mui/material';

import { AnalyticsV2Constants } from '@/[fsd]/features/settings/lib/constants';
import { AnalyticsFormatHelpers } from '@/[fsd]/features/settings/lib/helpers';

const LABEL_GAP_PX = 24;

const placeLabels = root => {
  const [bar, labels] = root.children;
  const pieces = [...bar.children];
  const items = [...labels.children];
  const widths = items.map(item => item.offsetWidth);
  const left = pieces.map(piece => piece.offsetLeft - bar.offsetLeft);
  for (let i = 1; i < left.length; i += 1)
    left[i] = Math.max(left[i], left[i - 1] + widths[i - 1] + LABEL_GAP_PX);
  for (let i = left.length - 1; i >= 0; i -= 1) {
    const limit = i === left.length - 1 ? root.clientWidth : left[i + 1] - LABEL_GAP_PX;
    left[i] = Math.max(0, Math.min(left[i], limit - widths[i]));
  }
  items.forEach((item, i) => {
    item.style.left = `${left[i]}px`;
  });
};

const AnalyticsSplitBar = memo(props => {
  const { values, formatValue, parts = AnalyticsV2Constants.PARTS } = props;

  const rootRef = useRef(null);
  const styles = analyticsSplitBarStyles();

  const total = useMemo(() => values.reduce((a, b) => a + b, 0), [values]);
  const pieces = useMemo(
    () =>
      parts
        .map((part, i) => ({ ...part, value: values[i] }))
        .filter(({ value }) => value > 0)
        .sort((a, b) => b.value - a.value),
    [parts, values],
  );

  useLayoutEffect(() => {
    const root = rootRef.current;
    if (!root) return undefined;
    placeLabels(root);
    const observer = new ResizeObserver(() => placeLabels(root));
    observer.observe(root);
    document.fonts?.ready.then(() => root.isConnected && placeLabels(root));
    return () => observer.disconnect();
  }, [values]);

  if (!pieces.length) return null;

  return (
    <Box ref={rootRef}>
      <Box sx={styles.bar}>
        {pieces.map(({ label, color, value }) => (
          <Box
            key={label}
            sx={styles.piece(color, (value / total) * 100)}
          />
        ))}
      </Box>
      <Box sx={styles.labels}>
        {pieces.map(({ label, color, value }) => (
          <Box
            key={label}
            sx={styles.label}
          >
            <Typography
              variant="bodySmall"
              sx={styles.name}
            >
              <Box
                component="span"
                sx={styles.dot(color)}
              />
              {label}
            </Typography>
            <Typography
              variant="labelMedium"
              sx={styles.value}
            >
              {formatValue(value)}
              <Box
                component="span"
                sx={styles.share}
              >
                {AnalyticsFormatHelpers.percent(AnalyticsFormatHelpers.share(value, total))}
              </Box>
            </Typography>
          </Box>
        ))}
      </Box>
    </Box>
  );
});

AnalyticsSplitBar.displayName = 'AnalyticsSplitBar';

/** @type {MuiSx} */
const analyticsSplitBarStyles = () => ({
  bar: {
    display: 'flex',
    gap: '0.125rem',
    height: '0.75rem',
    margin: '0.875rem 0 0.625rem',
    borderRadius: '0.375rem',
    overflow: 'hidden',
  },
  labels: { position: 'relative', height: '2.5rem' },
  label: { position: 'absolute', top: 0, whiteSpace: 'nowrap' },
  name: ({ palette }) => ({
    display: 'flex',
    alignItems: 'center',
    gap: '0.375rem',
    color: palette.text.metrics || palette.text.disabled,
  }),
  piece: (color, percent) => ({ backgroundColor: color, flex: `${percent} 1 0` }),
  dot: color => ({ width: '0.5rem', height: '0.5rem', borderRadius: '50%', backgroundColor: color }),
  value: ({ palette }) => ({
    display: 'block',
    color: palette.text.secondary,
    fontVariantNumeric: 'tabular-nums',
  }),
  share: ({ palette }) => ({
    marginLeft: '0.25rem',
    fontSize: '0.75rem',
    color: palette.text.metrics || palette.text.disabled,
  }),
});

export default AnalyticsSplitBar;
