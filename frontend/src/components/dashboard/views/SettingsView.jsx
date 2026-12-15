import { useState } from 'react';
import { makeAPIRequest } from '../../../utils/api';
import { normalizeE164Phone } from '../../../utils/sos';

export default function SettingsView({
  user,
  onUserUpdated,
  fallbackContact,
  onSaveFallbackContact,
  includeLocationOptIn,
  onToggleLocationOptIn,
  largeText,
  setLargeText,
  highContrast,
  setHighContrast,
  voiceAssistant,
  setVoiceAssistant
}) {
  const [nameInput, setNameInput] = useState(user?.name || '');
  const [userTypeInput, setUserTypeInput] = useState(user?.user_type || 'public_user');
  const [profileNotice, setProfileNotice] = useState('');

  const [emergencyName, setEmergencyName] = useState(fallbackContact?.name || '');
  const [emergencyPhone, setEmergencyPhone] = useState(fallbackContact?.phone || '');
  const [emergencyError, setEmergencyError] = useState('');
  const [emergencyNotice, setEmergencyNotice] = useState('');

  const [saving, setSaving] = useState(false);

  const saveProfileAndAccessibility = async (e) => {
    e.preventDefault();
    setSaving(true);
    setProfileNotice('');
    try {
      const res = await makeAPIRequest('/api/users/settings', 'PUT', {
        name: nameInput.trim() || user?.name,
        user_type: userTypeInput,
        accessibility_settings: {
          large_text: largeText,
          high_contrast: highContrast,
          voice_assistant: voiceAssistant
        }
      });
      if (res.user) {
        onUserUpdated(res.user);
      }
      setProfileNotice('Profile and accessibility preferences saved.');
    } catch (err) {
      setProfileNotice(err.message || 'Saved locally; server sync will retry when online.');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveEmergencyContact = async (e) => {
    e.preventDefault();
    setEmergencyError('');
    setEmergencyNotice('');

    const normalized = normalizeE164Phone(emergencyPhone);
    if (!normalized) {
      setEmergencyError('Enter a valid phone number with country code (e.g. +919876543210).');
      return;
    }
    const cleanName = emergencyName.trim() || 'Emergency Contact';
    setEmergencyName(cleanName);
    setEmergencyPhone(normalized);
    await onSaveFallbackContact({ name: cleanName, phone: normalized });
    setEmergencyNotice(`Emergency contact saved: ${normalized}`);
  };

  return (
    <section aria-label="Profile and Settings" style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
      <div>
        <h1 style={{ margin: 0, fontSize: '1.4rem', fontWeight: 800, color: 'var(--text-primary)' }}>
          Profile &amp; Settings
        </h1>
        <p style={{ margin: '4px 0 0', fontSize: '0.88rem', color: 'var(--text-muted)' }}>
          Manage your SignVision account profile, emergency WhatsApp contact, and display preferences.
        </p>
      </div>

      <div className="sv-grid-settings">
        {/* Emergency SOS Contact Card */}
        <form className="sv-card" onSubmit={handleSaveEmergencyContact} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <p className="sv-section-label">Emergency SOS Contact</p>
          <p style={{ margin: 0, fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
            Saved contact for WhatsApp SOS alerts (include country code, e.g. +919876543210).
          </p>

          <div>
            <label className="sv-label" htmlFor="set-sos-name">Contact Name</label>
            <input
              id="set-sos-name"
              type="text"
              className="sv-input sv-input-ink"
              value={emergencyName}
              onChange={(e) => {
                setEmergencyName(e.target.value);
                setEmergencyError('');
              }}
              placeholder="Emergency Contact"
            />
          </div>

          <div>
            <label className="sv-label" htmlFor="set-sos-phone">Phone with Country Code</label>
            <input
              id="set-sos-phone"
              type="tel"
              className="sv-input sv-input-ink"
              value={emergencyPhone}
              onChange={(e) => {
                setEmergencyPhone(e.target.value);
                setEmergencyError('');
              }}
              placeholder="+919876543210"
            />
          </div>

          <label style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.88rem', color: 'var(--text-primary)', cursor: 'pointer' }}>
            <span>Include GPS link in SOS (opt-in)</span>
            <input
              type="checkbox"
              checked={includeLocationOptIn}
              onChange={(e) => onToggleLocationOptIn(e.target.checked)}
              style={{ width: '18px', height: '18px', accentColor: '#59F2BF' }}
            />
          </label>

          {emergencyError && <div className="sv-alert-error" role="alert">{emergencyError}</div>}
          {emergencyNotice && <p style={{ margin: 0, fontSize: '0.82rem', color: 'var(--mint-primary)' }}>{emergencyNotice}</p>}

          <button type="submit" className="sv-btn-primary">
            Save Emergency Contact
          </button>
        </form>

        {/* Profile & Accessibility Settings */}
        <form className="sv-card" onSubmit={saveProfileAndAccessibility} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <p className="sv-section-label">Account &amp; Accessibility</p>

          <div>
            <label className="sv-label" htmlFor="set-prof-name">Display Name</label>
            <input
              id="set-prof-name"
              type="text"
              className="sv-input sv-input-ink"
              value={nameInput}
              onChange={(e) => setNameInput(e.target.value)}
            />
          </div>

          <div>
            <label className="sv-label" htmlFor="set-prof-type">Account Profile Type</label>
            <select
              id="set-prof-type"
              className="sv-input sv-input-ink"
              value={userTypeInput}
              onChange={(e) => setUserTypeInput(e.target.value)}
            >
              <option value="public_user">General Public</option>
              <option value="deaf_user">Deaf / Hard of Hearing</option>
              <option value="student">Student / Learner</option>
              <option value="teacher">Instructor / Teacher</option>
            </select>
          </div>

          <hr style={{ border: 'none', borderTop: '1px solid var(--divider-slate)', margin: '2px 0' }} />

          <label style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.9rem', color: 'var(--text-primary)', cursor: 'pointer' }}>
            <span>Enlarge typography text</span>
            <input
              type="checkbox"
              checked={largeText}
              onChange={(e) => setLargeText(e.target.checked)}
              style={{ width: '18px', height: '18px', accentColor: '#59F2BF' }}
            />
          </label>

          <label style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.9rem', color: 'var(--text-primary)', cursor: 'pointer' }}>
            <span>High contrast mode</span>
            <input
              type="checkbox"
              checked={highContrast}
              onChange={(e) => setHighContrast(e.target.checked)}
              style={{ width: '18px', height: '18px', accentColor: '#59F2BF' }}
            />
          </label>

          <label style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.9rem', color: 'var(--text-primary)', cursor: 'pointer' }}>
            <span>Speak accepted predictions (TTS)</span>
            <input
              type="checkbox"
              checked={voiceAssistant}
              onChange={(e) => setVoiceAssistant(e.target.checked)}
              style={{ width: '18px', height: '18px', accentColor: '#59F2BF' }}
            />
          </label>

          {profileNotice && <p style={{ margin: 0, fontSize: '0.82rem', color: 'var(--mint-primary)' }}>{profileNotice}</p>}

          <button type="submit" className="sv-btn-primary" disabled={saving}>
            {saving ? 'Saving...' : 'Save Preferences'}
          </button>
        </form>
      </div>
    </section>
  );
}
