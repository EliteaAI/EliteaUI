import { memo } from 'react';

import { Alert, Box, CircularProgress, Snackbar, Tooltip } from '@mui/material';

import { useSelectedProjectId } from '@/[fsd]/shared/lib/hooks';
import { Button } from '@/[fsd]/shared/ui';
import DownloadIcon from '@/assets/download.svg?react';

import { useProjectQualityExport } from '../lib/hooks/useProjectQualityExport.hooks';

// One Export to Excel for the whole page: a workbook with a sheet per tab the user may open
const ProjectQualityExportButton = memo(props => {
  const { tabIds } = props;
  const projectId = useSelectedProjectId();
  const { exportAll, isExporting, isError, clearError } = useProjectQualityExport(tabIds);

  return (
    <>
      <Tooltip
        title={isExporting ? 'Preparing export…' : 'Export to Excel'}
        placement="top"
      >
        <Box component="span">
          <Button.BaseBtn
            variant={Button.BUTTON_VARIANTS.secondary}
            onClick={exportAll}
            disabled={isExporting || !projectId}
            aria-label="Export to Excel"
            data-testid="project-quality-export"
            startIcon={isExporting ? <CircularProgress /> : <DownloadIcon />}
          />
        </Box>
      </Tooltip>
      <Snackbar
        open={isError}
        autoHideDuration={8000}
        onClose={clearError}
        anchorOrigin={{ vertical: 'top', horizontal: 'right' }}
      >
        <Alert
          onClose={clearError}
          severity="error"
          variant="filled"
          data-testid="project-quality-export-error"
        >
          Unable to export project quality data. Please try again.
        </Alert>
      </Snackbar>
    </>
  );
});

ProjectQualityExportButton.displayName = 'ProjectQualityExportButton';

export default ProjectQualityExportButton;
