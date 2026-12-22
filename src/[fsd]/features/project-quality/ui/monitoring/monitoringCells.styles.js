const ROW = '[data-testid="quality-monitoring-table-row"]';

// The styles the Monitoring table's cells share: two lines in a cell, the second shown on the row's hover
/** @type {Record<string, MuiSx>} */
export const monitoringCellsStyles = {
  twoLines: { display: 'flex', flexDirection: 'column', gap: '0.125rem', minWidth: 0 },
  cellText: ({ palette }) => ({ color: palette.text.secondary }),
  cellLink: ({ palette }) => ({ color: palette.text.secondary, fontSize: '0.75rem', lineHeight: '1rem' }),
  second: ({ palette }) => ({ marginRight: 0, color: palette.text.metrics || palette.text.disabled }),
  // the row's extra words: their line is kept at rest, so the row does not grow on hover
  onHover: ({ palette }) => ({
    marginRight: 0,
    color: palette.text.metrics || palette.text.disabled,
    visibility: 'hidden',
    [`${ROW}:hover &, ${ROW}:focus-within &`]: { visibility: 'visible' },
  }),
};
