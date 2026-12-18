const crypto = require('crypto');

const VALID_USER_TYPES = ['student', 'deaf_user', 'teacher', 'public_user'];

function createRequestId() {
    return crypto.randomBytes(6).toString('hex');
}

function normalizeEmail(raw) {
    return typeof raw === 'string' ? raw.trim().toLowerCase() : '';
}

function isValidEmailFormat(email) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function validateRegistrationInput(body) {
    const { name, email, password, user_type } = body || {};
    if (typeof name !== 'string' || !name.trim()) {
        return { error: 'Full name is required', field: 'name', code: 'MISSING_NAME' };
    }
    const cleanName = name.trim();
    if (cleanName.length > 200) {
        return { error: 'Full name must be 200 characters or less', field: 'name', code: 'NAME_TOO_LONG' };
    }
    const cleanEmail = normalizeEmail(email);
    if (!cleanEmail) {
        return { error: 'Email address is required', field: 'email', code: 'MISSING_EMAIL' };
    }
    if (!isValidEmailFormat(cleanEmail)) {
        return { error: 'Invalid email address', field: 'email', code: 'INVALID_EMAIL' };
    }
    if (typeof password !== 'string' || !password) {
        return { error: 'Password is required', field: 'password', code: 'MISSING_PASSWORD' };
    }
    if (password.length < 8) {
        return { error: 'Password must be at least 8 characters', field: 'password', code: 'WEAK_PASSWORD_LENGTH' };
    }
    if (!/[A-Z]/.test(password)) {
        return { error: 'Password must contain at least one uppercase letter', field: 'password', code: 'WEAK_PASSWORD_UPPER' };
    }
    if (!/[a-z]/.test(password)) {
        return { error: 'Password must contain at least one lowercase letter', field: 'password', code: 'WEAK_PASSWORD_LOWER' };
    }
    if (!/[0-9]/.test(password)) {
        return { error: 'Password must contain at least one number', field: 'password', code: 'WEAK_PASSWORD_DIGIT' };
    }

    let safeUserType = 'public_user';
    if (user_type !== undefined && user_type !== null && String(user_type).trim() !== '') {
        const candidate = String(user_type).trim();
        if (!VALID_USER_TYPES.includes(candidate)) {
            return {
                error: `Invalid profile type. Allowed: ${VALID_USER_TYPES.join(', ')}`,
                field: 'user_type',
                code: 'INVALID_USER_TYPE'
            };
        }
        safeUserType = candidate;
    }

    return {
        name: cleanName,
        email: cleanEmail,
        password,
        user_type: safeUserType
    };
}

function summarizeErrorForLog(error) {
    if (!error) return 'unknown_error';
    const code = error.code ? `[${error.code}] ` : '';
    const msg = String(error.message || error || '');
    if (/<!doctype html|<html/i.test(msg)) {
        const titleMatch = msg.match(/<title>([^<]{1,120})<\/title>/i);
        const cfStatus = titleMatch ? titleMatch[1].trim() : 'HTML error page from upstream proxy';
        return `${code}${cfStatus}`;
    }
    return `${code}${msg.replace(/\s+/g, ' ').trim().slice(0, 180)}`;
}

function classifySupabaseError(error) {
    if (!error) return null;
    const code = String(error.code || '');
    const msg = String(error.message || error || '');
    const status = Number(error.status || error.statusCode || 0);

    if (code === '23505') {
        return {
            transient: false,
            httpStatus: 409,
            code: 'EMAIL_ALREADY_REGISTERED',
            message: 'Email address already registered'
        };
    }
    if (code === 'PGRST116') {
        return {
            transient: false,
            httpStatus: 409,
            code: 'EMAIL_CONFLICT',
            message: 'Email address already registered'
        };
    }

    const isTransientHtmlOrUpstream =
        /<!doctype html|<html|error code 52\d|invalid ssl certificate|hibernation-pool|502 bad gateway|503 service|504 gateway/i.test(msg) ||
        /fetch failed|econnreset|etimedout|econnrefused|enotfound|ehostunreach|socket|network|timeout|abort/i.test(msg) ||
        (status >= 502 && status <= 526);

    if (isTransientHtmlOrUpstream) {
        return {
            transient: true,
            httpStatus: 503,
            code: 'DB_TEMPORARILY_UNAVAILABLE',
            message: 'Account database is waking up or temporarily unavailable. Please retry.'
        };
    }

    if (
        /invalid api key|jwt|permission denied|pgrst301|relation .* does not exist/i.test(msg) ||
        status === 401 ||
        status === 403
    ) {
        return {
            transient: false,
            httpStatus: 503,
            code: 'DB_CONFIG_ERROR',
            message: 'Account registration service is misconfigured on the server.'
        };
    }

    return {
        transient: false,
        httpStatus: 503,
        code: 'DB_ERROR',
        message: 'Account database error. Please retry shortly.'
    };
}

async function runSupabaseWithRetry(fn, options = {}) {
    const maxAttempts = options.maxAttempts || 4;
    const baseDelayMs = options.baseDelayMs !== undefined ? options.baseDelayMs : 600;
    const sleepFn = options.sleepFn || ((ms) => new Promise((r) => setTimeout(r, ms)));

    let lastResult = null;
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
        try {
            const res = await fn();
            lastResult = res;
            if (!res || !res.error) return res;
            const info = classifySupabaseError(res.error);
            if (!info || !info.transient || attempt >= maxAttempts) {
                return res;
            }
        } catch (err) {
            lastResult = { error: err };
            const info = classifySupabaseError(err);
            if (!info || !info.transient || attempt >= maxAttempts) {
                return lastResult;
            }
        }
        if (baseDelayMs > 0) {
            await sleepFn(baseDelayMs * attempt);
        }
    }
    return lastResult;
}

module.exports = {
    VALID_USER_TYPES,
    createRequestId,
    normalizeEmail,
    isValidEmailFormat,
    validateRegistrationInput,
    summarizeErrorForLog,
    classifySupabaseError,
    runSupabaseWithRetry
};
