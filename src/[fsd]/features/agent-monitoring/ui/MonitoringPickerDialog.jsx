import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { Box, Link, List, ListItem, Tooltip, Typography } from '@mui/material';

import { useDebounceValue, useToast } from '@/[fsd]/shared/lib/hooks';
import { AppLink, Banner, Checkbox, Modal } from '@/[fsd]/shared/ui';
import BaseBtn, { BUTTON_COLORS, BUTTON_VARIANTS } from '@/[fsd]/shared/ui/button/BaseBtn';
import { SimpleSearchBar } from '@/[fsd]/shared/ui/input';
import { useLazyApplicationListQuery } from '@/api/applications';
import { buildErrorMessage } from '@/common/utils';
import RouteDefinitions from '@/routes';

import {
  useAddMonitoredAgentsMutation,
  useRemoveMonitoredAgentMutation,
  useUpdateMonitoredAgentMutation,
} from '../api/agentMonitoringApi';
import { VERSION_POLICIES } from '../lib/constants/agentMonitoring.constants';
import { fromSelectionItem, needsConsent, toAgentPayload } from '../lib/helpers/agentMonitoring.helpers';
import MonitoringAgentSettings from './MonitoringAgentSettings';

const AGENTS_PAGE_SIZE = 50;
const SEARCH_DELAY_MS = 300;

const newEntry = applicationId => ({
  applicationId,
  mode: '',
  historyWindowDays: null,
  historyMaxTurns: null,
  versionPolicy: VERSION_POLICIES.default,
  versionTag: '',
});

// Pick the project's agents to monitor and set each one's mode and sampling. In edit mode
// (`editApplicationId`) only that agent's settings are shown and saved.
const MonitoringPickerDialog = memo(props => {
  const { open, onClose, projectId, selection, selectionLoaded, limit, historyConsent, editApplicationId } =
    props;
  const isEdit = editApplicationId != null;
  const { toastSuccess, toastError, toastWarning } = useToast();
  const [query, setQuery] = useState('');
  const debouncedQuery = useDebounceValue(query, SEARCH_DELAY_MS);
  const [entries, setEntries] = useState({});
  const [fetchAgents, { data: agentsData, isFetching }] = useLazyApplicationListQuery();
  const [addAgents, { isLoading: isAdding }] = useAddMonitoredAgentsMutation();
  const [updateAgent, { isLoading: isUpdating }] = useUpdateMonitoredAgentMutation();
  const [removeAgent, { isLoading: isRemoving }] = useRemoveMonitoredAgentMutation();
  const isSaving = isAdding || isUpdating || isRemoving;

  const styles = monitoringPickerDialogStyles();

  // The stored settings of each monitored agent, so re-ticking one restores them rather than defaults
  const storedEntries = useMemo(
    () => Object.fromEntries((selection ?? []).map(item => [item.application_id, fromSelectionItem(item)])),
    [selection],
  );
  // Seeded once per opening, when the selection has loaded: a later refetch (the page polls while
  // agents run) must not wipe ticks and settings the admin has not saved yet
  const seeded = useRef(false);
  useEffect(() => {
    if (!open) {
      seeded.current = false;
      return;
    }
    if (seeded.current || !selectionLoaded) return;
    seeded.current = true;
    setQuery('');
    setEntries(
      isEdit
        ? Object.fromEntries(Object.entries(storedEntries).filter(([id]) => Number(id) === editApplicationId))
        : storedEntries,
    );
  }, [open, selectionLoaded, storedEntries, isEdit, editApplicationId]);

  useEffect(() => {
    if (!open || isEdit || !projectId) return;
    // Pipelines are never monitored: the server leaves them out of the list (agents_type=classic)
    fetchAgents({
      projectId,
      page: 0,
      pageSize: AGENTS_PAGE_SIZE,
      params: { query: debouncedQuery, agents_type: 'classic' },
    });
  }, [open, isEdit, projectId, debouncedQuery, fetchAgents]);

  const monitoredIds = useMemo(
    () => new Set((selection ?? []).map(item => item.application_id)),
    [selection],
  );
  const agents = useMemo(() => {
    if (isEdit) {
      const item = (selection ?? []).find(row => row.application_id === editApplicationId);
      return item ? [{ id: item.application_id, name: item.agent_name }] : [];
    }
    return agentsData?.rows ?? [];
  }, [isEdit, selection, editApplicationId, agentsData]);
  const totalAgents = agentsData?.total ?? 0;
  const newCount = Object.keys(entries).filter(id => !monitoredIds.has(Number(id))).length;
  // Monitored agents the admin unticked: Save takes them out of monitoring
  const removedIds = useMemo(
    () => (isEdit ? [] : [...monitoredIds].filter(id => !entries[id])),
    [isEdit, monitoredIds, entries],
  );
  const finalCount = monitoredIds.size + newCount - removedIds.length;
  const overLimit = !isEdit && finalCount > limit;
  const anyConsentWarning = Object.values(entries).some(entry => needsConsent(entry.mode, historyConsent));
  const missingTag = Object.values(entries).some(
    entry => entry.versionPolicy === VERSION_POLICIES.tag && !entry.versionTag.trim(),
  );

  let emptyText = query ? 'No agents match the search.' : 'This project has no agents yet.';
  if (isEdit) emptyText = selectionLoaded ? 'This agent is no longer monitored.' : 'Loading…';
  const hasChanges = Object.keys(entries).length > 0 || removedIds.length > 0;
  let saveBlockedReason = '';
  if (missingTag) saveBlockedReason = 'Pick a tag for each agent set to "Versions with a tag".';
  else if (overLimit) saveBlockedReason = `A project can monitor at most ${limit} agents.`;
  else if (!hasChanges) saveBlockedReason = 'Tick at least one agent.';

  const handleToggle = useCallback(
    event => {
      const applicationId = Number(event.target.value);
      const { checked } = event.target;
      setEntries(prev => {
        if (!checked) {
          const rest = { ...prev };
          delete rest[applicationId];
          return rest;
        }
        return { ...prev, [applicationId]: storedEntries[applicationId] ?? newEntry(applicationId) };
      });
    },
    [storedEntries],
  );
  const handleSearchClear = useCallback(() => setQuery(''), []);
  const handleEntryChange = useCallback(
    entry => setEntries(prev => ({ ...prev, [entry.applicationId]: entry })),
    [],
  );

  const handleSave = useCallback(async () => {
    const payloads = Object.values(entries).map(toAgentPayload);
    try {
      let warnings = [];
      if (isEdit) {
        const [payload] = payloads;
        const result = await updateAgent({
          projectId,
          applicationId: payload.application_id,
          versionPolicy: payload.version_policy,
          versionTag: payload.version_tag,
          settings: payload.settings,
        }).unwrap();
        warnings = result?.warnings ?? [];
        toastSuccess('Monitoring settings saved.');
      } else {
        // Removals first: the freed places count when the server checks the limit for the additions
        for (const applicationId of removedIds) {
          await removeAgent({ projectId, applicationId }).unwrap();
        }
        let added = 0;
        if (payloads.length) {
          const result = await addAgents({ projectId, agents: payloads }).unwrap();
          warnings = result?.warnings ?? [];
          added = result?.added ?? 0;
        }
        const parts = [];
        if (added) parts.push(`${added} agent(s) added to monitoring.`);
        if (removedIds.length) parts.push(`${removedIds.length} removed; their past results are kept.`);
        toastSuccess(parts.join(' ') || 'Monitoring settings saved.');
      }
      if (warnings.includes('history_consent_off')) {
        toastWarning(
          'Chat history evaluation is off for this project: history agents show Not Evaluated, hybrid ones run live.',
        );
      }
      onClose();
    } catch (error) {
      toastError(buildErrorMessage(error));
    }
  }, [
    entries,
    isEdit,
    removedIds,
    updateAgent,
    removeAgent,
    addAgents,
    projectId,
    toastSuccess,
    toastWarning,
    toastError,
    onClose,
  ]);

  const content = (
    <Box sx={styles.content}>
      {!isEdit && (
        <>
          <Typography
            variant="bodyMedium"
            color="text.secondary"
          >
            {`Pick the agents whose quality you want to follow. A project can monitor up to ${limit}; ${finalCount} picked.`}
          </Typography>
          <SimpleSearchBar
            searchQuery={query}
            onSearchChange={setQuery}
            onSearchClear={handleSearchClear}
            placeholder="Search agents"
            autoFocus={false}
            inputProps={{ 'aria-label': 'Search agents to monitor' }}
          />
        </>
      )}
      {anyConsentWarning && (
        <Box data-testid="monitoring-consent-warning">
          <Banner.BannerMessage
            variant="warning"
            message={
              <>
                History and hybrid modes read the project&apos;s chats, but chat history evaluation is off for
                this project.{' '}
                <Link
                  component={AppLink}
                  to={RouteDefinitions.SettingsProjectGeneral}
                >
                  Turn it on in Project settings
                </Link>
                .
              </>
            }
          />
        </Box>
      )}
      {overLimit && (
        <Banner.BannerMessage
          variant="error"
          message={`A project can monitor at most ${limit} agents. Untick ${finalCount - limit} to save.`}
        />
      )}
      <List
        sx={styles.list}
        data-testid="monitoring-picker-list"
      >
        {agents.map(agent => {
          const entry = entries[agent.id];
          return (
            <ListItem
              key={agent.id}
              sx={styles.item}
              data-testid={`monitoring-picker-option-${agent.id}`}
            >
              <Box sx={styles.itemHeader}>
                {!isEdit && (
                  <Checkbox.BaseCheckbox
                    checked={Boolean(entry)}
                    value={agent.id}
                    onChange={handleToggle}
                    inputProps={{ 'aria-label': `Monitor ${agent.name}` }}
                  />
                )}
                <Typography variant="bodyMedium">{agent.name}</Typography>
                {monitoredIds.has(agent.id) && !isEdit && (
                  <Typography
                    variant="bodySmall"
                    color="text.secondary"
                  >
                    Monitored
                  </Typography>
                )}
              </Box>
              {entry && (
                <MonitoringAgentSettings
                  entry={entry}
                  onChange={handleEntryChange}
                  projectId={projectId}
                />
              )}
            </ListItem>
          );
        })}
        {!agents.length && !isFetching && (
          <Typography
            variant="bodyMedium"
            color="text.secondary"
            sx={styles.empty}
          >
            {emptyText}
          </Typography>
        )}
      </List>
      {!isEdit && totalAgents > agents.length && (
        <Typography
          variant="bodySmall"
          color="text.secondary"
        >
          {`Showing ${agents.length} of ${totalAgents} agents; search to find the others.`}
        </Typography>
      )}
    </Box>
  );

  const actions = (
    <>
      <BaseBtn
        variant={BUTTON_VARIANTS.elitea}
        color={BUTTON_COLORS.secondary}
        onClick={onClose}
      >
        Cancel
      </BaseBtn>
      <Tooltip
        title={saveBlockedReason}
        placement="top"
      >
        {/* A disabled button gets no pointer events; the span carries the tooltip */}
        <Box component="span">
          <BaseBtn
            variant={BUTTON_VARIANTS.elitea}
            color={BUTTON_COLORS.primary}
            onClick={handleSave}
            disabled={isSaving || Boolean(saveBlockedReason)}
            data-testid="monitoring-picker-save"
          >
            Save
          </BaseBtn>
        </Box>
      </Tooltip>
    </>
  );

  return (
    <Modal.BaseModal
      open={open}
      title={isEdit ? 'Monitoring settings' : 'Monitored agents'}
      onClose={onClose}
      content={content}
      actions={actions}
      sx={styles.paper}
      data-testid="monitoring-picker"
    />
  );
});

MonitoringPickerDialog.displayName = 'MonitoringPickerDialog';

/** @type {MuiSx} */
const monitoringPickerDialogStyles = () => ({
  paper: { width: '46rem', maxWidth: '95vw' },
  content: { display: 'flex', flexDirection: 'column', gap: '1rem' },
  list: ({ palette }) => ({
    maxHeight: '26rem',
    overflowY: 'auto',
    border: `0.0625rem solid ${palette.border.lines}`,
    borderRadius: '0.5rem',
    padding: 0,
  }),
  item: ({ palette }) => ({
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'stretch',
    gap: '0.5rem',
    padding: '0.5rem 1rem 0.75rem',
    borderBottom: `0.0625rem solid ${palette.border.lines}`,
    '&:last-of-type': { borderBottom: 'none' },
  }),
  itemHeader: { display: 'flex', alignItems: 'center', gap: '0.5rem' },
  empty: { padding: '1rem' },
});

export default MonitoringPickerDialog;
