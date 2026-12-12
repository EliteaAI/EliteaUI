import { memo } from 'react';

import { Link } from 'react-router-dom';

import { Box, Chip, Link as MuiLink, Tooltip, alpha } from '@mui/material';

import EntityTypeIcon from '@/[fsd]/shared/ui/icon/EntityTypeIcon';
import LockIcon from '@/assets/lock-icon.svg?react';
import OpenInNewIcon from '@/assets/open-new-icon.svg?react';
import ToolIcon from '@/assets/tool-icon.svg?react';

import { toolKind } from './analyticsLists.helpers';

// A type icon (agent, pipeline, tool) beside a name that is a link: the links' colour, faint, so the name leads;
// beside a plain name it stays grey
export const typeIconColor = palette => ({
  color: alpha(palette.primary.main, 0.3),
  // the team's icons set their own grey on the svg: the svg inherits this colour, its paths fill with it
  // («&&»: its own key, so a caller's «& svg» size rule is not replaced by this one)
  '&& svg': { color: 'inherit', fill: 'currentColor' },
  '&& svg path': { fill: 'currentColor' },
});
const TYPE_LABELS = { agent: 'Agent', pipeline: 'Pipeline', tool: 'Tool' };
const PRIVATE_CHAT = 'Private chat: its name and messages are visible only to its members';

const ConceptEntityName = memo(props => {
  const { row, tab, href } = props;
  const styles = conceptEntityNameStyles();
  const kind = tab === 'agents' ? row.kind || 'agent' : tab === 'tools' ? toolKind(row.n) : null;
  const hint =
    tab === 'agents' && !row.kind
      ? 'Deleted agent or pipeline: its type is no longer known'
      : TYPE_LABELS[kind];
  return (
    <Box sx={styles.root}>
      {kind && (
        <Tooltip title={hint}>
          <Box
            component="span"
            role="img"
            aria-label={hint}
            sx={styles.typeIcon}
          >
            {kind === 'tool' ? (
              <ToolIcon />
            ) : (
              <EntityTypeIcon
                type={kind}
                specifiedFontSize={16}
              />
            )}
          </Box>
        </Tooltip>
      )}
      <MuiLink
        component={Link}
        to={href}
        sx={styles.name}
      >
        {row.n}
      </MuiLink>
      {tab === 'chats' && row.pv && (
        <Tooltip title={PRIVATE_CHAT}>
          <Box
            component="span"
            role="img"
            aria-label={PRIVATE_CHAT}
            sx={styles.icon}
          >
            <LockIcon />
          </Box>
        </Tooltip>
      )}
      {tab === 'chats' && row.open && (
        <Tooltip title="Open chat in a new tab">
          <MuiLink
            href={`https://dev.elitea.ai/app/406/chat/${row.open}`}
            target="_blank"
            rel="noopener"
            aria-label="Open chat in a new tab"
            onClick={event => event.stopPropagation()}
            sx={styles.external}
          >
            <OpenInNewIcon />
          </MuiLink>
        </Tooltip>
      )}
      {row.del && (
        <Chip
          label="Deleted"
          size="small"
          sx={styles.chip}
        />
      )}
    </Box>
  );
});
ConceptEntityName.displayName = 'ConceptEntityName';
/** @type {MuiSx} */
const conceptEntityNameStyles = () => ({
  root: { display: 'flex', alignItems: 'center', gap: '0.375rem', minWidth: 0 },
  icon: ({ palette }) => ({
    display: 'inline-flex',
    flexShrink: 0,
    color: palette.icon.default,
    '& svg': { width: '1rem', height: '1rem' },
  }),
  typeIcon: ({ palette }) => ({
    display: 'inline-flex',
    flexShrink: 0,
    '& svg': { width: '1rem', height: '1rem' },
    ...typeIconColor(palette),
  }),
  name: ({ palette }) => ({
    color: palette.primary.main,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
    textDecoration: 'none',
    '&:hover': { textDecoration: 'underline' },
  }),
  // grey as the lock beside it: the white icon pulled the eye from the name
  external: ({ palette }) => ({
    display: 'inline-flex',
    flexShrink: 0,
    color: palette.icon.default,
    '& svg': { width: '1rem', height: '1rem' },
  }),
  chip: ({ palette }) => ({
    height: '1.125rem',
    fontSize: '0.6875rem',
    borderRadius: '0.25rem',
    color: palette.text.metrics || palette.text.disabled,
    backgroundColor: palette.background.surface.interactive.active,
  }),
});
export default ConceptEntityName;
