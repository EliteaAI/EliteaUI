import { useCallback } from 'react';

import FullscreenExitOutlinedIcon from '@mui/icons-material/FullscreenExitOutlined';
import FullscreenOutlinedIcon from '@mui/icons-material/FullscreenOutlined';
import { Box } from '@mui/material';

import Tooltip from '@/ComponentsLib/Tooltip';
import { Button } from '@/[fsd]/shared/ui';

export default function FullScreenToggle({ isFullScreenChat, setIsFullScreenChat, disabled = false }) {
  const handleToggle = useCallback(
    value => () => {
      setIsFullScreenChat(value);
    },
    [setIsFullScreenChat],
  );

  return isFullScreenChat ? (
    <Tooltip
      title="Exit fullscreen mode"
      placement="top"
    >
      <Box component="span">
        <Button.BaseBtn
          variant="secondary"
          disabled={disabled}
          onClick={handleToggle(false)}
          sx={{ marginLeft: '0px' }}
          startIcon={<FullscreenExitOutlinedIcon />}
        />
      </Box>
    </Tooltip>
  ) : (
    <Tooltip
      title="Fullscreen mode"
      placement="top"
    >
      <Box component="span">
        <Button.BaseBtn
          variant="secondary"
          disabled={disabled}
          onClick={handleToggle(true)}
          sx={{ marginLeft: '0px' }}
          startIcon={<FullscreenOutlinedIcon />}
        />
      </Box>
    </Tooltip>
  );
}
