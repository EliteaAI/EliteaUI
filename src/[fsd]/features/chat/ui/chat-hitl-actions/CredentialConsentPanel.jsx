import { memo } from 'react';

import { Box, Typography } from '@mui/material';

import { discoveredByModelLabel } from '@/[fsd]/features/chat/lib/helpers/discoveryTools.helpers';
import BaseBtn from '@/[fsd]/shared/ui/button/BaseBtn';
import CheckedIcon from '@/assets/checked-icon.svg?react';
import RejectIcon from '@/assets/reject.svg?react';

import CredentialConsentDetails from './CredentialConsentDetails';
import { sensitiveCardStyles as styles } from './sensitiveCard.styles';

const CredentialConsentPanel = memo(props => {
  const { hitlInterrupt, onApprove, onReject, disabled } = props;
  const consent = hitlInterrupt.credential_consent;

  return (
    <Box
      data-testid="credential-consent-panel"
      sx={styles.sensitiveContainer}
    >
      <Typography
        variant="labelMedium"
        sx={styles.sensitiveTitle}
      >
        ⚠️ Allow use of your personal credential?
      </Typography>
      <Box sx={styles.sensitiveActionBlock}>
        <Typography
          variant="labelMedium"
          sx={styles.sensitiveActionLabel}
        >
          {discoveredByModelLabel(consent.kind, consent.ref)}
        </Typography>
        <Typography
          variant="labelMedium"
          sx={styles.sensitiveActionName}
          data-testid="credential-consent-capability"
        >
          {consent.name}
        </Typography>
      </Box>
      <CredentialConsentDetails consent={consent} />
      {hitlInterrupt.policy_message && (
        <Typography
          variant="labelMedium"
          sx={styles.sensitivePolicy}
        >
          {hitlInterrupt.policy_message}
        </Typography>
      )}
      <Box sx={styles.buttonContainer}>
        <BaseBtn
          data-testid="credential-consent-allow-button"
          variant="positive"
          startIcon={<CheckedIcon />}
          onClick={onApprove}
          disabled={disabled}
          sx={styles.buttonIcon}
        >
          Allow
        </BaseBtn>
        <BaseBtn
          data-testid="credential-consent-decline-button"
          variant="alarm"
          startIcon={<RejectIcon />}
          onClick={onReject}
          disabled={disabled}
          sx={styles.buttonIcon}
        >
          Don&apos;t allow
        </BaseBtn>
      </Box>
    </Box>
  );
});

CredentialConsentPanel.displayName = 'CredentialConsentPanel';

export default CredentialConsentPanel;
