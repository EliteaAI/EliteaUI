import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { Box, Typography } from '@mui/material';

import ListInfiniteMoreLoader from '@/ComponentsLib/ListInfiniteMoreLoader';
import StyledTooltip from '@/ComponentsLib/Tooltip';
import ProjectIconItem from '@/[fsd]/features/settings/ui/project-general/general/select-project-icon/ProjectIconItem';
import UserIconItem from '@/[fsd]/features/settings/ui/project-general/general/select-project-icon/UserIconItem';
import {
  useDeleteSkillIconMutation,
  useGetSkillIconsQuery,
  useReplaceSkillIconMutation,
  useUploadSkillIconMutation,
} from '@/[fsd]/features/skill/api';
import { useSystemSenderName, useToast } from '@/[fsd]/shared/lib/hooks';
import { Button } from '@/[fsd]/shared/ui';
import { BUTTON_VARIANTS } from '@/[fsd]/shared/ui/button/BaseBtn';
import { EntityTypeIcon } from '@/[fsd]/shared/ui/icon';
import BaseModal from '@/[fsd]/shared/ui/modal/BaseModal';
import {
  useDeleteApplicationIconMutation,
  useGetApplicationDefaultIconsQuery,
  useGetApplicationIconsQuery,
  useReplaceApplicationIconMutation,
  useUploadApplicationIconMutation,
} from '@/api/applications';
import ImportIcon from '@/assets/import-icon.svg?react';
import { buildErrorMessage } from '@/common/utils';
import { StyledCircleProgress } from '@/components/Chat/StyledComponents';
import EliteAImage from '@/components/EliteAImage';

const SelectIconDialog = memo(props => {
  const { open, onClose, entityType, selectedIcon, onSelectIcon, projectId, entityId, versionId } = props;

  const systemSenderName = useSystemSenderName();
  const { toastError, toastSuccess } = useToast();
  const fileInputRef = useRef(null);
  const uploadInProgressRef = useRef(false);
  const uploadDismissedRef = useRef(false);
  const [isUploading, setIsUploading] = useState(false);
  const [page, setPage] = useState(0);

  const { data: applicationDefaultIcons = [] } = useGetApplicationDefaultIconsQuery(
    { projectId },
    { skip: !projectId || !open },
  );

  const {
    data: { rows: applicationIcons, total: totalApplicationIcons } = { rows: [], total: 0 },
    isFetching: isFetchingApplicationIcons,
  } = useGetApplicationIconsQuery(
    { projectId, page },
    { skip: !projectId || !open || (entityType !== 'application' && entityType !== 'pipeline') },
  );

  const {
    data: { rows: skillIcons, total: totalSkillIcons } = { rows: [], total: 0 },
    isFetching: isFetchingSkillIcons,
  } = useGetSkillIconsQuery({ projectId, page }, { skip: !projectId || !open || entityType !== 'skill' });

  const [uploadApplicationIcon] = useUploadApplicationIconMutation();
  const [replaceApplicationIcon] = useReplaceApplicationIconMutation();
  const [deleteApplicationIcon] = useDeleteApplicationIconMutation();
  const [uploadSkillIcon] = useUploadSkillIconMutation();
  const [replaceSkillIcon] = useReplaceSkillIconMutation();
  const [deleteSkillIcon] = useDeleteSkillIconMutation();

  const totalMap = useMemo(
    () => ({
      application: totalApplicationIcons,
      pipeline: totalApplicationIcons,
      skill: totalSkillIcons,
    }),
    [totalApplicationIcons, totalSkillIcons],
  );

  const uploadFunctionMap = useMemo(
    () => ({
      application: uploadApplicationIcon,
      pipeline: uploadApplicationIcon,
      skill: uploadSkillIcon,
    }),
    [uploadApplicationIcon, uploadSkillIcon],
  );

  const replaceFunctionMap = useMemo(
    () => ({
      application: replaceApplicationIcon,
      pipeline: replaceApplicationIcon,
      skill: replaceSkillIcon,
    }),
    [replaceApplicationIcon, replaceSkillIcon],
  );

  const deleteFunctionMap = useMemo(
    () => ({
      application: deleteApplicationIcon,
      pipeline: deleteApplicationIcon,
      skill: deleteSkillIcon,
    }),
    [deleteApplicationIcon, deleteSkillIcon],
  );

  const isFetchingUploadedIcons = entityType === 'skill' ? isFetchingSkillIcons : isFetchingApplicationIcons;

  const iconList = useMemo(() => {
    if (entityType === 'application' || entityType === 'pipeline') return applicationIcons;
    if (entityType === 'skill') return skillIcons;
    return [];
  }, [applicationIcons, skillIcons, entityType]);

  const uploadedIconList = iconList;

  const onImport = useCallback(() => {
    fileInputRef.current && fileInputRef.current.click();
  }, []);
  const handleClose = useCallback(
    (...args) => {
      if (uploadInProgressRef.current) {
        uploadDismissedRef.current = true;
      } else {
        setIsUploading(false);
      }
      onClose(...args);
    },
    [onClose],
  );

  const onClickIcon = useCallback(
    (icon, fromUpload = false) =>
      async () => {
        if (!fromUpload && uploadInProgressRef.current) {
          uploadDismissedRef.current = true;
        }
        if (!entityId) {
          onSelectIcon(icon);
          handleClose();
        } else {
          const replaceFunction = replaceFunctionMap[entityType];
          const { error } = await replaceFunction({
            projectId,
            versionId,
            entityId,
            ...icon,
          });
          if (!error) {
            toastSuccess('The icon has been changed');
            if (!fromUpload || !uploadDismissedRef.current) {
              handleClose();
            }
          } else {
            toastError(buildErrorMessage(error));
          }
        }
      },
    [
      entityId,
      entityType,
      handleClose,
      onSelectIcon,
      projectId,
      replaceFunctionMap,
      toastError,
      toastSuccess,
      versionId,
    ],
  );

  const onSelectDefaultIcon = useCallback(async () => {
    if (uploadInProgressRef.current) {
      uploadDismissedRef.current = true;
    }
    if (!entityId) {
      onSelectIcon(null);
      handleClose();
    } else {
      const replaceFunction = replaceFunctionMap[entityType];
      const { error } = await replaceFunction({
        projectId,
        versionId,
        entityId,
        name: '',
        url: '',
      });
      if (!error) {
        toastSuccess('The icon has been reset to default icon');
        handleClose();
      } else {
        toastError(buildErrorMessage(error));
      }
    }
  }, [
    entityId,
    entityType,
    handleClose,
    onSelectIcon,
    projectId,
    replaceFunctionMap,
    toastError,
    toastSuccess,
    versionId,
  ]);

  const onDeleteIcon = useCallback(
    name => async () => {
      const deleteFunction = deleteFunctionMap[entityType];
      const { error } = await deleteFunction({
        projectId,
        versionId,
        entityId,
        name,
      });
      if (!error) {
        toastSuccess('The icon has been successfully deleted.');
        if (selectedIcon?.name === name) {
          onSelectIcon({});
        }
      } else {
        toastError(buildErrorMessage(error));
      }
    },
    [
      deleteFunctionMap,
      entityId,
      entityType,
      onSelectIcon,
      projectId,
      selectedIcon?.name,
      toastError,
      toastSuccess,
      versionId,
    ],
  );

  const uploadFile = useCallback(
    async (event, uploadFunction, width, height) => {
      try {
        const { data: iconData, error } = await uploadFunction({
          projectId,
          versionId,
          entityId,
          files: event.target.files,
          width: width > 64 ? 64 : width,
          height: height > 64 ? 64 : height,
        });
        if (iconData && onSelectIcon) {
          toastSuccess('The image has been uploaded');
          if (!uploadDismissedRef.current) {
            if (!entityId) {
              onSelectIcon(iconData);
              handleClose();
            } else {
              await onClickIcon(iconData, true)();
            }
          }
        } else {
          toastError(buildErrorMessage(error));
        }
      } catch (error) {
        toastError(buildErrorMessage(error));
      } finally {
        event.target.value = null;
        uploadInProgressRef.current = false;
        setIsUploading(false);
      }
    },
    [entityId, handleClose, onClickIcon, onSelectIcon, projectId, toastError, toastSuccess, versionId],
  );

  const handleFileChange = useCallback(
    async event => {
      const file = event.target.files[0];
      const uploadFunction = uploadFunctionMap[entityType];
      if (file && uploadFunction) {
        setIsUploading(true);
        uploadInProgressRef.current = true;
        uploadDismissedRef.current = false;
        if (file.type === 'image/tiff') {
          await uploadFile(event, uploadFunction, 64, 64);
        } else {
          const handleReadError = () => {
            event.target.value = null;
            uploadInProgressRef.current = false;
            setIsUploading(false);
            toastError('Could not read the selected image.');
          };
          const reader = new FileReader();
          reader.onerror = handleReadError;
          reader.onload = e => {
            const image = new Image();
            image.onerror = handleReadError;
            image.onload = async () => {
              await uploadFile(event, uploadFunction, image.width, image.height);
            };
            image.src = e.target.result;
          };
          reader.readAsDataURL(file);
        }
      } else {
        setIsUploading(false);
      }
    },
    [entityType, toastError, uploadFile, uploadFunctionMap],
  );

  const loadMoreFunc = useCallback(() => {
    const existsMore = totalMap[entityType] && uploadedIconList.length < totalMap[entityType];
    if (!existsMore) return;
    setPage(prev => prev + 1);
  }, [totalMap, entityType, uploadedIconList.length]);

  useEffect(() => {
    if (open) setPage(0);
  }, [open]);

  const styles = selectIconDialogStyles();

  const headerActions = isUploading ? (
    <Box sx={styles.circleProgressWrapper}>
      <StyledCircleProgress size={16} />
    </Box>
  ) : (
    <StyledTooltip
      title="Upload a bmp, ico, gif, jpeg, jpg, png, tiff or webp image (less than 500KB)"
      placement="top"
    >
      <Button.BaseBtn
        variant={BUTTON_VARIANTS.iconLabel}
        onClick={onImport}
        disabled={isUploading}
        startIcon={<ImportIcon />}
      >
        Import
      </Button.BaseBtn>
    </StyledTooltip>
  );

  const modalContent = (
    <Box sx={styles.contentWrapper}>
      <Box>
        <Typography
          variant="labelSmall"
          color="text.tertiary"
          sx={styles.sectionLabel}
        >
          Default
        </Typography>
        <Box sx={styles.iconGrid}>
          <ProjectIconItem
            data-testid="agent-icon-picker-default-icon"
            isSelected={!selectedIcon || !selectedIcon?.url}
            onClick={onSelectDefaultIcon}
          >
            <Box sx={styles.defaultIconContainer}>
              <EntityTypeIcon
                type={entityType}
                systemSenderName={systemSenderName}
              />
            </Box>
          </ProjectIconItem>
          {applicationDefaultIcons.map((icon, index) => (
            <ProjectIconItem
              data-testid={`agent-icon-picker-option-${index}`}
              isSelected={selectedIcon?.url === icon.url}
              key={'default' + index}
              onClick={onClickIcon(icon)}
            >
              <EliteAImage
                style={styles.iconImage}
                image={icon}
                alt="Preview"
              />
            </ProjectIconItem>
          ))}
        </Box>
      </Box>

      <Box>
        <Typography
          variant="labelSmall"
          color="text.tertiary"
          sx={styles.sectionLabel}
        >
          Uploaded
        </Typography>
        <Box sx={styles.iconGrid}>
          {isFetchingUploadedIcons && (
            <Box sx={styles.loaderWrapper}>
              <StyledCircleProgress size={24} />
            </Box>
          )}
          {iconList.map((icon, index) => (
            <UserIconItem
              data-testid={`agent-icon-picker-uploaded-${index}`}
              key={index}
              isSelected={selectedIcon?.url === icon.url}
              onClick={onClickIcon(icon)}
              onDelete={onDeleteIcon(icon.name)}
            >
              <EliteAImage
                style={styles.iconImage}
                image={icon}
                alt="Preview"
              />
            </UserIconItem>
          ))}
          {!isFetchingUploadedIcons && iconList.length === 0 && (
            <Typography
              variant="bodySmall"
              color="text.tertiary"
            >
              No uploaded icons yet
            </Typography>
          )}
        </Box>
        <ListInfiniteMoreLoader
          listCurrentSize={uploadedIconList?.length}
          totalAvailableCount={totalMap[entityType]}
          onLoadMore={loadMoreFunc}
          resetPageDependencies={undefined}
        />
      </Box>

      <Box
        component="input"
        ref={fileInputRef}
        type="file"
        accept=".jpg,.jpeg,.png,.tiff,.webp,.gif,.bmp,.ico"
        sx={{ display: 'none' }}
        onChange={handleFileChange}
      />
    </Box>
  );

  return (
    <BaseModal
      data-testid="agent-icon-picker-dialog"
      closeButtonDataTestId="agent-icon-picker-close-button"
      open={open}
      onClose={handleClose}
      title="Choose the image from the list or upload"
      headerActions={headerActions}
      content={modalContent}
      sx={styles.modal}
    />
  );
});

SelectIconDialog.displayName = 'SelectIconDialog';

/** @type {MuiSx} */
const selectIconDialogStyles = () => ({
  modal: {
    width: '50.625rem',
    maxWidth: '90vw',
    height: '32rem',
    maxHeight: 'calc(100vh - 10rem)',
  },
  circleProgressWrapper: {
    display: 'flex',
    alignItems: 'center',
    marginRight: '1.5rem',
  },
  contentWrapper: {
    display: 'flex',
    flexDirection: 'column',
    gap: '1.5rem',
  },
  sectionLabel: {
    marginBottom: '0.5rem',
  },
  iconGrid: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: '0.5rem',
  },
  loaderWrapper: {
    display: 'flex',
    justifyContent: 'center',
    alignItems: 'center',
    width: '100%',
    padding: '1rem 0',
  },
  defaultIconContainer: ({ palette }) => ({
    minWidth: '2.25rem',
    height: '2.25rem',
    borderRadius: '50%',
    overflow: 'hidden',
    background: palette.components.entityIcon.background?.default,
    display: 'flex',
    justifyContent: 'center',
    alignItems: 'center',
  }),
  iconImage: {
    width: '2.25rem',
    height: '2.25rem',
    borderRadius: '50%',
    objectFit: 'cover',
  },
  importIcon: ({ palette }) => ({
    fill: palette.icon.default,
  }),
});

export default SelectIconDialog;
