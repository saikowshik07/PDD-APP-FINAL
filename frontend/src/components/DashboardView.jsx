import { useEffect, useState } from 'react';
import { makeAPIRequest } from '../utils/api';
import SignVisionMark from './SignVisionMark';
import HomeView from './dashboard/views/HomeView';
import SignToTextView from './dashboard/views/SignToTextView';
import TextToSignView from './dashboard/views/TextToSignView';
import SOSView from './dashboard/views/SOSView';
import SettingsView from './dashboard/views/SettingsView';

const NAV_ITEMS = [
  { id: 'home', label: 'Home', shortLabel: 'Home' },
  { id: 'sign-to-text', label: 'Sign to Text', shortLabel: 'Sign-Text' },
  { id: 'text-to-sign', label: 'Text to Sign', shortLabel: 'Text-Sign' },
  { id: 'sos', label: 'Emergency SOS', shortLabel: 'SOS', isSos: true },
  { id: 'settings', label: 'Profile & Settings', shortLabel: 'Settings' }
];

function NavIcon({ id, active }) {
  const stroke = active ? (id === 'sos' ? '#FF5A67' : '#59F2BF') : '#94A3B8';
  if (id === 'home') {
    return (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke={stroke} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M3 10.5 12 3l9 7.5" />
        <path d="M5 9.5V20a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V9.5" />
      </svg>
    );
  }
  if (id === 'sign-to-text') {
    return (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke={stroke} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M14 7H5a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h9a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2Z" />
        <path d="m16 10 5-3v10l-5-3" />
      </svg>
    );
  }
  if (id === 'text-to-sign') {
    return (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke={stroke} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M18 11V6a2 2 0 0 0-4 0v4" />
        <path d="M14 10V4a2 2 0 0 0-4 0v6" />
        <path d="M10 10.5V5a2 2 0 0 0-4 0v8" />
        <path d="M6 13v-1a2 2 0 0 0-4 0v3a7 7 0 0 0 14 0v-4a2 2 0 0 0-4 0" />
      </svg>
    );
  }
  if (id === 'sos') {
    return (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke={stroke} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z" />
        <path d="M12 9v4" />
        <path d="M12 17h.01" />
      </svg>
    );
  }
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke={stroke} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="8" r="4" />
      <path d="M4 20a8 8 0 0 1 16 0" />
    </svg>
  );
}

export default function DashboardView({
  user,
  onUserUpdated,
  onLogout,
  activeTab,
  onSelectTab
}) {
  const [backendHistory, setBackendHistory] = useState([]);
  const [contacts, setContacts] = useState([]);
  const [fallbackContact, setFallbackContact] = useState(() => {
    try {
      const saved = localStorage.getItem('sv_emergency_contact');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });
  const [includeLocationOptIn, setIncludeLocationOptIn] = useState(() => localStorage.getItem('sv_sos_gps') === '1');

  const [largeText, setLargeText] = useState(Boolean(user?.accessibility_settings?.large_text));
  const [highContrast, setHighContrast] = useState(Boolean(user?.accessibility_settings?.high_contrast));
  const [voiceAssistant, setVoiceAssistant] = useState(Boolean(user?.accessibility_settings?.voice_assistant));

  useEffect(() => {
    document.body.classList.toggle('accessibility-large-text', largeText);
    document.body.classList.toggle('accessibility-high-contrast', highContrast);
    return () => {
      document.body.classList.remove('accessibility-large-text', 'accessibility-high-contrast');
    };
  }, [largeText, highContrast]);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const hist = await makeAPIRequest('/api/translations/history', 'GET');
        if (active && Array.isArray(hist)) setBackendHistory(hist);
      } catch {
        // Empty history until user signs or queries API
      }

      try {
        const list = await makeAPIRequest('/api/contacts', 'GET');
        if (active && Array.isArray(list)) setContacts(list);
      } catch {
        // Fallback local contact still available
      }
    })();
    return () => {
      active = false;
    };
  }, [user?.id]);

  const handleToggleLocationOptIn = (checked) => {
    setIncludeLocationOptIn(checked);
    try {
      localStorage.setItem('sv_sos_gps', checked ? '1' : '0');
    } catch {
      // Ignore
    }
  };

  const handleSaveFallbackContact = async ({ name, phone }) => {
    const next = { name, phone };
    setFallbackContact(next);
    try {
      localStorage.setItem('sv_emergency_contact', JSON.stringify(next));
    } catch {
      // Ignore
    }
    try {
      const res = await makeAPIRequest('/api/contacts', 'POST', {
        name,
        phone,
        category: 'Family',
        priority: true
      });
      const added = res.data || { id: Date.now(), name, phone, category: 'Family', priority: true };
      setContacts((prev) => [added, ...prev]);
    } catch {
      // Retained locally
    }
  };

  const handleHistoryAdded = (record) => {
    setBackendHistory((prev) => [record, ...prev]);
  };

  return (
    <div className="sv-shell">
      {/* Desktop Sidebar */}
      <aside className="sv-sidebar" aria-label="Primary Navigation">
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', padding: '4px 6px' }}>
            <SignVisionMark size={34} />
            <span style={{ fontSize: '1.08rem', fontWeight: 800, color: 'var(--text-primary)' }}>
              SignVision <span style={{ color: 'var(--mint-primary)' }}>AI</span>
            </span>
          </div>

          <nav className="sv-nav-list">
            {NAV_ITEMS.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectTab(item.id)}
                  className={`sv-nav-btn ${active ? 'is-active' : ''} ${item.isSos ? 'is-sos' : ''}`}
                  aria-current={active ? 'page' : undefined}
                >
                  <NavIcon id={item.id} active={active} />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div style={{ borderTop: '1px solid var(--divider-slate)', paddingTop: '14px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
          <div style={{ padding: '0 6px', fontSize: '0.82rem', color: 'var(--text-muted)' }}>
            Signed in as <strong style={{ color: 'var(--text-primary)' }}>{user?.name}</strong>
          </div>
          <button type="button" className="sv-btn-danger-outline" onClick={onLogout} style={{ width: '100%' }}>
            Logout
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="sv-main">
        {/* Phone Top Bar */}
        <header className="sv-mobile-topbar">
          <div style={{ display: 'flex', alignItems: 'center', gap: '9px' }}>
            <SignVisionMark size={28} />
            <span style={{ fontSize: '1.02rem', fontWeight: 800 }}>
              SignVision <span style={{ color: 'var(--mint-primary)' }}>AI</span>
            </span>
          </div>
          <button
            type="button"
            className="sv-btn-danger-outline"
            style={{ minHeight: '34px', padding: '4px 12px', fontSize: '0.8rem' }}
            onClick={onLogout}
          >
            Logout
          </button>
        </header>

        <main className="sv-content">
          {activeTab === 'home' && (
            <HomeView
              user={user}
              backendHistory={backendHistory}
              onSelectTab={onSelectTab}
            />
          )}

          {activeTab === 'sign-to-text' && (
            <SignToTextView
              onHistoryAdded={handleHistoryAdded}
              voiceAssistantDefault={voiceAssistant}
            />
          )}

          {activeTab === 'text-to-sign' && (
            <TextToSignView onHistoryAdded={handleHistoryAdded} />
          )}

          {activeTab === 'sos' && (
            <SOSView
              contacts={contacts}
              onContactsChanged={setContacts}
              fallbackContact={fallbackContact}
              includeLocationOptIn={includeLocationOptIn}
              onToggleLocationOptIn={handleToggleLocationOptIn}
              onOpenSettings={() => onSelectTab('settings')}
            />
          )}

          {activeTab === 'settings' && (
            <SettingsView
              user={user}
              onUserUpdated={onUserUpdated}
              fallbackContact={fallbackContact}
              onSaveFallbackContact={handleSaveFallbackContact}
              includeLocationOptIn={includeLocationOptIn}
              onToggleLocationOptIn={handleToggleLocationOptIn}
              largeText={largeText}
              setLargeText={setLargeText}
              highContrast={highContrast}
              setHighContrast={setHighContrast}
              voiceAssistant={voiceAssistant}
              setVoiceAssistant={setVoiceAssistant}
            />
          )}
        </main>

        {/* Phone Bottom Navigation */}
        <nav className="sv-mobile-bottomnav" aria-label="Mobile Navigation">
          {NAV_ITEMS.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '2px',
                  background: 'transparent',
                  border: 'none',
                  padding: '4px 2px',
                  color: active ? (item.isSos ? '#FF5A67' : '#59F2BF') : '#94A3B8',
                  fontSize: '0.7rem',
                  fontWeight: active ? 700 : 500,
                  cursor: 'pointer'
                }}
              >
                <NavIcon id={item.id} active={active} />
                <span>{item.shortLabel}</span>
              </button>
            );
          })}
        </nav>
      </div>
    </div>
  );
}
