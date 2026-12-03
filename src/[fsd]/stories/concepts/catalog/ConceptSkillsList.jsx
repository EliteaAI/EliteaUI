// The concept's Skills project list (Yours and Team): a copy of the team's PrivateSkillsList
// (src/[fsd]/features/skill/ui/PrivateSkillsList.jsx) with the changes of the agents' list, everything else as on dev:
// - the shared card (ConceptEntityCard) with the description, and the agents that use the skill in its top right corner;
// - the concept's filter panel; in a personal project it ends with «Used by» (All / Not in any agent);
// - the list request also sends not_in_agents from the address, through a patched copy of useLoadSkills.
// Swapped in for the concept stories only (swaps/PrivateSkillsList.swap.jsx).
import { memo, useCallback, useEffect, useMemo } from 'react';

import { useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';

import { Typography } from '@mui/material';

import { EmptyStatePage } from '@/[fsd]/entities/empty-state-page';
import {
  ENTITY_FOLDER_TYPES,
  FolderViewHeader,
  useEntityFolders,
  useFolderApplications,
  useFolderView,
} from '@/[fsd]/entities/folder';
import { useLoadSkills } from '@/[fsd]/features/skill/lib/hooks/useLoadSkills.hooks';
import PrivateSkillsListEmptyState from '@/[fsd]/features/skill/ui/PrivateSkillsListEmptyState';
import { useSelectedProjectId, useToast } from '@/[fsd]/shared/lib/hooks';
import skillsDarkImage from '@/assets/images/Skills_Dark_1.png';
import skillsLightImage from '@/assets/images/Skills_Light_1.png';
import { ContentType, PERMISSIONS, ViewMode } from '@/common/constants';
import { buildErrorMessage, uniqueArrayByProp } from '@/common/utils';
import CardList from '@/components/CardList';
import useCheckPermission from '@/hooks/useCheckPermission';
import RouteDefinitions from '@/routes';

import ConceptEntityCard from './ConceptEntityCard';
import ConceptFilterPanel from './ConceptFilterPanel';
import ConceptUsedBy from './ConceptUsedBy';
import { CONCEPT_CARD_HEIGHT } from './catalog.constants';

const ConceptSkillsList = memo(props => {
  const {
    rightPanelOffset,
    sortBy = 'created_at',
    sortOrder = 'desc',
    cardContentType = ContentType.SkillAll,
  } = props;

  const { query } = useSelector(state => state.search);
  // As the team's useCardList(ViewMode.Owner), with the concept card; the table asks for the view mode only
  const renderCard = useCallback((cardData, cardType, index) => {
    if (cardData?.metaOnly) return { viewMode: ViewMode.Owner };
    return (
      <ConceptEntityCard
        data={cardData}
        viewMode={ViewMode.Owner}
        type={cardType}
        index={index}
        showFolders
        topRight={<ConceptUsedBy agents={cardData.used_by} />}
      />
    );
  }, []);
  const navigate = useNavigate();
  const { checkPermission } = useCheckPermission();
  const canCreate = checkPermission(PERMISSIONS.skills.create);
  const projectId = useSelectedProjectId();

  const { folders } = useEntityFolders(ENTITY_FOLDER_TYPES.skill, { includeCounts: true });
  const { selectedFolderId, selectedFolder, isFolderViewActive, openFolder, closeFolder, onFolderDelete } =
    useFolderView(folders);

  const {
    idsQueryParam: folderEntityIds,
    isLoading: isLoadingFolderItems,
    isEmpty: isFolderEmpty,
  } = useFolderApplications({
    folderId: selectedFolderId,
    projectId,
  });

  const shouldSkipQuery = isFolderViewActive && isLoadingFolderItems;

  const {
    onLoadMoreSkills,
    data,
    isSkillsError,
    isMoreSkillsError,
    isSkillsFirstFetching,
    isSkillsFetching,
    skillsError,
    tagList,
    page,
    pageSize,
    setPage,
  } = useLoadSkills({ sortBy, sortOrder, forceSkip: shouldSkipQuery, folderEntityIds });

  const { total } = data || {};
  const uniqueDataList = useMemo(() => uniqueArrayByProp(data?.rows || [], 'id'), [data?.rows]);

  const folderTagList = useMemo(() => {
    if (!isFolderViewActive || !uniqueDataList.length) return [];

    const tagMap = new Map();

    uniqueDataList.forEach(item => {
      item.tags?.forEach(tag => {
        if (!tagMap.has(tag.id)) tagMap.set(tag.id, tag);
      });
    });

    return Array.from(tagMap.values());
  }, [isFolderViewActive, uniqueDataList]);

  const activeTagList = isFolderViewActive ? folderTagList : tagList;

  const loadMore = useCallback(() => {
    const existsMore = total && uniqueDataList.length < total && (page + 1) * pageSize < total;
    if (!existsMore || isSkillsFetching || isSkillsFirstFetching) return;
    onLoadMoreSkills();
  }, [
    total,
    uniqueDataList.length,
    page,
    pageSize,
    isSkillsFetching,
    isSkillsFirstFetching,
    onLoadMoreSkills,
  ]);

  useEffect(() => {
    setPage(0);
  }, [selectedFolderId, setPage]);

  // «Created by» and «Used by» start the list from its first page, as a folder does
  const onFilterChange = useCallback(() => setPage(0), [setPage]);

  const { toastError } = useToast();
  useEffect(() => {
    if (isMoreSkillsError) {
      toastError(buildErrorMessage(skillsError));
    }
  }, [skillsError, isMoreSkillsError, toastError]);

  const EmptyStateConfig = useMemo(
    () => ({
      title: 'No skills yet',
      description:
        'Create your first skill to get started. Skills are reusable, markdown-based instructions you can attach to your agents.',
      imageDark: skillsDarkImage,
      imageLight: skillsLightImage,
      onCreateClick: canCreate ? () => navigate(RouteDefinitions.CreateSkill) : null,
    }),
    [canCreate, navigate],
  );

  return (
    <CardList
      hideStatusColumn
      key={cardContentType}
      cardList={uniqueDataList}
      total={total}
      isLoading={isSkillsFirstFetching || (isFolderViewActive && isLoadingFolderItems)}
      isError={isSkillsError}
      rightPanelOffset={rightPanelOffset}
      resetPageOnSort={() => setPage(0)}
      headerContent={
        isFolderViewActive && selectedFolder ? (
          <FolderViewHeader
            folder={selectedFolder}
            entitiesCount={total || 0}
            onClose={closeFolder}
          />
        ) : null
      }
      rightPanelContent={
        <ConceptFilterPanel
          folderEntityType={ENTITY_FOLDER_TYPES.skill}
          tagEntityCoverage="skill"
          tagList={activeTagList}
          onFolderSelect={openFolder}
          selectedFolderId={selectedFolderId}
          onFolderDelete={onFolderDelete}
          onAuthorChange={onFilterChange}
          showUsedBy
          onUsedByChange={onFilterChange}
        />
      }
      renderCard={renderCard}
      cardHeight={CONCEPT_CARD_HEIGHT}
      isLoadingMore={isSkillsFetching}
      loadMoreFunc={loadMore}
      cardType={cardContentType}
      customEmptyState={
        isFolderViewActive && isFolderEmpty ? (
          <Typography>No items in this folder yet</Typography>
        ) : (
          <EmptyStatePage {...EmptyStateConfig} />
        )
      }
      emptyListPlaceHolder={isFolderViewActive ? null : <PrivateSkillsListEmptyState query={query} />}
    />
  );
});

ConceptSkillsList.displayName = 'ConceptSkillsList';

export default ConceptSkillsList;
