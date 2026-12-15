import { useEffect, useState } from 'react';
import AuthView from './components/AuthView';
import DashboardView from './components/DashboardView';
import OpeningSplash from './components/OpeningSplash';
import { getTranslation, makeAPIRequest } from './utils/api';

const VALID_TABS = new Set(['home', 'sign-to-text', 'text-to-sign', 'sos', 'settings']);

function parseTabFromHash() {
  const raw = (window.location.hash || '').replace(/^#/, '').trim().toLowerCase();
  if (raw === 'dash-sign-to-text' || raw === 'sign-to-text') return 'sign-to-text';
  if (raw === 'dash-text-to-sign' || raw === 'text-to-sign') return 'text-to-sign';
  if (raw === 'dash-sos' || raw === 'sos') return 'sos';
  if (raw === 'dash-settings' || raw === 'settings') return 'settings';
  if (raw === 'dash-learning' || raw === 'learning') return 'home';
  return VALID_TABS.has(raw) ? raw : 'home';
}

export default function App() {
  const [showOpening, setShowOpening] = useState(() => {
    try {
      return sessionStorage.getItem('sv_intro_done') !== '1';
    } catch {
      return false;
    }
  });
  const [currentUser, setCurrentUser] = useState(null);
  const [authChecking, setAuthChecking] = useState(() => Boolean(localStorage.getItem('authToken')));
  const [activeTab, setActiveTab] = useState(parseTabFromHash);
  const [currentLanguage, setCurrentLanguage] = useState(() => localStorage.getItem('userLanguage') || 'en');

  const handleLanguageChange = (lang) => {
    setCurrentLanguage(lang);
    localStorage.setItem('userLanguage', lang);
  };

  useEffect(() => {
    let active = true;
    const token = localStorage.getItem('authToken');
    if (!token) {
      return undefined;
    }
    (async () => {
      try {
        const profile = await makeAPIRequest('/api/users/profile', 'GET');
        if (active) setCurrentUser(profile);
      } catch (err) {
        if (!active) return;
        if (err.status === 401 || err.status === 403 || err.status === 404) {
          localStorage.removeItem('authToken');
          setCurrentUser(null);
        }
      } finally {
        if (active) setAuthChecking(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const onHash = () => setActiveTab(parseTabFromHash());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  const navigateTab = (tab) => {
    const safe = VALID_TABS.has(tab) ? tab : 'home';
    setActiveTab(safe);
    window.location.hash = safe;
  };

  const handleLoginSuccess = (user) => {
    setCurrentUser(user);
    setAuthChecking(false);
    navigateTab('home');
  };

  const handleLogout = () => {
    localStorage.removeItem('authToken');
    setCurrentUser(null);
    setActiveTab('home');
    window.location.hash = 'auth';
  };

  const finishOpening = () => {
    try {
      sessionStorage.setItem('sv_intro_done', '1');
    } catch {
      // Ignore storage failures in restricted browsing modes
    }
    setShowOpening(false);
  };

  return (
    <>
      {showOpening && <OpeningSplash onFinish={finishOpening} />}

      {!currentUser ? (
        authChecking ? (
          <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--bg-ink)', color: 'var(--text-secondary)' }}>
            Loading session...
          </div>
        ) : (
          <AuthView onLoginSuccess={handleLoginSuccess} />
        )
      ) : (
        <DashboardView
          user={currentUser}
          onUserUpdated={setCurrentUser}
          onLogout={handleLogout}
          activeTab={activeTab}
          onSelectTab={navigateTab}
          currentLanguage={currentLanguage}
          onChangeLanguage={handleLanguageChange}
          getTranslation={getTranslation}
        />
      )}
    </>
  );
}
