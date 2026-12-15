import { useEffect, useRef, useState } from 'react';
import { API_URL, currentTimestamp, fetchSignSequence, makeAPIRequest } from '../../../utils/api';
import Avatar2D from '../../Avatar2D';

const ISL_LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
const ASL_LETTERS = 'ABCDEFGHIKLMNOPQRSTUVWXY'.split('');

function buildLocalFallbackSequence(language, rawText) {
  const cleanLang = String(language).toUpperCase() === 'ASL' ? 'ASL' : 'ISL';
  const supported = new Set(cleanLang === 'ASL' ? ASL_LETTERS : ISL_LETTERS);
  const missingWords = [];
  const unsupported = [];
  const steps = [];

  for (const word of rawText.trim().split(/\s+/).filter(Boolean)) {
    const lettersOnly = word.toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (lettersOnly.length > 1 && !missingWords.includes(word)) {
      missingWords.push(word);
    }
    for (const ch of word.toUpperCase()) {
      if (supported.has(ch)) {
        steps.push({
          label: ch,
          kind: 'fingerspell_reference',
          language: cleanLang,
          media_url: `/sign-media/${cleanLang.toLowerCase()}/${ch}.jpg`,
          verified_motion: false
        });
      } else if (/[A-Z0-9]/.test(ch) && !unsupported.includes(ch)) {
        unsupported.push(ch);
      }
    }
  }

  return {
    language: cleanLang,
    input: rawText.trim(),
    mode: steps.length > 0 ? 'fingerspelling_reference' : 'unsupported',
    verified_word_animations: [],
    missing_word_animations: missingWords,
    unsupported_characters: unsupported,
    supported_letters: Array.from(supported),
    steps
  };
}

export default function TextToSignView({ onHistoryAdded }) {
  const [selectedLanguage, setSelectedLanguage] = useState('ISL');
  const [inputText, setInputText] = useState('');
  const [activeSequence, setActiveSequence] = useState(null);
  const [stepIndex, setStepIndex] = useState(-1);
  const [isPlaying, setIsPlaying] = useState(false);
  const [statusNotice, setStatusNotice] = useState('Choose ISL or ASL, type a phrase such as "Hello" or "Thank you", then tap Translate.');

  const timerRef = useRef(null);
  const playIdRef = useRef(0);

  const stopPlayback = (clearPlan = true) => {
    playIdRef.current += 1;
    if (timerRef.current) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    setIsPlaying(false);
    setStepIndex(-1);
    if (clearPlan) {
      setActiveSequence(null);
    }
  };

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, []);

  const runSequenceTimeline = (plan) => {
    stopPlayback(false);
    setActiveSequence(plan);

    if (!plan.steps || plan.steps.length === 0) {
      const skipped = plan.unsupported_characters?.length
        ? plan.unsupported_characters.join(', ')
        : plan.input;
      setStatusNotice(`Cannot play in ${plan.language}: unsupported (${skipped}).`);
      return;
    }

    const runId = ++playIdRef.current;
    setIsPlaying(true);

    if (plan.missing_word_animations?.length > 0) {
      setStatusNotice(
        `Word-level motion missing for ${plan.language} (${plan.missing_word_animations.join(', ')}); playing Fingerspelling with verified Sign references.`
      );
    } else {
      setStatusNotice(`Playing ${plan.language} Fingerspelling with verified Sign references.`);
    }

    const advance = (idx) => {
      if (playIdRef.current !== runId) return;
      if (idx >= plan.steps.length) {
        setIsPlaying(false);
        return;
      }
      setStepIndex(idx);
      timerRef.current = window.setTimeout(() => {
        advance(idx + 1);
      }, 950);
    };

    advance(0);
  };

  const handleTranslate = async (overrideText = null) => {
    const raw = (overrideText !== null ? overrideText : inputText).trim();
    if (!raw) {
      stopPlayback(true);
      setStatusNotice('Enter text first (for example: Hello or Thank you).');
      return;
    }
    if (overrideText !== null) {
      setInputText(raw);
    }

    let plan;
    try {
      plan = await fetchSignSequence(selectedLanguage, raw);
    } catch {
      plan = buildLocalFallbackSequence(selectedLanguage, raw);
    }

    runSequenceTimeline(plan);

    if (plan.steps?.length > 0) {
      try {
        const saved = await makeAPIRequest('/api/translations', 'POST', {
          source_type: 'text_to_sign',
          source_content: `${plan.language}: ${raw}`,
          translated_content: `Fingerspelling: ${plan.steps.map((s) => s.label).join(' ')}`,
          confidence: 100
        });
        onHistoryAdded?.(saved.data || {
          id: currentTimestamp(),
          source_content: `${plan.language}: ${raw}`,
          translated_content: `Fingerspelling: ${plan.steps.map((s) => s.label).join(' ')}`,
          confidence: 100
        });
      } catch {
        // Keep playback smooth even if logging fails
      }
    }
  };

  const handleLanguageSwitch = (nextLang) => {
    if (nextLang === selectedLanguage) return;
    setSelectedLanguage(nextLang);
    stopPlayback(true);
    setStatusNotice(`Switched to ${nextLang}. Tap Translate to play verified ${nextLang} Fingerspelling references.`);
  };

  const currentStep = activeSequence?.steps?.[stepIndex] || null;
  const activeLang = activeSequence?.language || selectedLanguage;
  const stageBadge = currentStep
    ? currentStep.verified_motion
      ? `${activeLang} • Verified Motion`
      : `${activeLang} • Fingerspelling`
    : `${activeLang} Stage`;

  return (
    <section aria-label="Text to Sign Translator" style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      <div>
        <h1 style={{ margin: 0, fontSize: '1.4rem', fontWeight: 800, color: 'var(--text-primary)' }}>
          Text to Sign
        </h1>
        <p style={{ margin: '4px 0 0', fontSize: '0.88rem', color: 'var(--text-muted)' }}>
          Stylized human presenter synchronized with verified {selectedLanguage} Sign references.
        </p>
      </div>

      {/* Language Toggle */}
      <div className="sv-segmented" role="tablist" aria-label="Text to Sign Language">
        {['ISL', 'ASL'].map((lang) => (
          <button
            key={lang}
            type="button"
            role="tab"
            aria-selected={selectedLanguage === lang}
            className={`sv-segmented-btn ${selectedLanguage === lang ? 'is-active' : ''}`}
            onClick={() => handleLanguageSwitch(lang)}
          >
            {lang}
          </button>
        ))}
      </div>

      {/* Phrase Input */}
      <form
        className="sv-card"
        onSubmit={(e) => {
          e.preventDefault();
          handleTranslate();
        }}
        style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}
      >
        <label className="sv-section-label" htmlFor="tts-phrase-input">
          Phrase to Translate
        </label>
        <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
          <input
            id="tts-phrase-input"
            type="text"
            className="sv-input sv-input-ink"
            style={{ flex: '1 1 240px' }}
            value={inputText}
            onChange={(e) => {
              setInputText(e.target.value);
              if (isPlaying || activeSequence) stopPlayback(true);
            }}
            placeholder="Enter text (e.g. Hello, Thank you)..."
          />
          <button type="submit" className="sv-btn-primary" style={{ minWidth: '132px' }}>
            Translate
          </button>
        </div>

        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
          <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>Quick phrases:</span>
          {['Hello', 'Thank you', 'Help'].map((phrase) => (
            <button
              key={phrase}
              type="button"
              className="sv-btn-secondary"
              style={{ minHeight: '34px', padding: '5px 12px', fontSize: '0.82rem' }}
              onClick={() => handleTranslate(phrase)}
            >
              {phrase}
            </button>
          ))}
        </div>
      </form>

      {/* Avatar + Reference Synchronized Stage */}
      <div
        className="sv-card"
        style={{
          borderColor: isPlaying ? 'var(--mint-primary)' : 'var(--border-slate)',
          display: 'flex',
          flexDirection: 'column',
          gap: '14px'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px', flexWrap: 'wrap' }}>
          <span
            style={{
              padding: '5px 11px',
              borderRadius: '8px',
              background: currentStep ? 'var(--mint-tint)' : 'var(--bg-ink)',
              color: currentStep ? 'var(--mint-primary)' : 'var(--text-secondary)',
              fontSize: '0.78rem',
              fontWeight: 700
            }}
          >
            {stageBadge}
          </span>

          {activeSequence?.steps?.length > 0 && (
            <span style={{ fontSize: '0.84rem', fontWeight: 700, color: 'var(--text-secondary)' }}>
              Step {Math.max(1, stepIndex + 1)} / {activeSequence.steps.length}
            </span>
          )}
        </div>

        <div className="sv-grid-tts-stage">
          {/* Left: Stylized Human Presenter */}
          <div
            style={{
              background: 'var(--bg-ink)',
              border: '1px solid var(--border-slate)',
              borderRadius: '12px',
              padding: '10px',
              minHeight: '280px',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'space-between'
            }}
          >
            <Avatar2D language={activeLang} token={currentStep?.label || null} />
            <div
              style={{
                padding: '3px 10px',
                borderRadius: '6px',
                background: 'var(--surface-slate)',
                fontSize: '0.76rem',
                fontWeight: 700,
                color: currentStep ? 'var(--mint-primary)' : 'var(--text-secondary)'
              }}
            >
              {currentStep ? `${activeLang} Human Presenter • '${currentStep.label}'` : `${activeLang} Human Presenter`}
            </div>
          </div>

          {/* Right: Verified Sign Reference Card */}
          <div
            style={{
              background: 'var(--bg-ink)',
              border: '1px solid var(--border-slate)',
              borderRadius: '12px',
              padding: '10px',
              minHeight: '280px',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              position: 'relative'
            }}
          >
            {currentStep ? (
              <>
                <span
                  style={{
                    position: 'absolute',
                    top: '8px',
                    left: '8px',
                    padding: '4px 9px',
                    borderRadius: '6px',
                    background: 'rgba(11, 16, 32, 0.88)',
                    border: '1px solid var(--border-slate)',
                    fontSize: '0.74rem',
                    fontWeight: 700,
                    color: 'var(--text-primary)'
                  }}
                >
                  Sign reference: {currentStep.language} &apos;{currentStep.label}&apos;
                </span>
                <img
                  src={`${API_URL}${currentStep.media_url}`}
                  alt={`${currentStep.language} sign reference for ${currentStep.label}`}
                  style={{ maxWidth: '100%', maxHeight: '235px', objectFit: 'contain', borderRadius: '8px' }}
                />
              </>
            ) : (
              <p style={{ margin: 0, textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.88rem', padding: '16px' }}>
                Enter text and tap Translate to view verified {selectedLanguage} Sign references beside the presenter.
              </p>
            )}
          </div>
        </div>

        {/* Synchronized Sequence Pills */}
        {activeSequence?.steps?.length > 0 && (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center', justifyContent: 'space-between' }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }} aria-label="Fingerspelling timeline">
              {activeSequence.steps.map((step, idx) => {
                const isActive = idx === stepIndex;
                return (
                  <button
                    key={`${step.label}-${idx}`}
                    type="button"
                    onClick={() => {
                      stopPlayback(false);
                      setStepIndex(idx);
                    }}
                    style={{
                      minWidth: '34px',
                      height: '34px',
                      padding: '0 8px',
                      borderRadius: '8px',
                      border: `1px solid ${isActive ? 'var(--mint-primary)' : 'var(--border-slate)'}`,
                      background: isActive ? 'var(--mint-primary)' : 'var(--surface-elevated)',
                      color: isActive ? 'var(--on-mint-ink)' : 'var(--text-secondary)',
                      fontWeight: 800,
                      fontSize: '0.85rem',
                      cursor: 'pointer'
                    }}
                  >
                    {step.label}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              className="sv-btn-secondary"
              onClick={() => runSequenceTimeline(activeSequence)}
            >
              Replay {activeLang} Sequence
            </button>
          </div>
        )}

        <p style={{ margin: 0, fontSize: '0.84rem', color: 'var(--text-secondary)' }}>{statusNotice}</p>

        {activeSequence?.unsupported_characters?.length > 0 && (
          <div className="sv-alert-error" role="status">
            Unsupported in {activeSequence.language} (skipped): {activeSequence.unsupported_characters.join(', ')}
          </div>
        )}
      </div>
    </section>
  );
}
