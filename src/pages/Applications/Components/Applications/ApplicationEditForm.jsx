import { memo, useCallback, useEffect, useState } from 'react';

import { useFormikContext } from 'formik';

import { Box, useTheme } from '@mui/material';

import { AIEditAgentButton } from '@/[fsd]/features/agent/ui/ai-edit-agent-modal';
import { EditableEntityIcon } from '@/[fsd]/features/entity-icon-editor';
import {
  AgentVersionDiscoverySwitch,
  DiscoveryCheckNotice,
} from '@/[fsd]/features/settings/ui/discoverability';
import { AccordionConstants } from '@/[fsd]/shared/lib/constants';
import { useFieldFocus, useIsFromPipelineDetail, useSelectedProjectId } from '@/[fsd]/shared/lib/hooks';
import { Input, Text } from '@/[fsd]/shared/ui';
import BasicAccordion from '@/[fsd]/shared/ui/accordion/BasicAccordion';
import { useTagListQuery } from '@/api/tags';
import { MAX_DESCRIPTION_LENGTH, MAX_NAME_LENGTH, PROMPT_PAYLOAD_KEY } from '@/common/constants';
import TagEditor from '@/pages/Common/Components/TagEditor';

const ApplicationEditForm = memo(props => {
  const { style, showAIEditButton = true, summaryAction = null, disabled = false } = props;

  const styles = applicationEditFormStyles();
  const theme = useTheme();
  const formik = useFormikContext();
  const projectId = useSelectedProjectId();
  const [tagFieldOpened, setTagFieldOpened] = useState(false);
  const handleTagFieldOpen = useCallback(() => setTagFieldOpened(true), []);
  const { data: tagList = {} } = useTagListQuery({ projectId }, { skip: !projectId || !tagFieldOpened });
  const [name, setName] = useState(formik.values?.name || '');
  const isFromPipeline = useIsFromPipelineDetail();
  const { toggleFieldFocus, isFocused } = useFieldFocus();

  // Sync local state when Formik value changes externally (e.g., on form reset/discard)
  const formikName = formik.values?.name;
  useEffect(() => {
    if (formikName !== name) {
      setName(formikName || '');
    }
  }, [formikName]); // eslint-disable-line react-hooks/exhaustive-deps

  const onChangeTags = useCallback(
    newTags => {
      formik.setFieldValue('version_details.tags', newTags);
    },
    [formik],
  );

  const onChangeName = useCallback(
    event => {
      setName(event.target.value);
      formik.setFieldValue('name', event.target.value);
    },
    [formik],
  );

  const onNameBlur = useCallback(
    event => {
      const trimmedName = name.trim();
      setName(trimmedName);
      formik.setFieldValue('name', trimmedName);
      formik.handleBlur(event);
      toggleFieldFocus(null);
    },
    [formik, name, toggleFieldFocus],
  );

  const handleDescriptionBlur = useCallback(
    event => {
      formik.handleBlur(event);
      toggleFieldFocus(null);
    },
    [formik, toggleFieldFocus],
  );

  const onChangeApplicationIcon = useCallback(
    icon => {
      formik.setFieldValue('version_details.meta.icon_meta', icon);
    },
    [formik],
  );

  useEffect(() => {
    if (formik.values?.name && !name) {
      setName(formik.values?.name);
    }
  }, [formik.values?.name, name]);

  return (
    <BasicAccordion
      style={style}
      showMode={AccordionConstants.AccordionShowMode.LeftMode}
      accordionSX={{ background: `${theme.palette.background.default.tertiary} !important` }}
      items={[
        {
          title: 'General',
          summaryAction: showAIEditButton && !isFromPipeline ? <AIEditAgentButton /> : summaryAction,
          content: (
            <Box>
              <Box sx={styles.nameContainer}>
                <EditableEntityIcon
                  data-testid="agent-form-icon-button"
                  imgTestId="agent-form-icon-img"
                  icon={formik.values?.version_details?.meta?.icon_meta}
                  entityType={isFromPipeline ? 'pipeline' : 'application'}
                  editable={!disabled}
                  onChangeIcon={onChangeApplicationIcon}
                  projectId={projectId}
                  entityId={formik.values?.id}
                  versionId={formik.values?.version_details?.id}
                />
                <Box sx={styles.nameWrapperInput}>
                  <Input.StyledInputEnhancer
                    autoComplete="off"
                    id="name"
                    name="name"
                    label="Name"
                    error={formik.touched?.name && Boolean(formik.errors.name)}
                    helperText={formik.touched?.name && formik.errors.name}
                    onChange={onChangeName}
                    onBlur={onNameBlur}
                    onFocus={() => toggleFieldFocus(PROMPT_PAYLOAD_KEY.name)}
                    value={name}
                    required
                    disabled={disabled}
                    inputProps={{ maxLength: MAX_NAME_LENGTH, 'data-testid': 'agent-name-input' }}
                    containerProps={{ flex: 1 }}
                    enableAutoBlur={false}
                    hasActionsToolBar
                    copyMessage="The name has been copied to the clipboard."
                    showFullScreenAction={false}
                    showExpandAction={false}
                  />
                  {isFocused(PROMPT_PAYLOAD_KEY.name) && MAX_NAME_LENGTH === name.length && (
                    <Text.CharacterCounter
                      value={name}
                      maxLength={MAX_NAME_LENGTH}
                      hideMaxLimitMessage
                      sx={styles.nameCharactersLabel}
                    />
                  )}
                </Box>
              </Box>

              <Box sx={styles.descriptionWrapper}>
                <Input.StyledInputEnhancer
                  autoComplete="off"
                  showexpandicon="true"
                  label="Description"
                  id="description"
                  name="description"
                  required={!isFromPipeline}
                  disabled={disabled}
                  multiline
                  maxRows={15}
                  onChange={formik.handleChange}
                  onBlur={handleDescriptionBlur}
                  onFocus={() => toggleFieldFocus(PROMPT_PAYLOAD_KEY.description)}
                  value={formik.values?.description}
                  InputLabelProps={{ shrink: Boolean(formik.values?.description) }}
                  error={formik.touched?.description && Boolean(formik.errors.description)}
                  helperText={formik.touched?.description && formik.errors.description}
                  inputProps={{ maxLength: MAX_DESCRIPTION_LENGTH, 'data-testid': 'agent-description-input' }}
                  hasActionsToolBar
                  language="text"
                  fieldName="Description"
                />
                {isFocused(PROMPT_PAYLOAD_KEY.description) && formik.values?.description?.length > 0 && (
                  <Text.CharacterCounter
                    value={formik.values.description}
                    maxLength={MAX_DESCRIPTION_LENGTH}
                    hideMaxLimitMessage
                    sx={styles.descripitonCharactersLabel}
                  />
                )}
              </Box>

              {Boolean(formik.values?.id) && (
                <DiscoveryCheckNotice
                  projectId={projectId}
                  entityType="application"
                  entityId={formik.values.id}
                  refreshKey={`${formik.initialValues?.name}|${formik.initialValues?.description}`}
                />
              )}
              {Boolean(formik.values?.id) && (
                <AgentVersionDiscoverySwitch
                  projectId={projectId}
                  applicationId={formik.values.id}
                  versionId={formik.values.version_details?.id}
                />
              )}

              <Box onFocus={handleTagFieldOpen}>
                <TagEditor
                  id="tags"
                  // Sub-element testids threaded through AutoCompleteDropDown
                  // (same pattern as CreateSkillForm's skill-tags-input-field).
                  // Shared component (Agent + Pipeline forms). ELITEA-1878/1879
                  // are the first cases exercising the Agent branch's Tags
                  // field, so it now carries its own testids too (canon #511
                  // scope discipline — wired only because these cases actually
                  // call these locators). Agent chips use a per-tag dynamic
                  // testid (chipTestId as a function of the option) so each
                  // committed tag is independently addressable; the Pipeline
                  // branch keeps its pre-existing static testid, untouched.
                  // chipDeleteTestId is new — ELITEA-1879 is the first case to
                  // remove a tag, so only the Agent branch wires it.
                  inputTestId={isFromPipeline ? 'pipeline-tags-input' : 'agent-tags-input'}
                  chipTestId={
                    isFromPipeline ? 'pipeline-tags-chip' : option => `agent-tags-chip-${option.name}`
                  }
                  chipDeleteTestId={
                    isFromPipeline ? undefined : option => `agent-tags-chip-delete-${option.name}`
                  }
                  label="Tags"
                  disabled={disabled}
                  tagList={tagList || []}
                  stateTags={formik.values?.version_details?.tags || []}
                  onChangeTags={onChangeTags}
                />
              </Box>
            </Box>
          ),
        },
      ]}
    />
  );
});

/** @type {MuiSx} */

const applicationEditFormStyles = () => ({
  nameContainer: {
    display: 'flex',
    alignItems: 'baseline',
    minHeight: '4.25rem',
    width: '100%',
    gap: '1rem',
  },
  nameWrapperInput: {
    width: '100%',
    display: 'flex',
    flexDirection: 'column',
    position: 'relative',
  },
  nameCharactersLabel: {
    textAlign: 'right',
    width: '100%',
    position: 'relative',
    top: '0.25rem',
  },
  descriptionWrapper: {
    display: 'flex',
    flexDirection: 'column',
    position: 'relative',
  },
  descripitonCharactersLabel: {
    textAlign: 'right',
    width: '100%',
    position: 'relative',
    top: '0.25rem',
  },
});

ApplicationEditForm.displayName = 'ApplicationEditForm';

export default ApplicationEditForm;
