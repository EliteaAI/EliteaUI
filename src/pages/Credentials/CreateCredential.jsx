import { memo, useCallback, useEffect, useMemo, useState } from 'react';

import { Form, Formik } from 'formik';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';

import { Box, Grid, Typography } from '@mui/material';

import { LlmModelFormConstants } from '@/[fsd]/features/credentials/lib/constants';
import { LlmModelFormHelpers } from '@/[fsd]/features/credentials/lib/helpers';
import { useGetCurrentConfigurationAsSchemas } from '@/[fsd]/features/credentials/lib/hooks';
import { CredentialsTabBar } from '@/[fsd]/features/credentials/ui';
import { McpSavedLoginConstants } from '@/[fsd]/features/mcp';
import { useToolkitConfigurationProperties } from '@/[fsd]/features/toolkits/lib/hooks';
import { useSystemSenderName } from '@/[fsd]/shared/lib/hooks';
import { Tooltip } from '@/[fsd]/shared/ui';
import { convertToValidEliteaTitle } from '@/common/configrationTitleUtils';
import { convertCredentialConfigSchema } from '@/common/credentialSchemaUtils.js';
import { SPACING } from '@/common/designTokens';
import { getPropValue } from '@/common/getToolInitialValueBySchema.js';
import StyledTabs from '@/components/StyledTabs';
import { useGetMultiSectionConfigurations } from '@/hooks/credentials/useMultiSectionConfigurations.js';
import { StyledGridContainer } from '@/pages/Common/Components';
import CredentialForm from '@/pages/Credentials/CredentialForm.jsx';
import CredentialTypeSelector from '@/pages/Credentials/CredentialTypeSelector.jsx';

const CreateCredential = memo(({ forceShowTitle, typeSelectorTitle, searchPlaceholder, showCategory }) => {
  const { credentialType } = useParams();
  const [searchParams] = useSearchParams();
  const systemSenderName = useSystemSenderName();
  const navigate = useNavigate();
  const { configurationsAsSchema } = useGetCurrentConfigurationAsSchemas();

  // Check if we're coming from Model Configuration Settings to show filtered credentials
  const isFromModelConfiguration = searchParams.get('from') === 'ai-providers';
  const section = searchParams.get('section');
  // Pre-fill credential name and ID when navigating from a missing-credential banner
  const prefillName = searchParams.get('prefill_name') ?? '';
  const prefillId = searchParams.get('prefill_id') ?? '';
  const prefillUrl = searchParams.get('prefill_url') ?? '';
  const [toolErrors, setToolErrors] = useState({});
  const [showValidation, setShowValidation] = useState(false);
  const [validationErrorMessages, setValidationErrorMessages] = useState({});
  const [apiError, setApiError] = useState('');

  // Define section parameters for different contexts
  const sectionParams = useMemo(() => {
    if (section) {
      return [section];
    } else if (isFromModelConfiguration) {
      // For model credentials, use multiple sections
      return ['llm', 'embedding', 'vectorstorage', 'ai_credentials', 'image_generation', 'asr', 'tts'];
    } else {
      // For regular credentials page, use credentials section
      return ['credentials'];
    }
  }, [isFromModelConfiguration, section]);

  // Get filtered configurations based on sections
  const { data: availableConfigurations, isFetching } = useGetMultiSectionConfigurations(sectionParams || []);

  const schema = useMemo(
    () => configurationsAsSchema.find(item => item?.type === credentialType),
    [configurationsAsSchema, credentialType],
  );

  const [editCredentialDetail, setEditCredentialDetail] = useState(null);
  const [isCredentialDirty, setIsCredentialDirty] = useState(false);
  const { toolSchema, sectionProps } = useToolkitConfigurationProperties({ toolType: credentialType });
  const hasErrors = useMemo(() => !!Object.values(toolErrors).some(i => i), [toolErrors]);

  const initialValues = useMemo(() => {
    if (!credentialType || !configurationsAsSchema || !schema) {
      return {};
    }
    const isLlmModel = credentialType === LlmModelFormConstants.LLM_MODEL_CONFIGURATION_TYPE;
    const result = {
      type: credentialType,
      schema: convertCredentialConfigSchema(schema?.config_schema, toolSchema, systemSenderName),
      has_test_connection: schema?.has_test_connection || false,
      check_connection_label: schema?.check_connection_label,
      settings: isLlmModel ? LlmModelFormHelpers.buildInitialLlmModelSettings() : {},
    };
    const requiredPropsSeededFromSchema = isLlmModel ? [] : result.schema?.required || [];
    const propsSeededFromSchema = isLlmModel ? {} : result.schema?.properties || {};

    requiredPropsSeededFromSchema.forEach(async prop => {
      if (!sectionProps.find(sectionProp => sectionProp === prop)) {
        result.settings[prop] = getPropValue({
          schema: result.schema,
          name: prop,
          type: result.schema.properties[prop]?.type,
          format: result.schema.properties[prop]?.format,
          defaultValue: result.schema.properties[prop]?.default,
          items: result.schema.properties[prop]?.items,
          configuration_types: result.schema.properties[prop]?.configuration_types,
        });
      }
    });

    // Initialize from schema defaults or prefill_value for any property (not only required).
    // - 'default': Standard JSON Schema attribute for optional fields
    // - 'prefill_value': Custom attribute for pre-filling required fields without making them
    //   optional in Pydantic. This keeps the API schema Pydantic-compliant (field stays in
    //   'required' array) while allowing UI to show a sensible initial value.
    Object.entries(propsSeededFromSchema).forEach(([prop, propSchema]) => {
      const prefillValue = propSchema?.prefill_value;
      const defaultValue = propSchema?.default;
      // prefill_value takes precedence - it's explicitly set for UI pre-filling
      const effectiveDefault = prefillValue ?? defaultValue;

      if (effectiveDefault === undefined || effectiveDefault === null) return;

      const alreadySet =
        result.settings[prop] !== undefined && result.settings[prop] !== null && result.settings[prop] !== '';
      if (alreadySet) return;

      const value = getPropValue({
        schema: result.schema,
        name: prop,
        type: propSchema?.type,
        format: propSchema?.format,
        defaultValue,
        prefillValue,
        items: propSchema?.items,
        configuration_types: propSchema?.configuration_types,
      });

      if (value !== undefined && value !== null && value !== '') {
        result.settings[prop] = value;
      }
    });
    // Apply pre-fill values from URL params (set by CredentialWarningBanner "Create a credential" link)
    if (prefillId) result.settings.elitea_title = prefillId;
    if (prefillName) result.settings.label = prefillName;
    // Only an MCP login: a crafted link must not put another host into a credential that takes a typed token
    if (prefillUrl && credentialType === McpSavedLoginConstants.MCP_LOGIN_TYPE) {
      result.settings.url = prefillUrl;
      if (prefillName && !prefillId) result.settings.elitea_title = convertToValidEliteaTitle(prefillName);
    }
    // Enable editing the elitea_title field so the pre-filled ID is visible and editable
    if (prefillId) result.enableEditEliteaTitle = true;

    return result;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [credentialType, sectionProps, toolSchema, schema, prefillId, prefillName, prefillUrl]);

  const isEditing = editCredentialDetail && credentialType && Object.keys(initialValues).length > 0;

  const pageTitle = useMemo(() => {
    if (isFromModelConfiguration) {
      if (isEditing) {
        return `New ${schema?.config_schema?.title || credentialType || ''} provider`;
      } else {
        return 'New AI Provider';
      }
    }
    return `New ${schema?.config_schema?.title || credentialType || ''} credential`;
  }, [credentialType, isEditing, isFromModelConfiguration, schema?.config_schema?.title]);

  useEffect(() => {
    setEditCredentialDetail(initialValues);
  }, [initialValues]);

  const onChangeCredentialDetail = useCallback((...args) => {
    setIsCredentialDirty(!!args[0]);
    setEditCredentialDetail(args[0]);
    //@todo: clear url might be here
  }, []);

  const handleClearCredentialDetail = useCallback(() => {
    setEditCredentialDetail(initialValues);
    setValidationErrorMessages({});
    setShowValidation(false);
    setApiError('');
  }, [initialValues]);

  const onEnableEditTitle = useCallback(() => {
    setEditCredentialDetail(prev => ({ ...prev, enableEditEliteaTitle: true }));
  }, []);

  useEffect(() => {
    if (!credentialType) {
      setEditCredentialDetail(null);
    }
  }, [setEditCredentialDetail, credentialType]);

  const onSelectTool = useCallback(tool => {
    setEditCredentialDetail({
      ...tool,
    });
    setToolErrors({});
  }, []);

  useEffect(() => {
    // each tool must have name and description
    setToolErrors(prevState => ({
      ...prevState,
      name: false,
      type: false,
      data: false,
    }));
  }, [
    setToolErrors,
    editCredentialDetail?.name,
    editCredentialDetail?.description,
    editCredentialDetail?.settings,
  ]);

  const styles = createCredentialStyles();

  return (
    <Formik
      enableReinitialize
      initialValues={initialValues}
    >
      <StyledTabs
        fullWidth
        panelStyle={!editCredentialDetail ? styles.emptyPanelStyle : undefined}
        tabSX={styles.tabSX}
        forceShowLabel={forceShowTitle}
        hideBackButton
        tabs={[
          {
            label: (
              <Box sx={styles.breadCrumbContainer}>
                {isFromModelConfiguration && (
                  <Typography
                    variant="headingSmall"
                    color="text.primary"
                    sx={styles.breadCrumbLink}
                    onClick={() => {
                      navigate(-1);
                    }}
                  >
                    AI Providers
                  </Typography>
                )}
                {isFromModelConfiguration && (
                  <Typography
                    variant="headingSmall"
                    color="text.primary"
                    sx={styles.breadCrumbSeparator}
                  >
                    /
                  </Typography>
                )}
                <Tooltip.TypographyWithConditionalTooltip
                  title={pageTitle}
                  placement="top"
                  variant="headingSmall"
                  sx={styles.pageTitle}
                >
                  {pageTitle}
                </Tooltip.TypographyWithConditionalTooltip>
              </Box>
            ),
            //@todo: need to optimize components for reusability of TabBars
            tabBarItems: editCredentialDetail ? (
              <CredentialsTabBar
                credentialDetails={editCredentialDetail}
                onClearCredentialDetails={handleClearCredentialDetail}
                configurationsAsSchema={configurationsAsSchema}
                onEnableEditTitle={onEnableEditTitle}
                hasErrors={hasErrors}
                setShowValidation={setShowValidation}
                setApiError={setApiError}
                setValidationErrorMessages={setValidationErrorMessages}
              />
            ) : null,
            rightToolbar: <div />,
            content: (
              <Form style={styles.formContainer}>
                <StyledGridContainer
                  columnSpacing={SPACING.gridSpacing}
                  container
                  sx={styles.styledGridContainer}
                >
                  <Grid
                    size={{ xs: 12 }}
                    sx={styles.gridContainer}
                  >
                    {isEditing ? (
                      //@todo: need to be replaced and customized for Credentials instead of using ToolkitForm components
                      <CredentialForm
                        key={credentialType}
                        credentialDetails={editCredentialDetail}
                        onChangeCredentialDetail={onChangeCredentialDetail}
                        isToolDirty={isCredentialDirty}
                        isViewToggleVisible={false}
                        showOnlyConfigurationFields={true}
                        configurationsAsSchema={configurationsAsSchema}
                        toolErrors={toolErrors}
                        setToolErrors={setToolErrors}
                        showValidation={showValidation}
                        setShowValidation={setShowValidation}
                        validationErrorMessages={validationErrorMessages}
                        setValidationErrorMessages={setValidationErrorMessages}
                        apiError={apiError}
                        setApiError={setApiError}
                      />
                    ) : (
                      <Box sx={styles.selectorContainer}>
                        <CredentialTypeSelector
                          onSelectTool={onSelectTool}
                          configurationsData={availableConfigurations}
                          isFetching={isFetching}
                          typeSelectorTitle={typeSelectorTitle}
                          showCategory={showCategory}
                          searchPlaceholder={searchPlaceholder}
                        />
                      </Box>
                    )}
                  </Grid>
                </StyledGridContainer>
              </Form>
            ),
          },
        ]}
      />
    </Formik>
  );
});

CreateCredential.displayName = 'CreateCredential';

/** @type {MuiSx} */
const createCredentialStyles = () => ({
  emptyPanelStyle: {
    padding: '0 0 !important',
  },
  formContainer: {
    height: '100%',
  },
  styledGridContainer: {
    padding: 0,
  },
  tabSX: {
    paddingX: `${SPACING.listItemSpacing} ${SPACING.XXL}`,
    justifyContent: 'flex-start',
    gap: SPACING.SM,
    '& .MuiBox-root': {
      flex: 'none',
    },
    '& .MuiBox-root:last-child': {
      marginLeft: 'auto',
    },
    '& button.Mui-selected': ({ palette }) => ({
      color: palette.text.secondary,
      padding: 0,
      cursor: 'default',
    }),
    '& .MuiTabs-indicator': {
      display: 'none',
    },
  },
  pageTitle: {
    maxWidth: 'none',
    textAlign: 'center',
  },
  gridContainer: ({ breakpoints }) => ({
    [breakpoints.up('lg')]: {
      overflowY: 'scroll',
      msOverflowStyle: 'none',
      scrollbarWidth: 'none',
      height: '100%',
      '::-webkit-scrollbar': {
        display: 'none',
      },
    },
    [breakpoints.down('lg')]: {
      marginBottom: SPACING.XXL,
    },
  }),
  selectorContainer: {
    height: '100%',
  },
  breadCrumbContainer: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.5rem',
  },
  breadCrumbLink: {
    fontWeight: 600,
    cursor: 'pointer',
  },
  breadCrumbSeparator: {
    fontWeight: 600,
  },
});

export default CreateCredential;
