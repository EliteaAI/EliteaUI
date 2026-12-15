import { memo } from 'react';

import { AnalyticsFormatHelpers } from '@/[fsd]/features/settings/lib/helpers';
import UsageDeltaChip from '@/[fsd]/features/settings/ui/usage/components/UsageDeltaChip';

// «▲ +32%» in the colour of the change, then «vs $6.98» in plain grey. `change` comes from AnalyticsFormatHelpers.delta
// (or a list helper): { text, tone, arrow, rest }.
const AnalyticsChange = memo(props => {
  const { change, arrow = true } = props;

  if (!change) return null;

  return (
    <>
      <UsageDeltaChip
        component="span"
        plain
        delta={AnalyticsFormatHelpers.toChipDelta(change, arrow)}
      />
      {change.rest}
    </>
  );
});

AnalyticsChange.displayName = 'AnalyticsChange';

export default AnalyticsChange;
