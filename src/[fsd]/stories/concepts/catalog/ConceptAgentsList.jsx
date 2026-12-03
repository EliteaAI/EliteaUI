// The concept's Agents project list (Yours and Team): a copy of the team's PrivateAgentsList
// (src/pages/Applications/PrivateAgentsList.jsx) with two changes, everything else as on dev:
// - cards carry the agent's description (ConceptEntityCard, shared with the skills list), so the grid cell is taller
//   (CONCEPT_CARD_HEIGHT);
// - the right panel is the concept's filter panel (ConceptFilterPanel): «Created by» in a team project, the team's
//   Folders, Tags with check boxes and numbers.
// Swapped in for the concept stories only (swaps/PrivateAgentsList.swap.jsx).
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
import { useLoadApplications } from '@/[fsd]/features/agent/lib/hooks';
import { useSelectedProjectId, useToast } from '@/[fsd]/shared/lib/hooks';
import { CollectionStatus, ContentType, ViewMode } from '@/common/constants';
import { buildErrorMessage, uniqueArrayByProp } from '@/common/utils';
import CardList from '@/components/CardList';
import RouteDefinitions from '@/routes';

import ConceptEmptyListPlaceHolder from './ConceptEmptyListPlaceHolder';
import ConceptEntityCard from './ConceptEntityCard';
import ConceptFilterPanel from './ConceptFilterPanel';
import { CONCEPT_CARD_HEIGHT } from './catalog.constants';

const ConceptAgentsList = memo(props => {
  const { rightPanelOffset, sortBy, sortOrder, cardContentType = ContentType.ApplicationAll } = props;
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
      />
    );
  }, []);
  const navigate = useNavigate();
  const projectId = useSelectedProjectId();

  const { folders } = useEntityFolders(ENTITY_FOLDER_TYPES.agent, { includeCounts: true });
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
    onLoadMoreApplications,
    data,
    isApplicationsError,
    isMoreApplicationsError,
    isApplicationsFirstFetching,
    isApplicationsFetching,
    applicationsError,
    tagList,
    page,
    pageSize,
    setPage,
  } = useLoadApplications(
    ViewMode.Owner,
    sortBy,
    sortOrder,
    [CollectionStatus.All],
    shouldSkipQuery,
    false,
    true,
    folderEntityIds,
  );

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
    if (!existsMore || isApplicationsFetching || isApplicationsFirstFetching) return;
    onLoadMoreApplications();
  }, [
    total,
    uniqueDataList.length,
    page,
    pageSize,
    isApplicationsFetching,
    isApplicationsFirstFetching,
    onLoadMoreApplications,
  ]);

  useEffect(() => {
    setPage(0);
  }, [selectedFolderId, setPage]);

  // «Created by» starts the list from its first page, as a folder does
  const onAuthorChange = useCallback(() => setPage(0), [setPage]);

  const { toastError } = useToast();
  useEffect(() => {
    if (isMoreApplicationsError) {
      toastError(buildErrorMessage(applicationsError));
    }
  }, [applicationsError, isMoreApplicationsError, toastError]);

  const EmptyStateConfig = useMemo(
    () => ({
      title: 'No agents yet',
      description:
        'Create your first agent to get started, or take a quick tour to see how it works. Or take a quick tour to see how it works. ',
      onCreateClick: () => navigate(RouteDefinitions.CreateApplication),
    }),
    [navigate],
  );

  return (
    <>
      <CardList
        hideStatusColumn
        key={cardContentType}
        cardList={uniqueDataList}
        total={total}
        isLoading={isApplicationsFirstFetching || (isFolderViewActive && isLoadingFolderItems)}
        isError={isApplicationsError}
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
            folderEntityType={ENTITY_FOLDER_TYPES.agent}
            tagList={activeTagList}
            onFolderSelect={openFolder}
            selectedFolderId={selectedFolderId}
            onFolderDelete={onFolderDelete}
            onAuthorChange={onAuthorChange}
            authorSortBy="application"
          />
        }
        renderCard={renderCard}
        cardHeight={CONCEPT_CARD_HEIGHT}
        isLoadingMore={isApplicationsFetching}
        loadMoreFunc={loadMore}
        cardType={cardContentType}
        customEmptyState={
          isFolderViewActive && isFolderEmpty ? (
            <Typography>No items in this folder yet</Typography>
          ) : (
            <EmptyStatePage {...EmptyStateConfig} />
          )
        }
        emptyListPlaceHolder={isFolderViewActive ? null : <ConceptEmptyListPlaceHolder query={query} />}
      />
    </>
  );
});

ConceptAgentsList.displayName = 'ConceptAgentsList';

export default ConceptAgentsList;
