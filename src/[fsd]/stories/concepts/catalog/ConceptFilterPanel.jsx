// The concept's filter panel of the Agents and Skills project lists, in place of the team's RightInfoPanel
// (src/components/RightInfoPanel.jsx): in a team project «Created by» first, then the team's Folders block as is
// (FolderSection with its menus and dialogs), then the Tags block with check boxes and numbers. A personal project:
// Folders, Tags, and for skills «Used by» last.
import { memo } from 'react';

import Box from '@mui/material/Box';

import { FolderSection } from '@/[fsd]/entities/folder';
import { useProjectType } from '@/[fsd]/shared/lib/hooks';

import ConceptCreatedBy from './ConceptCreatedBy';
import ConceptTags from './ConceptTags';
import ConceptUsedByFilter from './ConceptUsedByFilter';

const ConceptFilterPanel = memo(props => {
  const {
    tagList,
    folderEntityType,
    onFolderSelect,
    selectedFolderId,
    onFolderDelete,
    onAuthorChange,
    authorSortBy,
    tagEntityCoverage,
    showUsedBy,
    onUsedByChange,
  } = props;
  const { isTeam } = useProjectType();
  const styles = conceptFilterPanelStyles();

  return (
    <Box
      sx={styles.mainContainer}
      data-testid="concept-filter-panel"
    >
      {isTeam && (
        <ConceptCreatedBy
          onChange={onAuthorChange}
          sortBy={authorSortBy}
        />
      )}
      <FolderSection
        entityType={folderEntityType}
        onFolderSelect={onFolderSelect}
        selectedFolderId={selectedFolderId}
        onFolderDelete={onFolderDelete}
      />
      <ConceptTags
        tagList={tagList}
        entityCoverage={tagEntityCoverage}
      />
      {showUsedBy && !isTeam && <ConceptUsedByFilter onChange={onUsedByChange} />}
    </Box>
  );
});

ConceptFilterPanel.displayName = 'ConceptFilterPanel';

/** @type {MuiSx} */
const conceptFilterPanelStyles = () => ({
  // RightInfoPanel scrolls only once the folders are expanded; with three groups the whole panel scrolls
  mainContainer: {
    height: '100dvh',
    display: 'flex',
    flexDirection: 'column',
    overflowY: 'auto',
    overflowX: 'hidden',
    paddingBottom: '6rem',
    boxSizing: 'border-box',
    '::-webkit-scrollbar': {
      display: 'none',
    },
  },
});

export default ConceptFilterPanel;
