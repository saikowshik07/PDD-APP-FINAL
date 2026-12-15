const { describe, it, beforeEach, after } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');

process.env.JWT_SECRET = process.env.JWT_SECRET || 'test_jwt_secret_for_automated_regression_suite_64chars_minimum_ok';

const { app, __setSupabaseForTest } = require('../server');
const { classifySupabaseError, runSupabaseWithRetry, validateRegistrationInput } = require('../auth_helpers');

const CF_526_HTML = '<!DOCTYPE html><html><head><title>supabase.co | 526: Invalid SSL certificate</title></head><body>hibernation-pool-ap-south-1.supabase.com</body></html>';

function createMockSupabase(options = {}) {
    const users = options.initialUsers ? [...options.initialUsers] : [];
    let lookupCalls = 0;

    return {
        users,
        from(table) {
            assert.equal(table, 'users');
            const state = { filters: [], mode: 'select', insertPayload: null, updatePayload: null };
            const builder = {
                select() { return builder; },
                eq(col, val) { state.filters.push({ op: 'eq', col, val }); return builder; },
                ilike(col, val) { state.filters.push({ op: 'ilike', col, val }); return builder; },
                limit(n) { state.limit = n; return builder; },
                insert(row) { state.mode = 'insert'; state.insertPayload = row; return builder; },
                update(patch) { state.mode = 'update'; state.updatePayload = patch; return builder; },
                async maybeSingle() {
                    const res = await exec();
                    return { data: Array.isArray(res.data) ? (res.data[0] || null) : res.data, error: res.error };
                },
                async single() {
                    const res = await exec();
                    return { data: Array.isArray(res.data) ? res.data[0] : res.data, error: res.error };
                },
                then(resolve, reject) {
                    return exec().then(resolve, reject);
                }
            };

            async function exec() {
                if (state.mode === 'select') {
                    lookupCalls += 1;
                    if (typeof options.onSelect === 'function') {
                        const override = await options.onSelect(lookupCalls, state);
                        if (override) return override;
                    }
                    let matched = users.filter((u) => state.filters.every((f) => {
                        const actual = String(u[f.col] || '');
                        if (f.op === 'ilike') return actual.toLowerCase() === String(f.val).toLowerCase();
                        return actual === String(f.val);
                    }));
                    if (state.limit) matched = matched.slice(0, state.limit);
                    return { data: matched, error: null };
                }

                if (state.mode === 'insert') {
                    if (typeof options.onInsert === 'function') {
                        const override = await options.onInsert(state.insertPayload);
                        if (override) return override;
                    }
                    const dup = users.find((u) => u.email.toLowerCase() === state.insertPayload.email.toLowerCase());
                    if (dup) {
                        return { data: null, error: { code: '23505', message: 'duplicate key value violates unique constraint "users_email_key"' } };
                    }
                    const saved = { ...state.insertPayload };
                    users.push(saved);
                    return { data: saved, error: null };
                }

                if (state.mode === 'update') {
                    const idFilter = state.filters.find((f) => f.col === 'id');
                    const row = users.find((u) => idFilter && u.id === idFilter.val);
                    if (row) Object.assign(row, state.updatePayload);
                    return { data: row ? [row] : [], error: null };
                }
                return { data: null, error: null };
            }

            return builder;
        }
    };
}

let server;
let baseUrl;

async function startTestServer() {
    if (server) return;
    await new Promise((resolve) => {
        server = http.createServer(app);
        server.listen(0, '127.0.0.1', () => {
            const addr = server.address();
            baseUrl = `http://127.0.0.1:${addr.port}`;
            resolve();
        });
    });
}

async function reqJson(path, method = 'GET', body = null, token = null) {
    await startTestServer();
    const headers = { 'Content-Type': 'application/json' };
    if (token) headers.Authorization = `Bearer ${token}`;
    const res = await fetch(`${baseUrl}${path}`, {
        method,
        headers,
        body: body ? JSON.stringify(body) : undefined
    });
    const text = await res.text();
    return { status: res.status, data: text ? JSON.parse(text) : {} };
}

describe('Registration regression & resilience suite', () => {
    beforeEach(async () => {
        await startTestServer();
    });

    after(() => {
        if (server) server.close();
    });

    it('classifies Cloudflare 526 hibernation HTML as transient DB_TEMPORARILY_UNAVAILABLE', () => {
        const classified = classifySupabaseError({ message: CF_526_HTML });
        assert.equal(classified.transient, true);
        assert.equal(classified.httpStatus, 503);
        assert.equal(classified.code, 'DB_TEMPORARILY_UNAVAILABLE');
    });

    it('retries transient Cloudflare 526 error during registration and succeeds when DB wakes', async () => {
        const mock = createMockSupabase({
            onSelect: async (callNum) => {
                if (callNum === 1) return { data: null, error: { message: CF_526_HTML } };
                return null;
            }
        });
        __setSupabaseForTest(mock, null);

        const reg = await reqJson('/api/auth/register', 'POST', {
            name: 'Wake Recovery',
            email: '  Wake.User@Example.COM  ',
            password: 'UserPass!2026',
            user_type: 'public_user'
        });
        assert.equal(reg.status, 201);
        assert.equal(reg.data.user.email, 'wake.user@example.com');
        assert.equal(reg.data.user.user_type, 'public_user');

        const prof = await reqJson('/api/users/profile', 'GET', null, reg.data.token);
        assert.equal(prof.status, 200);
        assert.equal(prof.data.email, 'wake.user@example.com');
    });

    it('reproduces persistent 526 lookup outage cleanly with 503 + request_id + health registration_ready=false', async () => {
        const mock = createMockSupabase({
            onSelect: async () => ({ data: null, error: { message: CF_526_HTML } })
        });
        __setSupabaseForTest(mock, null);

        const health = await reqJson('/api/health');
        assert.equal(health.status, 200);
        assert.equal(health.data.registration_ready, false);
        assert.equal(health.data.db_reachable, false);

        const reg = await reqJson('/api/auth/register', 'POST', {
            name: 'General Public',
            email: 'outage@example.com',
            password: 'UserPass!2026',
            user_type: 'public_user'
        });
        assert.equal(reg.status, 503);
        assert.equal(reg.data.code, 'DB_TEMPORARILY_UNAVAILABLE');
        assert.ok(reg.data.request_id);
        assert.ok(!JSON.stringify(reg.data).includes('<html'));
        assert.notEqual(reg.data.error, 'Registration lookup failed');
    });

    it('validates all selectable profile types and rejects invalid user_type or email', async () => {
        const mock = createMockSupabase();
        __setSupabaseForTest(mock, null);

        const badType = await reqJson('/api/auth/register', 'POST', {
            name: 'Bad Role',
            email: 'badrole@example.com',
            password: 'UserPass!2026',
            user_type: 'admin_superuser'
        });
        assert.equal(badType.status, 400);
        assert.equal(badType.data.field, 'user_type');

        for (const role of ['deaf_user', 'student', 'teacher', 'public_user']) {
            const r = await reqJson('/api/auth/register', 'POST', {
                name: `User ${role}`,
                email: `${role}@example.com`,
                password: 'UserPass!2026',
                user_type: role
            });
            assert.equal(r.status, 201);
            assert.equal(r.data.user.user_type, role);
        }
    });

    it('enforces email uniqueness across case/whitespace and simultaneous requests', async () => {
        // Delay lookup slightly so two simultaneous requests both pass pre-lookup and hit 23505 race handling
        const mock = createMockSupabase({
            onSelect: async () => {
                await new Promise((r) => setTimeout(r, 30));
                return null;
            }
        });
        __setSupabaseForTest(mock, null);

        const [r1, r2] = await Promise.all([
            reqJson('/api/auth/register', 'POST', {
                name: 'Race One',
                email: 'Race.User@Example.com',
                password: 'UserPass!2026',
                user_type: 'public_user'
            }),
            reqJson('/api/auth/register', 'POST', {
                name: 'Race Two',
                email: '  race.user@example.com ',
                password: 'UserPass!2026',
                user_type: 'public_user'
            })
        ]);

        const statuses = [r1.status, r2.status].sort();
        assert.deepEqual(statuses, [201, 409]);
        assert.equal(mock.users.length, 1);

        // Sequential duplicate also returns 409 and login still works
        const dup = await reqJson('/api/auth/register', 'POST', {
            name: 'Race Three',
            email: 'RACE.USER@example.com',
            password: 'UserPass!2026',
            user_type: 'public_user'
        });
        assert.equal(dup.status, 409);

        const login = await reqJson('/api/auth/login', 'POST', {
            email: '  RACE.USER@example.com',
            password: 'UserPass!2026'
        });
        assert.equal(login.status, 200);
        assert.ok(login.data.token);

        const unauthProfile = await reqJson('/api/users/profile');
        assert.equal(unauthProfile.status, 401);

        const profileRes = await fetch(`${baseUrl}/api/users/profile`, {
            headers: { Authorization: `Bearer ${login.data.token}` }
        });
        const profile = await profileRes.json();
        assert.equal(profileRes.status, 200);
        assert.equal(profile.email, 'race.user@example.com');
        assert.equal(profile.user_type, 'public_user');
    });

    it('refuses flat-file silent fallback when Supabase config issue exists', async () => {
        __setSupabaseForTest(null, 'Supabase configuration missing in production environment.');

        const health = await reqJson('/api/health');
        assert.equal(health.data.registration_ready, false);

        const reg = await reqJson('/api/auth/register', 'POST', {
            name: 'No Config',
            email: 'noconfig@example.com',
            password: 'UserPass!2026',
            user_type: 'public_user'
        });
        assert.equal(reg.status, 503);
        assert.equal(reg.data.code, 'REGISTRATION_CONFIG_MISSING');
    });
});
