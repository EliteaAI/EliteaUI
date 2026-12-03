// The Tags block of the concept's filter panel: a copy of the team's Categories (src/components/Categories.jsx) for the
// Agents and Skills project lists, where every tag is a check box row with the number of items carrying it
// (application_count or skill_count of the tags request, which Categories does not show). Selected tags first, then the most used, as the server sorts them;
// 8 rows, the rest behind «Show all N tags». The request, the address (tags[]) and «Clear all» are the team's.
import { memo, useCallback, useEffect, useMemo, useState } from 'react';

import { useSelector } from 'react-redux';

import { Box, IconButton, Typography } from '@mui/material';

import Tooltip from '@/ComponentsLib/Tooltip';
import { useAuthorIdFromUrl, useSelectedProjectId, useTags } from '@/[fsd]/shared/lib/hooks';
import { Button } from '@/[fsd]/shared/ui';
import { BUTTON_VARIANTS } from '@/[fsd]/shared/ui/button';
import BaseCheckbox from '@/[fsd]/shared/ui/checkbox/BaseCheckbox';
import { useLazyTagListQuery } from '@/api/tags.js';
import ClearIcon from '@/components/Icons/ClearIcon';
import { useTheme } from '@emotion/react';

import { panelTitleStyle } from './panelStyles';

const VISIBLE_TAG_COUNT = 8;

const ConceptTags = memo(props => {
  // tagList: the project's tags, or in an open folder the tags of its items (PrivateAgentsList › folderTagList);
  // entityCoverage: whose tags and numbers, 'application' or 'skill' (as Categories.jsx asks for each list)
  const { tagList = [], entityCoverage = 'application' } = props;
  const theme = useTheme();
  const projectId = useSelectedProjectId();
  const { query } = useSelector(state => state.search);
  const { tagList: projectTags = [], totalTags = 0 } = useSelector(state => state.tags);
  // «Created by» (team projects): the numbers count that author's agents, as the list does (elitea_core utils/tags.py:61)
  const authorId = useAuthorIdFromUrl();
  const [page, setPage] = useState(0);
  const [isExpanded, setIsExpanded] = useState(false);
  const [getTagList, { isSuccess, isError, isLoading, isFetching }] = useLazyTagListQuery();
  const { selectedTags, handleClickTag, handleClear } = useTags(tagList);

  // Same request as Categories on the Agents or Skills page: every status, that kind only, the search text
  useEffect(() => {
    if (!projectId) return;
    getTagList({
      projectId,
      query: query || undefined,
      page,
      entity_coverage: entityCoverage,
      author_id: authorId || undefined,
    });
  }, [getTagList, projectId, query, page, authorId, entityCoverage]);

  // «Show all» lists every tag: the request pages by 50, so the rest load one page after another
  useEffect(() => {
    if (isExpanded && !isFetching && projectTags.length < totalTags) setPage(current => current + 1);
  }, [isExpanded, isFetching, projectTags.length, totalTags]);

  // The number is the project's (application_count, skill_count), also in an open folder, whose tags come from the
  // loaded items
  const countKey = `${entityCoverage}_count`;
  const counts = useMemo(
    () => new Map(projectTags.map(tag => [tag.id, tag[countKey]])),
    [projectTags, countKey],
  );

  const sortedTags = useMemo(() => {
    const count = tag => counts.get(tag.id) ?? tag[countKey] ?? 0;
    const selected = selectedTags.map(name => tagList.find(tag => tag.name === name)).filter(Boolean);
    const others = tagList
      .filter(tag => !selectedTags.includes(tag.name))
      .sort((a, b) => count(b) - count(a));
    return [...selected, ...others].map(tag => ({ ...tag, count: count(tag) }));
  }, [counts, countKey, selectedTags, tagList]);

  const total = Math.max(totalTags, sortedTags.length);
  const visibleTags = isExpanded
    ? sortedTags
    : sortedTags.slice(0, Math.max(VISIBLE_TAG_COUNT, selectedTags.length));
  const hasMore = sortedTags.length > VISIBLE_TAG_COUNT;

  const onToggleTag = useCallback(tag => event => handleClickTag(event, tag), [handleClickTag]);
  const onToggleExpand = useCallback(() => setIsExpanded(current => !current), []);

  const styles = conceptTagsStyles();

  return (
    <Box sx={styles.container}>
      <Box sx={styles.header}>
        <Typography
          component="div"
          variant="subtitle"
          sx={panelTitleStyle}
        >
          Tags
        </Typography>
        {isSuccess && selectedTags.length > 0 && (
          <Tooltip
            title="Clear all"
            placement="top"
          >
            <IconButton
              variant="elitea"
              color="secondary"
              onClick={handleClear}
              data-testid="tags-panel-clear-all"
            >
              <ClearIcon
                sx={{ fontSize: '1rem' }}
                fill={theme.palette.icon.secondary}
              />
            </IconButton>
          </Tooltip>
        )}
      </Box>

      {isLoading && <Typography variant="bodyMedium">Loading tags...</Typography>}

      {isSuccess && sortedTags.length === 0 && (
        <Typography
          variant="bodyMedium"
          sx={styles.emptyText}
        >
          No tags to display.
        </Typography>
      )}

      {sortedTags.length > 0 && (
        <Box sx={styles.list}>
          {visibleTags.map(tag => {
            const isSelected = selectedTags.includes(tag.name);
            return (
              <Box
                key={tag.id}
                component="label"
                sx={styles.row}
                data-testid={`tags-panel-chip-${tag.name}`}
              >
                <BaseCheckbox
                  checked={isSelected}
                  onChange={onToggleTag(tag)}
                  size="small"
                  sx={styles.checkbox}
                />
                <Typography
                  variant="labelMedium"
                  sx={styles.name}
                >
                  {tag.name}
                </Typography>
                <Typography
                  variant="labelSmall"
                  sx={styles.count}
                >
                  {tag.count}
                </Typography>
              </Box>
            );
          })}
        </Box>
      )}

      {hasMore && (
        <Button.BaseBtn
          variant={BUTTON_VARIANTS.auxiliary}
          onClick={onToggleExpand}
          sx={styles.showMoreButton}
          data-testid="tags-panel-show-all"
        >
          <Typography variant="labelSmall">{isExpanded ? 'Show fewer' : `Show all ${total} tags`}</Typography>
        </Button.BaseBtn>
      )}

      {isError && <Typography variant="labelSmall">Failed to load.</Typography>}
    </Box>
  );
});

ConceptTags.displayName = 'ConceptTags';

/** @type {MuiSx} */
const conceptTagsStyles = () => ({
  container: {
    marginBottom: '1.5rem',
    flexShrink: 0,
  },
  header: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: '0.5rem',
    paddingRight: '0.5rem',
  },
  emptyText: ({ palette }) => ({
    fontSize: '.875rem',
    color: palette.text.muted,
  }),
  list: {
    display: 'flex',
    flexDirection: 'column',
  },
  row: ({ palette }) => ({
    display: 'flex',
    alignItems: 'center',
    gap: '0.5rem',
    height: '2rem',
    padding: '0 0.5rem 0 0.25rem',
    borderRadius: '0.5rem',
    cursor: 'pointer',
    '&:hover': {
      backgroundColor: palette.background.interactiveItem.hover,
    },
  }),
  checkbox: {
    padding: '0.25rem',
  },
  name: ({ palette }) => ({
    flex: 1,
    minWidth: 0,
    color: palette.text.secondary,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  }),
  count: ({ palette }) => ({
    color: palette.text.primary,
    flexShrink: 0,
  }),
  showMoreButton: {
    marginTop: '0.25rem',
    marginLeft: '0.25rem',
  },
});

export default ConceptTags;
