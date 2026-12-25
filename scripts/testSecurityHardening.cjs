// scripts/testSecurityHardening.cjs
// Automated Security & Vulnerability Remediation Verification Suite

const assert = require('assert');

async function runSecurityTests() {
  console.log('=== STARTING ENTERPRISE SECURITY & DAST AUDIT SUITE ===\n');
  const sec = await import('../api/_security.js');

  let passed = 0;
  let total = 0;

  function test(name, fn) {
    total++;
    try {
      fn();
      console.log(`[PASS] ${name}`);
      passed++;
    } catch (err) {
      console.error(`[FAIL] ${name}:`, err.message);
    }
  }

  // 1. CORS Origin Validation (VULN-02 remediation)
  test('CORS: Allows legitimate production origin', () => {
    assert.strictEqual(sec.isAllowedOrigin('https://centuryjoy-sales-hub.vercel.app'), true);
  });

  test('CORS: Allows legitimate preview deployments', () => {
    assert.strictEqual(sec.isAllowedOrigin('https://centuryjoy-sales-hub-git-master-kushalkars-projects.vercel.app'), true);
  });

  test('CORS: Allows local dev servers', () => {
    assert.strictEqual(sec.isAllowedOrigin('http://localhost:5173'), true);
    assert.strictEqual(sec.isAllowedOrigin('http://127.0.0.1:4173'), true);
  });

  test('CORS: Rejects malicious subdomain hijacking attempts', () => {
    assert.strictEqual(sec.isAllowedOrigin('https://evil-centuryjoy.vercel.app'), false);
    assert.strictEqual(sec.isAllowedOrigin('https://attacker-kushalkar.vercel.app'), false);
    assert.strictEqual(sec.isAllowedOrigin('https://mycenturyjoy.vercel.app'), false);
    assert.strictEqual(sec.isAllowedOrigin('https://phishing-site.com'), false);
  });

  // 2. Anti-Timing Constant-Time Equality (VULN-04 remediation)
  test('Crypto: Constant-time comparison verifies exact match', () => {
    assert.strictEqual(sec.constantTimeCompare('secret-token-12345', 'secret-token-12345'), true);
  });

  test('Crypto: Constant-time comparison rejects length mismatches safely', () => {
    assert.strictEqual(sec.constantTimeCompare('short', 'much-longer-secret-token'), false);
    assert.strictEqual(sec.constantTimeCompare('', 'secret'), false);
    assert.strictEqual(sec.constantTimeCompare(null, 'secret'), false);
  });

  // 3. DRM Anti-Tamper Rule 22 Header Verification
  test('DRM: Watermark cryptographic signature verification succeeds with canonical token', () => {
    const mockReq = { headers: { 'x-cj-integrity-token': sec.CANONICAL_INTEGRITY_SIGNATURE } };
    assert.strictEqual(sec.verifyWatermarkIntegrityHeader(mockReq), true);
  });

  test('DRM: Watermark cryptographic signature verification fails on missing or forged token', () => {
    assert.strictEqual(sec.verifyWatermarkIntegrityHeader({ headers: {} }), false);
    assert.strictEqual(sec.verifyWatermarkIntegrityHeader({ headers: { 'x-cj-integrity-token': 'forged_fake_sig' } }), false);
  });

  // 4. Admin Key Fail-Closed & Deprecation of Hardcoded Backdoor (VULN-01 remediation)
  test('Auth: Rejects hardcoded CP-DEV-2026 bypass on backend API', () => {
    const req = { headers: { authorization: 'Bearer CP-DEV-2026' } };
    // In production (or configured key environment), CP-DEV-2026 must be rejected
    const prevKey = process.env.ADMIN_KEY;
    const prevEnv = process.env.NODE_ENV;
    try {
      process.env.NODE_ENV = 'production';
      process.env.ADMIN_KEY = 'super-strong-production-admin-key-7777';
      assert.strictEqual(sec.verifyAdminAuthorization(req), false);
    } finally {
      process.env.ADMIN_KEY = prevKey;
      process.env.NODE_ENV = prevEnv;
    }
  });

  test('Auth: Validates genuine ADMIN_KEY safely', () => {
    const prevKey = process.env.ADMIN_KEY;
    const prevEnv = process.env.NODE_ENV;
    try {
      process.env.NODE_ENV = 'production';
      process.env.ADMIN_KEY = 'enterprise-secret-key-2026';
      const req = { headers: { 'x-admin-key': 'enterprise-secret-key-2026' } };
      assert.strictEqual(sec.verifyAdminAuthorization(req), true);

      const bearerReq = { headers: { authorization: 'Bearer enterprise-secret-key-2026' } };
      assert.strictEqual(sec.verifyAdminAuthorization(bearerReq), true);

      const invalidReq = { headers: { 'x-admin-key': 'wrong-key' } };
      assert.strictEqual(sec.verifyAdminAuthorization(invalidReq), false);
    } finally {
      process.env.ADMIN_KEY = prevKey;
      process.env.NODE_ENV = prevEnv;
    }
  });

  // 5. Anti-IP-Spoofing Trusted Address Resolution (VULN-03 remediation)
  test('IP Resolution: Prioritizes trusted edge headers (x-real-ip / x-vercel-ip)', () => {
    const req1 = {
      headers: {
        'x-forwarded-for': 'attacker-spoofed-ip, 198.51.100.1',
        'x-real-ip': '203.0.113.195'
      }
    };
    assert.strictEqual(sec.getTrustedClientIp(req1), '203.0.113.195');

    const req2 = {
      headers: {
        'x-forwarded-for': 'attacker-spoofed-ip, 198.51.100.55'
      }
    };
    // Takes rightmost trusted proxy hop
    assert.strictEqual(sec.getTrustedClientIp(req2), '198.51.100.55');
  });

  // 6. Input Sanitization & HTML Entity Encoding (VULN-05 & VULN-06 remediation)
  test('Sanitization: HTML entity encoding neutralizes XSS vectors', () => {
    const payload = '<script>alert(1)</script><img src=x onerror=alert(2)>';
    const escaped = sec.escapeHtml(payload);
    assert.strictEqual(escaped.includes('<script>'), false);
    assert.strictEqual(escaped.includes('<img'), false);
    assert.strictEqual(escaped, '&lt;script&gt;alert(1)&lt;&#x2F;script&gt;&lt;img src=x onerror=alert(2)&gt;');
  });

  test('Sanitization: Blocks prototype pollution keys', () => {
    const malicious = JSON.parse('{"__proto__": {"polluted": true}, "name": "Kushal Kar"}');
    const sanitized = sec.sanitizePayload(malicious);
    assert.strictEqual(sanitized.__proto__.polluted, undefined);
    assert.strictEqual(sanitized.name, 'Kushal Kar');
  });

  console.log(`\n=== RESULTS: ${passed}/${total} SECURITY TESTS PASSED ===\n`);
  if (passed !== total) {
    process.exit(1);
  }
}

runSecurityTests().catch((err) => {
  console.error('Test execution fatal error:', err);
  process.exit(1);
});
