// src/index.js
// Cloudflare Workers entry point - Single Worker handling all API routes
// No serverless function limit - serves all routes under one Worker

import { 
  applyCorsHeaders, 
  checkRateLimit, 
  getTrustedClientIp, 
  verifyWatermarkIntegrityHeader, 
  sanitizePayload, 
  sendSanitizedError, 
  signSessionToken, 
  verifySessionToken, 
  verifySessionCookie, 
  setSessionCookie, 
  clearSessionCookie, 
  hashPassword, 
  verifyPasswordHash 
} from '../api/_security.js';

import { 
  readDomain, 
  updateDomain, 
  sanitizeUserForClient,
  getStorageBackend,
  BLOB_PATHS
} from '../api/_store.js';

// KV Store bindings from wrangler.toml
// GOVERNANCE, TICKETS, TELEPHONY, QA_OPS, SESSIONS

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const pathname = url.pathname;
    
    // Apply CORS headers
    const corsHeaders = {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-CSRF-Token, Cookie',
      'Access-Control-Allow-Credentials': 'true'
    };
    
    // Handle OPTIONS preflight
    if (request.method === 'OPTIONS') {
      return new Response(null, { 
        status: 200, 
        headers: corsHeaders 
      });
    }
    
    // Route: /auth
    if (pathname === '/auth' || pathname === '/api/auth') {
      return handleAuth(request, env, corsHeaders);
    }
    
    // Route: /state
    if (pathname === '/state' || pathname === '/api/state') {
      return handleState(request, env, corsHeaders);
    }
    
    // Route: /mutate
    if (pathname === '/mutate' || pathname === '/api/mutate') {
      return handleMutate(request, env, corsHeaders);
    }
    
    // Route: /sync-governance
    if (pathname === '/sync-governance' || pathname === '/api/sync-governance') {
      return handleSyncGovernance(request, env, corsHeaders);
    }
    
    // Route: /prod-consolidated
    if (pathname === '/prod-consolidated' || pathname === '/api/prod-consolidated') {
      return handleProdConsolidated(request, env, corsHeaders);
    }
    
    // Route: /backup
    if (pathname === '/backup' || pathname === '/api/backup') {
      return handleBackup(request, env, corsHeaders);
    }
    
    // Route: /audio-proxy
    if (pathname === '/audio-proxy' || pathname === '/api/audio-proxy') {
      return handleAudioProxy(request, env, corsHeaders);
    }
    
    // Static assets (if needed)
    if (pathname === '/' || pathname === '/index.html') {
      return handleIndex(request, env, corsHeaders);
    }
    
    return new Response(JSON.stringify({ error: 'Not found' }), {
      status: 404,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });
  }
};

// ============================================================
// Auth Handler
// ============================================================
async function handleAuth(request, env, corsHeaders) {
  try {
    const governance = await readDomain('governance', env);
    const publicModulesConfig = governance?.data?.publicModulesConfig || {
      consolidated: false,
      divisions: false,
      l2: true,
      productivity: false,
      qa: false
    };
    
    const session = verifySessionCookie(request);
    
    if (request.method === 'GET') {
      if (!session || !session.email) {
        return new Response(JSON.stringify({
          authenticated: false,
          user: null,
          publicModulesConfig
        }), {
          status: 200,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        });
      }
      
      const users = governance?.data?.users || [];
      const fresh = users.find(u => 
        (u.email || '').toLowerCase() === session.email.toLowerCase()
      );
      
      if (!fresh || fresh.status === 'suspended') {
        return new Response(JSON.stringify({
          authenticated: false,
          user: null,
          publicModulesConfig
        }), {
          status: 200,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        });
      }
      
      return new Response(JSON.stringify({
        authenticated: true,
        user: sanitizeUserForClient(fresh),
        publicModulesConfig
      }), {
        status: 200,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }
    
    return new Response(JSON.stringify({ error: 'Method not allowed' }), {
      status: 405,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });
    
  } catch (err) {
    console.error('Auth error:', err);
    return new Response(JSON.stringify({ error: 'Authentication service failed' }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });
  }
}

// ============================================================
// State Handler
// ============================================================
async function handleState(request, env, corsHeaders) {
  if (request.method !== 'GET') {
    return new Response(JSON.stringify({ error: 'Method not allowed' }), {
      status: 405,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });
  }
  
  try {
    const governance = await readDomain('governance', env);
    const tickets = await readDomain('l2_tickets', env);
    
    return new Response(JSON.stringify({
      governance: governance?.data || null,
      tickets: tickets?.data || null
    }), {
      status: 200,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });
  } catch (err) {
    console.error('State error:', err);
    return new Response(JSON.stringify({ error: 'State read failed' }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });
  }
}

// ============================================================
// Mutate Handler
// ============================================================
async function handleMutate(request, env, corsHeaders) {
  if (request.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Method not allowed' }), {
      status: 405,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });
  }
  
  try {
    const body = await request.json();
    // TODO: Implement mutation logic from original mutate.js
    return new Response(JSON.stringify({ success: true, data: body }), {
      status: 200,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });
  } catch (err) {
    console.error('Mutate error:', err);
    return new Response(JSON.stringify({ error: err.message }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });
  }
}

// ============================================================
// Sync Governance Handler
// ============================================================
async function handleSyncGovernance(request, env, corsHeaders) {
  if (request.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Method not allowed' }), {
      status: 405,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });
  }
  
  try {
    // Read governance from KV
    let governanceData = null;
    
    // Try multiple KV namespace names
    for (const ns of ['GOVERNANCE', 'GOV', 'governance']) {
      try {
        const val = await env[ns].get('governance', { cacheTtl: 0 });
        if (val) {
          const text = typeof val === 'string' ? val : await ((val.arrayBuffer ? val.arrayBuffer() : Promise.resolve(val)).then(buf => Buffer.from(buf).toString('utf8')));
          governanceData = JSON.parse(text);
          break;
        }
      } catch { /* continue */ }
    }
    
    if (!governanceData) {
      // Initialize empty governance
      governanceData = {
        governanceSyncVersion: '2026-12-cloudflare-migration',
        users: [],
        loginLogs: [],
        hierarchy: { tree: {} },
        rmDirectory: [],
        customTeams: [],
        removedTeams: [],
        lastOffboardAction: null,
        publicModulesConfig: {
          consolidated: false,
          divisions: false,
          l2: true,
          productivity: false,
          qa: false,
          qc_insights: false,
          training: true
        }
      };
    }
    
    // Apply governance sync logic
    const freshHierarchy = JSON.parse(JSON.stringify(governanceData.hierarchy || { tree: {} }));
    const freshRmDir = governanceData.rmDirectory || [];
    
    // Captain email sync
    const captainEmailSync = {
      'arshi.afreen@centuryply.com': 'arshi.jamal@centuryply.com',
      'ranjana.m@centuryply.com': 'ranjana.mohajan@centuryply.com',
      'shiuli.b@centuryply.com': 'shiuli.bhattacharjee@centuryply.com'
    };
    
    const users = governanceData.users || [];
    const nextUsers = users.map(u => {
      const em = (u.email || '').toLowerCase();
      if (em === 'mousumi.c@centuryply.com') return { ...u, status: 'inactive' };
      if (captainEmailSync[em]) {
        return { ...u, email: captainEmailSync[em] };
      }
      if (em === 'silpa.palchina@centuryply.com') {
        return { ...u, status: 'inactive', designation: 'Team Captain (Zenith Pod - Archived)' };
      }
      if (em === 'arindam.centuryply@gmail.com') {
        const mods = Array.isArray(u.permittedModules) ? [...new Set([...u.permittedModules, 'productivity', 'qa', 'training'])] : ['productivity', 'qa', 'training'];
        return { ...u, canConductTraining: true, permittedModules: mods };
      }
      return u;
    });
    
    // Remove departed Mousumi Chakraborty
    const filteredUsers = nextUsers.filter(u => (u.email || '').toLowerCase() !== 'mousumi.c@centuryply.com');
    
    // Update governance
    const updatedGov = {
      ...governanceData,
      users: filteredUsers,
      hierarchy: freshHierarchy,
      rmDirectory: freshRmDir,
      governanceSyncVersion: '2026-12-cloudflare-migration',
      updatedAt: new Date().toISOString()
    };
    
    // Write back to KV namespaces
    const namespaces = ['GOVERNANCE', 'GOV', 'governance'];
    for (const ns of namespaces) {
      try {
        const jsonStr = JSON.stringify(updatedGov);
        // Compress with gzip for KV storage
        const zlib = require('zlib');
        const buffer = Buffer.from(jsonStr, 'utf8');
        const compressed = zlib.gzipSync(buffer, { level: 6 });
        await env[ns].put('governance', compressed.toString('base64'), { expirationTtl: 31536000 });
        break; // Success, exit loop
      } catch { /* continue to next namespace */ }
    }
    
    return new Response(JSON.stringify({ success: true, updated: filteredUsers.length }), {
      status: 200,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });
  } catch (err) {
    console.error('Sync governance error:', err);
    return new Response(JSON.stringify({ error: err.message }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });
  }
}

// ============================================================
// Prod Consolidated Handler
// ============================================================
async function handleProdConsolidated(request, env, corsHeaders) {
  if (request.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Method not allowed' }), {
      status: 405,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });
  }
  
  try {
    // Read governance from KV
    let governanceData = null;
    
    for (const ns of ['GOVERNANCE', 'GOV', 'governance']) {
      try {
        const val = await env[ns].get('governance', { cacheTtl: 0 });
        if (val) {
          const text = typeof val === 'string' ? val : await ((val.arrayBuffer ? val.arrayBuffer() : Promise.resolve(val)).then(buf => Buffer.from(buf).toString('utf8')));
          governanceData = JSON.parse(text);
          break;
        }
      } catch { /* continue */ }
    }
    
    const consolidated = governanceData?.publicModulesConfig?.consolidated;
    const divisions = governanceData?.publicModulesConfig?.divisions;
    
    return new Response(JSON.stringify({ 
      success: true, 
      consolidated: consolidated || false,
      divisions: divisions || false,
      publicModulesConfig: governanceData?.publicModulesConfig || {}
    }), {
      status: 200,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });
  } catch (err) {
    console.error('Prod consolidated error:', err);
    return new Response(JSON.stringify({ error: err.message }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });
  }
}

// ============================================================
// Backup Handler
// ============================================================
async function handleBackup(request, env, corsHeaders) {
  if (request.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Method not allowed' }), {
      status: 405,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });
  }
  
  try {
    // Read all KV namespaces and create backup
    const namespaces = ['GOVERNANCE', 'TICKETS', 'TELEPHONY', 'QA_OPS', 'SESSIONS'];
    const backup = {};
    
    for (const ns of namespaces) {
      try {
        // Try to get the namespace - try multiple possible names
        const nsNames = [ns, ns.toLowerCase(), ns.toUpperCase()];
        let val = null;
        
        for (const nsName of nsNames) {
          try {
            val = await env[nsName].get(ns, { cacheTtl: 0 });
            if (val) break;
          } catch { /* continue */ }
        }
        
        if (val) {
          backup[ns] = typeof val === 'string' ? val : await ((val.arrayBuffer ? val.arrayBuffer() : Promise.resolve(val)).then(buf => Buffer.from(buf).toString('base64')));
        }
      } catch { /* continue */ }
    }
    
    return new Response(JSON.stringify({ 
      success: true, 
      backup,
      timestamp: new Date().toISOString()
    }), {
      status: 200,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });
  } catch (err) {
    console.error('Backup error:', err);
    return new Response(JSON.stringify({ error: err.message }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });
  }
}

// ============================================================
// Audio Proxy Handler
// ============================================================
async function handleAudioProxy(request, env, corsHeaders) {
  if (request.method !== 'GET') {
    return new Response(JSON.stringify({ error: 'Method not allowed' }), {
      status: 405,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });
  }
  
  // TODO: Implement audio proxy logic
  // For now, return not implemented
  return new Response(JSON.stringify({ error: 'Not implemented' }), {
    status: 501,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' }
  });
}

// ============================================================
// Index Handler
// ============================================================
async function handleIndex(request, env, corsHeaders) {
  return new Response('Cloudflare Workers Dashboard API', {
    status: 200,
    headers: { ...corsHeaders, 'Content-Type': 'text/plain' }
  });
}

// ============================================================
// Cookie Parser
// ============================================================
function parseCookies(req) {
  const raw = req?.headers?.cookie;
  if (!raw || typeof raw !== 'string') return {};
  const cookies = {};
  for (const part of raw.split(';')) {
    const eqIdx = part.indexOf('=');
    if (eqIdx === -1) continue;
    const key = part.slice(0, eqIdx).trim();
    const val = part.slice(eqIdx + 1).trim();
    if (!key || key === '__proto__' || key === 'constructor' || key === 'prototype') continue;
    try {
      cookies[key] = decodeURIComponent(val);
    } catch {
      cookies[key] = val;
    }
  }
  return cookies;
}