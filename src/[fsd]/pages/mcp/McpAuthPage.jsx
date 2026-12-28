import { memo, useEffect, useMemo, useRef, useState } from 'react';

import { Box, CircularProgress, Typography } from '@mui/material';

const isDev = import.meta.env.DEV;

// index.html already sent the answer to the waiting tab; this page only shows the outcome
const McpAuthPage = memo(() => {
  const styles = mcpAuthPageStyles();
  const [status, setStatus] = useState('processing');
  const [errorMessage, setErrorMessage] = useState('');

  // Use ref to prevent double-processing in React Strict Mode
  const processedRef = useRef(false);

  // Parse URL params (this is cheap and safe to do on every render)
  const authParams = useMemo(() => {
    const params = new URLSearchParams(window.location.search);
    return {
      code: params.get('code'),
      state: params.get('state'),
      error: params.get('error'),
      error_description: params.get('error_description'),
    };
  }, []);

  useEffect(() => {
    // Prevent double-processing in React Strict Mode
    if (processedRef.current) {
      return;
    }
    processedRef.current = true;
    document.getElementById('auth-callback-note')?.remove();

    const handleAuth = async () => {
      if (authParams.error) {
        setStatus('error');
        setErrorMessage(authParams.error_description || authParams.error);
        // Only auto-close in production
        if (!isDev) {
          setTimeout(() => window.close(), 2000);
        }
        return;
      }

      if (authParams.code) {
        setStatus('success');
        // Always close on success
        setTimeout(() => window.close(), 1000);
      } else {
        setStatus('error');
        setErrorMessage('Invalid authorization response');
        // Only auto-close in production
        if (!isDev) {
          // setTimeout(() => window.close(), 2000);
        }
      }
    };

    handleAuth();
  }, [authParams]);

  return (
    <Box sx={styles.container}>
      {status === 'processing' && (
        <>
          <CircularProgress size={24} />
          <Typography
            variant="bodyMedium"
            sx={styles.message}
          >
            Processing authorization...
          </Typography>
        </>
      )}
      {status === 'exchanging' && (
        <>
          <CircularProgress size={24} />
          <Typography
            variant="bodyMedium"
            sx={styles.message}
          >
            Exchanging authorization code for access token...
          </Typography>
        </>
      )}
      {status === 'success' && (
        <Typography
          variant="bodyMedium"
          sx={styles.successMessage}
        >
          ✓ Authorization successful! Closing window...
        </Typography>
      )}
      {status === 'error' && (
        <>
          <Typography
            variant="bodyMedium"
            sx={styles.errorMessage}
          >
            ✗ Authorization failed
          </Typography>
          {errorMessage && (
            <Typography
              variant="bodySmall"
              sx={styles.errorDetail}
            >
              {errorMessage}
            </Typography>
          )}
        </>
      )}
    </Box>
  );
});

McpAuthPage.displayName = 'McpAuthPage';

/** @type {MuiSx} */
const mcpAuthPageStyles = () => ({
  container: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    padding: '2rem',
    minHeight: '100vh',
    gap: '1rem',
  },
  message: {
    textAlign: 'center',
  },
  successMessage: ({ palette }) => ({
    color: palette.status.published,
    textAlign: 'center',
  }),
  errorMessage: ({ palette }) => ({
    color: palette.status.rejected,
    textAlign: 'center',
  }),
  errorDetail: ({ palette }) => ({
    color: palette.text.secondary,
    textAlign: 'center',
    marginTop: '0.5rem',
  }),
});

export default McpAuthPage;
