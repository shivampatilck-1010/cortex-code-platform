import fs from 'node:fs';
import path from 'node:path';

// Parse .env.local if present to inject local secrets into Cloudflare build
const envLocalVars = {};
const envLocalPath = path.resolve('.env.local');
if (fs.existsSync(envLocalPath)) {
  const envContent = fs.readFileSync(envLocalPath, 'utf8');
  for (const line of envContent.split('\n')) {
    const trimmed = line.trim();
    if (trimmed && !trimmed.startsWith('#')) {
      const idx = trimmed.indexOf('=');
      if (idx > 0) {
        const key = trimmed.substring(0, idx).trim();
        const val = trimmed.substring(idx + 1).trim();
        envLocalVars[key] = val;
      }
    }
  }
}

const distWranglerPath = path.resolve('dist/server/wrangler.json');
if (!fs.existsSync(distWranglerPath)) {
  console.error(`File not found: ${distWranglerPath}`);
  process.exit(1);
}

const raw = fs.readFileSync(distWranglerPath, 'utf-8');
const config = JSON.parse(raw);

config.name = 'cortex-code-platform';
config.topLevelName = 'cortex-code-platform';

config.vars = {
  ...(config.vars || {}),
  APP_ENV: 'production',
  NEXT_PUBLIC_APP_URL:
    process.env.NEXT_PUBLIC_APP_URL ||
    envLocalVars.NEXT_PUBLIC_APP_URL ||
    'https://cortex-code-platform.cortexbuild1.workers.dev',
  CORTEX_SESSION_SECRET: process.env.CORTEX_SESSION_SECRET || envLocalVars.CORTEX_SESSION_SECRET || 'cortex-prod-session-cryptographic-secret-2026-secure',
  LOCKDOWN_POLICY_SECRET: process.env.LOCKDOWN_POLICY_SECRET || envLocalVars.LOCKDOWN_POLICY_SECRET || 'cortex-prod-lockdown-policy-secret-2026-sha256',
  LTI_HMAC_SECRET: process.env.LTI_HMAC_SECRET || envLocalVars.LTI_HMAC_SECRET || 'cortex-prod-lti-hmac-secret-2026-secure',
  ...(envLocalVars.GITHUB_CLIENT_ID || process.env.GITHUB_CLIENT_ID
    ? { GITHUB_CLIENT_ID: process.env.GITHUB_CLIENT_ID || envLocalVars.GITHUB_CLIENT_ID }
    : {}),
  ...(envLocalVars.GITHUB_CLIENT_SECRET || process.env.GITHUB_CLIENT_SECRET
    ? { GITHUB_CLIENT_SECRET: process.env.GITHUB_CLIENT_SECRET || envLocalVars.GITHUB_CLIENT_SECRET }
    : {}),
  LOCKDOWN_SERVER_PEPPER: process.env.LOCKDOWN_SERVER_PEPPER || envLocalVars.LOCKDOWN_SERVER_PEPPER || 'cortex-prod-lockdown-pepper-2026',
  JWT_SECRET: process.env.JWT_SECRET || envLocalVars.JWT_SECRET || 'cortex-prod-jwt-secret-2026-token',
  TURNSTILE_SITE_KEY: process.env.TURNSTILE_SITE_KEY || envLocalVars.TURNSTILE_SITE_KEY || '0x4AAAAAAGF-NJJkbzT1RhYe',
  TURNSTILE_SECRET_KEY: process.env.TURNSTILE_SECRET_KEY || envLocalVars.TURNSTILE_SECRET_KEY || '0x4AAAAAAGF-NMUYAR7cKfbt9ls1QZ1y-do',
};

// Keep OAuth credentials out of plain-text config.vars when empty so encrypted Cloudflare Secrets remain intact
delete config.vars.GOOGLE_CLIENT_ID;
delete config.vars.GOOGLE_CLIENT_SECRET;

if (config.d1_databases && config.d1_databases.length > 0) {
  config.d1_databases[0].database_name = 'cortex-db';
  config.d1_databases[0].database_id = 'f756374b-0e9b-4112-b502-b703788dd86f';
}

// Fallback to in-memory asset store unless R2 is explicitly provisioned in Cloudflare dashboard
delete config.r2_buckets;

fs.writeFileSync(distWranglerPath, JSON.stringify(config, null, 2), 'utf-8');

// Prune oversized ONNX Runtime WASM assets (> 25 MiB Cloudflare Workers static asset limit).
// transformers.web.js sets ONNX_ENV.wasm.wasmPaths to cdn.jsdelivr.net at runtime,
// so local ort-wasm-*.wasm emitted by Vite from onnxruntime-web's static fallback is unused in production.
const CLOUDFLARE_MAX_ASSET_BYTES = 25 * 1024 * 1024; // 26,214,400 bytes
const distClientDir = path.resolve('dist/client');
const prunedAssets = [];

function walkClientAssets(dir) {
  if (!fs.existsSync(dir)) return;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walkClientAssets(fullPath);
    } else if (entry.isFile()) {
      const stats = fs.statSync(fullPath);
      if (stats.size > CLOUDFLARE_MAX_ASSET_BYTES) {
        if (/^ort-wasm-.*\.wasm$/i.test(entry.name)) {
          fs.unlinkSync(fullPath);
          prunedAssets.push({ path: path.relative(distClientDir, fullPath), bytes: stats.size });
        } else {
          console.error(
            `Static asset exceeds Cloudflare Workers 25 MiB limit (${stats.size} bytes): ${fullPath}`
          );
          process.exit(1);
        }
      }
    }
  }
}

walkClientAssets(distClientDir);

console.log('Successfully prepared dist/server/wrangler.json for production:');
console.log(`Worker name: ${config.name}`);
console.log(`Database name: ${config.d1_databases[0].database_name}`);
console.log(`Database ID: ${config.d1_databases[0].database_id}`);
console.log(`Vars APP_ENV: ${config.vars.APP_ENV}`);
if (prunedAssets.length > 0) {
  console.log(
    `Pruned oversized CDN-backed ONNX WASM assets from dist/client: ${prunedAssets
      .map((a) => `${a.path} (${(a.bytes / (1024 * 1024)).toFixed(2)} MiB)`)
      .join(', ')}`
  );
}
