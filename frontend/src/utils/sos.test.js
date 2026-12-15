import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  normalizeE164Phone,
  selectPrimaryEmergencyContact,
  buildSosMessage
} from './sos.js';

describe('SOS contact normalization and draft formatting', () => {
  it('accepts valid E.164 numbers with formatting stripped', () => {
    assert.equal(normalizeE164Phone('+91 98765-43210'), '+919876543210');
    assert.equal(normalizeE164Phone('+1 (415) 555-0199'), '+14155550199');
  });

  it('rejects missing or non-E.164 phone numbers', () => {
    assert.equal(normalizeE164Phone(''), null);
    assert.equal(normalizeE164Phone('9876543210'), null);
    assert.equal(normalizeE164Phone('+0123456789'), null);
  });

  it('prefers valid priority emergency contact and falls back cleanly', () => {
    const selected = selectPrimaryEmergencyContact([
      { name: 'Invalid', phone: '12345', priority: true },
      { name: 'Backup', phone: '+91 98765 00001', priority: false },
      { name: 'Primary', phone: '+91 98765 00002', priority: true }
    ]);
    assert.deepEqual(selected, {
      name: 'Primary',
      phone: '+919876500002',
      priority: true
    });

    const fallback = selectPrimaryEmergencyContact([], { name: 'Mom', phone: '+91-90000-11111' });
    assert.equal(fallback.phone, '+919000011111');
    assert.equal(fallback.name, 'Mom');
    assert.equal(selectPrimaryEmergencyContact([], null), null);
  });

  it('formats test-mode SOS drafts with optional Google Maps coordinates', () => {
    const msg = buildSosMessage({
      isTestMode: true,
      includeLocation: true,
      coords: { lat: 13.08268, lng: 80.270718 }
    });
    assert.match(msg, /^\[TEST\] I need help\./);
    assert.match(msg, /https:\/\/maps\.google\.com\/\?q=13\.082680,80\.270718/);

    const plain = buildSosMessage({ isTestMode: false, includeLocation: false, coords: null });
    assert.equal(plain, 'I need help. Please contact me as soon as possible.');
  });
});
