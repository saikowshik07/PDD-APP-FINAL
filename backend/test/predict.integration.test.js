const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const BASE_URL = (process.env.API_BASE_URL || 'http://127.0.0.1:5000').replace(/\/+$/, '');
const REPO_ROOT = path.resolve(__dirname, '../..');

function readFixtureBase64(relPath) {
    return fs.readFileSync(path.join(REPO_ROOT, relPath)).toString('base64');
}

describe('Live backend API & real ISL/ASL model integration', () => {
    it('verifies health, both ISL/ASL model readiness, auth profile, and labelled predictions', async () => {
        const healthRes = await fetch(`${BASE_URL}/api/health`);
        assert.equal(healthRes.status, 200);
        const health = await healthRes.json();
        assert.equal(health.status, 'ok');

        const modelsRes = await fetch(`${BASE_URL}/api/models/status`);
        assert.equal(modelsRes.status, 200);
        const models = await modelsRes.json();
        assert.equal(models.ready, true);
        assert.equal(models.models?.isl?.ready, true, 'ISL model must be ready');
        assert.equal(models.models?.asl?.ready, true, 'ASL model must be ready');

        const email = `ci_predict_${Date.now()}@signvision.local`;
        const password = 'PredictQaPass123!';

        const regRes = await fetch(`${BASE_URL}/api/auth/register`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                name: 'Prediction QA User',
                email,
                password,
                user_type: 'public_user'
            })
        });
        assert.equal(regRes.status, 201);
        const reg = await regRes.json();
        assert.ok(reg.token);

        const profileRes = await fetch(`${BASE_URL}/api/users/profile`, {
            headers: { Authorization: `Bearer ${reg.token}` }
        });
        assert.equal(profileRes.status, 200);
        const profile = await profileRes.json();
        assert.equal(profile.email, email);

        const islRes = await fetch(`${BASE_URL}/api/predict`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${reg.token}`
            },
            body: JSON.stringify({
                language: 'ISL',
                image_base64: readFixtureBase64('backend/sign_media/isl/H.jpg'),
                source: 'upload'
            })
        });
        assert.equal(islRes.status, 200);
        const isl = await islRes.json();
        assert.equal(isl.supported, true);
        assert.equal(isl.prediction, 'H');
        assert.ok(isl.confidence >= 0.65, `Expected ISL confidence >= 0.65, got ${isl.confidence}`);

        const aslRes = await fetch(`${BASE_URL}/api/predict`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${reg.token}`
            },
            body: JSON.stringify({
                language: 'ASL',
                image_base64: readFixtureBase64('backend/sign_media/asl/L.jpg'),
                source: 'upload'
            })
        });
        assert.equal(aslRes.status, 200);
        const asl = await aslRes.json();
        assert.equal(asl.supported, true);
        assert.equal(asl.prediction, 'L');
        assert.ok(asl.confidence >= 0.65, `Expected ASL confidence >= 0.65, got ${asl.confidence}`);
    });
});
