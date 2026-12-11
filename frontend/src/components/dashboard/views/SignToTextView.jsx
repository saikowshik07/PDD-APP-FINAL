import React, { useEffect, useRef, useState } from 'react';
import { getModelsStatus, makeAPIRequest, predictSignLanguage } from '../../../App';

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
  const dataUrl = canvas.toDataURL('image/jpeg', 0.8);
  return dataUrl.split(',')[1] || null;
}

export default function SignToTextView({
  getTranslation,
  currentLanguage,
  sttWebcamRef,
  sttCanvasRef,
  isCameraActive,
  isCameraCalibrating,
  calibrationProgress,
  detectedGesture,
  confidence,
  voiceAssistant,
  setVoiceAssistant,
  realCameraMockEnabled,
  setRealCameraMockEnabled,
  toggleCameraFeed,
  startCameraCalibration,
  speakSynthesis,
  setBackendHistory,
  addNotification
}) {
  const [signLanguage, setSignLanguage] = useState('ISL');
  const languageEpochRef = useRef(0);
  const activeLanguageRef = useRef('ISL');
  const inFlightRef = useRef(false);
  const fileInputRef = useRef(null);

  const [modelsInfo, setModelsInfo] = useState(null);
  const [modelBadgeText, setModelBadgeText] = useState('Checking backend models...');
  const [liveResult, setLiveResult] = useState({
    label: null,
    confidencePct: null,
    status: 'idle',
    latencyMs: null,
    algorithm: null,
    message: 'Select ISL or ASL and upload a sign photo or start live camera.'
  });
  const [transcript, setTranscript] = useState('');
  const [streakText, setStreakText] = useState('0/3');
  const [uploadPreviewUrl, setUploadPreviewUrl] = useState(null);

  const streakRef = useRef({ label: null, count: 0, lastAccepted: null, lastAcceptedAt: 0 });

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const info = await getModelsStatus();
        if (!active) return;
        setModelsInfo(info);
        if (info.ready) {
          const islCount = info.models?.isl?.supported_labels?.length || 0;
          const aslCount = info.models?.asl?.supported_labels?.length || 0;
          setModelBadgeText(`Models ready: ISL (${islCount} labels) • ASL (${aslCount} labels; J/Z unsupported)`);
        } else {
          setModelBadgeText(info.message || 'Backend reachable — models warming up');
        }
      } catch (err) {
        if (!active) return;
        setModelBadgeText(`Backend unreachable (${err.message || 'offline'})`);
      }
    })();
    return () => { active = false; };
  }, []);

  const handleLanguageChange = (nextLang) => {
    if (nextLang === signLanguage) return;
    languageEpochRef.current += 1;
    activeLanguageRef.current = nextLang;
    setSignLanguage(nextLang);
    streakRef.current = { label: null, count: 0, lastAccepted: null, lastAcceptedAt: 0 };
    setStreakText('0/3');
    setLiveResult({
      label: null,
      confidencePct: null,
      status: 'idle',
      latencyMs: null,
      algorithm: null,
      message: `Switched to ${nextLang} model.${nextLang === 'ASL' ? ' Note: ASL J/Z require motion recordings and stay unsupported.' : ''}`
    });
  };

  const handlePredictionResponse = (res, source, reqLang, reqEpoch) => {
    if (reqEpoch !== languageEpochRef.current || reqLang !== activeLanguageRef.current) {
      return;
    }

    const latencyMs = typeof res.latency_ms === 'number' ? res.latency_ms : null;

    if (res.status === 'predicted' && res.prediction) {
      const rawConf = Number(res.confidence || 0);
      const confNorm = rawConf > 1 ? rawConf / 100 : rawConf;
      const confPct = (confNorm * 100).toFixed(1);

      setLiveResult({
        label: res.prediction,
        confidencePct: confPct,
        status: 'predicted',
        latencyMs,
        algorithm: res.algorithm || null,
        message: `Detected ${reqLang} sign "${res.prediction}" (${confPct}% via ${res.algorithm || 'backend'}).`
      });

      if (res.supported && confNorm >= 0.65) {
        const st = streakRef.current;
        if (source === 'upload') {
          setTranscript((prev) => (prev ? `${prev}${res.prediction}` : res.prediction));
          if (voiceAssistant) speakSynthesis(res.prediction);
        } else {
          if (st.label === res.prediction) {
            st.count += 1;
          } else {
            st.label = res.prediction;
            st.count = 1;
          }
          if (st.count >= 3) {
            const now = Date.now();
            if (res.prediction !== st.lastAccepted || now - st.lastAcceptedAt >= 1500) {
              setTranscript((prev) => `${prev}${res.prediction}`);
              st.lastAccepted = res.prediction;
              st.lastAcceptedAt = now;
              if (voiceAssistant) speakSynthesis(res.prediction);
            }
            st.count = 0;
            st.label = null;
          }
          setStreakText(`${st.count}/3`);
        }
      }
      return;
    }

    streakRef.current.label = null;
    streakRef.current.count = 0;
    setStreakText('0/3');

    if (res.status === 'no_hand') {
      setLiveResult({
        label: '--',
        confidencePct: '0.0',
        status: 'no_hand',
        latencyMs,
        algorithm: null,
        message: res.message || 'No hand detected in frame.'
      });
    } else if (res.status === 'low_confidence') {
      const rawConf = Number(res.confidence || 0);
      const confPct = ((rawConf > 1 ? rawConf / 100 : rawConf) * 100).toFixed(1);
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
        confidencePct: '0.0',
        status: 'model_unavailable',
        latencyMs,
        algorithm: null,
        message: res.error || 'Inference models are not loaded on the backend.'
      });
    } else {
      setLiveResult({
        label: '--',
        confidencePct: '0.0',
        status: 'error',
        latencyMs,
        algorithm: null,
        message: res.error || res.message || 'Prediction request failed.'
      });
    }
  };

  const runImagePrediction = async (base64, source) => {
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
    } catch (err) {
      if (reqEpoch === languageEpochRef.current) {
        setLiveResult({
          label: '--',
          confidencePct: '0.0',
          status: 'error',
          latencyMs: null,
          algorithm: null,
          message: `Request failed: ${err.message || 'Unable to reach Express /api/predict'}`
        });
      }
    } finally {
      inFlightRef.current = false;
    }
  };

  // Live webcam sampling -> Express /api/predict -> Python ISL/ASL models
  const runImagePredictionRef = useRef(runImagePrediction);
  runImagePredictionRef.current = runImagePrediction;

  useEffect(() => {
    if (!isCameraActive || realCameraMockEnabled) return undefined;
    const interval = setInterval(() => {
      const video = sttWebcamRef.current;
      if (!video || !video.srcObject || video.videoWidth <= 0 || video.videoHeight <= 0) return;
      if (inFlightRef.current) return;
      const b64 = encodeElementToJpegBase64(video, video.videoWidth, video.videoHeight, 320);
      if (b64) {
        runImagePredictionRef.current(b64, 'camera');
      }
    }, 450);
    return () => clearInterval(interval);
  }, [isCameraActive, realCameraMockEnabled, sttWebcamRef]);

  const handleImageUpload = (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    const url = URL.createObjectURL(file);
    setUploadPreviewUrl(url);
    const img = new Image();
    img.onload = () => {
      const b64 = encodeElementToJpegBase64(img, img.naturalWidth, img.naturalHeight, 320);
      if (!b64) {
        setLiveResult({
          label: '--',
          confidencePct: '0.0',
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
        confidencePct: '0.0',
        status: 'error',
        latencyMs: null,
        algorithm: null,
        message: 'Invalid image file selected.'
      });
    };
    img.src = url;
  };

  const shownLabel = liveResult.label
    ? liveResult.label
    : (detectedGesture && detectedGesture.length > 2
      ? getTranslation(currentLanguage, detectedGesture.toLowerCase())
      : detectedGesture);

  const shownConfidence = liveResult.confidencePct !== null ? liveResult.confidencePct : confidence;

  const saveTranscriptLog = async () => {
    const token = transcript.trim() || String(shownLabel || '');
    if (!token || token === '--' || token === 'Awaiting Hand...') return;
    try {
      await makeAPIRequest('/api/translations', 'POST', {
        source_type: 'sign_to_text',
        source_content: `${signLanguage} (${liveResult.status === 'predicted' ? 'model' : 'web'})`,
        translated_content: token,
        confidence: Number(shownConfidence) || 0
      });
    } catch {
      // Keep local dashboard history updated even offline
    }
    const newRecord = {
      id: Date.now(),
      timestamp: new Date().toLocaleTimeString(),
      mode: `Sign to Text (${signLanguage})`,
      source: liveResult.algorithm || 'Express → Python Inference',
      translation: token,
      confidence: `${shownConfidence}%`,
      icon: 'fa-video'
    };
    setBackendHistory((prev) => [newRecord, ...prev]);
    addNotification('History Logged', `Saved ${signLanguage} translation log for ${token}.`, 'success');
  };

  const activeLangInfo = modelsInfo?.models?.[signLanguage.toLowerCase()];

  return (
    <div id="dash-sign-to-text">
      <h1 className="workspace-title">{getTranslation(currentLanguage, 'sign_to_text')}</h1>
      <p className="workspace-subtitle">
        Live ISL and ASL recognition powered by Express <code>/api/predict</code> and Python scikit-learn / ANN models.
      </p>

      {/* Language selector + model readiness bar */}
      <div className="glass-card" style={{ marginTop: '14px', padding: '14px 18px', display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '12px' }}>
        <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
          <span style={{ fontSize: '12px', color: 'var(--text-muted)', marginRight: '4px' }}>Sign Language:</span>
          {['ISL', 'ASL'].map((lang) => (
            <button
              key={lang}
              type="button"
              onClick={() => handleLanguageChange(lang)}
              className={signLanguage === lang ? 'btn-primary' : 'btn-secondary'}
              style={{ padding: '7px 16px', fontSize: '12px', fontWeight: 700 }}
            >
              {lang}
            </button>
          ))}
        </div>
        <div style={{ fontSize: '12px', color: modelsInfo?.ready ? 'var(--accent-green)' : 'var(--accent-yellow)', display: 'flex', alignItems: 'center', gap: '8px' }}>
          <span>{modelBadgeText}</span>
          {activeLangInfo?.unsupported_labels?.length > 0 && (
            <span style={{ color: '#fca5a5' }}>
              (Unsupported in {signLanguage}: {activeLangInfo.unsupported_labels.join(', ')})
            </span>
          )}
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1.5fr 1fr', gap: '25px', marginTop: '20px' }}>
        {/* Camera & Uploaded Image Preview Panel */}
        <div className="glass-card camera-panel" style={{ position: 'relative', height: '420px', display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
          <video
            ref={sttWebcamRef}
            autoPlay
            muted
            playsInline
            style={{
              position: 'absolute',
              width: '100%',
              height: '100%',
              objectFit: 'cover',
              display: isCameraActive ? 'block' : 'none',
              borderRadius: '8px'
            }}
          />

          {!isCameraActive && uploadPreviewUrl && (
            <img
              src={uploadPreviewUrl}
              alt="Uploaded sign sample"
              style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain', borderRadius: '8px' }}
            />
          )}

          <canvas
            ref={sttCanvasRef}
            style={{
              position: 'absolute',
              width: '100%',
              height: '100%',
              zIndex: 10,
              pointerEvents: 'none'
            }}
          />

          {isCameraCalibrating && (
            <div style={{ position: 'absolute', zIndex: 12, background: 'rgba(4,4,7,0.8)', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '15px' }}>
              <strong style={{ color: '#fff', fontSize: '15px' }}>ALIGN HAND WITH TARGET BOUNDS</strong>
              <div className="loader-bar-container" style={{ width: '220px' }}>
                <div className="loader-bar-fill" style={{ width: `${calibrationProgress}%` }}></div>
              </div>
              <span style={{ fontSize: '11px', color: 'var(--accent-yellow)', fontFamily: 'monospace' }}>
                Auto-Calibrating Optical Feed: {calibrationProgress}%
              </span>
            </div>
          )}

          {!isCameraActive && !uploadPreviewUrl && (
            <div id="stt-cam-placeholder" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '12px', zIndex: 20 }}>
              <div style={{ fontSize: '50px', color: 'rgba(255,255,255,0.08)' }}><i className="fa-solid fa-video-slash"></i></div>
              <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', justifyContent: 'center' }}>
                <button className="btn-primary" type="button" onClick={toggleCameraFeed}>
                  <i className="fa-solid fa-video"></i> Start Optical Feed
                </button>
                <button className="btn-secondary" type="button" onClick={() => fileInputRef.current?.click()}>
                  <i className="fa-solid fa-upload"></i> Upload Sign Image
                </button>
              </div>
            </div>
          )}

          {(isCameraActive || uploadPreviewUrl) && (
            <div style={{ position: 'absolute', bottom: '12px', right: '12px', display: 'flex', gap: '8px', zIndex: 25 }}>
              <button className="btn-secondary" type="button" onClick={() => fileInputRef.current?.click()} style={{ padding: '6px 12px', fontSize: '11px' }}>
                <i className="fa-solid fa-upload"></i> Upload Image
              </button>
              {uploadPreviewUrl && !isCameraActive && (
                <button className="btn-primary" type="button" onClick={toggleCameraFeed} style={{ padding: '6px 12px', fontSize: '11px' }}>
                  <i className="fa-solid fa-video"></i> Start Camera
                </button>
              )}
              {isCameraActive && (
                <button className="btn-secondary" type="button" onClick={toggleCameraFeed} style={{ padding: '6px 12px', fontSize: '11px' }}>
                  Stop Camera
                </button>
              )}
            </div>
          )}

          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={handleImageUpload}
            style={{ display: 'none' }}
          />
        </div>

        {/* Output & Transcript controls panel */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div className="glass-card">
            <h4 style={{ margin: '0 0 12px 0', color: 'var(--text-muted)' }}>
              {getTranslation(currentLanguage, 'translation_output')} ({signLanguage})
            </h4>
            <div style={{ background: 'rgba(0,0,0,0.25)', padding: '18px', borderRadius: '8px', border: '1px solid var(--border-color)', textAlign: 'center', minHeight: '110px', display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: '6px' }}>
              <span style={{ fontSize: '10px', color: liveResult.status === 'predicted' ? 'var(--accent-green)' : 'var(--accent-cyan)', fontWeight: 'bold', textTransform: 'uppercase', letterSpacing: '1px' }}>
                {liveResult.status === 'predicted'
                  ? `${signLanguage} MODEL (${liveResult.algorithm || 'ready'})${liveResult.latencyMs !== null ? ` • ${liveResult.latencyMs}ms` : ''}`
                  : liveResult.status.toUpperCase()}
              </span>
              <strong style={{ fontSize: '32px', color: 'var(--accent-cyan)', textShadow: '0 0 10px rgba(0,240,255,0.3)' }}>
                {shownLabel || '--'}
              </strong>
              <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>{liveResult.message}</span>
            </div>

            <div style={{ marginTop: '14px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11px', color: 'var(--text-muted)', marginBottom: '5px' }}>
                <span>{getTranslation(currentLanguage, 'model_confidence')} (Stable: {streakText})</span>
                <strong>{shownConfidence}%</strong>
              </div>
              <div className="loader-bar-container">
                <div className="loader-bar-fill" style={{ width: `${Math.min(100, Number(shownConfidence) || 0)}%` }}></div>
              </div>
            </div>

            <div style={{ marginTop: '14px', padding: '10px', borderRadius: '6px', background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)' }}>
              <div style={{ fontSize: '10px', color: 'var(--text-muted)', marginBottom: '4px' }}>TRANSCRIPT</div>
              <div style={{ fontSize: '16px', fontWeight: 700, color: '#fff', minHeight: '22px' }}>
                {transcript || 'Waiting for predictions...'}
              </div>
            </div>

            <div style={{ display: 'flex', gap: '8px', marginTop: '14px', flexWrap: 'wrap' }}>
              <button className="btn-secondary" type="button" style={{ flex: 1 }} onClick={() => speakSynthesis(transcript || shownLabel)}>
                <i className="fa-solid fa-volume-high"></i> {getTranslation(currentLanguage, 'speak')}
              </button>
              <button className="btn-secondary" type="button" onClick={() => setTranscript((p) => p.slice(0, -1))}>
                Backspace
              </button>
              <button className="btn-secondary" type="button" onClick={() => setTranscript('')}>
                Clear
              </button>
              <button className="btn-primary" type="button" style={{ flex: 1 }} onClick={saveTranscriptLog}>
                <i className="fa-solid fa-floppy-disk"></i> {getTranslation(currentLanguage, 'log_history')}
              </button>
            </div>
          </div>

          <div className="glass-card">
            <h4 style={{ margin: '0 0 12px 0', color: 'var(--text-muted)' }}>Classifier Controls</h4>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <button className="btn-secondary" type="button" onClick={startCameraCalibration} disabled={isCameraCalibrating}>
                <i className="fa-solid fa-wand-magic-sparkles"></i> Calibrate Camera Lighting
              </button>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>Voice Synthesizer Auto-Output</span>
                <input
                  type="checkbox"
                  checked={voiceAssistant}
                  onChange={(e) => setVoiceAssistant(e.target.checked)}
                  style={{ width: '16px', height: '16px', cursor: 'pointer' }}
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>Offline Simulation Fallback</span>
                <input
                  type="checkbox"
                  checked={realCameraMockEnabled}
                  onChange={(e) => setRealCameraMockEnabled(e.target.checked)}
                  style={{ width: '16px', height: '16px', cursor: 'pointer' }}
                />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
