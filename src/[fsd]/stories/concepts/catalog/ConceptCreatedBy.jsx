// «Created by» of the concept's filter panel, team projects only: Anyone, You and the project's authors (the team's
// author list, /social/authors/), no numbers; one at a time. The choice is the author_id in the address, which the
// Agents list request already sends (useLoadApplications), so the back end filters as it does today: agents with a
// version by that author. Rows look like the team's folder rows (FolderItem.jsx).
import { memo, useCallback, useMemo, useState } from 'react';

import { useSelector } from 'react-redux';
import { useSearchParams } from 'react-router-dom';

import { Box, Typography } from '@mui/material';

import { useAuthorIdFromUrl, useSelectedProjectId } from '@/[fsd]/shared/lib/hooks';
import { Button } from '@/[fsd]/shared/ui';
import { BUTTON_VARIANTS } from '@/[fsd]/shared/ui/button';
import { useAuthorListQuery } from '@/api/social';
import { SearchParams } from '@/common/constants';

import { panelTitleStyle } from './panelStyles';

// Six rows, the rest behind «Show more», as the Folders block below (FolderSection › VISIBLE_FOLDER_COUNT); the author
// list comes with the most agents first (sort_by)
const VISIBLE_ROW_COUNT = 6;

const ConceptCreatedBy = memo(props => {
  const { onChange } = props;
  const projectId = useSelectedProjectId();
  const { author_id: myAuthorId } = useSelector(state => state.user);
  const selectedId = useAuthorIdFromUrl();
  const [, setSearchParams] = useSearchParams();
  const { data: authors = [] } = useAuthorListQuery(
    { projectId, sortBy: 'application' },
    { skip: !projectId },
  );

  const rows = useMemo(
    () => [
      { id: '', name: 'Anyone' },
      ...(myAuthorId ? [{ id: String(myAuthorId), name: 'You' }] : []),
      ...authors
        .filter(author => author.id !== myAuthorId)
        .map(author => ({ id: String(author.id), name: author.name })),
    ],
    [authors, myAuthorId],
  );

  const onSelect = useCallback(
    id => () => {
      setSearchParams(
        current => {
          const next = new URLSearchParams(current);
          if (id) next.set(SearchParams.AuthorId, id);
          else next.delete(SearchParams.AuthorId);
          return next;
        },
        { replace: true },
      );
      onChange?.();
    },
    [onChange, setSearchParams],
  );

  const [isExpanded, setIsExpanded] = useState(false);
  const onToggleExpand = useCallback(() => setIsExpanded(current => !current), []);
  // A chosen author further down the list stays in sight while the list is folded
  const visibleRows = useMemo(() => {
    if (isExpanded) return rows;
    const shown = rows.slice(0, VISIBLE_ROW_COUNT);
    const chosen = rows.find(row => row.id === (selectedId || ''));
    return chosen && !shown.includes(chosen) ? [...shown, chosen] : shown;
  }, [isExpanded, rows, selectedId]);

  const styles = conceptCreatedByStyles();

  return (
    <Box sx={styles.container}>
      <Typography
        component="div"
        variant="subtitle"
        sx={[panelTitleStyle, styles.title]}
      >
        Created by
      </Typography>
      <Box sx={styles.list}>
        {visibleRows.map(row => (
          <Box
            key={row.id || 'anyone'}
            role="button"
            tabIndex={0}
            aria-pressed={(selectedId || '') === row.id}
            onClick={onSelect(row.id)}
            onKeyDown={event => (event.key === 'Enter' || event.key === ' ') && onSelect(row.id)()}
            sx={styles.row((selectedId || '') === row.id)}
            data-testid={`created-by-${row.id || 'anyone'}`}
          >
            <Typography
              variant="labelMedium"
              sx={styles.name}
            >
              {row.name}
            </Typography>
          </Box>
        ))}
      </Box>
      {rows.length > VISIBLE_ROW_COUNT && (
        <Button.BaseBtn
          variant={BUTTON_VARIANTS.auxiliary}
          onClick={onToggleExpand}
          sx={styles.showMoreButton}
          data-testid="created-by-show-more"
        >
          <Typography variant="labelSmall">{isExpanded ? 'Show less' : 'Show more'}</Typography>
        </Button.BaseBtn>
      )}
    </Box>
  );
});

ConceptCreatedBy.displayName = 'ConceptCreatedBy';

/** @type {MuiSx} */
const conceptCreatedByStyles = () => ({
  container: {
    marginBottom: '1.5rem',
    flexShrink: 0,
  },
  title: {
    marginBottom: '0.5rem',
  },
  list: {
    display: 'flex',
    flexDirection: 'column',
    gap: '.5rem',
    padding: '0.25rem 0 0.375rem',
  },
  // FolderItem.jsx › folderItemStyles: the same row, without the folder icon and the ⋯ menu
  row:
    isSelected =>
    ({ palette }) => {
      const folder = palette.components.folder;
      const isDark = palette.mode === 'dark';
      const base = {
        display: 'flex',
        alignItems: 'center',
        height: '2.5rem',
        padding: '0.625rem 0.5rem 0.625rem 1rem',
        borderRadius: '0.625rem',
        boxSizing: 'border-box',
        cursor: 'pointer',
        position: 'relative',
        backgroundColor: isSelected ? folder.background.active : folder.background.default,
      };
      if (isDark) {
        if (isSelected) return { ...base, border: `0.0625rem solid ${folder.border.active}` };
        return {
          ...base,
          border: '0.0625rem solid transparent',
          '&::before': {
            content: '""',
            position: 'absolute',
            inset: 0,
            borderRadius: 'inherit',
            padding: '0.0625rem',
            background: folder.border.gradient,
            WebkitMask: 'linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0)',
            WebkitMaskComposite: 'xor',
            maskComposite: 'exclude',
            pointerEvents: 'none',
          },
          '&:hover': { border: `0.0625rem solid ${folder.border.hover}`, '&::before': { display: 'none' } },
        };
      }
      if (isSelected) {
        return {
          ...base,
          outline: `0.0625rem solid ${folder.border.active}`,
          outlineOffset: '-0.0625rem',
          boxShadow: folder.shadow,
        };
      }
      return {
        ...base,
        boxShadow: folder.shadow,
        '&:hover': { outline: `0.0625rem solid ${folder.border.hover}`, outlineOffset: '-0.0625rem' },
      };
    },
  showMoreButton: {
    marginLeft: '0.75rem',
  },
  name: ({ palette }) => ({
    color: palette.text.secondary,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  }),
});

export default ConceptCreatedBy;
