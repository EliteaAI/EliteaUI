// The concept's filter panel of the Agents project list, in place of the team's RightInfoPanel (src/components/
// RightInfoPanel.jsx): in a team project «Created by» first, then the team's Folders block as is (FolderSection with
// its menus and dialogs), then the Tags block with check boxes and numbers. A personal project: Folders, Tags.
import { memo } from 'react';

import Box from '@mui/material/Box';

import { FolderSection } from '@/[fsd]/entities/folder';
import { useProjectType } from '@/[fsd]/shared/lib/hooks';

import ConceptCreatedBy from './ConceptCreatedBy';
import ConceptTags from './ConceptTags';

const ConceptFilterPanel = memo(props => {
  const { tagList, folderEntityType, onFolderSelect, selectedFolderId, onFolderDelete, onAuthorChange } =
    props;
  const { isTeam } = useProjectType();
  const styles = conceptFilterPanelStyles();

  return (
    <Box
      sx={styles.mainContainer}
      data-testid="concept-filter-panel"
    >
      {isTeam && <ConceptCreatedBy onChange={onAuthorChange} />}
      <FolderSection
        entityType={folderEntityType}
        onFolderSelect={onFolderSelect}
        selectedFolderId={selectedFolderId}
        onFolderDelete={onFolderDelete}
      />
      <ConceptTags tagList={tagList} />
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
