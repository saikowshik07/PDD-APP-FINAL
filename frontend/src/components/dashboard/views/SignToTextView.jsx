import { useCallback, useEffect, useRef, useState } from 'react';
import { currentTimestamp, getModelsStatus, makeAPIRequest, predictSignLanguage } from '../../../utils/api';

function speakToken(text) {
  if (!text || typeof window === 'undefined' || !window.speechSynthesis) return;
  window.speechSynthesis.cancel();
  window.speechSynthesis.speak(new SpeechSynthesisUtterance(text));
}

function encodeElementToJpegBase64(sourceEl, srcWidth, srcHeight, maxDim = 320) {
  if (!sourceEl || !srcWidth || !srcHeight) return null;
  const scale = Math.min(maxDim / srcWidth, maxDim / srcHeight, 1);
  const targetW = Math.max(1, Math.round(srcWidth * scale));
  const targetH = Math.max(1, Math.round(srcHeight * scale));
  const canvas = document.createElement('canvas');
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.drawImage(sourceEl, 0, 0, targetW, targetH);
  const dataUrl = canvas.toDataURL('image/jpeg', 0.82);
  return dataUrl.split(',')[1] || null;
}

function preferRearOnPhone() {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia?.('(pointer: coarse)').matches ||
    (navigator.maxTouchPoints > 1 && window.innerWidth <= 900)
  );
}

export default function SignToTextView({ onHistoryAdded, voiceAssistantDefault = false }) {
  const [signLanguage, setSignLanguage] = useState('ISL');
  const languageEpochRef = useRef(0);
  const activeLanguageRef = useRef('ISL');
  const inFlightRef = useRef(false);

  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const fileInputRef = useRef(null);

  const [isCameraActive, setIsCameraActive] = useState(false);
  const [preferRear, setPreferRear] = useState(preferRearOnPhone);
  const [cameraCount, setCameraCount] = useState(1);
  const [cameraError, setCameraError] = useState('');
  const [uploadPreviewUrl, setUploadPreviewUrl] = useState(null);

  const [modelsInfo, setModelsInfo] = useState(null);
  const [modelsError, setModelsError] = useState('');

  const [liveResult, setLiveResult] = useState({
    label: '--',
    confidencePct: null,
    status: 'idle',
    latencyMs: null,
    algorithm: null,
    message: 'Start camera or upload a sign image.'
  });
  const [transcript, setTranscript] = useState('');
  const [streakCount, setStreakCount] = useState(0);
  const [speakOnAccept, setSpeakOnAccept] = useState(Boolean(voiceAssistantDefault));
  const [statusNotice, setStatusNotice] = useState('');

  const streakRef = useRef({ label: null, count: 0, lastAccepted: null, lastAcceptedAt: 0 });

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setIsCameraActive(false);
  };

  // Load model coverage & inspect camera count; always release camera stream on unmount
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const info = await getModelsStatus();
        if (!active) return;
        setModelsInfo(info);
        if (!info.ready) {
          setModelsError('Sign recognition is temporarily unavailable.');
        }
      } catch {
        if (active) setModelsError("Can't reach prediction service right now.");
      }

      if (navigator.mediaDevices?.enumerateDevices) {
        try {
          const devices = await navigator.mediaDevices.enumerateDevices();
          const cams = devices.filter((d) => d.kind === 'videoinput');
          if (active) setCameraCount(Math.max(1, cams.length));
        } catch {
          // Ignore device enumeration errors prior to permission grant
        }
      }
    })();

    return () => {
      active = false;
      stopCamera();
    };
  }, []);

  useEffect(() => {
    return () => {
      if (uploadPreviewUrl) URL.revokeObjectURL(uploadPreviewUrl);
    };
  }, [uploadPreviewUrl]);

  const handleLanguageChange = (nextLang) => {
    if (nextLang === signLanguage) return;
    languageEpochRef.current += 1;
    activeLanguageRef.current = nextLang;
    setSignLanguage(nextLang);
    streakRef.current = { label: null, count: 0, lastAccepted: null, lastAcceptedAt: 0 };
    setStreakCount(0);
    setLiveResult({
      label: '--',
      confidencePct: null,
      status: 'idle',
      latencyMs: null,
      algorithm: null,
      message: `Switched to ${nextLang}.${nextLang === 'ASL' ? ' ASL J and Z require motion and remain unsupported.' : ''}`
    });
  };

  const handlePredictionResponse = useCallback((res, source, reqLang, reqEpoch) => {
    if (reqEpoch !== languageEpochRef.current || reqLang !== activeLanguageRef.current) {
      return;
    }

    const latencyMs = typeof res.latency_ms === 'number' ? res.latency_ms : null;

    if (res.status === 'predicted' && res.prediction) {
      const rawConf = Number(res.confidence || 0);
      const confNorm = rawConf > 1 ? rawConf / 100 : rawConf;
      const confPct = (confNorm * 100).toFixed(0);

      setLiveResult({
        label: res.prediction,
        confidencePct: confPct,
        status: 'predicted',
        latencyMs,
        algorithm: res.algorithm || null,
        message: `${reqLang} detected "${res.prediction}" (${confPct}% confidence)`
      });

      if (res.supported && confNorm >= 0.65) {
        const st = streakRef.current;
        if (source === 'upload') {
          setTranscript((prev) => `${prev}${res.prediction}`);
          setStreakCount(3);
          if (speakOnAccept) speakToken(res.prediction);
        } else {
          if (st.label === res.prediction) {
            st.count += 1;
          } else {
            st.label = res.prediction;
            st.count = 1;
          }
          if (st.count >= 3) {
            const now = currentTimestamp();
            if (res.prediction !== st.lastAccepted || now - st.lastAcceptedAt >= 1500) {
              setTranscript((prev) => `${prev}${res.prediction}`);
              st.lastAccepted = res.prediction;
              st.lastAcceptedAt = now;
              if (speakOnAccept) speakToken(res.prediction);
            }
            st.count = 0;
            st.label = null;
          }
          setStreakCount(st.count);
        }
      }
      return;
    }

    streakRef.current.label = null;
    streakRef.current.count = 0;
    setStreakCount(0);

    if (res.status === 'no_hand') {
      setLiveResult({
        label: '--',
        confidencePct: null,
        status: 'no_hand',
        latencyMs,
        algorithm: null,
        message: res.message || 'No hand detected in frame.'
      });
    } else if (res.status === 'low_confidence') {
      const rawConf = Number(res.confidence || 0);
      const confPct = ((rawConf > 1 ? rawConf / 100 : rawConf) * 100).toFixed(0);
      setLiveResult({
        label: 'Uncertain',
        confidencePct: confPct,
        status: 'low_confidence',
        latencyMs,
        algorithm: null,
        message: res.message || 'Low confidence — hold sign steady.'
      });
    } else if (res.status === 'model_unavailable') {
      setLiveResult({
        label: 'Unavailable',
        confidencePct: null,
        status: 'model_unavailable',
        latencyMs,
        algorithm: null,
        message: 'Sign recognition is temporarily unavailable.'
      });
    } else {
      setLiveResult({
        label: '--',
        confidencePct: null,
        status: 'error',
        latencyMs,
        algorithm: null,
        message: res.error || res.message || 'Prediction request failed.'
      });
    }
  }, [speakOnAccept]);

  const runImagePrediction = useCallback(async (base64, source) => {
    if (!base64 || inFlightRef.current) return;
    inFlightRef.current = true;
    const reqLang = activeLanguageRef.current;
    const reqEpoch = languageEpochRef.current;
    try {
      const res = await predictSignLanguage({
        language: reqLang,
        imageBase64: base64,
        source,
        mirrored: false,
        rotationDegrees: 0
      });
      handlePredictionResponse(res, source, reqLang, reqEpoch);
    } catch {
      if (reqEpoch === languageEpochRef.current) {
        setLiveResult({
          label: '--',
          confidencePct: null,
          status: 'error',
          latencyMs: null,
          algorithm: null,
          message: "Can't connect. Try again."
        });
      }
    } finally {
      inFlightRef.current = false;
    }
  }, [handlePredictionResponse]);

  const startCamera = async (nextRear = preferRear) => {
    setCameraError('');
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError('Browser camera access is unavailable here. Use Upload Image instead.');
      return;
    }

    stopCamera();
    const constraints = nextRear
      ? { video: { facingMode: { ideal: 'environment' }, width: { ideal: 640 }, height: { ideal: 480 } }, audio: false }
      : { video: { facingMode: { ideal: 'user' }, width: { ideal: 640 }, height: { ideal: 480 } }, audio: false };

    let stream = null;
    try {
      stream = await navigator.mediaDevices.getUserMedia(constraints);
    } catch (firstErr) {
      // Fall back to any available webcam if preferred facingMode isn't matched
      if (firstErr?.name === 'OverconstrainedError' || firstErr?.name === 'ConstraintNotSatisfiedError') {
        try {
          stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
        } catch (fallbackErr) {
          stream = null;
          setCameraError(
            fallbackErr?.name === 'NotAllowedError'
              ? 'Camera permission denied. Allow camera access or use Upload Image.'
              : 'No working camera detected. Use Upload Image to test ISL/ASL recognition.'
          );
        }
      } else if (firstErr?.name === 'NotAllowedError' || firstErr?.name === 'PermissionDeniedError') {
        setCameraError('Camera permission denied. Allow camera access or use Upload Image.');
      } else {
        setCameraError('No camera available on this device. Use Upload Image to test ISL/ASL recognition.');
      }
    }

    if (!stream) return;

    streamRef.current = stream;
    if (videoRef.current) {
      videoRef.current.srcObject = stream;
      try {
        await videoRef.current.play();
      } catch {
        // Autoplay attribute handles play
      }
    }
    setUploadPreviewUrl(null);
    setIsCameraActive(true);
    setLiveResult((prev) => ({
      ...prev,
      status: 'idle',
      message: `Live camera active (${activeLanguageRef.current}). Show one hand sign clearly.`
    }));

    if (navigator.mediaDevices?.enumerateDevices) {
      try {
        const devices = await navigator.mediaDevices.enumerateDevices();
        setCameraCount(Math.max(1, devices.filter((d) => d.kind === 'videoinput').length));
      } catch {
        // Ignore
      }
    }
  };

  // Sample live video frames at bounded rate (~450ms) with single in-flight request
  useEffect(() => {
    if (!isCameraActive) return undefined;
    const timer = window.setInterval(() => {
      const video = videoRef.current;
      if (!video || !video.srcObject || video.videoWidth <= 0 || video.videoHeight <= 0) return;
      if (inFlightRef.current) return;
      const b64 = encodeElementToJpegBase64(video, video.videoWidth, video.videoHeight, 320);
      if (b64) {
        runImagePrediction(b64, 'camera');
      }
    }, 450);
    return () => window.clearInterval(timer);
  }, [isCameraActive, runImagePrediction]);

  const handleImageUpload = (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    stopCamera();
    setCameraError('');
    const objectUrl = URL.createObjectURL(file);
    setUploadPreviewUrl(objectUrl);

    const img = new Image();
    img.onload = () => {
      const sendDirectBytes =
        img.naturalWidth <= 960 &&
        img.naturalHeight <= 960 &&
        file.size <= 1500000 &&
        /^image\/(jpeg|jpg|png|webp)$/i.test(file.type || '');

      if (sendDirectBytes) {
        const reader = new FileReader();
        reader.onload = () => {
          const result = typeof reader.result === 'string' ? reader.result : '';
          const b64 = result.includes(',') ? result.split(',')[1] : result;
          if (b64) {
            runImagePrediction(b64, 'upload');
          } else {
            const fallback = encodeElementToJpegBase64(img, img.naturalWidth, img.naturalHeight, 640);
            if (fallback) runImagePrediction(fallback, 'upload');
          }
        };
        reader.onerror = () => {
          const fallback = encodeElementToJpegBase64(img, img.naturalWidth, img.naturalHeight, 640);
          if (fallback) runImagePrediction(fallback, 'upload');
        };
        reader.readAsDataURL(file);
        return;
      }

      const b64 = encodeElementToJpegBase64(img, img.naturalWidth, img.naturalHeight, 640);
      if (!b64) {
        setLiveResult({
          label: '--',
          confidencePct: null,
          status: 'error',
          latencyMs: null,
          algorithm: null,
          message: 'Could not encode uploaded image.'
        });
        return;
      }
      runImagePrediction(b64, 'upload');
    };
    img.onerror = () => {
      setLiveResult({
        label: '--',
        confidencePct: null,
        status: 'error',
        latencyMs: null,
        algorithm: null,
        message: 'Invalid image file selected.'
      });
    };
    img.src = objectUrl;
  };

  const saveTranscript = async () => {
    const content = transcript.trim();
    if (!content) return;
    setStatusNotice('');
    try {
      const saved = await makeAPIRequest('/api/translations', 'POST', {
        source_type: 'sign_to_text',
        source_content: `${signLanguage} (${liveResult.algorithm || 'model'})`,
        translated_content: content,
        confidence: Number(liveResult.confidencePct) || 0
      });
      onHistoryAdded?.(saved.data || {
        id: Date.now(),
        source_content: `${signLanguage} (${liveResult.algorithm || 'model'})`,
        translated_content: content,
        confidence: Number(liveResult.confidencePct) || 0
      });
      setStatusNotice(`Saved "${content}" to translation history.`);
    } catch (err) {
      setStatusNotice(err.message || 'Could not save translation to history.');
    }
  };

  const activeModel = modelsInfo?.models?.[signLanguage.toLowerCase()];
  const unsupportedList = activeModel?.unsupported_labels || (signLanguage === 'ASL' ? ['J', 'Z'] : []);

  return (
    <section aria-label="Sign to Text Recognition" style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      <div>
        <h1 style={{ margin: 0, fontSize: '1.4rem', fontWeight: 800, color: 'var(--text-primary)' }}>
          Sign to Text
        </h1>
        <p style={{ margin: '4px 0 0', fontSize: '0.88rem', color: 'var(--text-muted)' }}>
          Live webcam and uploaded sign recognition using trained {signLanguage} models.
        </p>
      </div>

      {/* Language Toggle & Unsupported Letter Coverage */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
        <div className="sv-segmented" role="tablist" aria-label="Sign Language Model">
          {['ISL', 'ASL'].map((lang) => (
            <button
              key={lang}
              type="button"
              role="tab"
              aria-selected={signLanguage === lang}
              className={`sv-segmented-btn ${signLanguage === lang ? 'is-active' : ''}`}
              onClick={() => handleLanguageChange(lang)}
            >
              {lang}
            </button>
          ))}
        </div>

        <div style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '6px' }}>
          <span>
            Coverage:{' '}
            <strong style={{ color: 'var(--text-primary)' }}>
              {signLanguage === 'ISL' ? 'A–Z' : 'A–Y (excluding J, Z)'}
            </strong>
          </span>
          {unsupportedList.length > 0 && (
            <span style={{ color: 'var(--amber-notice)' }}>
              Unsupported in {signLanguage}: {unsupportedList.join(', ')} (motion required)
            </span>
          )}
        </div>
      </div>

      {modelsError && (
        <div className="sv-alert-error" role="alert">
          {modelsError}
        </div>
      )}

      <div className="sv-grid-stt">
        {/* Left: Camera / Image Preview Hero */}
        <div className="sv-card" style={{ padding: '14px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <div
            style={{
              position: 'relative',
              width: '100%',
              height: '340px',
              borderRadius: '14px',
              background: '#070b16',
              border: `1.5px solid ${isCameraActive ? 'rgba(89, 242, 191, 0.7)' : 'var(--border-slate)'}`,
              overflow: 'hidden',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center'
            }}
          >
            <video
              ref={videoRef}
              autoPlay
              muted
              playsInline
              style={{
                width: '100%',
                height: '100%',
                objectFit: 'cover',
                display: isCameraActive ? 'block' : 'none'
              }}
            />

            {!isCameraActive && uploadPreviewUrl && (
              <img
                src={uploadPreviewUrl}
                alt="Uploaded sign frame"
                style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain' }}
              />
            )}

            {/* Subtle focus corner guides leaving center open for hands */}
            <svg
              aria-hidden="true"
              viewBox="0 0 100 100"
              preserveAspectRatio="none"
              style={{ position: 'absolute', inset: '14px', width: 'calc(100% - 28px)', height: 'calc(100% - 28px)', pointerEvents: 'none' }}
            >
              <path
                d="M12,2 L2,2 L2,12 M88,2 L98,2 L98,12 M12,98 L2,98 L2,88 M88,98 L98,98 L98,88"
                fill="none"
                stroke={isCameraActive ? '#99F6E4' : '#2B3754'}
                strokeOpacity={isCameraActive ? '0.6' : '1'}
                strokeWidth="1.2"
                vectorEffect="non-scaling-stroke"
              />
            </svg>

            <span
              style={{
                position: 'absolute',
                top: '12px',
                left: '12px',
                padding: '4px 10px',
                borderRadius: '6px',
                background: 'rgba(11, 16, 32, 0.84)',
                fontSize: '0.75rem',
                fontWeight: 700,
                color: isCameraActive ? 'var(--mint-primary)' : 'var(--text-secondary)'
              }}
            >
              {isCameraActive ? `Live (${preferRear ? 'Rear' : 'Webcam'})` : uploadPreviewUrl ? 'Uploaded Image' : 'Camera Idle'}
            </span>

            {cameraCount > 1 && (
              <button
                type="button"
                aria-label="Switch camera lens"
                onClick={() => {
                  const next = !preferRear;
                  setPreferRear(next);
                  if (isCameraActive) startCamera(next);
                }}
                style={{
                  position: 'absolute',
                  top: '10px',
                  right: '10px',
                  padding: '6px 10px',
                  borderRadius: '8px',
                  border: '1px solid var(--border-slate)',
                  background: 'rgba(11, 16, 32, 0.84)',
                  color: 'var(--text-primary)',
                  fontSize: '0.75rem',
                  fontWeight: 600,
                  cursor: 'pointer'
                }}
              >
                {preferRear ? 'Use Front' : 'Use Rear'}
              </button>
            )}

            {!isCameraActive && !uploadPreviewUrl && (
              <div style={{ textAlign: 'center', padding: '24px', zIndex: 2 }}>
                <p style={{ margin: 0, fontSize: '0.94rem', fontWeight: 600, color: 'var(--text-secondary)' }}>
                  Position one or both hands inside the frame
                </p>
                <p style={{ margin: '6px 0 0', fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                  Start camera for live recognition or upload an image file.
                </p>
              </div>
            )}
          </div>

          {cameraError && (
            <div className="sv-alert-error" role="alert">
              {cameraError}
            </div>
          )}

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
            {isCameraActive ? (
              <button type="button" className="sv-btn-danger" onClick={stopCamera}>
                Stop Camera
              </button>
            ) : (
              <button type="button" className="sv-btn-primary" onClick={() => startCamera(preferRear)}>
                Start Camera
              </button>
            )}
            <button type="button" className="sv-btn-secondary" onClick={() => fileInputRef.current?.click()}>
              Upload Image
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              aria-label="Upload sign image"
              onChange={handleImageUpload}
              style={{ display: 'none' }}
            />
          </div>

          <div
            className={liveResult.status === 'error' || liveResult.status === 'model_unavailable' ? 'sv-alert-error' : 'sv-card-elevated'}
            style={{ padding: '10px 14px', fontSize: '0.86rem', color: 'var(--text-secondary)' }}
          >
            {liveResult.message}
          </div>
        </div>

        {/* Right: Metrics & Editable Transcript */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <div className="sv-card" style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '8px', textAlign: 'center', padding: '14px 10px' }}>
            <div>
              <div className="sv-section-label">Sign</div>
              <div style={{ marginTop: '4px', fontSize: '1.25rem', fontWeight: 800, color: 'var(--mint-primary)' }}>
                {liveResult.label}
              </div>
            </div>
            <div>
              <div className="sv-section-label">Conf</div>
              <div style={{ marginTop: '4px', fontSize: '1.1rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                {liveResult.confidencePct ? `${liveResult.confidencePct}%` : '--'}
              </div>
            </div>
            <div>
              <div className="sv-section-label">Latency</div>
              <div style={{ marginTop: '4px', fontSize: '1.1rem', fontWeight: 700, color: 'var(--secondary-blue)' }}>
                {liveResult.latencyMs !== null ? `${liveResult.latencyMs}ms` : '--'}
              </div>
            </div>
            <div>
              <div className="sv-section-label">Stable</div>
              <div style={{ marginTop: '4px', fontSize: '1.1rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                {streakCount}/3
              </div>
            </div>
          </div>

          <div className="sv-card" style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
              <label className="sv-section-label" htmlFor="stt-transcript-box">
                Editable Transcript
              </label>
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '0.78rem', color: 'var(--text-secondary)', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={speakOnAccept}
                  onChange={(e) => setSpeakOnAccept(e.target.checked)}
                  style={{ accentColor: '#59F2BF' }}
                />
                Speak letters
              </label>
            </div>

            <textarea
              id="stt-transcript-box"
              className="sv-input sv-input-ink"
              rows={3}
              value={transcript}
              onChange={(e) => setTranscript(e.target.value)}
              placeholder="Consistent predictions append here, or type to edit..."
              style={{ minHeight: '96px', fontSize: '1.2rem', fontWeight: 700, resize: 'vertical' }}
            />

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '8px' }}>
              <button type="button" className="sv-btn-secondary" onClick={() => setTranscript((p) => `${p} `)}>
                Space
              </button>
              <button type="button" className="sv-btn-secondary" onClick={() => setTranscript((p) => p.slice(0, -1))}>
                Backspace
              </button>
              <button
                type="button"
                className="sv-btn-danger-outline"
                onClick={() => {
                  setTranscript('');
                  streakRef.current = { label: null, count: 0, lastAccepted: null, lastAcceptedAt: 0 };
                  setStreakCount(0);
                }}
              >
                Clear
              </button>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
              <button
                type="button"
                className="sv-btn-secondary"
                disabled={!transcript.trim()}
                onClick={() => speakToken(transcript.trim())}
              >
                Speak
              </button>
              <button
                type="button"
                className="sv-btn-primary"
                disabled={!transcript.trim()}
                onClick={saveTranscript}
              >
                Save History
              </button>
            </div>

            {statusNotice && (
              <p style={{ margin: 0, fontSize: '0.8rem', color: 'var(--mint-primary)' }}>{statusNotice}</p>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
