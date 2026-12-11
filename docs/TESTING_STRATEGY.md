# SignVision AI — Testing Strategy

## Philosophy

Test at the level where bugs actually live. Most failures in this application are:
1. Auth flows (OTP bypass is a working exploit today)
2. Data integrity (contacts persist incorrectly, XP can be set to anything)
3. UI regressions in the 2786-line DashboardView

Write tests in that order of priority.

---

## Testing Stack

| Layer | Tool | Why |
|-------|------|-----|
| Unit tests | **Vitest** | Same config as Vite, no separate Jest setup, ESM-native |
| Component tests | **React Testing Library** | Tests behavior, not implementation |
| API integration tests | **Supertest** | Tests the actual HTTP server against real logic |
| E2E tests | **Playwright** | Cross-browser, reliable for hash-based routing |
| Coverage | **c8** (via Vitest) | Ships with Vitest, no separate install |

---

## Priority 1 — Auth Flow Tests (Unit + Integration)

These cover the active security vulnerabilities. All must pass before Phase 3 code changes ship.

### OTP Tests (`backend/src/__tests__/auth.test.js`)

```js
import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import { createServer } from '../server.js';

describe('Email OTP auth', () => {
  let app;

  beforeEach(() => {
    app = createServer({ db: mockDB(), smtp: mockSMTP() });
  });

  it('rejects an incorrect OTP', async () => {
    // Send OTP
    await request(app).post('/api/auth/register/send-otp').send({ email: 'a@b.com' });

    // Attempt with wrong code
    const res = await request(app)
      .post('/api/auth/register/verify-otp')
      .send({ email: 'a@b.com', otp: '0000' });

    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/invalid/i);
  });

  it('rejects an expired OTP (simulate 6 minute old OTP)', async () => {
    const db = mockDB();
    const sixMinutesAgo = Date.now() - 6 * 60 * 1000;
    db.otps['a@b.com'] = { otp: '123456', expiresAt: sixMinutesAgo };
    app = createServer({ db, smtp: mockSMTP() });

    const res = await request(app)
      .post('/api/auth/register/verify-otp')
      .send({ email: 'a@b.com', otp: '123456' });

    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/expired/i);
  });

  it('OTP is invalidated after successful use (replay attack)', async () => {
    // After one successful verification, reuse should fail
  });

  it('does not return OTP value in any API response', async () => {
    const res = await request(app)
      .post('/api/auth/register/send-otp')
      .send({ email: 'a@b.com' });

    expect(JSON.stringify(res.body)).not.toMatch(/\d{4,6}/);
  });
});
```

### JWT Tests (`backend/src/__tests__/jwt.test.js`)

```js
describe('JWT', () => {
  it('verifies a token signed with the correct secret', () => {
    const token = jwt.sign({ userId: '123' }, 'test-secret');
    const payload = jwt.verify(token, 'test-secret');
    expect(payload.userId).toBe('123');
  });

  it('throws on token signed with wrong secret', () => {
    const token = jwt.sign({ userId: '123' }, 'secret-a');
    expect(() => jwt.verify(token, 'secret-b')).toThrow();
  });

  it('throws on expired token', () => {
    const token = jwt.sign({ userId: '123', exp: Math.floor(Date.now() / 1000) - 1 }, 'secret');
    expect(() => jwt.verify(token, 'secret')).toThrow();
  });
});
```

### Server Startup Tests

```js
describe('Server startup', () => {
  it('refuses to start without JWT_SECRET', () => {
    delete process.env.JWT_SECRET;
    expect(() => createServer()).toThrow(/JWT_SECRET/);
  });
});
```

---

## Priority 2 — Contacts API Tests (Integration)

```js
describe('Contacts CRUD', () => {
  it('creates a contact for authenticated user', async () => {
    const token = signTestToken({ userId: 'user1' });
    const res = await request(app)
      .post('/api/contacts')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Alice', phone: '+91 98765 43210', category: 'Family' });

    expect(res.status).toBe(201);
    expect(res.body.contact.userId).toBe('user1');
  });

  it('cannot read another user\'s contacts', async () => {
    // user1 creates a contact
    // user2 tries to GET /api/contacts
    // user2 should only see their own contacts
  });

  it('rejects contact without required fields', async () => {
    const res = await request(app)
      .post('/api/contacts')
      .set('Authorization', `Bearer ${signTestToken({ userId: 'user1' })}`)
      .send({ name: 'Alice' }); // missing phone and category

    expect(res.status).toBe(400);
  });
});
```

---

## Priority 3 — Component Tests (React Testing Library)

### Auth Component

```jsx
// frontend/src/__tests__/AuthView.test.jsx
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import AuthView from '../components/AuthView';

describe('AuthView', () => {
  it('shows OTP input after email is entered and form submitted', async () => {
    render(<AuthView onLogin={jest.fn()} />);

    fireEvent.change(screen.getByPlaceholderText(/email/i), {
      target: { value: 'test@example.com' }
    });
    fireEvent.click(screen.getByText(/send otp/i));

    await waitFor(() => {
      expect(screen.getByPlaceholderText(/enter.*otp/i)).toBeInTheDocument();
    });
  });

  it('does not expose OTP code in the DOM', async () => {
    render(<AuthView onLogin={jest.fn()} />);
    // Submit email
    // Verify no 4-6 digit code appears anywhere in the rendered output
    const html = document.body.innerHTML;
    expect(html).not.toMatch(/simulat/i);
  });

  it('calls onLogin with user data after successful OTP verification', async () => {
    const onLogin = vi.fn();
    // Mock fetch to return success on /api/auth/register/verify-otp
    render(<AuthView onLogin={onLogin} />);
    // ... complete flow
    await waitFor(() => expect(onLogin).toHaveBeenCalled());
  });
});
```

### FacultyDemoControl Gate Test

```jsx
describe('FacultyDemoControl', () => {
  it('is not visible when VITE_DEMO_MODE is false', () => {
    // Mock import.meta.env.VITE_DEMO_MODE = 'false'
    render(<App />);
    expect(screen.queryByTestId('faculty-demo-panel')).not.toBeInTheDocument();
  });

  it('is visible when VITE_DEMO_MODE is true', () => {
    // Mock import.meta.env.VITE_DEMO_MODE = 'true'
    render(<App />);
    expect(screen.getByTestId('faculty-demo-panel')).toBeInTheDocument();
  });
});
```

### AvatarCanvas Tests

```jsx
describe('AvatarCanvas', () => {
  it('renders without crashing when GLB fails to load', async () => {
    // Mock Three.js GLTFLoader to throw
    render(<AvatarCanvas gesture="hello" gender="male" />);
    // Should fall back to holographic wireframe, not crash
    await waitFor(() => {
      expect(screen.getByTestId('avatar-canvas')).toBeInTheDocument();
    });
  });
});
```

---

## Priority 4 — E2E Tests (Playwright)

### Full Registration Flow

```js
// e2e/auth.spec.js
import { test, expect } from '@playwright/test';

test('user can register with email OTP', async ({ page }) => {
  await page.goto('http://localhost:5173/#auth');
  await page.fill('[placeholder*="email" i]', 'e2e@test.com');
  await page.click('button:has-text("Send OTP")');
  
  // In test environment, use a test OTP seed
  // Server should accept a known OTP for the test email domain @test.com
  await page.fill('[placeholder*="OTP" i]', process.env.TEST_OTP || '999999');
  await page.click('button:has-text("Verify")');
  
  await expect(page).toHaveURL(/#dashboard/);
  await expect(page.locator('h1')).toContainText('Dashboard');
});

test('incorrect OTP shows error', async ({ page }) => {
  await page.goto('http://localhost:5173/#auth');
  // ...send OTP, then enter wrong code...
  await expect(page.locator('[role="alert"]')).toContainText(/invalid/i);
});
```

### Hash-Based Navigation

```js
test('back button works correctly with hash routing', async ({ page }) => {
  await page.goto('http://localhost:5173/#dashboard');
  await page.click('[data-view="learning"]');
  await expect(page).toHaveURL(/#learning/);
  
  await page.goBack();
  await expect(page).toHaveURL(/#dashboard/);
});
```

### SOS Emergency Contact Flow

```js
test('SOS sends WhatsApp link with GPS coordinates', async ({ page, context }) => {
  // Grant geolocation
  await context.grantPermissions(['geolocation']);
  await context.setGeolocation({ latitude: 17.385, longitude: 78.4867 });
  
  await page.goto('http://localhost:5173/#dashboard');
  // Navigate to SOS tab
  await page.click('[data-subview="sos"]');
  
  const [popup] = await Promise.all([
    page.waitForEvent('popup'),
    page.click('button:has-text("Send SOS")'),
  ]);
  
  expect(popup.url()).toContain('api.whatsapp.com');
  expect(popup.url()).toContain('17.385');
});
```

---

## Priority 5 — TF.js Model Caching Test

```js
// frontend/src/__tests__/gestureModel.test.js
import { describe, it, expect, vi } from 'vitest';

describe('Gesture model caching', () => {
  it('saves model to IndexedDB after first training', async () => {
    const mockTF = {
      loadLayersModel: vi.fn().mockRejectedValueOnce(new Error('not found')),
      // ... other mocks
    };
    
    await loadOrTrainModel(mockTF);
    
    expect(mockTF.loadLayersModel).toHaveBeenCalledWith('indexeddb://signvision-gesture-v1');
    // Expect model.save to have been called
  });

  it('loads model from IndexedDB on second call without training', async () => {
    const cachedModel = { predict: vi.fn() };
    const mockTF = {
      loadLayersModel: vi.fn().mockResolvedValue(cachedModel),
    };
    
    const model = await loadOrTrainModel(mockTF);
    expect(model).toBe(cachedModel);
  });
});
```

---

## Test File Structure

```
frontend/
  src/
    __tests__/
      AuthView.test.jsx
      DashboardView.test.jsx
      AvatarCanvas.test.jsx
      FacultyDemoControl.test.jsx
      gestureModel.test.js
e2e/
  auth.spec.js
  navigation.spec.js
  sos.spec.js
  contacts.spec.js

backend/
  src/
    __tests__/
      auth.test.js
      contacts.test.js
      jwt.test.js
      server-startup.test.js
```

---

## Setup Instructions

### Install Dependencies

```bash
# Backend test deps
npm install --save-dev vitest supertest

# Frontend test deps
cd frontend
npm install --save-dev vitest @testing-library/react @testing-library/jest-dom @testing-library/user-event jsdom

# E2E
npm install --save-dev playwright
npx playwright install chromium firefox
```

### Vitest Config (Frontend)

```js
// frontend/vite.config.js
export default defineConfig({
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/__tests__/setup.js']
  }
});

// frontend/src/__tests__/setup.js
import '@testing-library/jest-dom';
```

### Vitest Config (Backend)

```js
// vitest.config.js (root)
export default {
  test: {
    environment: 'node',
    include: ['backend/src/__tests__/**/*.test.js']
  }
};
```

### NPM Scripts

```json
"scripts": {
  "test": "vitest run",
  "test:watch": "vitest",
  "test:coverage": "vitest run --coverage",
  "test:e2e": "playwright test",
  "test:e2e:headed": "playwright test --headed",
  "test:all": "npm test; npm run test:e2e"
}
```

---

## Coverage Targets

| Module | Target Coverage | Rationale |
|--------|----------------|-----------|
| Auth flow (OTP, JWT, login, register) | **90%** | Active security risk |
| Contacts CRUD | **80%** | Data integrity |
| SOS logic | **70%** | Emergency feature — must work |
| Gesture model cache | **80%** | Performance regression prevention |
| AvatarCanvas | **40%** | Complex GL code; test crash paths |
| UI components | **60%** | Catch regressions in 2786-line monolith |

Run coverage with: `npm run test:coverage`

---

## Test Data and Fixtures

### Test OTP Strategy

The server should support a `TEST_MODE` environment variable that:
- Accepts a fixed OTP (`999999`) for emails ending in `@test.com`
- Does NOT send real emails or SMS in test mode

```js
// backend/src/auth/otp.js
const OTP_BYPASS_DOMAINS = process.env.TEST_MODE === 'true'
  ? ['test.com', 'playwright.local']
  : [];

const TEST_OTP = '999999';

function generateOTP(email) {
  if (OTP_BYPASS_DOMAINS.some(d => email.endsWith(d))) {
    return TEST_OTP;
  }
  return Math.floor(100000 + Math.random() * 900000).toString();
}
```

### Mock Factories

```js
// backend/src/__tests__/helpers/mocks.js
export function mockDB() {
  return {
    users: [],
    otps: {},
    contacts: [],
    read: () => this,
    write: () => {}
  };
}

export function mockSMTP() {
  return {
    sendMail: vi.fn().mockResolvedValue({ messageId: 'mock-id' })
  };
}

export function signTestToken(payload) {
  const secret = process.env.JWT_SECRET || 'test-secret-min-32-chars-for-testing';
  return jwt.sign({ ...payload, exp: Math.floor(Date.now() / 1000) + 3600 }, secret);
}
```

---

## Pre-Merge Test Gate

Tests that must pass before any PR merges:
1. `npm test` — all unit and integration tests green
2. `npm run test:coverage -- --reporter=text` — auth coverage >= 90%
3. `npm run test:e2e` — E2E flows pass in Chromium
4. No OTP values logged to console during any test run
