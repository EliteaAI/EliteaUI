import { Box } from '@mui/material';

import { ComplexityHelpers } from '@/[fsd]/features/settings/lib/helpers';
import { ComplexityBreakdownBar, ComplexityLabelChip } from '@/[fsd]/features/settings/ui/complexity';

import ComplexityNameCell from './ComplexityNameCell';

// The breakdown bar centred on the row's text line, as the other cells
const LINE_CELL_SX = { display: 'flex', alignItems: 'center', height: '1.125rem' };

// The Complexity table's columns: the sort is the server's, and Complexity follows the median, so it is not sortable
export const buildComplexityColumns = ({ onOpen }) => [
  {
    key: 'entity_name',
    label: 'Name',
    sortable: false,
    flex: 2.3,
    render: row => (
      <ComplexityNameCell
        row={row}
        onOpen={onOpen}
      />
    ),
  },
  { key: 'runs', label: 'Runs', flex: 0.75 },
  {
    key: 'cu_median',
    label: 'Median CU',
    flex: 1.1,
    render: row => ComplexityHelpers.formatCu(row.cu_median),
  },
  { key: 'cu_max', label: 'Max CU', flex: 0.8, render: row => ComplexityHelpers.formatCu(row.cu_max) },
  {
    key: 'label',
    label: 'Complexity',
    sortable: false,
    flex: 1.5,
    render: row => (
      <ComplexityLabelChip
        label={row.label}
        pending={row.label_pending}
      />
    ),
  },
  {
    key: 'percentile',
    label: 'Percentile',
    flex: 1.15,
    render: row => ComplexityHelpers.formatPercentile(row.percentile),
  },
  {
    key: 'breakdown',
    label: 'Breakdown',
    sortable: false,
    flex: 1.4,
    render: row => (
      <Box sx={LINE_CELL_SX}>
        <ComplexityBreakdownBar breakdown={row.breakdown} />
      </Box>
    ),
  },
];
