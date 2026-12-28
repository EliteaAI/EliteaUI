import { memo, useCallback, useEffect, useMemo, useState } from 'react';

import YAML from 'js-yaml';

import { Box, FormControlLabel, Typography } from '@mui/material';

import { CredentialsSelect, OAuthAppSelect } from '@/[fsd]/features/credentials';
import { McpSavedLoginConstants, McpSavedLoginHelpers } from '@/[fsd]/features/mcp';
import { OpenApiHelpers, ToolBaseHelpers } from '@/[fsd]/features/toolkits/lib/helpers';
import { ToolkitForm } from '@/[fsd]/features/toolkits/ui';
import { ArrayFieldInput, CheckboxListInput } from '@/[fsd]/features/toolkits/ui/form/tool-base';
import { AccordionConstants } from '@/[fsd]/shared/lib/constants';
import { CodeMirrorLinterHelpers } from '@/[fsd]/shared/lib/helpers';
import { useFieldFocus } from '@/[fsd]/shared/lib/hooks';
import { Checkbox, Field, Input, Text } from '@/[fsd]/shared/ui';
import BasicAccordion from '@/[fsd]/shared/ui/accordion/BasicAccordion';
import { SecretManagementInput } from '@/[fsd]/shared/ui/secret-field';
import { SingleSelect } from '@/[fsd]/shared/ui/select';
import InfoTooltip from '@/[fsd]/shared/ui/tooltip/InfoTooltip';
import { MAX_NAME_LENGTH } from '@/common/constants';
import AgentSelect from '@/components/AgentSelect';
import EmbeddingModelSelect from '@/components/EmbeddingModelSelect';
import FormInput from '@/components/FormInput.jsx';
import ImageGenerationModelSelect from '@/components/ImageGenerationModelSelect';
import LlmModelSelect from '@/components/LlmModelSelect';
import ToolkitSelect from '@/components/ToolkitSelect';

// #7643: no saved login - the MCP login stays in this browser tab (chats only, no schedules/webhooks)
const MCP_BROWSER_ONLY_OPTION = { label: 'Browser only (this tab, chats only)', groupTitle: 'Login storage' };

const ToolBaseProperty = memo(props => {
  const {
    k,
    v,
    theme,
    showValidation,
    toolErrors,
    setToolErrors,
    settings,
    isCreating = false,
    mcpServerName,
    mcpServerUrl, // set for a pre-configured MCP server: its URL comes from the admin config
    editField,
    setDefaultField,
    handleInputChange,
    required,
    specifiedProjectId,
    editFieldRootPath = 'settings',
    showOnlyRequiredFields = false,
    showOnlyConfigurationFields = false,
    disableConfigFields = false,
    disabled,
    validationErrorMessages,
    options: presetOptions,
    noAccordionWrapper = false,
    onCredentialReload,
    credentialType,
  } = props;

  const styles = toolBasePropertyStyles(theme);
  const { toggleFieldFocus, isFocused } = useFieldFocus();

  // Extract v properties safely (v may be null/undefined for early return cases)
  const {
    title = '',
    description = '',
    type,
    format,
    secret,
    enum: enumItemsDirect,
    code_language: codeLanguage,
    lines,
    anyOf,
    max_toolkit_length,
    ui_component: uiComponent,
    placeholder: schemaPlaceholder,
  } = v || {};

  const [codeExtensions, setCodeExtensions] = useState([]);

  useEffect(() => {
    if (codeLanguage) {
      CodeMirrorLinterHelpers.getExtensionsByLang(codeLanguage).then(({ extensionWithLinter }) =>
        setCodeExtensions(extensionWithLinter || []),
      );
    }
  }, [codeLanguage]);

  // Extract enum items - check direct enum first, then look in anyOf
  const enumItems = useMemo(() => {
    if (enumItemsDirect?.length) return enumItemsDirect;
    // For Optional[Literal[...]] in Pydantic v2, enum is nested in anyOf
    const enumFromAnyOf = anyOf?.find(item => item.enum)?.enum;
    return enumFromAnyOf || [];
  }, [enumItemsDirect, anyOf]);

  const label = ToolBaseHelpers.adjustLabel(title || k);

  // For integer fields with constraint errors (like "Value must be greater than 0" or "Field is required"),
  // show the error immediately without waiting for showValidation to be true.
  // This provides better UX for fields with min/max constraints.
  const isIntegerConstraintError = typeof toolErrors[k] === 'string' && toolErrors[k] !== '';

  const toastError =
    isIntegerConstraintError || (showValidation && (toolErrors[k] || validationErrorMessages?.[k]));

  // Use custom error message from toolErrors if it's a string (e.g., "Value must be greater than 0")
  // Otherwise fall back to validationErrorMessages or default "Field is required"
  const errorText =
    (isIntegerConstraintError || (showValidation && (toolErrors[k] || validationErrorMessages?.[k]))) &&
    (typeof toolErrors[k] === 'string' ? toolErrors[k] : validationErrorMessages?.[k] || 'Field is required');

  const buildEditFieldPath = useCallback(
    fieldKey => {
      return editFieldRootPath ? `${editFieldRootPath}.${fieldKey}` : fieldKey;
    },
    [editFieldRootPath],
  );

  const handleObjectFieldChange = useCallback(
    value => {
      const textContent = value.trim();
      if (textContent === '') {
        editField(buildEditFieldPath(k), {});
      } else {
        let parsedValue = {};
        try {
          parsedValue = JSON.parse(textContent);
        } catch (error) {
          // eslint-disable-next-line no-console
          console.error('Invalid JSON:', error);
          parsedValue = {};
        }
        editField(buildEditFieldPath(k), parsedValue, true);
      }
    },
    [k, editField, buildEditFieldPath],
  );

  // Parse OpenAPI spec locally for preview (used by openapi_spec ui_component)
  const parsedOpenAPIActions = useMemo(() => {
    if (uiComponent !== 'openapi_spec') return [];
    const specValue = settings[k];
    if (!specValue) return [];

    try {
      let parsedSpec;
      try {
        parsedSpec = JSON.parse(specValue);
      } catch {
        parsedSpec = YAML.load(specValue);
      }
      if (!parsedSpec || !parsedSpec.paths) return [];
      return OpenApiHelpers.openAPIExtract(parsedSpec);
    } catch {
      return [];
    }
  }, [uiComponent, settings, k]);

  // Handler for toggling tool selection in the table
  const handleToolSelectionChange = useCallback(
    (toolName, enabled) => {
      const currentSelectedTools = settings?.selected_tools || [];
      let newSelectedTools;

      if (enabled) {
        // Add tool if not already selected
        if (!currentSelectedTools.includes(toolName)) {
          newSelectedTools = [...currentSelectedTools, toolName];
        } else {
          newSelectedTools = currentSelectedTools;
        }
      } else {
        // Remove tool from selection
        newSelectedTools = currentSelectedTools.filter(name => name !== toolName);
      }

      editField(buildEditFieldPath('selected_tools'), newSelectedTools);
    },
    [settings?.selected_tools, editField, buildEditFieldPath],
  );

  const renderLabelWithHint = useCallback(
    (isRequired = false) => {
      if (!description) return label;

      return (
        <>
          {label}
          {isRequired && ' *'}
          <InfoTooltip
            infoTooltip={description}
            sx={styles.infoIconWrapper}
          />
        </>
      );
    },
    [description, label, styles.infoIconWrapper],
  );

  const isVisible = ToolBaseHelpers.isPropertyVisible({
    propertyKey: k,
    property: v,
    settings,
    required,
    disableConfigFields,
    showOnlyConfigurationFields,
    showOnlyRequiredFields,
  });

  if (!isVisible) {
    return null;
  }

  if (uiComponent === 'secret_headers') {
    return (
      <ToolkitForm.SecretHeadersInput
        value={settings[k]}
        editField={editField}
        fieldPath={buildEditFieldPath(k)}
        specifiedProjectId={specifiedProjectId}
        disabled={disableConfigFields || disabled}
        description={description}
        required={required}
        hasError={!!toolErrors[k]}
      />
    );
  }

  // OpenAPI spec field with schema loader, preview, and actions table
  if (uiComponent === 'openapi_spec') {
    return (
      <>
        <ToolkitForm.OpenAPISchemaInput
          key={k}
          value={settings[k] || ''}
          onValueChange={(schemaText, parsedActions) => {
            // Update the schema field
            editField(buildEditFieldPath(k), schemaText);

            // Update selected_tools when schema changes
            // Keep tools that still exist in the new schema, add new tools
            if (parsedActions?.length > 0) {
              const newToolNames = parsedActions.map(action => action.name).filter(Boolean);
              const currentSelectedTools = settings?.selected_tools || [];

              if (currentSelectedTools.length === 0) {
                // If no tools were selected, auto-select all new tools
                editField(buildEditFieldPath('selected_tools'), newToolNames);
              } else {
                // Filter out tools that no longer exist and keep valid selections
                const validSelectedTools = currentSelectedTools.filter(tool => newToolNames.includes(tool));
                // Add any new tools that weren't in the previous selection
                const newToolsToAdd = newToolNames.filter(tool => !currentSelectedTools.includes(tool));
                const updatedSelection = [...validSelectedTools, ...newToolsToAdd];
                editField(buildEditFieldPath('selected_tools'), updatedSelection);
              }
            }
          }}
          error={!!toastError}
          helperText={errorText}
          setToolErrors={setToolErrors || (() => {})}
          disabled={disableConfigFields || disabled}
        />
        {/* Interactive tools table - enables/disables tools */}
        {parsedOpenAPIActions.length > 0 && (
          <ToolkitForm.OpenAPIActions
            tools={parsedOpenAPIActions}
            selectedTools={settings?.selected_tools || []}
            onSelectionChange={handleToolSelectionChange}
            disabled={disableConfigFields || disabled}
          />
        )}
      </>
    );
  }
  if (uiComponent === 'oauth_app_select') {
    return (
      <OAuthAppSelect
        key={k}
        k={k}
        value={settings[k]}
        credentialType={credentialType}
        label={label}
        description={description}
        required={required}
        editField={editField}
        setDefaultField={setDefaultField || editField}
        fieldPath={buildEditFieldPath(k)}
        endpointPath={buildEditFieldPath('oauth_discovery_endpoint')}
        endpoint={settings?.oauth_discovery_endpoint}
        disabled={disableConfigFields || disabled}
        appError={settings?.app_error}
        baseUrl={settings?.base_url || settings?.url}
      />
    );
  }
  if (uiComponent === 'checkbox_list') {
    return (
      <CheckboxListInput
        key={k}
        k={k}
        value={settings[k]}
        options={v.checkbox_options}
        defaultValue={v.default}
        label={description ? renderLabelWithHint(required) : label}
        editField={editField}
        fieldPath={buildEditFieldPath(k)}
        disabled={disableConfigFields || disabled}
        errorText={errorText}
      />
    );
  }
  if (k === 'selected_tools') {
    const { items, args_schemas, tool_groups } = v;
    // Check if args_schemas actually has content (not just empty object)
    const hasArgsSchemas = args_schemas && Object.keys(args_schemas).length > 0;
    const tools = hasArgsSchemas ? Object.keys(args_schemas) : items?.enum;
    return (
      <ToolkitForm.ToolActionsSelector
        key={k}
        availableTools={tools}
        toolGroups={tool_groups}
        onChange={value => editField(buildEditFieldPath('selected_tools'), value)}
        disabled={disableConfigFields || disabled}
      />
    );
  } else if (type === 'array' || (anyOf?.find(item => item.type === 'array') && k === 'scopes')) {
    // Handle array fields (like scopes) - show text input, convert to array on blur
    return (
      <ArrayFieldInput
        k={k}
        settings={settings}
        required={required}
        label={description ? renderLabelWithHint(false) : label}
        toastError={toastError}
        errorText={errorText}
        disableConfigFields={disableConfigFields}
        disabled={disabled}
        editField={editField}
        buildEditFieldPath={buildEditFieldPath}
        testId={`toolkit-field-${k}-input`}
      />
    );
  } else {
    if (ToolBaseHelpers.isSecretField(k, format, secret, v)) {
      // For disabled fields, use standard input without toggler
      if (disableConfigFields || disabled) {
        return (
          <FormInput
            key={k}
            required={required}
            label={label}
            value="********" // Always show masked value for security
            type="text"
            disabled={true}
            inputProps={max_toolkit_length ? { maxLength: max_toolkit_length } : undefined}
          />
        );
      }

      // Otherwise use the standard secret input with toggler
      return (
        <SecretManagementInput
          key={k}
          sx={styles.secretInput}
          authType={k}
          authTypes={[{ label: title, value: k }]}
          editField={editField}
          fieldPath={buildEditFieldPath(k)}
          inputValue={settings[k]}
          error={!!toastError}
          helperText={errorText}
          required={required}
          specifiedProjectId={specifiedProjectId}
          description={description}
          testId={`toolkit-field-${k}-input`}
          autoComplete="new-password"
        />
      );
    } else if (type === 'object' || anyOf?.find(item => item.type === 'object')) {
      if (noAccordionWrapper) {
        return (
          <Box
            key={k}
            sx={styles.codeBox}
          >
            <Typography
              variant="bodyMedium"
              sx={styles.objectFieldLabel}
            >
              {description ? renderLabelWithHint(required) : label || k || 'Code Editor'}
            </Typography>
            <Field.ResizableCodeMirrorEditor
              expandAction
              value={JSON.stringify(settings[k] || {}, null, 2)}
              minHeight={100}
              fieldName={title}
              onChange={handleObjectFieldChange}
              readOnly={disableConfigFields || disabled}
              data-testid={`toolkit-field-${k}-editor`}
              contentTestId={`toolkit-field-${k}-editor-content`}
            />
          </Box>
        );
      }

      return (
        <Box
          key={k}
          sx={styles.accordionContainer}
        >
          <BasicAccordion
            showMode={AccordionConstants.AccordionShowMode.LeftMode}
            accordionSX={styles.accordionSX}
            summarySX={styles.accordionSummarySX}
            items={[
              {
                title: description ? renderLabelWithHint(required) : label || k || 'Code Editor',
                content: (
                  <Field.ResizableCodeMirrorEditor
                    expandAction
                    value={JSON.stringify(settings[k] || {}, null, 2)}
                    minHeight={100}
                    fieldName={title}
                    onChange={handleObjectFieldChange}
                    readOnly={disableConfigFields || disabled}
                    data-testid={`toolkit-field-${k}-editor`}
                    contentTestId={`toolkit-field-${k}-editor-content`}
                  />
                ),
              },
            ]}
          />
        </Box>
      );
    } else if (type === 'boolean' || anyOf?.find(item => item.type === 'boolean')) {
      // Remove required mark for Cloud checkbox if checkboxAsteriskRequired is false
      const isCloudCheckbox = k === 'cloud';
      return (
        <Box
          key={k}
          className="tool-checkbox-field"
          sx={styles.checkboxBox}
        >
          <FormControlLabel
            key={k}
            required={isCloudCheckbox ? false : required}
            sx={styles.formControlLabel}
            control={
              <Checkbox.BaseCheckbox
                data-testid={`toolkit-field-${k}-checkbox`}
                inputProps={{ 'data-testid': `toolkit-field-${k}-checkbox-field` }}
                checked={!!settings[k]}
                onChange={(_, value) => {
                  editField(buildEditFieldPath(k), value);
                }}
                disabled={disableConfigFields || disabled}
              />
            }
            label={
              <Typography
                variant="bodyMedium"
                sx={styles.checkboxLabel}
              >
                {description ? renderLabelWithHint(false) : label}
              </Typography>
            }
          />
        </Box>
      );
    } else if ((type === 'string' || anyOf?.find(item => item.type === 'string')) && !!enumItems?.length) {
      const options = enumItems.map(item => ({ label: item, value: item }));
      const currentValue = settings[k];
      // Get default value from schema (check direct property and anyOf)
      const schemaDefault = v?.default ?? anyOf?.find(item => item.default !== undefined)?.default;
      // Use current value if valid, otherwise fall back to schema default, then empty string
      const validValue = options.some(opt => opt.value === currentValue)
        ? currentValue
        : options.some(opt => opt.value === schemaDefault)
          ? schemaDefault
          : '';

      return (
        <SingleSelect
          showBorder
          label={label}
          infoIconDescription={description}
          required={required}
          onValueChange={value => editField(buildEditFieldPath(k), value)}
          value={validValue}
          options={options}
          customSelectedFontSize="0.875rem"
          sx={styles.select}
          disabled={disableConfigFields || disabled}
        />
      );
    } else if (
      (type === 'string' || anyOf?.find(item => item.type === 'string')) &&
      codeLanguage !== undefined
    ) {
      return (
        <Box
          key={k}
          sx={styles.codeBox}
        >
          <Typography variant="bodyMedium">{label}</Typography>
          <Field.ResizableCodeMirrorEditor
            value={settings[k] || ''}
            extensions={codeExtensions}
            minHeight={100}
            onChange={value => {
              editField(buildEditFieldPath(k), value);
            }}
            readOnly={disableConfigFields || disabled}
          />
        </Box>
      );
    } else if (
      (type === 'string' || anyOf?.find(item => item.type === 'string')) &&
      lines !== undefined &&
      parseInt(lines) > 1
    ) {
      return (
        <FormInput
          key={k}
          required={required}
          label={label}
          value={settings[k]}
          onChange={handleInputChange(buildEditFieldPath(k))}
          error={!!toastError}
          helperText={errorText}
          multiline
          rows={parseInt(lines)}
          disabled={disableConfigFields || disabled}
          inputProps={max_toolkit_length ? { maxLength: max_toolkit_length } : undefined}
          placeholder={schemaPlaceholder}
        />
      );
    } else if (type === 'configuration') {
      const section = v.section || v.configuration_sections?.[0] || 'credentials';
      return (
        <CredentialsSelect
          isCreationAllowed={section !== 'vectorstorage'}
          label={label}
          description={v.description}
          onSelectConfiguration={(value, options) =>
            // replace: a previous pick's configuration_uuid must not survive a switch to a row without one
            editField(buildEditFieldPath(k), value, true, { ...options, section })
          }
          onReload={onCredentialReload}
          value={settings[k]}
          configurations={v.options}
          error={!!toastError}
          helperText={errorText}
          required={required}
          type={v.configuration_types?.[0] || ''}
          section={section}
          disabled={disabled}
          presetOptions={presetOptions}
          propKey={k}
          serverUrl={
            v.configuration_types?.[0] === McpSavedLoginConstants.MCP_LOGIN_TYPE ? mcpServerUrl : undefined
          }
          newCredentialName={mcpServerUrl ? McpSavedLoginHelpers.getLoginName(mcpServerName) : undefined}
          // A saved toolkit without a login must not get one just by being opened
          fallbackToFirstCredential={!mcpServerUrl || isCreating}
          noneOption={
            v.configuration_types?.[0] === McpSavedLoginConstants.MCP_LOGIN_TYPE && !mcpServerUrl
              ? MCP_BROWSER_ONLY_OPTION
              : undefined
          }
        />
      );
    } else if (type === 'llm_model') {
      return (
        <LlmModelSelect
          required={required}
          label={label}
          onSelectModel={value => editField(buildEditFieldPath(k), value)}
          value={settings[k]}
          projectId={specifiedProjectId}
          disabled={disableConfigFields || disabled}
          error={!!toastError}
          helperText={errorText}
        />
      );
    } else if (type === 'embedding_model') {
      return (
        <EmbeddingModelSelect
          showBorder
          label={label}
          onSelectModel={(value, options) => editField(buildEditFieldPath(k), value, undefined, options)}
          value={settings[k]}
          projectId={specifiedProjectId}
          disabled={disableConfigFields || disabled}
          description={v.description}
          error={!!toastError}
          helperText={errorText}
        />
      );
    } else if (type === 'image_generation_model') {
      return (
        <ImageGenerationModelSelect
          showBorder
          label={label}
          onSelectModel={value => editField(buildEditFieldPath(k), value)}
          value={settings[k]}
          projectId={specifiedProjectId}
          disabled={disableConfigFields || disabled}
          error={!!toastError}
          helperText={errorText}
        />
      );
    } else if (type === 'toolkit_reference') {
      return (
        <ToolkitSelect
          label={label}
          onSelectToolkit={value => editField(buildEditFieldPath(k), value)}
          value={settings[k]}
          required={required}
          error={!!toastError}
          helperText={errorText}
          disabled={disableConfigFields || disabled}
          multiple={v.originalType === 'array'}
          filters={v.toolkit_filter}
        />
      );
    } else if (type === 'agent_reference') {
      return (
        <AgentSelect
          showBorder
          label={label}
          onSelectAgent={value => editField(buildEditFieldPath(k), value)}
          value={settings[k]}
          required={required}
          error={!!toastError}
          helperText={errorText}
          disabled={disableConfigFields || disabled}
          multiple={v.originalType === 'array'}
          filters={v.agent_filter}
        />
      );
    } else if (type === 'pipeline_reference') {
      return (
        <AgentSelect
          showBorder
          label={label}
          type="pipeline"
          onSelectAgent={value => editField(buildEditFieldPath(k), value)}
          value={settings[k]}
          required={required}
          error={!!toastError}
          helperText={errorText}
          disabled={disableConfigFields || disabled}
          multiple={v.originalType === 'array'}
          filters={v.pipeline_filter}
        />
      );
    } else {
      const isInteger = type === 'integer' || anyOf?.some(item => item.type === 'integer');
      const maxLength = k === 'label' ? MAX_NAME_LENGTH : max_toolkit_length;
      const inputProps = {
        ...(maxLength ? { maxLength } : {}),
        ...(k === 'client_id' && { autoComplete: 'off' }),
        'data-testid': `toolkit-field-${k}-input`,
      };

      // Get placeholder - use schema placeholder if provided, or default value for integer fields
      // Check both direct property and anyOf (for Optional[int] types)
      const defaultValue = v?.default ?? anyOf?.find(item => item.default !== undefined)?.default;
      const placeholder =
        schemaPlaceholder || (isInteger && defaultValue !== undefined ? String(defaultValue) : undefined);

      const isNameField = k === 'elitea_title' || k === 'label';
      return (
        <Box sx={styles.nameInputContainer}>
          <Input.StyledInputEnhancer
            key={k}
            required={required}
            label={label}
            tooltipDescription={description}
            value={settings[k] ?? ''}
            onChange={handleInputChange(buildEditFieldPath(k))}
            error={!!toastError}
            helperText={errorText}
            type={isInteger ? 'tel' : undefined}
            disabled={disableConfigFields || disabled}
            inputProps={inputProps}
            placeholder={placeholder}
            {...(k === 'bucket' && {
              tooltipTestId: 'toolkit-field-bucket-info-icon',
              tooltipContentTestId: 'toolkit-field-bucket-info-tooltip-content',
            })}
            onFocus={() => toggleFieldFocus(k)}
            onBlur={() => toggleFieldFocus(null)}
            {...(isNameField && {
              hasActionsToolBar: true,
              copyMessage: 'The name has been copied to the clipboard.',
              showFullScreenAction: false,
              showExpandAction: false,
            })}
          />
          {isFocused('label') && MAX_NAME_LENGTH === settings[k]?.length && (
            <Text.CharacterCounter
              value={settings[k] || ''}
              maxLength={MAX_NAME_LENGTH}
              hideMaxLimitMessage
              sx={styles.nameLengthMessage}
            />
          )}
        </Box>
      );
    }
  }
});

ToolBaseProperty.displayName = 'ToolBaseProperty';

/** @type {MuiSx} */
const toolBasePropertyStyles = theme => ({
  secretInput: {
    marginTop: 0,
  },
  codeBox: {
    padding: '0 0.75rem',
    marginTop: '1rem',
  },
  checkboxBox: {
    marginTop: 0,
    '&:not(.tool-checkbox-field + &)': {
      marginTop: '0.75rem',
    },
    '&:not(:has(+ .tool-checkbox-field))': {
      marginBottom: '0.75rem',
    },
  },
  formControlLabel: {
    height: '2rem',
    marginLeft: 0,
  },
  select: {
    marginTop: '0.5rem',
  },
  nameInputContainer: {
    width: '100%',
    display: 'flex',
    flexDirection: 'column',
    position: 'relative',
  },
  nameLengthMessage: {
    textAlign: 'right',
    width: '100%',
    position: 'relative',
    top: '0.25rem',
  },
  infoIconWrapper: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    cursor: 'pointer',
    marginLeft: '0.25rem',
    verticalAlign: 'middle',
    marginBottom: '0.35rem',

    '&:hover': {
      opacity: 0.8,
    },
  },
  accordionContainer: {
    display: 'flex',
    flexDirection: 'column',
    marginTop: '0.5rem',
  },
  accordionSX: {
    background: `${theme.palette.background.default.tertiary} !important`,
  },
  accordionSummarySX: {
    '& .MuiAccordionSummary-content': { alignItems: 'center', paddingRight: 0 },
    paddingRight: '0 !important',
  },
  checkboxLabel: {
    display: 'inline-flex',
    alignItems: 'center',
  },
  objectFieldLabel: {
    display: 'inline-flex',
    alignItems: 'center',
    marginBottom: '0.5rem',
  },
});

export default ToolBaseProperty;
