import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { Form, Formik } from 'formik';
import { useDispatch } from 'react-redux';
import { useParams, useSearchParams } from 'react-router-dom';

import { ApplicationTabBar } from '@/[fsd]/entities/application-tab-bar/ui';
import { useIsVersionNotFound } from '@/[fsd]/entities/version/lib/hooks';
import { useHasPendingAiAttachments } from '@/[fsd]/features/agent/lib/hooks/useHasPendingAiAttachments.hooks';
import { useDetachAppliedSkills } from '@/[fsd]/features/pipelines/ai-edit-pipeline';
import { DEFAULT_PIPELINE_KEY } from '@/[fsd]/features/pipelines/lib/constants';
import { PipelineValidateSchema } from '@/[fsd]/features/pipelines/lib/validation';
import { InstructionsInputRefProvider } from '@/[fsd]/shared/lib/context';
import { useToast, useViewMode } from '@/[fsd]/shared/lib/hooks';
import { BreadcrumbsOrTitle } from '@/[fsd]/shared/ui';
import { ApplicationControls } from '@/[fsd]/widgets/application-controls';
import { PipelineEditTab } from '@/[fsd]/widgets/pipeline-editor';
import { ViewMode } from '@/common/constants';
import { buildErrorMessage, isNotFoundError } from '@/common/utils';
import StyledTabs from '@/components/StyledTabs';
import useCorrectUserNameInUrl from '@/hooks/application/useCorrectUserNameInUrl';
import useNavBlocker from '@/hooks/useNavBlocker';
import useApplicationInitialValues from '@/pages/Applications/useApplicationInitialValues';
import Page404 from '@/pages/Page404.jsx';
import { actions } from '@/slices/pipeline';
import { actions as editorActions } from '@/slices/pipelineEditor';

const EditPipeline = memo(() => {
  const viewMode = useViewMode();
  const fileReaderEnhancerRef = useRef();
  const dispatch = useDispatch();

  const { toastError } = useToast();
  const { initialValues, isFetching, isError, error, applicationId } = useApplicationInitialValues(true);
  const { version } = useParams();
  const [searchParams] = useSearchParams();
  const isFromCreation = searchParams.get('isFromCreation') === 'true';

  const [dirty, setDirty] = useState(false);
  const [isYamlDirty, setIsYamlDirty] = useState(false);
  const [unsavedLLMSettings, setUnsavedLLMSettings] = useState();

  // Safety net: keep activePipelineKey pointing at DEFAULT_PIPELINE_KEY for the lifetime
  // of this page. The primary claim happens inside useApplicationInitialValues before
  // initThePipeline, but this guards against any later re-assignment (e.g. from stale refs).
  useEffect(() => {
    dispatch(actions.setActivePipelineKey(DEFAULT_PIPELINE_KEY));
    // The page remounts per pipeline. Leaving it clears the shared pipeline state, so the next pipeline
    // never starts from this one's YAML and node positions.
    return () => {
      dispatch(actions.clearPipelineKey(DEFAULT_PIPELINE_KEY));
      dispatch(editorActions.resetPipelineEditor());
    };
  }, [dispatch]);
  const styles = useMemo(() => editPipelineStyles(), []);

  // Skills attached by "Apply without Saving" of Edit with AI: detached on Discard and when leaving unsaved
  const { detachAppliedSkills, clearAppliedSkills } = useDetachAppliedSkills(
    initialValues?.version_details?.id,
  );
  // Not in the form, but leaving would detach them, so they count as unsaved changes
  const hasPendingSkills = useHasPendingAiAttachments(initialValues?.version_details?.id);

  const handleDiscard = useCallback(() => {
    detachAppliedSkills();
    setDirty(false);
    setIsYamlDirty(false);
    dispatch(actions.resetPipeline());
    dispatch(editorActions.resetPipelineEditor());
    setUnsavedLLMSettings(undefined);
  }, [dispatch, detachAppliedSkills]);

  const handleSuccess = useCallback(() => {
    // Saved: the skills are part of the version now
    clearAppliedSkills();
    setDirty(false);
    setIsYamlDirty(false);
  }, [clearAppliedSkills]);

  // Setting the default version saves nothing: the skills Apply without Saving attached stay pending
  const handleSetDefaultSuccess = useCallback(() => {
    setDirty(false);
    setIsYamlDirty(false);
  }, []);

  const blockOptions = useMemo(
    () => ({
      blockCondition: viewMode === ViewMode.Owner && (dirty || isYamlDirty || hasPendingSkills),
    }),
    [dirty, hasPendingSkills, isYamlDirty, viewMode],
  );

  const { setBlockNav } = useNavBlocker(blockOptions);

  const isVersionNotFound = useIsVersionNotFound({
    version,
    isFetching,
    isError,
    versions: initialValues?.versions,
    skip: isFromCreation,
  });

  const shouldShowNotFoundPage = (isError && isNotFoundError(error)) || isVersionNotFound;

  useCorrectUserNameInUrl(initialValues?.name);

  useEffect(() => {
    if (isError && !shouldShowNotFoundPage) {
      toastError(buildErrorMessage(error));
    }
  }, [error, isError, shouldShowNotFoundPage, toastError]);

  const tabs = useMemo(
    () => [
      {
        tabBarItems: !isFetching ? (
          <ApplicationTabBar
            onSuccess={handleSuccess}
            onDiscard={handleDiscard}
            onSetDefaultSuccess={handleSetDefaultSuccess}
            hasPendingChanges={hasPendingSkills}
          />
        ) : null,
        rightToolbar: isFetching ? null : <ApplicationControls setBlockNav={setBlockNav} />,
        content: (
          <PipelineEditTab
            isFetching={isFetching}
            isError={isError}
            applicationId={applicationId}
            setDirty={setDirty}
            setYamlDirty={setIsYamlDirty}
            unsavedLLMSettings={unsavedLLMSettings}
            setUnsavedLLMSettings={setUnsavedLLMSettings}
          />
        ),
      },
    ],
    [
      isFetching,
      isError,
      applicationId,
      unsavedLLMSettings,
      handleSuccess,
      handleSetDefaultSuccess,
      handleDiscard,
      hasPendingSkills,
      setBlockNav,
    ],
  );

  if (shouldShowNotFoundPage) {
    return <Page404 />;
  }

  return (
    <InstructionsInputRefProvider inputRef={fileReaderEnhancerRef}>
      <Formik
        enableReinitialize
        initialValues={initialValues}
        validationSchema={PipelineValidateSchema}
        onSubmit={() => {}}
      >
        <Form style={styles.form}>
          <StyledTabs
            fullWidth
            panelStyle={styles.tabPanel}
            containerStyle={styles.tabContainer}
            leftTabbarSectionSX={styles.leftTabbarSection}
            leftPart={<BreadcrumbsOrTitle title={initialValues?.name || 'Edit Pipeline'} />}
            tabs={tabs}
          />
        </Form>
      </Formik>
    </InstructionsInputRefProvider>
  );
});

EditPipeline.displayName = 'EditPipeline';

export default EditPipeline;

/** @type {MuiSx} */
const editPipelineStyles = () => ({
  form: {
    height: '100%',
  },
  tabPanel: {
    padding: '0rem !important',
  },
  tabContainer: {
    '& .MuiTabs-indicator': {
      display: 'none !important',
    },
    '& .MuiTab-root': {
      width: 'calc(100% - 2.215rem)',
      minWidth: 0,
    },
    '& .MuiTab-textColorPrimary': ({ palette }) => ({
      color: palette.text.secondary,
    }),
    '& .Mui-selected': ({ palette }) => ({
      pointerEvents: 'none',
      color: `${palette.text.secondary} !important`,
      minWidth: 0,
      maxWidth: '100%',
      width: '100%',
      justifyContent: 'flex-start !important',
      paddingLeft: '0rem !important',
      paddingRight: '0rem !important',
      overflow: 'hidden',
      textOverflow: 'ellipsis',
      whiteSpace: 'nowrap',
      display: 'block',
    }),
  },
  leftTabbarSection: {
    maxWidth: '33%',
    width: 'fit-content',
  },
});
