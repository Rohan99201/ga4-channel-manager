/**
 * CallbackPage — handles the OAuth redirect from the backend.
 *
 * The backend redirects to: http://localhost:3000/callback?sid=<sessionId>
 *
 * This page:
 *   1. Reads the sid from the URL
 *   2. Stores it in localStorage
 *   3. Calls /auth/me to confirm it works
 *   4. Redirects to / (Dashboard)
 *
 * Having a dedicated page means there is zero race condition — the App
 * root never renders with user=null while sid is being processed.
 */
import React, { useEffect, useState } from 'react';
import { setSessionId } from '../utils/api';
import { authApi } from '../utils/api';

export default function CallbackPage() {
  const [status, setStatus] = useState('Completing sign-in...');
  const [error, setError] = useState(null);

  useEffect(() => {
    async function handleCallback() {
      const params = new URLSearchParams(window.location.search);
      const sid = params.get('sid');
      const authError = params.get('error') || params.get('auth_error');

      if (authError) {
        setError(`Authentication failed: ${decodeURIComponent(authError)}`);
        setTimeout(() => { window.location.replace('/'); }, 3000);
        return;
      }

      if (!sid) {
        setError('No session token received. Please try again.');
        setTimeout(() => { window.location.replace('/'); }, 3000);
        return;
      }

      // Store session ID synchronously
      setSessionId(sid);
      setStatus('Verifying session...');

      try {
        const data = await authApi.getMe();
        if (data.authenticated) {
          setStatus(`Welcome, ${data.user.name || data.user.email}! Redirecting...`);
          // Small delay so user sees the welcome message
          setTimeout(() => { window.location.replace('/'); }, 500);
        } else {
          setError('Session verification failed. Please try again.');
          setTimeout(() => { window.location.replace('/'); }, 3000);
        }
      } catch (err) {
        console.error('[Callback] /auth/me failed:', err);
        setError('Could not verify session. Please try again.');
        setTimeout(() => { window.location.replace('/'); }, 3000);
      }
    }

    handleCallback();
  }, []);

  return (
    <div style={{
      minHeight: '100vh',
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      background: '#090e1a',
      color: '#e2e8f0',
      fontFamily: 'system-ui, sans-serif',
      gap: 16,
    }}>
      {/* Logo */}
      <svg viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg" width={48} height={48}>
        <rect width="40" height="40" rx="10" fill="#1a73e8"/>
        <path d="M10 28L20 12L30 28H10Z" fill="white" opacity="0.9"/>
        <circle cx="20" cy="22" r="4" fill="#fbbc04"/>
      </svg>

      {error ? (
        <>
          <p style={{ color: '#f87171', fontSize: 15, margin: 0 }}>{error}</p>
          <p style={{ color: '#64748b', fontSize: 13, margin: 0 }}>Redirecting back to login...</p>
        </>
      ) : (
        <>
          {/* Spinner */}
          <div style={{
            width: 28, height: 28, borderRadius: '50%',
            border: '3px solid rgba(255,255,255,0.1)',
            borderTopColor: '#1a73e8',
            animation: 'spin 0.8s linear infinite',
          }} />
          <p style={{ fontSize: 15, margin: 0, color: '#94a3b8' }}>{status}</p>
        </>
      )}

      <style>{`
        @keyframes spin { to { transform: rotate(360deg); } }
      `}</style>
    </div>
  );
}
