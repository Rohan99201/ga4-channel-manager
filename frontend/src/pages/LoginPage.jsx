import React, { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import toast from 'react-hot-toast';

export default function LoginPage() {
  const { login } = useAuth();
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const err = params.get('auth_error');
    if (err) {
      toast.error(`Authentication failed: ${decodeURIComponent(err)}`);
      window.history.replaceState({}, '', window.location.pathname);
    }
  }, []);

  const handleLogin = async () => {
    setLoading(true);
    try {
      await login();
    } catch (err) {
      toast.error('Failed to initiate login');
      setLoading(false);
    }
  };

  return (
    <div className="login-page">
      <div className="login-bg">
        <div className="login-bg-grid" />
        <div className="login-bg-glow" />
      </div>

      <div className="login-card">
        <div className="login-logo">
          <svg viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg">
            <rect width="48" height="48" rx="14" fill="url(#grad)"/>
            <path d="M12 34L24 14L36 34H12Z" fill="white" opacity="0.9"/>
            <circle cx="24" cy="28" r="5" fill="#fbbc04"/>
            <defs>
              <linearGradient id="grad" x1="0" y1="0" x2="48" y2="48" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#1a73e8"/>
                <stop offset="100%" stopColor="#4f46e5"/>
              </linearGradient>
            </defs>
          </svg>
        </div>

        <h1 className="login-title">GA4 Channel Manager</h1>
        <p className="login-subtitle">
          Manage, create, and sync custom channel groups across your<br />
          Google Analytics 4 properties — all in one place.
        </p>

        <div className="login-features">
          {[
            { icon: '⚡', text: 'Create & update channel groups via GA4 Admin API' },
            { icon: '📋', text: 'Copy channel groups across multiple properties' },
            { icon: '🔍', text: 'Smart source/medium suggestions per channel' },
            { icon: '🔒', text: 'Secure OAuth2 — your data stays with Google' },
          ].map((f, i) => (
            <div className="login-feature" key={i}>
              <span className="login-feature-icon">{f.icon}</span>
              <span>{f.text}</span>
            </div>
          ))}
        </div>

        <button className="btn-google" onClick={handleLogin} disabled={loading}>
          {loading ? (
            <span className="loading-spinner" style={{ width: 18, height: 18, borderWidth: 2 }} />
          ) : (
            <svg viewBox="0 0 24 24" width="18" height="18" xmlns="http://www.w3.org/2000/svg">
              <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/>
              <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
              <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05"/>
              <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/>
            </svg>
          )}
          {loading ? 'Redirecting...' : 'Continue with Google'}
        </button>

        <p className="login-fine-print">
          Requires access to Google Analytics. Your credentials are never stored on our servers.
        </p>
      </div>

      <style>{`
        .login-page {
          min-height: 100vh;
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 24px;
          position: relative;
          overflow: hidden;
        }

        .login-bg {
          position: fixed;
          inset: 0;
          pointer-events: none;
        }

        .login-bg-grid {
          position: absolute;
          inset: 0;
          background-image: 
            linear-gradient(rgba(59,130,246,0.05) 1px, transparent 1px),
            linear-gradient(90deg, rgba(59,130,246,0.05) 1px, transparent 1px);
          background-size: 48px 48px;
        }

        .login-bg-glow {
          position: absolute;
          top: -200px;
          left: 50%;
          transform: translateX(-50%);
          width: 800px;
          height: 600px;
          background: radial-gradient(ellipse, rgba(59,130,246,0.12) 0%, transparent 70%);
        }

        .login-card {
          position: relative;
          z-index: 1;
          background: var(--bg-surface);
          border: 1px solid var(--border-light);
          border-radius: var(--radius-xl);
          padding: 44px 48px;
          max-width: 500px;
          width: 100%;
          text-align: center;
          box-shadow: var(--shadow-lg), 0 0 80px rgba(59,130,246,0.08);
          animation: scaleIn 0.4s cubic-bezier(0.34, 1.56, 0.64, 1);
        }

        .login-logo svg {
          width: 56px;
          height: 56px;
          filter: drop-shadow(0 0 24px rgba(26,115,232,0.5));
        }

        .login-title {
          font-size: 26px;
          font-weight: 800;
          color: var(--text-primary);
          margin: 16px 0 10px;
          letter-spacing: -0.5px;
        }

        .login-subtitle {
          font-size: 14px;
          color: var(--text-secondary);
          line-height: 1.65;
          margin-bottom: 28px;
        }

        .login-features {
          display: flex;
          flex-direction: column;
          gap: 10px;
          margin-bottom: 28px;
          text-align: left;
        }

        .login-feature {
          display: flex;
          align-items: center;
          gap: 10px;
          padding: 10px 14px;
          background: var(--bg-raised);
          border: 1px solid var(--border);
          border-radius: var(--radius-md);
          font-size: 13px;
          color: var(--text-secondary);
          transition: var(--transition);
        }

        .login-feature:hover { border-color: var(--border-light); color: var(--text-primary); }

        .login-feature-icon { font-size: 16px; }

        .btn-google {
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 10px;
          width: 100%;
          padding: 13px 24px;
          background: white;
          color: #1a1a1a;
          border: 1px solid #e2e8f0;
          border-radius: var(--radius-md);
          font-family: var(--font-sans);
          font-size: 15px;
          font-weight: 600;
          cursor: pointer;
          transition: var(--transition);
          margin-bottom: 14px;
        }

        .btn-google:hover:not(:disabled) {
          background: #f8fafc;
          box-shadow: 0 4px 16px rgba(0,0,0,0.15);
          transform: translateY(-1px);
        }

        .btn-google:disabled { opacity: 0.6; cursor: not-allowed; }

        .login-fine-print {
          font-size: 11px;
          color: var(--text-muted);
          line-height: 1.5;
        }
      `}</style>
    </div>
  );
}
