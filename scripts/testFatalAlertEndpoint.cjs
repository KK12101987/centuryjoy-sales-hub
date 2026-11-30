// scripts/testFatalAlertEndpoint.cjs
// Automated DAST and validation test for api/send-fatal-alert.js

const http = require('http');

async function runTests() {
  console.log('=== TESTING API/SEND-FATAL-ALERT ENDPOINT ===\n');

  // Dynamically import handler
  const { default: handler } = await import('../api/send-fatal-alert.js');
  const { CANONICAL_INTEGRITY_SIGNATURE } = await import('../api/_security.js');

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

  // TEST 2: Reject request without recipients (CWE-20)
  {
    const req = {
      method: 'POST',
      headers: {
        'x-cj-integrity-token': CANONICAL_INTEGRITY_SIGNATURE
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
    const req = {
      method: 'POST',
      headers: {
        'x-cj-integrity-token': CANONICAL_INTEGRITY_SIGNATURE,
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

  console.log('\n=== ALL FATAL ALERT ENDPOINT TESTS PASSED ===');
}

runTests().catch(err => {
  console.error('Test suite error:', err);
  process.exit(1);
});
