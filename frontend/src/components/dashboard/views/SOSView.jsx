import { useState } from 'react';
import { makeAPIRequest } from '../../../utils/api';
import {
  buildSosMessage,
  normalizeE164Phone,
  selectPrimaryEmergencyContact
} from '../../../utils/sos';

export default function SOSView({
  contacts,
  onContactsChanged,
  fallbackContact,
  includeLocationOptIn,
  onToggleLocationOptIn,
  onOpenSettings
}) {
  const [isTestMode, setIsTestMode] = useState(true);
  const [preparing, setPreparing] = useState(false);
  const [sosStatus, setSosStatus] = useState('Tap Open WhatsApp SOS to prepare your emergency draft.');
  const [lastDraft, setLastDraft] = useState(null);
  const [copyNotice, setCopyNotice] = useState('');

  const [newName, setNewName] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newCategory, setNewCategory] = useState('Family');
  const [newPriority, setNewPriority] = useState(true);
  const [formError, setFormError] = useState('');

  const activeContact = selectPrimaryEmergencyContact(contacts, fallbackContact);

  const getOptionalCoords = () =>
    new Promise((resolve) => {
      if (!includeLocationOptIn || typeof navigator === 'undefined' || !navigator.geolocation) {
        resolve(null);
        return;
      }
      navigator.geolocation.getCurrentPosition(
        (pos) => resolve({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
        () => resolve(null),
        { enableHighAccuracy: true, timeout: 4000, maximumAge: 30000 }
      );
    });

  const handleTriggerWhatsApp = async () => {
    if (!activeContact) {
      setSosStatus('Add a valid country-coded phone number (+91...) before opening WhatsApp.');
      return;
    }
    setPreparing(true);
    setCopyNotice('');

    const coords = await getOptionalCoords();
    const message = buildSosMessage({
      isTestMode,
      includeLocation: includeLocationOptIn,
      coords
    });
    const whatsappDigits = activeContact.phone.replace(/[^\d]/g, '');
    const waUrl = `https://api.whatsapp.com/send?phone=${whatsappDigits}&text=${encodeURIComponent(message)}`;

    setLastDraft({
      name: activeContact.name,
      phone: activeContact.phone,
      message,
      waUrl
    });

    try {
      await makeAPIRequest('/api/emergency/sos', 'POST', {
        phrase_used: message,
        location: coords || null
      });
    } catch {
      // Non-blocking audit log so local WhatsApp draft always opens
    }

    const openedWin = window.open(waUrl, '_blank', 'noopener,noreferrer');
    setSosStatus(
      openedWin
        ? `WhatsApp opened for ${activeContact.name} (${activeContact.phone}). Tap Send inside WhatsApp to share your SOS.`
        : `Draft ready for ${activeContact.name} (${activeContact.phone}). Click "Launch WhatsApp Link" or copy the draft below.`
    );
    setPreparing(false);
  };

  const handleCopyDraft = async () => {
    const text = lastDraft?.message || buildSosMessage({ isTestMode, includeLocation: false, coords: null });
    try {
      await navigator.clipboard.writeText(text);
      setCopyNotice('SOS draft copied to clipboard.');
    } catch {
      setCopyNotice('Copy unavailable in this browser context.');
    }
  };

  const handleAddContact = async (e) => {
    e.preventDefault();
    setFormError('');
    const cleanName = newName.trim();
    const normalized = normalizeE164Phone(newPhone);
    if (!cleanName || !normalized) {
      setFormError('Enter contact name and phone number with country code (e.g. +919876543210).');
      return;
    }

    try {
      const res = await makeAPIRequest('/api/contacts', 'POST', {
        name: cleanName,
        phone: normalized,
        category: newCategory,
        priority: newPriority
      });
      const added = res.data || { id: Date.now(), name: cleanName, phone: normalized, category: newCategory, priority: newPriority };
      onContactsChanged([added, ...contacts]);
    } catch {
      const localAdded = { id: Date.now(), name: cleanName, phone: normalized, category: newCategory, priority: newPriority };
      onContactsChanged([localAdded, ...contacts]);
    }

    setNewName('');
    setNewPhone('');
  };

  const handleDeleteContact = async (contact) => {
    const next = contacts.filter((c) => c.id !== contact.id);
    onContactsChanged(next);
    if (contact.id && typeof contact.id === 'string') {
      try {
        await makeAPIRequest(`/api/contacts/${contact.id}`, 'DELETE');
      } catch {
        // Ignore offline delete failure
      }
    }
  };

  return (
    <section aria-label="WhatsApp Emergency SOS" style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
      <div>
        <h1 style={{ margin: 0, fontSize: '1.4rem', fontWeight: 800, color: 'var(--text-primary)' }}>
          Emergency SOS
        </h1>
        <p style={{ margin: '4px 0 0', fontSize: '0.88rem', color: 'var(--text-muted)' }}>
          Prepare a prefilled WhatsApp message for your saved emergency contact. You confirm Send inside WhatsApp.
        </p>
      </div>

      {/* Main Coral SOS Panel */}
      <div className="sv-card-sos" style={{ display: 'flex', flexDirection: 'column', gap: '16px', alignItems: 'center', textAlign: 'center' }}>
        <p className="sv-section-label" style={{ color: 'var(--coral-red)' }}>WhatsApp Emergency SOS</p>

        <div style={{ fontSize: '0.96rem', fontWeight: 700, color: activeContact ? 'var(--text-primary)' : 'var(--amber-notice)' }}>
          {activeContact
            ? `Recipient: ${activeContact.name} (${activeContact.phone})`
            : 'No valid emergency contact with country code configured.'}
        </div>

        <button
          type="button"
          className="sv-btn-danger"
          disabled={preparing}
          onClick={handleTriggerWhatsApp}
          style={{ minWidth: '220px', minHeight: '52px', borderRadius: '999px', fontSize: '1rem' }}
        >
          {preparing ? 'Preparing Draft...' : 'OPEN WHATSAPP SOS'}
        </button>

        <p style={{ margin: 0, fontSize: '0.86rem', color: 'var(--text-secondary)', maxWidth: '520px' }}>{sosStatus}</p>

        <div style={{ width: '100%', maxWidth: '460px', display: 'flex', flexDirection: 'column', gap: '8px', textAlign: 'left' }}>
          <label style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.86rem', color: 'var(--text-secondary)', cursor: 'pointer' }}>
            <span>TEST mode prefix ([TEST])</span>
            <input
              type="checkbox"
              checked={isTestMode}
              onChange={(e) => setIsTestMode(e.target.checked)}
              style={{ width: '18px', height: '18px', accentColor: '#59F2BF' }}
            />
          </label>
          <label style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.86rem', color: 'var(--text-secondary)', cursor: 'pointer' }}>
            <span>Include GPS location link (opt-in)</span>
            <input
              type="checkbox"
              checked={includeLocationOptIn}
              onChange={(e) => onToggleLocationOptIn(e.target.checked)}
              style={{ width: '18px', height: '18px', accentColor: '#59F2BF' }}
            />
          </label>
        </div>

        {!activeContact && (
          <button type="button" className="sv-btn-primary" onClick={onOpenSettings}>
            Set Emergency Contact in Settings
          </button>
        )}

        {lastDraft && (
          <div
            style={{
              width: '100%',
              textAlign: 'left',
              background: 'var(--bg-ink)',
              border: '1px solid var(--border-slate)',
              borderRadius: '12px',
              padding: '12px 14px',
              display: 'flex',
              flexDirection: 'column',
              gap: '8px'
            }}
          >
            <div className="sv-section-label" style={{ color: 'var(--mint-primary)' }}>
              WhatsApp Draft for {lastDraft.name} ({lastDraft.phone})
            </div>
            <pre style={{ margin: 0, whiteSpace: 'pre-wrap', fontFamily: 'inherit', fontSize: '0.88rem', color: 'var(--text-primary)' }}>
              {lastDraft.message}
            </pre>
            <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
              <a
                href={lastDraft.waUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="sv-btn-primary"
                style={{ textDecoration: 'none' }}
              >
                Launch WhatsApp Link
              </a>
              <button type="button" className="sv-btn-secondary" onClick={handleCopyDraft}>
                Copy Draft Message
              </button>
            </div>
            {copyNotice && <span style={{ fontSize: '0.78rem', color: 'var(--mint-primary)' }}>{copyNotice}</span>}
          </div>
        )}
      </div>

      {/* Add & Manage Contacts */}
      <div className="sv-grid-settings">
        <form className="sv-card" onSubmit={handleAddContact} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <h2 style={{ margin: 0, fontSize: '1.02rem', fontWeight: 700, color: 'var(--text-primary)' }}>
            Add Emergency Contact
          </h2>
          <div>
            <label className="sv-label" htmlFor="sos-contact-name">Contact Name</label>
            <input
              id="sos-contact-name"
              type="text"
              className="sv-input sv-input-ink"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="e.g. Guardian / Demo Contact"
            />
          </div>
          <div>
            <label className="sv-label" htmlFor="sos-contact-phone">Phone with Country Code</label>
            <input
              id="sos-contact-phone"
              type="tel"
              className="sv-input sv-input-ink"
              value={newPhone}
              onChange={(e) => setNewPhone(e.target.value)}
              placeholder="+919876543210"
            />
          </div>
          <div style={{ display: 'flex', gap: '10px', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap' }}>
            <select
              aria-label="Contact category"
              className="sv-input sv-input-ink"
              style={{ width: 'auto', minWidth: '130px' }}
              value={newCategory}
              onChange={(e) => setNewCategory(e.target.value)}
            >
              <option value="Family">Family</option>
              <option value="Medical">Medical</option>
              <option value="Official">Official</option>
            </select>
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', fontSize: '0.84rem', color: 'var(--text-secondary)', cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={newPriority}
                onChange={(e) => setNewPriority(e.target.checked)}
                style={{ width: '16px', height: '16px', accentColor: '#59F2BF' }}
              />
              Priority SOS Contact
            </label>
          </div>
          {formError && <div className="sv-alert-error" role="alert">{formError}</div>}
          <button type="submit" className="sv-btn-primary">Save Contact</button>
        </form>

        <div className="sv-card" style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          <h2 style={{ margin: 0, fontSize: '1.02rem', fontWeight: 700, color: 'var(--text-primary)' }}>
            SOS Recipient Contacts
          </h2>
          {contacts.length === 0 ? (
            <p style={{ margin: 0, fontSize: '0.86rem', color: 'var(--text-muted)' }}>
              No saved SOS recipient contacts yet.
            </p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {contacts.map((contact) => (
                <div
                  key={contact.id || `${contact.name}-${contact.phone}`}
                  className="sv-card-elevated"
                  style={{ padding: '10px 12px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px' }}
                >
                  <div>
                    <div style={{ fontWeight: 700, fontSize: '0.92rem', color: 'var(--text-primary)' }}>
                      {contact.name}{' '}
                      {contact.priority && (
                        <span style={{ marginLeft: '6px', padding: '1px 6px', borderRadius: '4px', fontSize: '0.68rem', background: 'var(--coral-surface)', color: 'var(--coral-red)', border: '1px solid rgba(255,90,103,0.4)' }}>
                          PRIORITY
                        </span>
                      )}
                    </div>
                    <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                      {contact.category || 'Family'} &bull; {contact.phone}
                    </div>
                  </div>
                  <button
                    type="button"
                    className="sv-btn-danger-outline"
                    style={{ minHeight: '34px', padding: '4px 10px' }}
                    onClick={() => handleDeleteContact(contact)}
                  >
                    Remove
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
