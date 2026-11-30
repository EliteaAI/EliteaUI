import { memo, useCallback, useEffect, useMemo, useState } from 'react';

import { useFormikContext } from 'formik';
import { useSelector } from 'react-redux';

import { useForkProjectIds } from '@/[fsd]/entities/import-wizard/lib/hooks';
import IWModalActions from '@/[fsd]/entities/import-wizard/ui/import-wizard-modal/IWModalActions';
import IWModalContent from '@/[fsd]/entities/import-wizard/ui/import-wizard-modal/IWModalContent';
import IWModaSucceedlContent from '@/[fsd]/entities/import-wizard/ui/import-wizard-modal/IWModalSucceedContent';
import { useCardNavigate, useSelectedProjectId } from '@/[fsd]/shared/lib/hooks';
import { Modal } from '@/[fsd]/shared/ui';
import { useLazyCheckPermissionListQuery } from '@/api';
import { ContentType, PERMISSIONS, ViewMode } from '@/common/constants';

const ImportWizardModal = memo(props => {
  const { open, onClose, isForking, sourceProjectId } = props;

  const { excludedProjectIds } = useForkProjectIds(isForking, sourceProjectId);
  const selectedProjectId = useSelectedProjectId();

  const { values } = useFormikContext();

  const [getUserPermissions] = useLazyCheckPermissionListQuery();
  const user = useSelector(state => state.user);

  const [canImport, setCanImport] = useState(false);
  const [importSucceedData, setImportSucceedData] = useState(null);
  const [importErrorData, setImportErrorData] = useState(null);
  const [forkedData, setForkedData] = useState(null);

  const modalTitle = useMemo(() => {
    if (importSucceedData || forkedData) return `${isForking ? 'Fork' : 'Import'} Complete`;

    return `${isForking ? 'Fork' : 'Import'} parameters`;
  }, [importSucceedData, forkedData, isForking]);

  useEffect(() => {
    const checkImportPermission = permissions => {
      if (!permissions || permissions.length === 0) {
        return false;
      }
      const requiredPermissions = [PERMISSIONS.applications.import];
      return requiredPermissions.every(permission => permissions.includes(permission));
    };

    const asyncCheckImportPermissionTask = async () => {
      const result = await getUserPermissions(values.selectedProject?.id);

      setCanImport(checkImportPermission(result.data));
    };

    setCanImport(false);

    if (!isForking && values.selectedProject?.id) {
      if (values.selectedProject?.id !== selectedProjectId) asyncCheckImportPermissionTask();
      else setCanImport(checkImportPermission(user.permissions));
    }
  }, [getUserPermissions, isForking, selectedProjectId, user.permissions, values.selectedProject?.id]);

  const onCloseHandler = useCallback(
    event => {
      onClose?.(event);
    },
    [onClose],
  );

  const { navigationItemData, navigationType } = useMemo(() => {
    const mainItem = values?.importItems?.[0];
    const source = (importSucceedData || forkedData)?.[mainItem?.entity];
    const isSkill = mainItem?.entity === 'skills';

    const mainEntityFullData = isSkill
      ? source?.find(item => item.name === mainItem?.name)
      : source?.find(item => item.name === mainItem?.name && item.description === mainItem?.description);

    return {
      navigationItemData: mainEntityFullData,
      navigationType: isSkill
        ? ContentType.SkillAll
        : mainEntityFullData?.version_details?.agent_type === 'pipeline'
          ? ContentType.PipelineAll
          : ContentType.ApplicationAll,
    };
  }, [forkedData, importSucceedData, values?.importItems]);

  // A project prefix makes ProjectSwitcher reload the page, so it is only added for another project
  const targetProjectId = values.selectedProject?.id;
  const isOtherProject = Boolean(targetProjectId) && Number(targetProjectId) !== Number(selectedProjectId);

  const doNavigate = useCardNavigate({
    viewMode: ViewMode.Owner,
    id: navigationItemData?.id,
    projectId: isOtherProject ? targetProjectId : null,
    type: navigationType,
    name: navigationItemData?.name,
    replace: true,
    customTab: 'all',
  });

  const onSucceedImportAgree = useCallback(() => {
    onCloseHandler();
    doNavigate();
  }, [doNavigate, onCloseHandler]);

  return (
    <Modal.BaseModal
      open={open}
      title={modalTitle}
      data-testid={
        importSucceedData || forkedData ? 'agent-import-complete-dialog' : 'agent-import-preview-dialog'
      }
      onClose={onCloseHandler}
      dialogSx={{ padding: '.5rem 1.5rem !important', maxHeight: 'unset' }}
      content={
        importSucceedData || forkedData ? (
          <IWModaSucceedlContent
            data={(importSucceedData || forkedData)?.agents ?? []}
            skillsData={(importSucceedData || forkedData)?.skills ?? []}
            importErrorData={importErrorData}
            isForking={isForking}
          />
        ) : (
          <IWModalContent
            isForking={isForking}
            excludedProjectIds={excludedProjectIds}
          />
        )
      }
      actions={
        <IWModalActions
          importSucceedData={importSucceedData}
          forkedData={forkedData}
          onCloseHandler={onCloseHandler}
          isForking={isForking}
          setImportSucceedData={setImportSucceedData}
          setImportErrorData={setImportErrorData}
          setForkedData={setForkedData}
          values={values}
          canImport={canImport}
          onSucceedImportAgree={onSucceedImportAgree}
        />
      }
    />
  );
});

ImportWizardModal.displayName = 'ImportWizardModal';

export default ImportWizardModal;
