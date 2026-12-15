import { useEffect, useRef } from 'react';
import { getAvatarPose, IDLE_POSE } from '../ml/avatarSignPoses';

const W = 400;
const H = 440;
const CX = 200;

const SKIN_LIGHT = '#F3B88F';
const SKIN_BASE = '#E4A177';
const SKIN_SHADOW = '#B5724C';
const HAIR_DARK = '#1B1E36';
const BLAZER_MAIN = '#1F2F4D';
const BLAZER_LAPEL = '#2D4369';
const BLAZER_OUTLINE = '#0A1222';
const SHIRT_COLLAR = '#E2E8F0';
const EYE_SCLERA = '#F8FAFC';
const EYE_IRIS = '#19223B';
const LIP_TONE = '#C26D66';
const MINT_ACCENT = '#59F2BF';

const lv = (a, b, t) => a + (b - a) * t;
const ease = (t) => (t < 0.5 ? 2 * t * t : -1 + (4 - 2 * t) * t);

function lerpHand(a, b, t) {
  const res = {
    wristDeg: lv(a.wristDeg || 0, b.wristDeg || 0, t)
  };
  for (const key of ['thumb', 'index', 'middle', 'ring', 'pinky']) {
    res[key] = [
      lv(a[key][0], b[key][0], t),
      lv(a[key][1], b[key][1], t),
      lv(a[key][2], b[key][2], t),
      lv(a[key][3], b[key][3], t)
    ];
  }
  return res;
}

function clampReach(shoulder, wrist, l1, l2) {
  const dx = wrist[0] - shoulder[0];
  const dy = wrist[1] - shoulder[1];
  const d = Math.hypot(dx, dy) || 0.01;
  const maxD = l1 + l2 - 2;
  if (d > maxD) {
    const s = maxD / d;
    return [shoulder[0] + dx * s, shoulder[1] + dy * s];
  }
  return wrist;
}

function solveElbow(S, W_pt, l1, l2, isLeft) {
  const dx = W_pt[0] - S[0];
  const dy = W_pt[1] - S[1];
  const d = Math.max(Math.abs(l1 - l2) + 1, Math.min(l1 + l2 - 0.5, Math.hypot(dx, dy)));
  const ux = dx / d;
  const uy = dy / d;
  const a = (l1 * l1 - l2 * l2 + d * d) / (2 * d);
  const h = Math.sqrt(Math.max(0, l1 * l1 - a * a));
  const vx = isLeft ? -uy : uy;
  const vy = isLeft ? ux : -ux;
  return [S[0] + ux * a + vx * h, S[1] + uy * a + vy * h];
}

function drawSleeve(ctx, p1, p2, w1, w2) {
  const dx = p2[0] - p1[0];
  const dy = p2[1] - p1[1];
  const len = Math.hypot(dx, dy);
  if (len < 0.5) return;
  const ang = Math.atan2(dy, dx);
  ctx.save();
  ctx.translate(p1[0], p1[1]);
  ctx.rotate(ang);
  ctx.beginPath();
  ctx.moveTo(0, -w1 / 2);
  ctx.lineTo(len, -w2 / 2);
  ctx.lineTo(len, w2 / 2);
  ctx.lineTo(0, w1 / 2);
  ctx.closePath();
  ctx.fillStyle = BLAZER_MAIN;
  ctx.fill();
  ctx.strokeStyle = BLAZER_OUTLINE;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();
}

function drawFingerSegment(ctx, x1, y1, x2, y2, width) {
  ctx.strokeStyle = SKIN_SHADOW;
  ctx.lineWidth = width + 1.8;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();

  ctx.strokeStyle = SKIN_LIGHT;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

function drawArticulatedFinger(ctx, kx, ky, baseSpread, bends, l1, l2, l3, isThumb) {
  const [spread, mcp, pip, dip] = bends;
  const dir = -Math.PI / 2 + baseSpread + spread;
  const a1 = dir + mcp;
  const a2 = a1 + pip;
  const a3 = a2 + dip;

  const j1x = kx + Math.cos(a1) * l1;
  const j1y = ky + Math.sin(a1) * l1;
  const j2x = j1x + Math.cos(a2) * l2;
  const j2y = j1y + Math.sin(a2) * l2;
  const j3x = l3 > 0 ? j2x + Math.cos(a3) * l3 : j2x;
  const j3y = l3 > 0 ? j2y + Math.sin(a3) * l3 : j2y;

  const w1 = isThumb ? 9.5 : 7.8;
  const w2 = isThumb ? 8.0 : 6.6;
  const w3 = isThumb ? 6.8 : 5.4;

  drawFingerSegment(ctx, kx, ky, j1x, j1y, w1);
  drawFingerSegment(ctx, j1x, j1y, j2x, j2y, w2);
  if (l3 > 0) {
    drawFingerSegment(ctx, j2x, j2y, j3x, j3y, w3);
  }
}

function drawArmAndHand(ctx, shoulder, elbow, wrist, handPose, mirrorSign, highlight) {
  drawSleeve(ctx, shoulder, elbow, 34, 27);
  drawSleeve(ctx, elbow, wrist, 27, 21);

  ctx.beginPath();
  ctx.arc(elbow[0], elbow[1], 13.5, 0, Math.PI * 2);
  ctx.fillStyle = BLAZER_MAIN;
  ctx.fill();
  ctx.strokeStyle = BLAZER_OUTLINE;
  ctx.lineWidth = 2;
  ctx.stroke();

  const foreAng = Math.atan2(wrist[1] - elbow[1], wrist[0] - elbow[0]);
  ctx.save();
  ctx.translate(wrist[0], wrist[1]);
  ctx.rotate(foreAng);
  ctx.fillStyle = SHIRT_COLLAR;
  ctx.fillRect(-7, -11, 13, 22);
  ctx.restore();

  ctx.save();
  ctx.translate(wrist[0], wrist[1]);
  ctx.rotate(((handPose.wristDeg || 0) * Math.PI) / 180);
  ctx.scale(mirrorSign * 0.94, 0.94);

  if (highlight) {
    ctx.fillStyle = 'rgba(89, 242, 191, 0.16)';
    ctx.beginPath();
    ctx.arc(-2, -30, 42, 0, Math.PI * 2);
    ctx.fill();
  }

  // Palm
  ctx.beginPath();
  ctx.moveTo(-14, 0);
  ctx.quadraticCurveTo(-21, -14, -18, -32);
  ctx.lineTo(15, -31);
  ctx.quadraticCurveTo(18, -15, 13, 0);
  ctx.closePath();
  ctx.fillStyle = SKIN_BASE;
  ctx.fill();
  ctx.strokeStyle = SKIN_SHADOW;
  ctx.lineWidth = 2;
  ctx.stroke();

  // Palm crease
  ctx.strokeStyle = 'rgba(181, 114, 76, 0.45)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-12, -23);
  ctx.lineTo(12, -17);
  ctx.stroke();

  drawArticulatedFinger(ctx, 13.5, -30.5, 0.14, handPose.pinky, 14, 10.5, 8, false);
  drawArticulatedFinger(ctx, 5.2, -33.2, 0.04, handPose.ring, 17, 12.5, 9.5, false);
  drawArticulatedFinger(ctx, -2.8, -34.2, -0.02, handPose.middle, 18.5, 13.5, 10, false);
  drawArticulatedFinger(ctx, -11.2, -32.2, -0.08, handPose.index, 16.5, 12.5, 9, false);
  drawArticulatedFinger(ctx, -16.8, -10.5, -0.62, handPose.thumb, 15.5, 12, 0, true);

  ctx.restore();
}

export default function Avatar2D({ language = 'ISL', token = null }) {
  const canvasRef = useRef(null);
  const stateRef = useRef({
    fromPose: IDLE_POSE,
    toPose: IDLE_POSE,
    curPose: IDLE_POSE,
    transStart: 0,
    isActive: false
  });

  useEffect(() => {
    const s = stateRef.current;
    const nextTarget = getAvatarPose(language, token);
    s.fromPose = s.curPose || IDLE_POSE;
    s.toPose = nextTarget;
    s.transStart = performance.now();
    s.isActive = Boolean(token);
  }, [language, token]);

  useEffect(() => {
    let rafId = 0;
    let cancelled = false;
    const DURATION_MS = 320;

    const renderFrame = (now) => {
      if (cancelled) return;
      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        const s = stateRef.current;
        const rawT = Math.min(1, (now - s.transStart) / DURATION_MS);
        const f = ease(rawT);

        const pA = s.fromPose;
        const pB = s.toPose;
        const cur = {
          wL: [lv(pA.wL[0], pB.wL[0], f), lv(pA.wL[1], pB.wL[1], f)],
          wR: [lv(pA.wR[0], pB.wR[0], f), lv(pA.wR[1], pB.wR[1], f)],
          handL: lerpHand(pA.handL, pB.handL, f),
          handR: lerpHand(pA.handR, pB.handR, f),
          tilt: lv(pA.tilt || 0, pB.tilt || 0, f),
          nod: lv(pA.nod || 0, pB.nod || 0, f),
          motion: pB.motion,
          usesLeftHand: pB.usesLeftHand
        };
        s.curPose = cur;

        let rShiftX = 0;
        let rShiftY = 0;
        if (s.isActive && cur.motion) {
          const osc = Math.sin((now * 2 * Math.PI) / 900) * cur.motion.amp;
          if (cur.motion.axis === 'x') rShiftX = osc;
          if (cur.motion.axis === 'y') rShiftY = osc;
        }

        ctx.clearRect(0, 0, W, H);

        // Torso & Blazer
        const neckY = 160;
        const shoulderL = [CX - 82, neckY + 26];
        const shoulderR = [CX + 82, neckY + 26];

        ctx.beginPath();
        ctx.moveTo(shoulderL[0] - 18, shoulderL[1] + 8);
        ctx.quadraticCurveTo(CX, neckY - 4, shoulderR[0] + 18, shoulderR[1] + 8);
        ctx.lineTo(CX + 96, H - 6);
        ctx.lineTo(CX - 96, H - 6);
        ctx.closePath();
        ctx.fillStyle = BLAZER_MAIN;
        ctx.fill();
        ctx.strokeStyle = BLAZER_OUTLINE;
        ctx.lineWidth = 2.5;
        ctx.stroke();

        // Crisp shirt V-neck & lapels
        ctx.beginPath();
        ctx.moveTo(CX - 32, neckY + 4);
        ctx.lineTo(CX, neckY + 86);
        ctx.lineTo(CX + 32, neckY + 4);
        ctx.closePath();
        ctx.fillStyle = SHIRT_COLLAR;
        ctx.fill();

        for (const sign of [-1, 1]) {
          ctx.beginPath();
          ctx.moveTo(CX + sign * 32, neckY + 4);
          ctx.lineTo(CX + sign * 54, neckY + 52);
          ctx.lineTo(CX, neckY + 94);
          ctx.closePath();
          ctx.fillStyle = BLAZER_LAPEL;
          ctx.fill();
        }

        // Lapel badge pin
        ctx.beginPath();
        ctx.arc(CX - 35, neckY + 62, 5, 0, Math.PI * 2);
        ctx.fillStyle = MINT_ACCENT;
        ctx.fill();

        // Neck
        const headCy = 92 + cur.nod;
        ctx.beginPath();
        ctx.moveTo(CX - 20, headCy + 36);
        ctx.lineTo(CX + 20, headCy + 36);
        ctx.lineTo(CX + 24, neckY + 24);
        ctx.lineTo(CX, neckY + 34);
        ctx.lineTo(CX - 24, neckY + 24);
        ctx.closePath();
        ctx.fillStyle = SKIN_BASE;
        ctx.fill();
        ctx.strokeStyle = SKIN_SHADOW;
        ctx.lineWidth = 2;
        ctx.stroke();

        // Head + Face + Subtle Blink
        const blinkPhase = (now % 3400) / 3400;
        const eyeOpen = blinkPhase > 0.95 ? 0.16 : 1;

        ctx.save();
        ctx.translate(CX, headCy);
        ctx.rotate(cur.tilt);

        // Ears
        for (const sx of [-44, 44]) {
          ctx.beginPath();
          ctx.ellipse(sx, 2, 7, 12, 0, 0, Math.PI * 2);
          ctx.fillStyle = SKIN_SHADOW;
          ctx.fill();
        }

        // Hair back
        ctx.beginPath();
        ctx.ellipse(0, -14, 46, 40, 0, 0, Math.PI * 2);
        ctx.fillStyle = HAIR_DARK;
        ctx.fill();

        // Face oval
        ctx.beginPath();
        ctx.ellipse(0, 2, 41, 47, 0, 0, Math.PI * 2);
        ctx.fillStyle = SKIN_BASE;
        ctx.fill();
        ctx.strokeStyle = SKIN_SHADOW;
        ctx.lineWidth = 2.2;
        ctx.stroke();

        // Hair top fringe
        ctx.beginPath();
        ctx.moveTo(-42, -12);
        ctx.bezierCurveTo(-44, -52, -16, -60, 0, -58);
        ctx.bezierCurveTo(20, -60, 44, -48, 42, -12);
        ctx.bezierCurveTo(28, -32, 4, -32, -14, -27);
        ctx.bezierCurveTo(-28, -23, -36, -18, -42, -12);
        ctx.closePath();
        ctx.fillStyle = HAIR_DARK;
        ctx.fill();

        // Eyebrows
        ctx.strokeStyle = HAIR_DARK;
        ctx.lineWidth = 3.6;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-26, -14);
        ctx.lineTo(-10, -16);
        ctx.moveTo(10, -16);
        ctx.lineTo(26, -14);
        ctx.stroke();

        // Eyes
        for (const ex of [-17, 17]) {
          ctx.beginPath();
          ctx.ellipse(ex, -4, 8, Math.max(1.5, 5.5 * eyeOpen), 0, 0, Math.PI * 2);
          ctx.fillStyle = EYE_SCLERA;
          ctx.fill();
          if (eyeOpen > 0.4) {
            ctx.beginPath();
            ctx.arc(ex, -4, 4.2, 0, Math.PI * 2);
            ctx.fillStyle = EYE_IRIS;
            ctx.fill();
            ctx.beginPath();
            ctx.arc(ex - 1.3, -5.4, 1.4, 0, Math.PI * 2);
            ctx.fillStyle = '#FFFFFF';
            ctx.fill();
          }
        }

        // Nose & Smile
        ctx.strokeStyle = SKIN_SHADOW;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(0, -2);
        ctx.lineTo(-2, 12);
        ctx.stroke();

        ctx.strokeStyle = LIP_TONE;
        ctx.lineWidth = 3.4;
        ctx.beginPath();
        ctx.moveTo(-12, 24);
        ctx.quadraticCurveTo(0, 32, 12, 24);
        ctx.stroke();

        ctx.restore();

        // 2-Bone IK Arms & Articulated Hands
        const L1 = 98;
        const L2 = 90;
        const targetL = clampReach(shoulderL, cur.wL, L1, L2);
        const targetR = clampReach(shoulderR, [cur.wR[0] + rShiftX, cur.wR[1] + rShiftY], L1, L2);
        const elbowL = solveElbow(shoulderL, targetL, L1, L2, true);
        const elbowR = solveElbow(shoulderR, targetR, L1, L2, false);

        drawArmAndHand(ctx, shoulderL, elbowL, targetL, cur.handL, -1, s.isActive && cur.usesLeftHand);
        drawArmAndHand(ctx, shoulderR, elbowR, targetR, cur.handR, 1, s.isActive);
      }
      rafId = window.requestAnimationFrame(renderFrame);
    };

    rafId = window.requestAnimationFrame(renderFrame);
    return () => {
      cancelled = true;
      window.cancelAnimationFrame(rafId);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      width={W}
      height={H}
      aria-label={token ? `${language} human presenter signing ${token}` : `${language} human presenter idle`}
      style={{ width: '100%', height: '100%', maxHeight: '300px', objectFit: 'contain', display: 'block' }}
    />
  );
}
