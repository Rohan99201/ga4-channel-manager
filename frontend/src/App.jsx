import React from 'react';
import { Toaster } from 'react-hot-toast';
import { AuthProvider, useAuth } from './context/AuthContext';
import LoginPage from './pages/LoginPage';
import Dashboard from './pages/Dashboard';
import CallbackPage from './pages/CallbackPage';
import './App.css';

function AppContent() {
  const { user, loading } = useAuth();

  // Dedicated callback route — renders before AuthContext does anything
  if (window.location.pathname === '/callback') {
    return <CallbackPage />;
  }

  if (loading) {
    return (
      <div className="app-loading">
        <div className="loading-logo">
          <svg viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg">
            <rect width="40" height="40" rx="10" fill="#1a73e8"/>
            <path d="M10 28L20 12L30 28H10Z" fill="white" opacity="0.9"/>
            <circle cx="20" cy="22" r="4" fill="#fbbc04"/>
          </svg>
        </div>
        <div className="loading-spinner" />
        <p>Loading GA4 Channel Manager...</p>
      </div>
    );
  }

  return user ? <Dashboard /> : <LoginPage />;
}

function App() {
  return (
    <AuthProvider>
      <Toaster
        position="top-right"
        toastOptions={{
          duration: 4000,
          style: {
            background: '#1e293b',
            color: '#f1f5f9',
            border: '1px solid #334155',
            borderRadius: '10px',
            fontSize: '14px',
          },
          success: { iconTheme: { primary: '#22c55e', secondary: '#1e293b' } },
          error: { iconTheme: { primary: '#ef4444', secondary: '#1e293b' } },
        }}
      />
      <AppContent />
    </AuthProvider>
  );
}

export default App;
