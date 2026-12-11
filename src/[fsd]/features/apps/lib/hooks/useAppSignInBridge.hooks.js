import { useCallback, useEffect, useRef, useState } from 'react';

import { useConfigOAuthModal } from '@/[fsd]/features/mcp';
import { useSelectedProjectId } from '@/[fsd]/shared/lib/hooks';
import {
  useLazyGetConfigurationsByTypeQuery,
  useTestConfigurationConnectionMutation,
} from '@/api/configurations';

import { readSignInAuthMetadata } from '../helpers/appSignIn.helpers';

// The app in the iframe sends and reads these names
const SIGN_IN_REQUEST = 'elitea-app:sign-in-request';
const SIGN_IN_ACCEPTED = 'elitea-app:sign-in-accepted';
const SIGN_IN_RESULT = 'elitea-app:sign-in-result';

const CREDENTIAL_TYPE = 'sharepoint';

/**
 * Signs the user in to a credential for the app in the iframe, which cannot run the platform sign-in itself.
 * After "accepted" the app waits with no time limit, so every way a request ends must answer it.
 * The dialog data comes from the request when the app sends it and its addresses match the credential.
 * Otherwise the connection check gives it, and it gives none when the platform already counts the
 * credential as connected.
 *
 * @param {{ current: HTMLIFrameElement | null }} iframeRef - the app frame; no other window is served
 * @returns {Object} props for McpAuthModal
 */
export const useAppSignInBridge = iframeRef => {
  const projectId = useSelectedProjectId();
  const [getConfigurations] = useLazyGetConfigurationsByTypeQuery();
  const [testConnection] = useTestConfigurationConnectionMutation();
  // One request at a time. A ref, because the next message can arrive before the next render
  const pendingRef = useRef(null);
  const [signIn, setSignIn] = useState(null);

  const credential = signIn?.credential;
  const configOAuth = useConfigOAuthModal({
    credentials: {
      client_id: credential?.data?.client_id,
      client_secret: credential?.data?.client_secret,
      scopes: credential?.data?.scopes,
      oauth_app_id: credential?.data?.oauth_app_id,
      credential_type: CREDENTIAL_TYPE,
      configuration_uuid: credential?.uuid,
      configuration_project_id: credential?.project_id,
    },
  });
  const { handleConfigAuthRequired } = configOAuth;

  const finish = useCallback((request, ok) => {
    // Nothing to do for a request that was answered before
    if (!request || pendingRef.current !== request) return;
    pendingRef.current = null;
    request.reply(SIGN_IN_RESULT, { ok });
  }, []);

  const startSignIn = useCallback(
    async (request, eliteaTitle, rawAuthMetadata) => {
      try {
        const response = await getConfigurations({
          projectId,
          type: CREDENTIAL_TYPE,
          params: { include_shared: true, elitea_title: eliteaTitle },
        }).unwrap();
        const isRequested = item => item.elitea_title === eliteaTitle;
        const found = response?.items?.find(isRequested) ?? response?.shared?.items?.find(isRequested);
        const endpoint = found?.data?.oauth_discovery_endpoint;

        if (endpoint && pendingRef.current === request) {
          // The data of the request must point at the sign-in host of this credential, or it is not used
          const requestAuthMetadata = readSignInAuthMetadata(rawAuthMetadata, endpoint);
          // The platform check is skipped: it can pass while the browser holds no token to sync with
          const signInData = requestAuthMetadata
            ? { auth_metadata: requestAuthMetadata }
            : await testConnection({
                projectId,
                configType: CREDENTIAL_TYPE,
                // The server looks a uuid up in the page project unless the body names the project of a shared one
                body: {
                  ...found.data,
                  configuration_uuid: found.uuid,
                  configuration_project_id: found.project_id,
                },
              })
                .unwrap()
                .then(
                  // No sign-in is needed, so there is no new token and a retry would fail the same way
                  () => null,
                  error => (error?.status === 401 && error.data?.requires_authorization ? error.data : null),
                );

          // The dialog does not open without auth_metadata, so such an answer ends the request here
          if (signInData?.auth_metadata && pendingRef.current === request) {
            const tokenKey = `${found.uuid}:${endpoint}`;
            setSignIn({ request, credential: found });
            handleConfigAuthRequired(signInData, endpoint, tokenKey);
            return;
          }
        }
      } catch {
        // The app shows its own error for a sign-in that did not happen
      }
      finish(request, false);
    },
    [projectId, getConfigurations, testConnection, handleConfigAuthRequired, finish],
  );

  useEffect(() => {
    const handleMessage = event => {
      const appWindow = iframeRef.current?.contentWindow;
      if (event.origin !== window.location.origin || !appWindow || event.source !== appWindow) return;
      const { type, requestId, credentialType, eliteaTitle, authMetadata } = event.data ?? {};
      if (type !== SIGN_IN_REQUEST) return;

      const request = {
        reply: (replyType, fields) =>
          appWindow.postMessage({ type: replyType, requestId, ...fields }, window.location.origin),
      };
      request.reply(SIGN_IN_ACCEPTED);

      const isValid = credentialType === CREDENTIAL_TYPE && typeof eliteaTitle === 'string' && eliteaTitle;
      if (!isValid || pendingRef.current) {
        request.reply(SIGN_IN_RESULT, { ok: false });
        return;
      }
      pendingRef.current = request;
      startSignIn(request, eliteaTitle, authMetadata);
    };

    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [iframeRef, startSignIn]);

  useEffect(() => () => finish(pendingRef.current, false), [finish]);

  const { onClose: closeModal, onCancel: cancelModal, ...modalProps } = configOAuth.getModalProps();
  const shownRequest = signIn?.request;

  // When the page closes, the request is answered first, and then the dialog can still report its success
  const onClose = useCallback(
    success => {
      if (pendingRef.current !== shownRequest) return;
      closeModal(success);
      finish(shownRequest, Boolean(success));
    },
    [shownRequest, closeModal, finish],
  );

  const onCancel = useCallback(() => {
    if (pendingRef.current !== shownRequest) return;
    cancelModal();
    finish(shownRequest, false);
  }, [shownRequest, cancelModal, finish]);

  return { ...modalProps, onClose, onCancel };
};
