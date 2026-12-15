import { useEffect } from 'react';
import SignVisionMark from './SignVisionMark';

/**
 * Brief branded cold-launch opening screen matching the Android opening identity.
 * Never blocks on backend readiness and respects prefers-reduced-motion.
 */
export default function OpeningSplash({ onFinish }) {
  useEffect(() => {
    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const ms = reduced ? 320 : 1050;
    const timer = window.setTimeout(() => {
      onFinish?.();
    }, ms);
    return () => window.clearTimeout(timer);
  }, [onFinish]);

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 9999,
        background: 'var(--bg-ink)',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '24px'
      }}
    >
      <SignVisionMark size={136} animated />
      <div className="sv-anim-word" style={{ marginTop: '14px', textAlign: 'center' }}>
        <div style={{ fontSize: '28px', fontWeight: 800, letterSpacing: '-0.02em', color: 'var(--text-primary)' }}>
          SignVision <span style={{ color: 'var(--mint-primary)' }}>AI</span>
        </div>
        <div style={{ marginTop: '6px', fontSize: '13px', color: 'var(--text-muted)' }}>
          ISL &amp; ASL Real-Time Translation
        </div>
      </div>
    </div>
  );
}
