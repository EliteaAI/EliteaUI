import { memo } from 'react';

import { McpAuthModal } from '@/[fsd]/features/mcp';

import { useAppSignInBridge } from '../lib/hooks/useAppSignInBridge.hooks';

// A component, not a hook in the page, so that a view with no app frame listens to no messages
const AppSignInBridge = memo(props => {
  const { iframeRef } = props;
  const signInModalProps = useAppSignInBridge(iframeRef);

  return <McpAuthModal {...signInModalProps} />;
});

AppSignInBridge.displayName = 'AppSignInBridge';

export default AppSignInBridge;
