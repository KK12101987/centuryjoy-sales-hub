// scripts/testFatalAlertEndpoint.cjs
// Automated DAST and validation test for api/send-fatal-alert.js

const http = require('http');

async function runTests() {
  console.log('=== TESTING API/SEND-FATAL-ALERT ENDPOINT ===\n');

  // Dynamically import handler
  const { default: handler } = await import('../api/send-fatal-alert.js');
  const {
    CANONICAL_INTEGRITY_SIGNATURE,
    SESSION_COOKIE_NAME,
    signSessionToken
  } = await import('../api/_security.js');

  const prevSessionSecret = process.env.SESSION_SECRET;
  const prevSmtpEnv = {
    SMTP_USER: process.env.SMTP_USER,
    SMTP_PASS: process.env.SMTP_PASS,
    GMAIL_USER: process.env.GMAIL_USER,
    GMAIL_PASS: process.env.GMAIL_PASS
  };
  if (!process.env.SESSION_SECRET || process.env.SESSION_SECRET.length < 16) {
    process.env.SESSION_SECRET = 'test-fatal-alert-session-secret-2026';
  }
  const sessionToken = signSessionToken({
    purpose: 'session',
    sessionId: 'test-fatal-alert-session',
    email: 'kushal.centuryply@gmail.com',
    role: 'admin',
    name: 'Kushal Kar'
  });
  const authCookie = `${SESSION_COOKIE_NAME}=${encodeURIComponent(sessionToken)}`;

  function createMockRes() {
    let statusCode = 200;
    const headers = {};
    let responseBody = null;

    return {
      status(code) {
        statusCode = code;
        return this;
      },
      setHeader(k, v) {
        headers[k] = v;
      },
      getHeader(k) {
        return headers[k];
      },
      removeHeader(k) {
        delete headers[k];
      },
      json(data) {
        responseBody = data;
        return this;
      },
      end(data) {
        if (data) responseBody = data;
        return this;
      },
      _getStatus: () => statusCode,
      _getHeaders: () => headers,
      _getBody: () => responseBody
    };
  }

  try {
    // TEST 1: Reject request without DRM token (Rule 22 / CWE-798)
    {
      const req = {
        method: 'POST',
        headers: {},
        body: { to: ['kushal.centuryply@gmail.com'] }
      };
      const res = createMockRes();
      await handler(req, res);
      if (res._getStatus() === 403) {
        console.log('[PASS] Test 1: Rejects request missing DRM integrity token (403)');
      } else {
        console.error(`[FAIL] Test 1: Expected 403, got ${res._getStatus()}`);
        process.exit(1);
      }
    }

    // TEST 1b: Reject request with valid DRM token but missing cj_session cookie (401)
    {
      const req = {
        method: 'POST',
        headers: {
          'x-cj-integrity-token': CANONICAL_INTEGRITY_SIGNATURE
        },
        body: { to: ['kushal.centuryply@gmail.com'] }
      };
      const res = createMockRes();
      await handler(req, res);
      if (res._getStatus() === 401) {
        console.log('[PASS] Test 1b: Rejects request missing cj_session cookie (401)');
      } else {
        console.error(`[FAIL] Test 1b: Expected 401, got ${res._getStatus()}`);
        process.exit(1);
      }
    }

    // TEST 2: Reject request without recipients (CWE-20)
    {
      const req = {
        method: 'POST',
        headers: {
          'x-cj-integrity-token': CANONICAL_INTEGRITY_SIGNATURE,
          cookie: authCookie,
          'x-real-ip': '127.0.0.1'
        },
        body: {
          to: []
        }
      };
      const res = createMockRes();
      await handler(req, res);
      if (res._getStatus() === 400) {
        console.log('[PASS] Test 2: Rejects empty or invalid TO recipient list (400)');
      } else {
        console.error(`[FAIL] Test 2: Expected 400, got ${res._getStatus()}`);
        process.exit(1);
      }
    }

    // TEST 3: Safe fallback when SMTP credentials are not configured in environment
    {
      delete process.env.SMTP_USER;
      delete process.env.SMTP_PASS;
      delete process.env.GMAIL_USER;
      delete process.env.GMAIL_PASS;

      const req = {
        method: 'POST',
        headers: {
          'x-cj-integrity-token': CANONICAL_INTEGRITY_SIGNATURE,
          cookie: authCookie,
          'x-real-ip': '127.0.0.1'
        },
        body: {
          to: ['kushal.centuryply@gmail.com'],
          cc: ['arindam.centuryply@gmail.com'],
          auditId: '1796015132037',
          rmName: 'Jyotirmayee Sardar',
          teamName: 'Catlyst-II',
          captainName: 'Nasima Banu',
          managerName: 'Surajit Laha',
          auditorName: 'Kushal Kar',
          breachedParams: ['CRM Update (Fatal)'],
          pointerMissed: 'CRM Update: Incorrect / no meeting info update',
          observation: 'Mandatory CRM adherence required.'
        }
      };
      const res = createMockRes();
      await handler(req, res);
      const body = res._getBody();
      if (res._getStatus() === 200 && body.success === true && body.delivered === false && body.mode === 'test_fallback') {
        console.log('[PASS] Test 3: Safe fallback mode active when SMTP credentials unset (200 with test_fallback)');
        console.log('       Normalized recipients:', body.details.to, 'CC:', body.details.cc);
      } else {
        console.error(`[FAIL] Test 3: Unexpected response:`, res._getStatus(), body);
        process.exit(1);
      }
    }
  } finally {
    if (prevSessionSecret === undefined) delete process.env.SESSION_SECRET;
    else process.env.SESSION_SECRET = prevSessionSecret;

    for (const [k, v] of Object.entries(prevSmtpEnv)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
  }

  console.log('\n=== ALL FATAL ALERT ENDPOINT TESTS PASSED ===');
}

runTests().catch(err => {
  console.error('Test suite error:', err);
  process.exit(1);
});
