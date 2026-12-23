import { memo } from 'react';

import FileDownloadOutlinedIcon from '@mui/icons-material/FileDownloadOutlined';
import { Alert, Box, CircularProgress, Snackbar, Tooltip } from '@mui/material';

import { useSelectedProjectId } from '@/[fsd]/shared/lib/hooks';
import { BUTTON_VARIANTS, BaseBtn } from '@/[fsd]/shared/ui/button';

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
          <BaseBtn
            variant={BUTTON_VARIANTS.icon}
            color="secondary"
            onClick={exportAll}
            disabled={isExporting || !projectId}
            aria-label="Export to Excel"
            data-testid="project-quality-export"
          >
            {isExporting ? <CircularProgress size={16} /> : <FileDownloadOutlinedIcon fontSize="small" />}
          </BaseBtn>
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
