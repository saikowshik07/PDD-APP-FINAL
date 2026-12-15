const ROLE_LABELS = {
  public_user: 'General Public',
  deaf_user: 'Deaf / Hard of Hearing',
  student: 'Student / Learner',
  teacher: 'Instructor / Teacher'
};

export default function HomeView({ user, backendHistory, onSelectTab }) {
  const initial = (user?.name || 'U').trim().charAt(0).toUpperCase();
  const roleLabel = ROLE_LABELS[user?.user_type] || 'SignVision Member';

  return (
    <section aria-label="Home Dashboard" style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      {/* Welcome Header */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
        <div
          aria-hidden="true"
          style={{
            width: '48px',
            height: '48px',
            borderRadius: '999px',
            background: 'var(--mint-primary)',
            color: 'var(--on-mint-ink)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: '1.25rem',
            fontWeight: 800,
            flexShrink: 0
          }}
        >
          {initial}
        </div>
        <div>
          <h1 style={{ margin: 0, fontSize: '1.45rem', fontWeight: 800, color: 'var(--text-primary)' }}>
            Hello, {user?.name || 'User'}
          </h1>
          <p style={{ margin: '2px 0 0', fontSize: '0.86rem', color: 'var(--text-muted)' }}>{roleLabel}</p>
        </div>
      </div>

      {/* Prominent Translation Actions */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
        <p className="sv-section-label">Translate Signs</p>
        <div className="sv-grid-2-hero">
          <button
            type="button"
            onClick={() => onSelectTab('sign-to-text')}
            className="sv-card"
            style={{
              textAlign: 'left',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '16px',
              width: '100%'
            }}
          >
            <span
              aria-hidden="true"
              style={{
                width: '54px',
                height: '54px',
                borderRadius: '14px',
                background: 'var(--mint-tint)',
                border: '1px solid rgba(89, 242, 191, 0.35)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0
              }}
            >
              <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#59F2BF" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
                <path d="M14 7H5a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h9a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2Z" />
                <path d="m16 10 5-3v10l-5-3" />
              </svg>
            </span>
            <span style={{ flex: 1 }}>
              <span style={{ display: 'block', fontSize: '1.08rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                Sign to Text
              </span>
              <span style={{ display: 'block', marginTop: '3px', fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
                Live ISL &amp; ASL webcam or image upload recognition
              </span>
              <span style={{ display: 'inline-block', marginTop: '8px', fontSize: '0.84rem', fontWeight: 700, color: 'var(--mint-primary)' }}>
                Open Camera &rarr;
              </span>
            </span>
          </button>

          <button
            type="button"
            onClick={() => onSelectTab('text-to-sign')}
            className="sv-card"
            style={{
              textAlign: 'left',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '16px',
              width: '100%'
            }}
          >
            <span
              aria-hidden="true"
              style={{
                width: '54px',
                height: '54px',
                borderRadius: '14px',
                background: 'var(--surface-elevated)',
                border: '1px solid rgba(125, 211, 252, 0.35)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0
              }}
            >
              <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#7DD3FC" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
                <path d="M18 11V6a2 2 0 0 0-4 0v4" />
                <path d="M14 10V4a2 2 0 0 0-4 0v6" />
                <path d="M10 10.5V5a2 2 0 0 0-4 0v8" />
                <path d="M6 13v-1a2 2 0 0 0-4 0v3a7 7 0 0 0 14 0v-4a2 2 0 0 0-4 0" />
              </svg>
            </span>
            <span style={{ flex: 1 }}>
              <span style={{ display: 'block', fontSize: '1.08rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                Text to Sign
              </span>
              <span style={{ display: 'block', marginTop: '3px', fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
                Human signing presenter paired with verified Sign references
              </span>
              <span style={{ display: 'inline-block', marginTop: '8px', fontSize: '0.84rem', fontWeight: 700, color: 'var(--secondary-blue)' }}>
                Open Translator &rarr;
              </span>
            </span>
          </button>
        </div>
      </div>

      {/* Emergency SOS Entry */}
      <button
        type="button"
        onClick={() => onSelectTab('sos')}
        className="sv-card-sos"
        style={{
          textAlign: 'left',
          cursor: 'pointer',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '14px',
          width: '100%'
        }}
      >
        <span style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
          <span
            aria-hidden="true"
            style={{
              width: '44px',
              height: '44px',
              borderRadius: '12px',
              background: 'rgba(255, 90, 103, 0.2)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: 'var(--coral-red)',
              fontWeight: 900,
              flexShrink: 0
            }}
          >
            !
          </span>
          <span>
            <span style={{ display: 'block', fontSize: '1rem', fontWeight: 700, color: 'var(--text-primary)' }}>
              Emergency SOS
            </span>
            <span style={{ display: 'block', fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
              Open prefilled emergency draft in WhatsApp
            </span>
          </span>
        </span>
        <span style={{ color: 'var(--coral-red)', fontWeight: 800, fontSize: '1.05rem' }}>&rarr;</span>
      </button>

      {/* Recent Translations */}
      <div className="sv-card">
        <p className="sv-section-label" style={{ marginBottom: '12px' }}>Recent Translations</p>
        {!backendHistory || backendHistory.length === 0 ? (
          <p style={{ margin: 0, fontSize: '0.88rem', color: 'var(--text-muted)' }}>
            No translations recorded yet. Try Sign to Text or Text to Sign above.
          </p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {backendHistory.slice(0, 6).map((item, idx) => (
              <div
                key={item.id || idx}
                className="sv-card-elevated"
                style={{
                  padding: '10px 14px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '12px',
                  flexWrap: 'wrap'
                }}
              >
                <div>
                  <strong style={{ color: 'var(--text-primary)', fontSize: '0.95rem' }}>
                    {item.translated_content || item.translation}
                  </strong>
                  <span style={{ marginLeft: '10px', fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                    {item.source_content || item.source || item.mode}
                  </span>
                </div>
                <div style={{ fontSize: '0.78rem', color: 'var(--mint-primary)', fontWeight: 700 }}>
                  {item.confidence !== undefined && item.confidence !== null
                    ? `${String(item.confidence).replace('%', '')}%`
                    : ''}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
