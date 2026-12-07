import { useCallback, useEffect, useRef, useState } from 'react';

import { McpAuthHelpers, useConfigOAuthModal } from '@/[fsd]/features/mcp';
import { useSelectedProjectId } from '@/[fsd]/shared/lib/hooks';
import {
  useLazyGetConfigurationsByTypeQuery,
  useTestConfigurationConnectionMutation,
} from '@/api/configurations';

// The app in the iframe sends and reads these names
const SIGN_IN_REQUEST = 'elitea-app:sign-in-request';
const SIGN_IN_ACCEPTED = 'elitea-app:sign-in-accepted';
const SIGN_IN_RESULT = 'elitea-app:sign-in-result';

const CREDENTIAL_TYPE = 'sharepoint';

/**
 * Signs the user in to a credential for the app in the iframe, which cannot run the platform sign-in itself.
 * After "accepted" the app waits with no time limit, so every way a request ends must answer it.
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
    async (request, eliteaTitle) => {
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
          const signInData = await testConnection({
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
            const tokenAtOpen = McpAuthHelpers.getAccessToken(tokenKey);
            setSignIn({ request, credential: found, tokenKey, tokenAtOpen });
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
      const { type, requestId, credentialType, eliteaTitle } = event.data ?? {};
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
      startSignIn(request, eliteaTitle);
    };

    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [iframeRef, startSignIn]);

  useEffect(() => () => finish(pendingRef.current, false), [finish]);

  const { onClose: closeModal, onCancel: cancelModal, ...modalProps } = configOAuth.getModalProps();
  const shownRequest = signIn?.request;

  // The dialog reports a success after a delay, so it can call back after Cancel ended its request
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
    // The dialog can also be closed while it shows its success text, and then the new token is stored
    const token = McpAuthHelpers.getAccessToken(signIn.tokenKey);
    cancelModal();
    finish(shownRequest, Boolean(token) && token !== signIn.tokenAtOpen);
  }, [signIn, shownRequest, cancelModal, finish]);

  return { ...modalProps, onClose, onCancel };
};
