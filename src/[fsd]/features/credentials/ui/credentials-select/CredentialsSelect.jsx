import { cloneElement, isValidElement, memo, useCallback, useEffect, useMemo, useState } from 'react';

import { useSelector } from 'react-redux';

import { Box, Tooltip, Typography } from '@mui/material';

import { useTrackEvent } from '@/GA';
import { ConfigurationTitlesConstants } from '@/[fsd]/features/credentials/lib/constants';
import { useCredentialValidation, useCredentialsData } from '@/[fsd]/features/credentials/lib/hooks';
import { CredentialOptionLabel } from '@/[fsd]/features/credentials/ui';
import { McpAuthHelpers, McpSavedLoginHelpers } from '@/[fsd]/features/mcp';
import { AnalyticConstants } from '@/[fsd]/shared/lib/constants';
import { useContextExecutionEntity, useSelectedProjectId } from '@/[fsd]/shared/lib/hooks';
import { Select } from '@/[fsd]/shared/ui';
import { BaseBtn } from '@/[fsd]/shared/ui/button';
import { BUTTON_VARIANTS } from '@/[fsd]/shared/ui/button/BaseBtn';
import RefreshIcon from '@/assets/refresh-icon.svg?react';
import RouteDefinitions, { getBasename } from '@/routes';

import CredentialCreateLabel from './CredentialCreateLabel';
import CredentialMismatchFooter from './CredentialMismatchFooter';
import CredentialNotFoundValue from './CredentialNotFoundValue';

const { Create_Personal_Title, Create_Project_Title, Manual_Title } = ConfigurationTitlesConstants;

const { GA_EVENT_NAMES, GA_EVENT_PARAMS } = AnalyticConstants;

const credentialMenuItemValue = Object.freeze({
  keyKind: 'kind',
  keyEliteaTitle: 'elitea_title',
  keyPrivate: 'private',
  keyConfigurationUuid: 'configuration_uuid',
  keyConfigurationProjectId: 'configuration_project_id',
  kindSaved: 'saved',
  kindCreateAction: 'create_action',
  kindNone: 'none',
});

// Opt-in first option meaning "no credential" (e.g. MCP "Browser only"); selected when the value is empty
const NONE_SELECT_VALUE = JSON.stringify({
  [credentialMenuItemValue.keyKind]: credentialMenuItemValue.kindNone,
});

const isBlankEliteaTitle = title => title == null || String(title).trim() === '';

// The value stored in the toolkit settings. The immutable reference (uuid + project) is only added when the row has one.
const toSavedCredential = row => ({
  private: row.private,
  elitea_title: row.elitea_title,
  ...(row.uuid && {
    [credentialMenuItemValue.keyConfigurationUuid]: row.uuid,
    [credentialMenuItemValue.keyConfigurationProjectId]: row.project_id,
  }),
});

// Another member's private reference resolves to this user's own same-title credential, as the backend does;
// until the personal project is known, stay on the strict uuid match
const isForeignPrivateReference = (saved, personalProjectId) => {
  const savedProjectId = saved?.[credentialMenuItemValue.keyConfigurationProjectId];
  return (
    !!saved?.private &&
    savedProjectId != null &&
    personalProjectId != null &&
    String(savedProjectId) !== String(personalProjectId)
  );
};

// Saved value (or select-value payload) -> menu row. Two paths: a saved reference resolves by uuid only (the
// backend resolves it the same way, so a stale uuid must show as missing, not as a same-title row); a legacy
// value without a reference, or a private reference saved by another member (its uuid points into their
// personal project), resolves by title + private flag.
const findSavedOption = (options, saved, personalProjectId) => {
  const savedUuid = saved?.[credentialMenuItemValue.keyConfigurationUuid];
  if (savedUuid && !isForeignPrivateReference(saved, personalProjectId))
    return options.find(option => option.uuid === savedUuid);
  const hasSavedKeys = option =>
    option.elitea_title === saved?.elitea_title && option.private === saved?.private;
  // A value without a uuid is the legacy row when one exists; a legacy saved value still
  // resolves to its (now uuid-bearing) row by title and private flag
  return options.find(option => !option.uuid && hasSavedKeys(option)) ?? options.find(hasSavedKeys);
};

const savedRowToSelectValue = row => {
  if (isBlankEliteaTitle(row?.elitea_title)) return '';
  return JSON.stringify({
    [credentialMenuItemValue.keyKind]: credentialMenuItemValue.kindSaved,
    [credentialMenuItemValue.keyEliteaTitle]: row.elitea_title,
    [credentialMenuItemValue.keyPrivate]: !!row.private,
    [credentialMenuItemValue.keyConfigurationUuid]: row.uuid || undefined,
    [credentialMenuItemValue.keyConfigurationProjectId]: row.uuid ? row.project_id : undefined,
  });
};

const selectValueToSavedRow = str => {
  if (!str || typeof str !== 'string') return null;
  try {
    const payload = JSON.parse(str);
    if (payload?.[credentialMenuItemValue.keyKind] !== credentialMenuItemValue.kindSaved) return null;
    const title = payload[credentialMenuItemValue.keyEliteaTitle];
    if (typeof title !== 'string') return null;
    if (isBlankEliteaTitle(title)) return null;
    return {
      elitea_title: title,
      private: !!payload[credentialMenuItemValue.keyPrivate],
      ...(payload[credentialMenuItemValue.keyConfigurationUuid] && {
        [credentialMenuItemValue.keyConfigurationUuid]: payload[credentialMenuItemValue.keyConfigurationUuid],
        [credentialMenuItemValue.keyConfigurationProjectId]:
          payload[credentialMenuItemValue.keyConfigurationProjectId],
      }),
    };
  } catch {
    return null;
  }
};

const createActionToSelectValue = isPrivate =>
  JSON.stringify({
    [credentialMenuItemValue.keyKind]: credentialMenuItemValue.kindCreateAction,
    [credentialMenuItemValue.keyPrivate]: !!isPrivate,
  });

const selectValueToCreateAction = str => {
  if (!str || typeof str !== 'string') return null;
  try {
    const payload = JSON.parse(str);
    if (payload?.[credentialMenuItemValue.keyKind] !== credentialMenuItemValue.kindCreateAction) return null;
    return { isPrivate: !!payload[credentialMenuItemValue.keyPrivate] };
  } catch {
    return null;
  }
};

const CredentialsSelect = memo(props => {
  const {
    label = 'Credentials',
    description,
    infoTooltipTestId,
    infoTooltipContentTestId,
    shrinkLabel = true,
    required,
    error,
    helperText,
    value,
    onSelectConfiguration,
    isCreationAllowed = true,
    sx,
    renderValue,
    setShowConfigurableFields,
    initialToolTypeState = {},
    type = '',
    section = 'credentials',
    disabled,
    onlyPublic = false,
    presetOptions,
    onReload,
    propKey,
    fallbackToFirstCredential = true,
    onSelectionListedChange,
    getOptionTypeTag,
    noneOption,
    newCredentialName, // filled into a new credential together with serverUrl
    serverUrl, // offers only credentials of this server and fills the URL into a new one
  } = props;

  const trackEvent = useTrackEvent();
  const { personal_project_id } = useSelector(state => state.user);
  const selectedProjectId = useSelectedProjectId();
  const { contextExecutionEntity } = useContextExecutionEntity();
  const {
    validateCredential,
    batchValidateCredentials,
    getCredentialStatus,
    getCredentialMessage,
    resetStatus,
    resetStatuses,
  } = useCredentialValidation();

  const {
    configurations,
    hasFetchedData,
    isFetching,
    onRefresh,
    hasAutoSelectedRef,
    projectDefaultVectorStorageModel,
  } = useCredentialsData({
    selectedProjectId,
    personal_project_id,
    section,
    type,
    onlyPublic,
    batchValidateCredentials,
    resetStatuses,
  });

  const styles = credentialsSelectStyles();

  const isClearingAllowed = section !== 'vectorstorage';
  // An MCP login the user cleared must look empty and stay empty, not fall back to the first one
  const [isLoginCleared, setIsLoginCleared] = useState(false);

  const commitConfiguration = useCallback(
    (configuration, ...rest) => {
      if (configuration === null && !isClearingAllowed) return;
      setIsLoginCleared(Boolean(serverUrl) && configuration === null);
      onSelectConfiguration?.(configuration, ...rest);
    },
    [isClearingAllowed, onSelectConfiguration, serverUrl],
  );

  const mismatchedPrivateCredential = useMemo(() => {
    if (
      !value?.private ||
      isBlankEliteaTitle(value?.elitea_title) ||
      selectedProjectId === personal_project_id
    )
      return false;
    const match = configurations.find(
      config =>
        config.elitea_title &&
        config.elitea_title === value.elitea_title &&
        (config.project_id === personal_project_id || config.shared),
    );
    return !match;
  }, [value?.private, value?.elitea_title, selectedProjectId, personal_project_id, configurations]);

  const createMenuData = useMemo(() => {
    const options = [];
    if (isCreationAllowed) {
      const isVectorStorageInTeamProject =
        section === 'vectorstorage' && selectedProjectId !== personal_project_id;

      if (!onlyPublic && !isVectorStorageInTeamProject)
        options.push({
          elitea_title: Create_Personal_Title,
          private: true,
          label: (
            <CredentialCreateLabel
              isPrivate
              type={type}
            />
          ),
          settings: initialToolTypeState || {},
        });

      if (selectedProjectId != personal_project_id) {
        options.push({
          elitea_title: Create_Project_Title,
          private: false,
          label: (
            <CredentialCreateLabel
              isPrivate={false}
              type={type}
            />
          ),
          settings: initialToolTypeState || {},
        });
      }
    }
    return options;
  }, [
    isCreationAllowed,
    type,
    initialToolTypeState,
    selectedProjectId,
    personal_project_id,
    onlyPublic,
    section,
  ]);
  const tokens = McpAuthHelpers.loadTokens();
  const savedCredentialsMenuData = useMemo(() => {
    return (presetOptions?.length ? presetOptions : configurations)
      .filter(configuration => {
        const isConfigurationPersonal = configuration.project_id === personal_project_id;
        if (onlyPublic) return !isConfigurationPersonal;
        // The current pick stays listed, so a server moved by the admin does not read as a deleted credential
        return (
          !serverUrl ||
          McpSavedLoginHelpers.isLoginForServer(configuration, serverUrl) ||
          configuration.elitea_title === value?.elitea_title
        );
      })
      .map(configuration => {
        const isConfigurationPersonal = configuration.project_id === personal_project_id;
        const configUid = configuration.id || configuration.uuid;
        const credentialUrl = configUid
          ? (() => {
              const baseUrl = `${window.location.protocol}//${window.location.host}`;
              const basename = getBasename();
              const credProjectId = configuration.project_id || selectedProjectId;
              const path = RouteDefinitions.EditCredentialFromMain.replace(':tab', 'all').replace(
                ':credential_uid',
                configUid,
              );
              return `${baseUrl}${basename}/${credProjectId}${path}`;
            })()
          : null;

        const credStatus = getCredentialStatus(configUid);
        let isCredentialInvalid = credStatus === 'invalid';
        const isChecking = credStatus === 'checking';
        let credentialMessage = getCredentialMessage(configUid);
        const tokenKey = `${configuration.uuid}:${configuration.data?.oauth_discovery_endpoint}`;
        const tokenInfo = tokens?.[tokenKey];
        if (
          isCredentialInvalid &&
          credentialMessage?.includes('Please complete the OAuth flow to obtain an access token') &&
          tokenInfo
        ) {
          isCredentialInvalid = false;
          credentialMessage = null;
        }

        const handleRevalidate = async event => {
          event.stopPropagation();
          const freshConfigurations = await onRefresh();
          const freshConfig = freshConfigurations?.find(c => (c.id || c.uuid) === configUid);
          if (freshConfig) {
            resetStatus(configUid);
            validateCredential({
              projectId: freshConfig.project_id || selectedProjectId,
              credential: freshConfig,
            });
            if (freshConfig.elitea_title === value?.elitea_title) {
              onReload?.();
            }
          }
        };

        const rowEliteaTitle = configuration.elitea_title || configuration.data?.title;

        return {
          id: configuration.uuid ?? `${configuration.elitea_title}_${configuration.project_id}`,
          uuid: configuration.uuid,
          project_id: configuration.project_id,
          elitea_title: rowEliteaTitle,
          private: isConfigurationPersonal,
          settings: configuration.data || {},
          shared: configuration.shared || false,
          isCredentialInvalid,
          credentialMessage,
          label: (
            <CredentialOptionLabel
              isPersonal={isConfigurationPersonal}
              label={configuration.label || configuration.elitea_title || configuration.data?.title}
              typeTag={getOptionTypeTag?.(configuration)}
              credentialUrl={credentialUrl}
              isInvalid={isCredentialInvalid}
              isChecking={isChecking}
              invalidMessage={credentialMessage}
              onRevalidate={handleRevalidate}
            />
          ),
        };
      });
  }, [
    presetOptions,
    configurations,
    personal_project_id,
    onlyPublic,
    getCredentialStatus,
    getCredentialMessage,
    onRefresh,
    onReload,
    resetStatus,
    validateCredential,
    selectedProjectId,
    value?.elitea_title,
    tokens,
    getOptionTypeTag,
    serverUrl,
  ]);

  const menuData = useMemo(
    () => ({
      Create: createMenuData,
      [`Saved ${type ? type + ' ' : ''}Credentials`]: savedCredentialsMenuData,
    }),
    [createMenuData, savedCredentialsMenuData, type],
  );

  const selectedOption = useMemo(() => {
    if ([Manual_Title, Create_Personal_Title, Create_Project_Title].includes(value?.elitea_title)) {
      return createMenuData.find(
        option => option.elitea_title === value?.elitea_title && option.private === value?.private,
      );
    }

    const availableSavedData = findSavedOption(savedCredentialsMenuData, value, personal_project_id);

    if (availableSavedData) return availableSavedData;

    if (section === 'vectorstorage') {
      if (isBlankEliteaTitle(value?.elitea_title)) return null;
      if (projectDefaultVectorStorageModel) {
        return (
          savedCredentialsMenuData.find(option => option.elitea_title === projectDefaultVectorStorageModel) ??
          null
        );
      }
      return null;
    }

    if (section === 'credentials') {
      if (!isBlankEliteaTitle(value?.elitea_title)) {
        const sharedMatch = savedCredentialsMenuData.find(
          option => option.elitea_title && option.elitea_title === value?.elitea_title && option.shared,
        );
        return sharedMatch ?? null;
      }
      return fallbackToFirstCredential && !noneOption && !isLoginCleared
        ? (savedCredentialsMenuData[0] ?? null)
        : null;
    }

    return null;
  }, [
    createMenuData,
    savedCredentialsMenuData,
    value,
    section,
    projectDefaultVectorStorageModel,
    fallbackToFirstCredential,
    personal_project_id,
    noneOption,
    isLoginCleared,
  ]);

  useEffect(() => {
    if (!hasFetchedData) return;
    onSelectionListedChange?.(Boolean(selectedOption));
  }, [hasFetchedData, selectedOption, value, onSelectionListedChange]);

  useEffect(() => {
    setShowConfigurableFields?.(!!selectedOption);
  }, [selectedOption, setShowConfigurableFields]);

  const credentialToAutoSelect = useMemo(() => {
    if (section === 'vectorstorage') {
      const isAlreadyStored =
        selectedOption?.elitea_title === value?.elitea_title && selectedOption?.private === value?.private;
      return isAlreadyStored ? null : selectedOption;
    }
    if (section === 'credentials') {
      return selectedOption?.elitea_title !== value?.elitea_title ? selectedOption : null;
    }
    return null;
  }, [section, selectedOption, value?.elitea_title, value?.private]);

  useEffect(() => {
    if (!hasFetchedData || hasAutoSelectedRef.current || !credentialToAutoSelect) return;

    hasAutoSelectedRef.current = true;
    commitConfiguration(toSavedCredential(credentialToAutoSelect), { isAutoSelect: true });
  }, [hasFetchedData, credentialToAutoSelect, commitConfiguration, hasAutoSelectedRef]);

  const onSelectItem = useCallback(
    option => {
      // A uuid-pinned value is never the row that has no uuid; only a legacy saved value
      // (no uuid yet) falls back to the title + private comparison. Another member's private
      // reference is committed only as the same-title row it resolves to
      const isSameTitleRow =
        value?.elitea_title === option.elitea_title && Boolean(value?.private) === option.private;
      const isCommittedValue =
        value?.configuration_uuid && option.uuid
          ? value.configuration_uuid === option.uuid ||
            (isForeignPrivateReference(value, personal_project_id) && isSameTitleRow)
          : !value?.configuration_uuid && isSameTitleRow;

      if (isCommittedValue) {
        commitConfiguration(null);
        return;
      }

      trackEvent(GA_EVENT_NAMES.CREDENTIALS_ATTACHED, {
        [GA_EVENT_PARAMS.CREDENTIALS_TYPE]: option.private ? 'private' : 'project',
        [GA_EVENT_PARAMS.TOOLKIT_TYPE]: type || 'unknown',
        [GA_EVENT_PARAMS.ENTITY]: contextExecutionEntity,
      });
      commitConfiguration(toSavedCredential(option));
    },
    [commitConfiguration, value, personal_project_id, type, trackEvent, contextExecutionEntity],
  );

  const handleClear = useCallback(() => {
    if (selectedOption) {
      onSelectItem(selectedOption);
      return;
    }
    commitConfiguration(null);
  }, [selectedOption, onSelectItem, commitConfiguration]);

  const createSelectHandler = useCallback(
    (sec, option) => {
      if (disabled) return;
      if (sec === 'Create') {
        const baseUrl = `${window.location.protocol}//${window.location.host}`;
        const basename = getBasename();
        const projectId = option.private ? personal_project_id : selectedProjectId;
        const newPath = `${baseUrl}${basename}/${projectId}${RouteDefinitions.CreateCredentialTypeFromMain.replace(':credentialType', type)}?${section ? `section=${section}` : ''}${serverUrl ? `&prefill_url=${encodeURIComponent(serverUrl)}` : ''}${serverUrl && newCredentialName ? `&prefill_name=${encodeURIComponent(newCredentialName)}` : ''}`;
        window.open(newPath, '_blank', 'noopener,noreferrer');
      } else {
        onSelectItem(option);
      }
    },
    [
      disabled,
      onSelectItem,
      personal_project_id,
      section,
      selectedProjectId,
      type,
      serverUrl,
      newCredentialName,
    ],
  );

  const optionGroups = useMemo(() => {
    const refreshButton = (
      <Tooltip
        title="Refresh the configurations"
        placement="top"
      >
        <BaseBtn
          variant={BUTTON_VARIANTS.tertiary}
          size="small"
          onClick={onRefresh}
          sx={styles.refreshIcon}
          data-testid="credential-select-refresh-button"
        >
          <RefreshIcon />
        </BaseBtn>
      </Tooltip>
    );

    const noneGroup = noneOption
      ? [
          {
            key: 'none',
            title: noneOption.groupTitle || 'Login storage',
            options: [
              { value: NONE_SELECT_VALUE, label: noneOption.label, meta: { label: noneOption.label } },
            ],
          },
        ]
      : [];
    return noneGroup.concat(
      Object.entries(menuData)
        .filter(([title, list]) => (title === 'Create' ? list.length > 0 : true))
        .map(([title, list]) => ({
          key: title,
          title,
          headerEnd: title.includes('Saved') ? refreshButton : undefined,
          options:
            title === 'Create'
              ? list.map(opt => ({
                  value: createActionToSelectValue(opt.private),
                  label: opt.label,
                  variant: 'action',
                  meta: opt,
                  onActivate: () => createSelectHandler(title, opt),
                }))
              : list.map(opt => ({
                  value: savedRowToSelectValue(opt),
                  label: opt.label,
                  meta: opt,
                })),
        })),
    );
  }, [menuData, createSelectHandler, onRefresh, styles.refreshIcon, noneOption]);

  const isOptionsReady = useMemo(() => {
    if (!hasFetchedData) return false;
    return createMenuData.length > 0 || savedCredentialsMenuData.length > 0;
  }, [hasFetchedData, createMenuData.length, savedCredentialsMenuData.length]);

  const selectStringValue = useMemo(() => {
    if (noneOption && (!value || isBlankEliteaTitle(value?.elitea_title))) return NONE_SELECT_VALUE;
    if (!isOptionsReady) return '';
    if (selectedOption) {
      const isCreateSelected = createMenuData.some(
        o => o.elitea_title === selectedOption.elitea_title && o.private === selectedOption.private,
      );
      return isCreateSelected
        ? createActionToSelectValue(selectedOption.private)
        : savedRowToSelectValue(selectedOption);
    }
    if (!value || isBlankEliteaTitle(value?.elitea_title)) return '';
    return savedRowToSelectValue({
      elitea_title: value.elitea_title,
      private: !!value.private,
      uuid: value.configuration_uuid,
      project_id: value.configuration_project_id,
    });
  }, [isOptionsReady, selectedOption, createMenuData, value, noneOption]);

  const handleSelectValueChange = useCallback(
    newValue => {
      if (noneOption && newValue === NONE_SELECT_VALUE) {
        commitConfiguration(null);
        return;
      }
      const savedRow = selectValueToSavedRow(newValue);
      if (savedRow) {
        const matchingSaved = findSavedOption(savedCredentialsMenuData, savedRow, personal_project_id);
        if (matchingSaved) {
          onSelectItem(matchingSaved);
          onReload?.({
            notReload: true,
            clearValidationError: !matchingSaved.isCredentialInvalid,
            key: propKey,
            credentialMessage: matchingSaved.credentialMessage,
          });
        }
        return;
      }
      const createAction = selectValueToCreateAction(newValue);
      if (createAction) {
        const matchingCreate = createMenuData.find(
          createOption => createOption.private === createAction.isPrivate,
        );
        if (matchingCreate) createSelectHandler('Create', matchingCreate);
      }
    },
    [
      savedCredentialsMenuData,
      onSelectItem,
      onReload,
      propKey,
      createMenuData,
      createSelectHandler,
      personal_project_id,
      noneOption,
      commitConfiguration,
    ],
  );

  const showMismatchFooter = Boolean(
    value && !isBlankEliteaTitle(value?.elitea_title) && !selectedOption && hasFetchedData,
  );

  const hasSelectError = Boolean(error || showMismatchFooter);

  const customRenderSelectValue = useCallback(
    foundOption => {
      if (noneOption && (!value || isBlankEliteaTitle(value?.elitea_title))) {
        return (
          <Typography
            variant="labelMedium"
            sx={styles.selectedValueTypography({ label: noneOption.label })}
          >
            {noneOption.label}
          </Typography>
        );
      }
      if (!foundOption) {
        if (!value?.elitea_title) return null;
        return (
          <CredentialNotFoundValue
            eliteaTitle={value.elitea_title}
            isPrivate={value?.private}
            hasFetchedData={hasFetchedData}
          />
        );
      }

      const row = foundOption?.meta ?? foundOption;
      if (renderValue) return renderValue(row);
      return (
        <Typography
          variant="labelMedium"
          sx={styles.selectedValueTypography(row)}
        >
          {isValidElement(row.label) ? cloneElement(row.label, { isSelected: true }) : row.label}
        </Typography>
      );
    },
    [renderValue, value, hasFetchedData, styles, noneOption],
  );

  const isLockedToOnlyConfiguration =
    section === 'vectorstorage' &&
    Boolean(selectedOption) &&
    createMenuData.length === 0 &&
    savedCredentialsMenuData.length === 1;

  return (
    <Box sx={[styles.container, sx]}>
      <Select.SingleSelect
        data-testid={`toolkit-credential-select-${type}`}
        label={label}
        shrinkLabel={shrinkLabel}
        infoIconDescription={description}
        infoTooltipTestId={infoTooltipTestId}
        infoTooltipContentTestId={infoTooltipContentTestId}
        required={required}
        error={hasSelectError}
        helperText={showMismatchFooter ? '' : helperText}
        disabled={disabled || isLockedToOnlyConfiguration}
        sx={theme => ({
          ...styles.attentionErrorSx(theme),
          ...(isLockedToOnlyConfiguration ? styles.lockedSelect(theme) : {}),
        })}
        showBorder
        customSelectedFontSize="0.875rem"
        optionGroups={optionGroups}
        options={[]}
        value={selectStringValue}
        onValueChange={handleSelectValueChange}
        onClear={handleClear}
        customRenderValue={customRenderSelectValue}
        displayEmpty
        showEmptyPlaceholder={false}
        isListFetching={isFetching}
        valueItemSX={styles.valueItemSX}
        variantBanner="warning"
      />
      {showMismatchFooter && (
        <CredentialMismatchFooter
          mismatchedPrivateCredential={mismatchedPrivateCredential}
          credentialId={value?.elitea_title}
          credentialType={type}
          section={section}
        />
      )}
    </Box>
  );
});

CredentialsSelect.displayName = 'CredentialsSelect';

/** @type {MuiSx} */
const credentialsSelectStyles = () => ({
  container: { marginTop: '0.5rem' },
  attentionErrorSx: ({ palette }) => ({
    '& .MuiInputBase-root.MuiInput-root.MuiSelect-root.Mui-error.MuiInput-underline:before, & .MuiInputBase-root.MuiInput-root.MuiSelect-root.Mui-error.MuiInput-underline:after':
      {
        // change in the cherry pick on const warningOrange: "#ED6C02"
        borderBottom: `0.0625rem solid ${palette.warning.main} !important`,
      },
  }),
  lockedSelect: ({ palette }) => ({
    '& .MuiInputBase-root.Mui-disabled .MuiSelect-select': {
      color: `${palette.components.select.text.selected.primary} !important`,
      WebkitTextFillColor: `${palette.components.select.text.selected.primary} !important`,
    },
    '& .MuiFormLabel-root.Mui-disabled': {
      color: palette.text.primary,
    },
  }),
  refreshIcon: ({ palette }) => ({
    color: palette.text.primary,
    padding: 0,
    position: 'relative',
    backgroundColor: 'transparent',
    '&:hover, &:active, &.Mui-focusVisible': {
      backgroundColor: 'transparent',
    },
    '&:hover': {
      color: palette.text.secondary,
    },
    '&:hover::before': {
      content: '""',
      position: 'absolute',
      top: 0,
      left: 0,
      width: '1.625rem',
      height: '1.625rem',
      transform: 'translate(-21%, -18%)',
      borderRadius: '50%',
      backgroundColor: palette.background.surface.interactive.active,
    },
  }),
  selectedValueTypography: selectedOption => ({
    flex: 1,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
    minHeight: '1.5rem',
    color: ({ palette }) => (selectedOption?.label ? palette.text.secondary : palette.text.disabled),
  }),
  valueItemSX: {
    flex: 1,
  },
});

export default CredentialsSelect;
