import 'dotenv/config';
import crypto from 'crypto';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import JSZip from 'jszip';
import pg from 'pg';
import {
  GoogleGenAI,
  ThinkingLevel,
  Type,
  type Content,
  type FunctionDeclaration,
  type Part,
} from '@google/genai';
import {
  MR_KWITI_PROMPT_INNOVATION,
  MR_KWITI_PROMPT_MESSAGERIE,
  MR_KWITI_PROMPT_SUPPORT,
  MR_KWITI_ROUTES,
  MR_KWITI_TARIFS_DELAIS_SOURCE,
  type KwitiTargetRoute,
} from './src/data/mrKwitiPrompts.ts';
import {
  buildAgentSystemInstruction,
  HIMARA_BUILT_IN_AGENTS,
  HIMARA_MASTER_KNOWLEDGE,
} from './src/data/himaraAiKnowledge.ts';
import { INITIAL_STORE_ITEMS } from './src/data/himaraInitialData.ts';

const { Pool } = pg;

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rawConfiguredDataDir = (process.env.DATA_DIR || '').trim();
const DATA_DIR = rawConfiguredDataDir
  ? path.resolve(rawConfiguredDataDir)
  : path.resolve(__dirname, '.data');

function resolveDataFilePath(filename: string): string {
  const resolved = path.resolve(DATA_DIR, filename);
  if (!resolved.startsWith(DATA_DIR + path.sep)) {
    throw new Error('Chemin de fichier hors du périmètre autorisé.');
  }
  return resolved;
}

const ORDERS_FILE = resolveDataFilePath('himara-orders.json');
const CATALOG_FILE = resolveDataFilePath('himara-catalog.json');
const SANCTIONS_FILE = resolveDataFilePath('himara-sanctions.json');
const REACTIONS_FILE = resolveDataFilePath('himara-reactions.json');
const VVIP_PROMAX_FILE = resolveDataFilePath('himara-vvip-promax.json');
const ADMIN_AUTH_FILE = resolveDataFilePath('admin-auth.json');
const ADMIN_DELEGATES_FILE = resolveDataFilePath('admin-delegates.json');
const ORDER_HMAC_FILE = resolveDataFilePath('order-signing.key');
const OUTBOX_FILE = resolveDataFilePath('himara-server-outbox.json');
const ALERTS_FILE = resolveDataFilePath('himara-security-alerts.json');
const ACCOUNTS_FILE = resolveDataFilePath('himara-accounts.json');
const EDIFICE_CONFIG_FILE = resolveDataFilePath('himara-edifice-config.json');
const CONFIG_VERSIONS_FILE = resolveDataFilePath('himara-config-versions.json');
const AUDIT_SECURE_FILE = resolveDataFilePath('himara-audit-secure.json');
const BACKUPS_DIR = resolveDataFilePath('backups');
const BACKUPS_INDEX_FILE = resolveDataFilePath('himara-backups-index.json');
const BACKUP_MASTER_KEY_FILE = resolveDataFilePath('backup-master.key');
const SERVER_BOOT_TS = Date.now();

const MWEPUTITE_VVIP_PROMAX_BACKDROPS = [
  '/assets/aistudio/images__56__34bbe7d6.jpeg',
  '/assets/aistudio/images__53__dc0480fb.jpeg',
  '/assets/aistudio/images__54__5d39f717.jpeg',
  '/assets/aistudio/images__55__058d6c9c.jpeg',
] as const;

const VVIP_PROMO_DURATION_DAYS = 7;
const VVIP_PROMO_DURATION_MS = VVIP_PROMO_DURATION_DAYS * 24 * 60 * 60 * 1000;

const FIREBASE_PROJECT_ID = (process.env.FIREBASE_PROJECT_ID || '').trim();
const AUTHORIZED_ADMIN_EMAIL = (process.env.ADMIN_EMAIL || 'himaragroup01@gmail.com')
  .trim()
  .toLowerCase();
const OFFICIAL_ADMIN_PHONE = (
  process.env.SUPPORT_WHATSAPP_NUMBER ||
  process.env.MOBILE_MONEY_PRIMARY ||
  ''
).trim();
const MOBILE_MONEY_PRIMARY = (
  process.env.MOBILE_MONEY_PRIMARY ||
  OFFICIAL_ADMIN_PHONE ||
  ''
).trim();

function getEnvAdminPasscode(): string {
  return (process.env.ADMIN_PASSCODE || process.env.HIMARA_ADMIN_PASSCODE || '').trim();
}

function getEnvDatabaseUrl(): string {
  return (process.env.DATABASE_URL || '').trim();
}

function isRealEnvValue(val: string | undefined, placeholders: string[] = []): boolean {
  const clean = (val || '').trim();
  if (!clean) return false;
  return !placeholders.includes(clean);
}

let pgPool: pg.Pool | null = null;
const dbPersistenceStatus: {
  configured: boolean;
  connected: boolean;
  engine: string;
  lastError: string | null;
} = {
  configured: false,
  connected: false,
  engine: 'Stockage local JSON (DATA_DIR)',
  lastError: null,
};

const kvWriteQueue = new Map<string, Promise<void>>();

function syncKvToPostgres(fileKey: string, payload: string): void {
  if (!pgPool || !dbPersistenceStatus.configured) return;
  const prev = kvWriteQueue.get(fileKey) ?? Promise.resolve();
  const next = prev
    .catch(() => undefined)
    .then(async () => {
      if (!pgPool) return;
      await pgPool.query(
        `INSERT INTO himara_kv_store (file_key, payload_json, updated_at)
         VALUES ($1, $2, NOW())
         ON CONFLICT (file_key)
         DO UPDATE SET payload_json = EXCLUDED.payload_json, updated_at = NOW()`,
        [fileKey, payload]
      );
      dbPersistenceStatus.connected = true;
      dbPersistenceStatus.lastError = null;
    })
    .catch((err) => {
      dbPersistenceStatus.connected = false;
      dbPersistenceStatus.lastError = err instanceof Error ? err.message : String(err);
      console.error(`[PostgreSQL] Échec synchronisation (${fileKey}) : ${dbPersistenceStatus.lastError}`);
    });
  kvWriteQueue.set(fileKey, next);
}

function ensureLocalDirForFile(targetPath: string) {
  const dir = path.dirname(targetPath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
  }
}

function writeManagedFile(filePath: string, content: string, kvKey?: string, mode = 0o600) {
  ensureDataDir();
  ensureLocalDirForFile(filePath);
  fs.writeFileSync(filePath, content, { mode });
  const resolvedKey = kvKey || path.relative(DATA_DIR, filePath).replace(/\\/g, '/');
  syncKvToPostgres(resolvedKey, content);
}

async function initExternalDatabasePersistence(): Promise<void> {
  ensureDataDir();
  const dbUrl = getEnvDatabaseUrl();
  if (!dbUrl) {
    dbPersistenceStatus.configured = false;
    dbPersistenceStatus.connected = false;
    dbPersistenceStatus.engine = `Fichiers locaux JSON (${DATA_DIR})`;
    dbPersistenceStatus.lastError = null;
    return;
  }

  dbPersistenceStatus.configured = true;
  dbPersistenceStatus.engine = 'PostgreSQL (DATABASE_URL)';
  try {
    const isLocalHost = /@(?:localhost|127\.0\.0\.1|postgres)(?::|\/)/i.test(dbUrl);
    pgPool = new Pool({
      connectionString: dbUrl,
      ssl: isLocalHost ? false : { rejectUnauthorized: false },
      max: 10,
      connectionTimeoutMillis: 6000,
    });
    pgPool.on('error', (err) => {
      dbPersistenceStatus.connected = false;
      dbPersistenceStatus.lastError = err.message;
    });

    await pgPool.query(`
      CREATE TABLE IF NOT EXISTS himara_kv_store (
        file_key TEXT PRIMARY KEY,
        payload_json TEXT NOT NULL,
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);

    const existingRows = await pgPool.query<{ file_key: string; payload_json: string }>(
      'SELECT file_key, payload_json FROM himara_kv_store'
    );
    for (const row of existingRows.rows) {
      const target = path.resolve(DATA_DIR, row.file_key);
      if (target.startsWith(DATA_DIR + path.sep)) {
        ensureLocalDirForFile(target);
        fs.writeFileSync(target, row.payload_json, { mode: 0o600 });
      }
    }

    dbPersistenceStatus.connected = true;
    dbPersistenceStatus.lastError = null;
  } catch (err) {
    dbPersistenceStatus.connected = false;
    dbPersistenceStatus.lastError = err instanceof Error ? err.message : String(err);
  }
}

interface EnvKeySpec {
  name: string;
  label: string;
  requiredForCore: boolean;
  present: boolean;
}

function getEnvKeyInventory(): EnvKeySpec[] {
  return [
    {
      name: 'GEMINI_API_KEY',
      label: 'IA Gemini (Mr Kwiti / King / Wonder / Boss)',
      requiredForCore: true,
      present: isRealEnvValue(process.env.GEMINI_API_KEY, ['MY_GEMINI_API_KEY']),
    },
    {
      name: 'DATABASE_URL',
      label: 'Base de données externe PostgreSQL',
      requiredForCore: false,
      present: Boolean(getEnvDatabaseUrl()),
    },
    {
      name: 'ADMIN_PASSCODE',
      label: 'Mot de passe Administrateur initial',
      requiredForCore: false,
      present: Boolean(getEnvAdminPasscode()),
    },
    {
      name: 'HIMARA_ADMIN_2FA_PIN',
      label: 'Code PIN 2FA Administrateur (env)',
      requiredForCore: false,
      present: Boolean((process.env.HIMARA_ADMIN_2FA_PIN || '').trim()),
    },
    {
      name: 'STRIPE_SECRET_KEY',
      label: 'Paiements Cartes Stripe',
      requiredForCore: false,
      present: isRealEnvValue(process.env.STRIPE_SECRET_KEY),
    },
    {
      name: 'PAYPAL_CLIENT_ID',
      label: 'Paiements PayPal (Client ID)',
      requiredForCore: false,
      present: isRealEnvValue(process.env.PAYPAL_CLIENT_ID),
    },
    {
      name: 'PAYPAL_CLIENT_SECRET',
      label: 'Paiements PayPal (Secret)',
      requiredForCore: false,
      present: isRealEnvValue(process.env.PAYPAL_CLIENT_SECRET),
    },
    {
      name: 'CINETPAY_API_KEY',
      label: 'Paiements Mobile Money CinetPay',
      requiredForCore: false,
      present: isRealEnvValue(process.env.CINETPAY_API_KEY),
    },
    {
      name: 'FLUTTERWAVE_SECRET_KEY',
      label: 'Paiements Flutterwave',
      requiredForCore: false,
      present: isRealEnvValue(process.env.FLUTTERWAVE_SECRET_KEY),
    },
    {
      name: 'RESEND_API_KEY',
      label: 'E-mails transactionnels Resend',
      requiredForCore: false,
      present: isRealEnvValue(process.env.RESEND_API_KEY),
    },
    {
      name: 'WHATSAPP_CLOUD_TOKEN',
      label: 'Alertes WhatsApp Cloud API',
      requiredForCore: false,
      present: isRealEnvValue(process.env.WHATSAPP_CLOUD_TOKEN),
    },
    {
      name: 'ALERT_WEBHOOK_URL',
      label: 'Webhook d’alertes externes',
      requiredForCore: false,
      present: isRealEnvValue(process.env.ALERT_WEBHOOK_URL),
    },
    {
      name: 'FIREBASE_WEB_API_KEY',
      label: 'Firebase Auth / Firestore Web',
      requiredForCore: false,
      present: isRealEnvValue(process.env.FIREBASE_WEB_API_KEY),
    },
  ];
}

function getSafeHealthKeysMap(): Record<string, 'presente' | 'absente'> {
  const map: Record<string, 'presente' | 'absente'> = {};
  for (const spec of getEnvKeyInventory()) {
    map[spec.name] = spec.present ? 'presente' : 'absente';
  }
  return map;
}

interface ProviderCheckResult {
  id: string;
  name: string;
  category: 'server' | 'database' | 'ai' | 'email' | 'payments';
  envVar: string;
  present: boolean;
  status: 'accepted' | 'refused' | 'missing' | 'optional_unconfigured';
  detail: string;
  errorCause: string | null;
  checkedAt: string;
}

let cachedProviderReport: {
  checkedAt: string;
  providers: ProviderCheckResult[];
} = {
  checkedAt: new Date().toISOString(),
  providers: [],
};

async function fetchWithShortTimeout(
  url: string,
  init: RequestInit,
  timeoutMs = 4500
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

function translateProviderHttpError(
  provider: string,
  status: number,
  rawMsg: string
): string {
  const lower = rawMsg.toLowerCase();
  if (lower.includes('api_key_invalid') || lower.includes('invalid api key') || status === 401) {
    return `${provider} : clé invalide ou révoquée (HTTP ${status}) — ${rawMsg}`;
  }
  if (
    lower.includes('resource_exhausted') ||
    lower.includes('quota') ||
    lower.includes('rate limit') ||
    status === 429
  ) {
    return `${provider} : quota ou limite de débit dépassé (HTTP ${status}) — ${rawMsg}`;
  }
  if (
    lower.includes('location is not supported') ||
    lower.includes('region') ||
    lower.includes('country') ||
    lower.includes('permission_denied') ||
    status === 403
  ) {
    return `${provider} : accès refusé / restriction de région ou permissions (HTTP ${status}) — ${rawMsg}`;
  }
  return `${provider} : erreur HTTP ${status}${rawMsg ? ` — ${rawMsg}` : ''}`;
}

async function runProviderVerificationSuite(logToConsole = false): Promise<ProviderCheckResult[]> {
  const nowIso = new Date().toISOString();
  const results: ProviderCheckResult[] = [];

  if (logToConsole) {
    console.log('=== ÉTAT DES VARIABLES / CLÉS SERVEUR (valeurs jamais affichées) ===');
    for (const spec of getEnvKeyInventory()) {
      console.log(`  - ${spec.name} : ${spec.present ? 'PRÉSENTE' : 'ABSENTE'}`);
    }
    console.log(`  - DATA_DIR : ${DATA_DIR}`);
  }

  // 1. Database (PostgreSQL)
  const dbUrl = getEnvDatabaseUrl();
  if (!dbUrl) {
    results.push({
      id: 'postgres',
      name: 'Base de données PostgreSQL',
      category: 'database',
      envVar: 'DATABASE_URL',
      present: false,
      status: 'missing',
      detail: `Non configurée : mode stockage local (${DATA_DIR}). Les données seront perdues au prochain redémarrage sur disque éphémère.`,
      errorCause: null,
      checkedAt: nowIso,
    });
  } else {
    try {
      if (!pgPool) {
        await initExternalDatabasePersistence();
      }
      if (pgPool) {
        await pgPool.query('SELECT 1');
        dbPersistenceStatus.connected = true;
        dbPersistenceStatus.lastError = null;
        results.push({
          id: 'postgres',
          name: 'Base de données PostgreSQL',
          category: 'database',
          envVar: 'DATABASE_URL',
          present: true,
          status: 'accepted',
          detail: 'Connexion PostgreSQL vérifiée (SELECT 1 OK).',
          errorCause: null,
          checkedAt: nowIso,
        });
      } else {
        throw new Error(dbPersistenceStatus.lastError || 'Pool PostgreSQL non initialisé.');
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      dbPersistenceStatus.connected = false;
      dbPersistenceStatus.lastError = msg;
      results.push({
        id: 'postgres',
        name: 'Base de données PostgreSQL',
        category: 'database',
        envVar: 'DATABASE_URL',
        present: true,
        status: 'refused',
        detail: 'Connexion PostgreSQL refusée ou inaccessible.',
        errorCause: msg,
        checkedAt: nowIso,
      });
    }
  }

  // 2. Gemini AI
  const geminiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (!isRealEnvValue(geminiKey, ['MY_GEMINI_API_KEY'])) {
    results.push({
      id: 'gemini',
      name: 'Google Gemini AI',
      category: 'ai',
      envVar: 'GEMINI_API_KEY',
      present: false,
      status: 'missing',
      detail: "La variable GEMINI_API_KEY n'est pas configurée sur le serveur.",
      errorCause: null,
      checkedAt: nowIso,
    });
  } else {
    try {
      const resp = await fetchWithShortTimeout(
        'https://generativelanguage.googleapis.com/v1beta/models?pageSize=1',
        {
          method: 'GET',
          headers: { 'x-goog-api-key': geminiKey },
        }
      );
      if (resp.ok) {
        results.push({
          id: 'gemini',
          name: 'Google Gemini AI',
          category: 'ai',
          envVar: 'GEMINI_API_KEY',
          present: true,
          status: 'accepted',
          detail: 'Clé GEMINI_API_KEY acceptée par le fournisseur.',
          errorCause: null,
          checkedAt: nowIso,
        });
      } else {
        const body = (await resp.json().catch(() => ({}))) as {
          error?: { message?: string; status?: string };
        };
        const rawMsg = body?.error?.message || body?.error?.status || resp.statusText;
        results.push({
          id: 'gemini',
          name: 'Google Gemini AI',
          category: 'ai',
          envVar: 'GEMINI_API_KEY',
          present: true,
          status: 'refused',
          detail: 'Clé GEMINI_API_KEY refusée par Google Gemini.',
          errorCause: translateProviderHttpError('Gemini', resp.status, rawMsg),
          checkedAt: nowIso,
        });
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      results.push({
        id: 'gemini',
        name: 'Google Gemini AI',
        category: 'ai',
        envVar: 'GEMINI_API_KEY',
        present: true,
        status: 'refused',
        detail: 'Impossible de vérifier la clé GEMINI_API_KEY.',
        errorCause: msg,
        checkedAt: nowIso,
      });
    }
  }

  // 3. Resend Email
  const resendKey = (process.env.RESEND_API_KEY || '').trim();
  if (!resendKey) {
    results.push({
      id: 'resend',
      name: 'E-mails Resend',
      category: 'email',
      envVar: 'RESEND_API_KEY',
      present: false,
      status: 'optional_unconfigured',
      detail: 'Non configurée : alertes enregistrées dans la file serveur (.data).',
      errorCause: null,
      checkedAt: nowIso,
    });
  } else {
    try {
      const resp = await fetchWithShortTimeout('https://api.resend.com/domains', {
        method: 'GET',
        headers: { Authorization: `Bearer ${resendKey}` },
      });
      if (resp.ok) {
        results.push({
          id: 'resend',
          name: 'E-mails Resend',
          category: 'email',
          envVar: 'RESEND_API_KEY',
          present: true,
          status: 'accepted',
          detail: 'Clé RESEND_API_KEY acceptée par Resend.',
          errorCause: null,
          checkedAt: nowIso,
        });
      } else {
        const body = (await resp.json().catch(() => ({}))) as { message?: string };
        results.push({
          id: 'resend',
          name: 'E-mails Resend',
          category: 'email',
          envVar: 'RESEND_API_KEY',
          present: true,
          status: 'refused',
          detail: 'Clé RESEND_API_KEY refusée par Resend.',
          errorCause: translateProviderHttpError('Resend', resp.status, body?.message || resp.statusText),
          checkedAt: nowIso,
        });
      }
    } catch (err) {
      results.push({
        id: 'resend',
        name: 'E-mails Resend',
        category: 'email',
        envVar: 'RESEND_API_KEY',
        present: true,
        status: 'refused',
        detail: 'Échec du test Resend.',
        errorCause: err instanceof Error ? err.message : String(err),
        checkedAt: nowIso,
      });
    }
  }

  // 4. Stripe Payments
  const stripeKey = (process.env.STRIPE_SECRET_KEY || '').trim();
  if (!stripeKey) {
    results.push({
      id: 'stripe',
      name: 'Paiements Stripe (Cartes)',
      category: 'payments',
      envVar: 'STRIPE_SECRET_KEY',
      present: false,
      status: 'optional_unconfigured',
      detail: 'Non configurée : vérification manuelle serveur active.',
      errorCause: null,
      checkedAt: nowIso,
    });
  } else {
    try {
      const resp = await fetchWithShortTimeout('https://api.stripe.com/v1/balance', {
        method: 'GET',
        headers: { Authorization: `Bearer ${stripeKey}` },
      });
      if (resp.ok) {
        results.push({
          id: 'stripe',
          name: 'Paiements Stripe (Cartes)',
          category: 'payments',
          envVar: 'STRIPE_SECRET_KEY',
          present: true,
          status: 'accepted',
          detail: 'Clé STRIPE_SECRET_KEY acceptée par Stripe.',
          errorCause: null,
          checkedAt: nowIso,
        });
      } else {
        const body = (await resp.json().catch(() => ({}))) as { error?: { message?: string } };
        results.push({
          id: 'stripe',
          name: 'Paiements Stripe (Cartes)',
          category: 'payments',
          envVar: 'STRIPE_SECRET_KEY',
          present: true,
          status: 'refused',
          detail: 'Clé STRIPE_SECRET_KEY refusée par Stripe.',
          errorCause: translateProviderHttpError(
            'Stripe',
            resp.status,
            body?.error?.message || resp.statusText
          ),
          checkedAt: nowIso,
        });
      }
    } catch (err) {
      results.push({
        id: 'stripe',
        name: 'Paiements Stripe (Cartes)',
        category: 'payments',
        envVar: 'STRIPE_SECRET_KEY',
        present: true,
        status: 'refused',
        detail: 'Échec du test Stripe.',
        errorCause: err instanceof Error ? err.message : String(err),
        checkedAt: nowIso,
      });
    }
  }

  // 5. PayPal Payments
  const paypalId = (process.env.PAYPAL_CLIENT_ID || '').trim();
  const paypalSecret = (process.env.PAYPAL_CLIENT_SECRET || '').trim();
  if (!paypalId || !paypalSecret) {
    results.push({
      id: 'paypal',
      name: 'Paiements PayPal',
      category: 'payments',
      envVar: 'PAYPAL_CLIENT_ID / PAYPAL_CLIENT_SECRET',
      present: false,
      status: 'optional_unconfigured',
      detail: 'Non configuré : vérification manuelle serveur active.',
      errorCause: null,
      checkedAt: nowIso,
    });
  } else {
    try {
      const basic = Buffer.from(`${paypalId}:${paypalSecret}`).toString('base64');
      const resp = await fetchWithShortTimeout(`${getPayPalBaseUrl()}/v1/oauth2/token`, {
        method: 'POST',
        headers: {
          Authorization: `Basic ${basic}`,
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: 'grant_type=client_credentials',
      });
      if (resp.ok) {
        results.push({
          id: 'paypal',
          name: 'Paiements PayPal',
          category: 'payments',
          envVar: 'PAYPAL_CLIENT_ID / PAYPAL_CLIENT_SECRET',
          present: true,
          status: 'accepted',
          detail: 'Identifiants PayPal acceptés.',
          errorCause: null,
          checkedAt: nowIso,
        });
      } else {
        const body = (await resp.json().catch(() => ({}))) as { error_description?: string };
        results.push({
          id: 'paypal',
          name: 'Paiements PayPal',
          category: 'payments',
          envVar: 'PAYPAL_CLIENT_ID / PAYPAL_CLIENT_SECRET',
          present: true,
          status: 'refused',
          detail: 'Identifiants PayPal refusés.',
          errorCause: translateProviderHttpError(
            'PayPal',
            resp.status,
            body?.error_description || resp.statusText
          ),
          checkedAt: nowIso,
        });
      }
    } catch (err) {
      results.push({
        id: 'paypal',
        name: 'Paiements PayPal',
        category: 'payments',
        envVar: 'PAYPAL_CLIENT_ID / PAYPAL_CLIENT_SECRET',
        present: true,
        status: 'refused',
        detail: 'Échec du test PayPal.',
        errorCause: err instanceof Error ? err.message : String(err),
        checkedAt: nowIso,
      });
    }
  }

  // 6. Flutterwave (lightweight balance ping when present)
  const flwKey = (process.env.FLUTTERWAVE_SECRET_KEY || '').trim();
  if (flwKey) {
    try {
      const resp = await fetchWithShortTimeout('https://api.flutterwave.com/v3/balances', {
        method: 'GET',
        headers: { Authorization: `Bearer ${flwKey}` },
      });
      if (resp.ok) {
        results.push({
          id: 'flutterwave',
          name: 'Paiements Flutterwave',
          category: 'payments',
          envVar: 'FLUTTERWAVE_SECRET_KEY',
          present: true,
          status: 'accepted',
          detail: 'Clé FLUTTERWAVE_SECRET_KEY acceptée.',
          errorCause: null,
          checkedAt: nowIso,
        });
      } else {
        const body = (await resp.json().catch(() => ({}))) as { message?: string };
        results.push({
          id: 'flutterwave',
          name: 'Paiements Flutterwave',
          category: 'payments',
          envVar: 'FLUTTERWAVE_SECRET_KEY',
          present: true,
          status: 'refused',
          detail: 'Clé FLUTTERWAVE_SECRET_KEY refusée.',
          errorCause: translateProviderHttpError(
            'Flutterwave',
            resp.status,
            body?.message || resp.statusText
          ),
          checkedAt: nowIso,
        });
      }
    } catch (err) {
      results.push({
        id: 'flutterwave',
        name: 'Paiements Flutterwave',
        category: 'payments',
        envVar: 'FLUTTERWAVE_SECRET_KEY',
        present: true,
        status: 'refused',
        detail: 'Échec du test Flutterwave.',
        errorCause: err instanceof Error ? err.message : String(err),
        checkedAt: nowIso,
      });
    }
  } else {
    results.push({
      id: 'flutterwave',
      name: 'Paiements Flutterwave',
      category: 'payments',
      envVar: 'FLUTTERWAVE_SECRET_KEY',
      present: false,
      status: 'optional_unconfigured',
      detail: 'Non configurée : passerelle optionnelle inactive.',
      errorCause: null,
      checkedAt: nowIso,
    });
  }

  cachedProviderReport = {
    checkedAt: nowIso,
    providers: results,
  };

  if (logToConsole) {
    console.log('=== VÉRIFICATION LÉGÈRE DES FOURNISSEURS AU DÉMARRAGE ===');
    for (const r of results) {
      const badge =
        r.status === 'accepted'
          ? 'ACCEPTÉE'
          : r.status === 'refused'
            ? 'REFUSÉE'
            : r.status === 'missing'
              ? 'ABSENTE'
              : 'OPTIONNELLE (absente)';
      console.log(`  - ${r.name} [${r.envVar}] : ${badge}${r.errorCause ? ` -> ${r.errorCause}` : ''}`);
    }
  }

  return results;
}

function escapeHtml(raw: string): string {
  return String(raw || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function renderStatusHtmlPage(): string {
  const uptimeSec = Math.floor((Date.now() - SERVER_BOOT_TS) / 1000);
  const providers = cachedProviderReport.providers;
  const aiList = providers.filter((p) => p.category === 'ai');
  const emailList = providers.filter((p) => p.category === 'email');
  const payList = providers.filter((p) => p.category === 'payments');
  const dbItem = providers.find((p) => p.category === 'database');

  const statusBadge = (status: ProviderCheckResult['status']) => {
    if (status === 'accepted') return '<span style="color:#065f46;background:#d1fae5;padding:3px 8px;border-radius:6px;font-weight:700;">ACCEPTÉE</span>';
    if (status === 'refused') return '<span style="color:#991b1b;background:#fee2e2;padding:3px 8px;border-radius:6px;font-weight:700;">REFUSÉE</span>';
    if (status === 'missing') return '<span style="color:#92400e;background:#fef3c7;padding:3px 8px;border-radius:6px;font-weight:700;">ABSENTE</span>';
    return '<span style="color:#374151;background:#e5e7eb;padding:3px 8px;border-radius:6px;font-weight:700;">OPTIONNELLE</span>';
  };

  const renderRows = (list: ProviderCheckResult[]) =>
    list
      .map(
        (p) => `
      <div style="border:1px solid rgba(23,35,29,0.14);border-radius:10px;padding:12px;margin-top:8px;background:#faf9f4;">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
          <strong>${escapeHtml(p.name)}</strong>
          ${statusBadge(p.status)}
        </div>
        <div style="font-size:12px;color:#4f5b53;margin-top:4px;">Variable : <code>${escapeHtml(p.envVar)}</code></div>
        <div style="font-size:13px;margin-top:4px;">${escapeHtml(p.detail)}</div>
        ${p.errorCause ? `<div style="font-size:12px;color:#991b1b;margin-top:4px;font-weight:600;">Cause : ${escapeHtml(p.errorCause)}</div>` : ''}
      </div>`
      )
      .join('');

  return `<!doctype html>
<html lang="fr">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Statut Système — Himara Boutique</title>
</head>
<body style="margin:0;padding:24px;font-family:system-ui,-apple-system,sans-serif;background:#f4f3eb;color:#17231d;line-height:1.5;">
  <main style="max-width:860px;margin:0 auto;background:#ffffff;border:1px solid #d4a537;border-radius:14px;padding:24px;box-shadow:0 8px 30px rgba(0,0,0,0.06);">
    <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px;border-bottom:1px solid rgba(23,35,29,0.12);padding-bottom:16px;">
      <div>
        <div style="font-size:11px;font-weight:700;letter-spacing:0.12em;color:#113b2b;text-transform:uppercase;">Himara Boutique · Diagnostics Serveur</div>
        <h1 style="margin:4px 0 0 0;font-size:24px;color:#113b2b;">État du système (/status)</h1>
      </div>
      <div style="font-size:12px;color:#4f5b53;">Dernier contrôle : ${escapeHtml(cachedProviderReport.checkedAt)}</div>
    </div>

    ${
      !dbPersistenceStatus.configured
        ? `<div style="margin-top:16px;padding:14px;border-radius:10px;background:#fef3c7;border:2px solid #d97706;color:#78350f;font-size:13px;">
            <strong>Attention :</strong> Les données seront perdues au prochain redémarrage (aucune variable <code>DATABASE_URL</code> configurée sur un disque éphémère).
          </div>`
        : ''
    }

    <section style="margin-top:20px;">
      <h2 style="font-size:17px;margin:0 0 8px 0;color:#113b2b;">1. Serveur</h2>
      <div style="border:1px solid rgba(23,35,29,0.14);border-radius:10px;padding:12px;background:#faf9f4;font-size:13px;">
        <div><strong>Statut :</strong> En ligne (OK) · <strong>Node.js :</strong> ${escapeHtml(process.version)}</div>
        <div><strong>Temps de fonctionnement :</strong> ${uptimeSec} s · <strong>DATA_DIR :</strong> <code>${escapeHtml(DATA_DIR)}</code></div>
        <div><strong>ADMIN_PASSCODE :</strong> ${getEnvAdminPasscode() ? 'Configuré' : 'Non défini (initialisation via interface Admin)'}</div>
      </div>
    </section>

    <section style="margin-top:20px;">
      <h2 style="font-size:17px;margin:0 0 8px 0;color:#113b2b;">2. Base de données</h2>
      ${dbItem ? renderRows([dbItem]) : '<div style="font-size:13px;">En attente de contrôle…</div>'}
    </section>

    <section style="margin-top:20px;">
      <h2 style="font-size:17px;margin:0 0 8px 0;color:#113b2b;">3. Fournisseurs IA</h2>
      ${renderRows(aiList)}
    </section>

    <section style="margin-top:20px;">
      <h2 style="font-size:17px;margin:0 0 8px 0;color:#113b2b;">4. E-mail &amp; Notifications</h2>
      ${renderRows(emailList)}
      <div style="border:1px solid rgba(23,35,29,0.14);border-radius:10px;padding:12px;margin-top:8px;background:#faf9f4;font-size:13px;">
        <strong>WhatsApp Cloud API :</strong> ${isRealEnvValue(process.env.WHATSAPP_CLOUD_TOKEN) ? 'Présente' : 'Optionnelle (absente)'} ·
        <strong>Webhook alertes :</strong> ${isRealEnvValue(process.env.ALERT_WEBHOOK_URL) ? 'Présent' : 'Optionnel (absent)'}
      </div>
    </section>

    <section style="margin-top:20px;">
      <h2 style="font-size:17px;margin:0 0 8px 0;color:#113b2b;">5. Paiements</h2>
      ${renderRows(payList)}
      <div style="border:1px solid rgba(23,35,29,0.14);border-radius:10px;padding:12px;margin-top:8px;background:#faf9f4;font-size:13px;">
        <strong>Mobile Money CinetPay :</strong> ${isRealEnvValue(process.env.CINETPAY_API_KEY) ? 'Présente' : 'Vérification manuelle serveur'}
      </div>
    </section>

    <div style="margin-top:24px;padding-top:14px;border-top:1px solid rgba(23,35,29,0.12);display:flex;justify-content:space-between;flex-wrap:wrap;gap:10px;font-size:12px;">
      <a href="/api/health" style="color:#113b2b;font-weight:700;">JSON /api/health</a>
      <a href="/" style="color:#113b2b;font-weight:700;">Retour à Himara Boutique</a>
    </div>
  </main>
</body>
</html>`;
}

const KWITI_MODEL = 'gemini-4-hydrogen';
const FALLBACK_MODEL = 'gemini-3.5-flash-lite';

interface ChatTurnInput {
  sender: 'user' | 'kwiti';
  text: string;
}

export interface KwitiAttachmentInput {
  name: string;
  mimeType: string;
  sizeBytes?: number;
  base64Data: string;
}

interface KwitiRequestBody {
  message?: string;
  history?: ChatTurnInput[];
  mode?: 'auto' | KwitiTargetRoute;
  canal?: string;
  langue?: string;
  profil?: string;
  storeContextSummary?: string;
  attachments?: KwitiAttachmentInput[];
}

interface UnifiedAgentRequestBody {
  agentId?: string;
  agentName?: string;
  agentRole?: string;
  adminDirective?: string;
  message?: string;
  history?: { sender: 'user' | 'assistant' | string; text: string }[];
  langue?: string;
  storeContextSummary?: string;
  attachments?: KwitiAttachmentInput[];
}

interface CreateShopAiRequestBody {
  prompt?: string;
  agentId?: string;
  ownerName?: string;
  email?: string;
  phone?: string;
  country?: string;
  language?: string;
  storeContextSummary?: string;
}

function getGeminiClient(): GoogleGenAI {
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    const err = new Error(
      "La variable GEMINI_API_KEY n'est pas configurée sur le serveur"
    ) as Error & { statusCode?: number; code?: string };
    err.statusCode = 503;
    err.code = 'MISSING_API_KEY';
    throw err;
  }

  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function getPromptForRoute(route: KwitiTargetRoute): { title: string; systemPrompt: string } {
  if (route === 'messagerie') {
    return {
      title: 'Mr Kwiti Messagerie',
      systemPrompt: `${MR_KWITI_PROMPT_MESSAGERIE}\n\n${MR_KWITI_TARIFS_DELAIS_SOURCE}`,
    };
  }
  if (route === 'innovation') {
    return {
      title: 'Mr Kwiti Innovation',
      systemPrompt: `${MR_KWITI_PROMPT_INNOVATION}\n\n${MR_KWITI_TARIFS_DELAIS_SOURCE}`,
    };
  }
  return {
    title: 'Mr Kwiti Assistance clientèle',
    systemPrompt: `${MR_KWITI_PROMPT_SUPPORT}\n\n${MR_KWITI_TARIFS_DELAIS_SOURCE}`,
  };
}

let primaryModelCooldownUntil = 0;

function isTransientError(err: unknown): boolean {
  const anyErr = err as { statusCode?: number; status?: number; message?: string; code?: string };
  const msg = (anyErr?.message || '').toLowerCase();
  return (
    anyErr?.status === 503 ||
    anyErr?.statusCode === 503 ||
    anyErr?.code === 'AI_TIMEOUT' ||
    msg.includes('"code":503') ||
    msg.includes('unavailable') ||
    msg.includes('high demand') ||
    msg.includes('timed out') ||
    msg.includes('timeout')
  );
}

async function withTimeout<T>(promise: Promise<T>, timeoutMs: number, label: string): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<T>((_resolve, reject) => {
        timer = setTimeout(() => {
          const err = new Error(`Délai dépassé sur ${label} (${timeoutMs} ms).`) as Error & {
            statusCode?: number;
            code?: string;
          };
          err.statusCode = 503;
          err.code = 'AI_TIMEOUT';
          reject(err);
        }, timeoutMs);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

async function callWithTransientRetry<T>(fn: () => Promise<T>, maxAttempts = 2): Promise<T> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;
      if (!isTransientError(err) || attempt === maxAttempts) {
        throw err;
      }
      await new Promise((resolve) => setTimeout(resolve, 350 * attempt));
    }
  }
  throw lastError;
}

async function generateContentWithModelFailover(
  ai: GoogleGenAI,
  params: Omit<Parameters<GoogleGenAI['models']['generateContent']>[0], 'model'>
) {
  const now = Date.now();
  if (now >= primaryModelCooldownUntil) {
    try {
      const response = await withTimeout(
        ai.models.generateContent({ ...params, model: KWITI_MODEL }),
        7500,
        KWITI_MODEL
      );
      primaryModelCooldownUntil = 0;
      return { response, usedModel: KWITI_MODEL };
    } catch (err) {
      if (!isTransientError(err)) throw err;
      primaryModelCooldownUntil = Date.now() + 25_000;
    }
  }

  const response = await callWithTransientRetry(
    () =>
      withTimeout(
        ai.models.generateContent({ ...params, model: FALLBACK_MODEL }),
        22000,
        FALLBACK_MODEL
      ),
    2
  );
  return { response, usedModel: FALLBACK_MODEL };
}

function decodeXmlEntities(xml: string): string {
  return xml
    .replace(/<\/w:p>/g, '\n')
    .replace(/<\/w:tr>/g, '\n')
    .replace(/<\/w:tc>/g, ' | ')
    .replace(/<w:tab\/>/g, ' ')
    .replace(/<w:br[^>]*\/>/g, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function extractReadableStringsFromBinary(buf: Buffer, maxChars = 8000): string {
  const utf = buf.toString('utf8');
  const matches = utf.match(/[\p{L}\p{N}\s.,;:!?'"()\-_/+@€$%]{6,}/gu) ?? [];
  const joined = matches
    .filter((s) => !/^[\s\d]+$/.test(s))
    .slice(0, 180)
    .join('\n')
    .trim();
  return joined.slice(0, maxChars);
}

const TEXT_EXTENSIONS = new Set([
  '.txt',
  '.md',
  '.csv',
  '.json',
  '.xml',
  '.html',
  '.htm',
  '.css',
  '.scss',
  '.js',
  '.mjs',
  '.cjs',
  '.ts',
  '.tsx',
  '.jsx',
  '.py',
  '.php',
  '.sql',
  '.yml',
  '.yaml',
  '.toml',
  '.ini',
  '.env',
  '.svg',
  '.log',
]);

async function buildAttachmentParts(attachments: KwitiAttachmentInput[]): Promise<Part[]> {
  const parts: Part[] = [];

  for (const att of attachments.slice(0, 4)) {
    const rawName = (att.name || 'fichier').trim();
    const ext = path.extname(rawName).toLowerCase();
    const mime = (att.mimeType || '').toLowerCase();
    const cleanBase64 = (att.base64Data || '').replace(/^data:[^;]+;base64,/i, '');
    if (!cleanBase64) continue;

    const buffer = Buffer.from(cleanBase64, 'base64');

    // 1. Native Multimodal Images (JPG, PNG, WEBP, GIF)
    if (
      mime.startsWith('image/') ||
      ['.jpg', '.jpeg', '.png', '.webp', '.gif'].includes(ext)
    ) {
      const normalizedMime = mime.startsWith('image/')
        ? mime
        : ext === '.png'
          ? 'image/png'
          : ext === '.webp'
            ? 'image/webp'
            : ext === '.gif'
              ? 'image/gif'
              : 'image/jpeg';
      parts.push({
        text: `\n[Image importée par le client : ${rawName} (${Math.round(buffer.length / 1024)} Ko)]`,
      });
      parts.push({
        inlineData: {
          mimeType: normalizedMime,
          data: cleanBase64,
        },
      });
      continue;
    }

    // 2. Native Multimodal PDF
    if (mime === 'application/pdf' || ext === '.pdf') {
      parts.push({
        text: `\n[Document PDF importé par le client : ${rawName} (${Math.round(buffer.length / 1024)} Ko)]`,
      });
      parts.push({
        inlineData: {
          mimeType: 'application/pdf',
          data: cleanBase64,
        },
      });
      continue;
    }

    // 3. Word (.docx), Excel (.xlsx), PowerPoint (.pptx), OpenDocument (.odt) via JSZip
    if (
      ext === '.docx' ||
      ext === '.xlsx' ||
      ext === '.pptx' ||
      ext === '.odt' ||
      mime.includes('wordprocessingml') ||
      mime.includes('spreadsheetml') ||
      mime.includes('presentationml') ||
      mime.includes('opendocument')
    ) {
      try {
        const zip = await JSZip.loadAsync(buffer);
        const xmlTargets = Object.keys(zip.files).filter((f) =>
          /^(word\/document\.xml|word\/header\d*\.xml|word\/footer\d*\.xml|content\.xml|xl\/sharedStrings\.xml|ppt\/slides\/slide\d+\.xml)$/i.test(
            f
          )
        );
        const extractedChunks: string[] = [];
        for (const target of xmlTargets.slice(0, 12)) {
          const xml = await zip.files[target].async('text');
          const clean = decodeXmlEntities(xml);
          if (clean) extractedChunks.push(clean);
        }
        const combined = extractedChunks.join('\n\n').slice(0, 16000);
        parts.push({
          text: `\n[Contenu extrait du document « ${rawName} »]\n${combined || '(Document vide ou sans texte extractible)'}`,
        });
      } catch {
        const fallback = extractReadableStringsFromBinary(buffer, 6000);
        parts.push({
          text: `\n[Document Office importé « ${rawName} » (${Math.round(buffer.length / 1024)} Ko)]\n${fallback || 'Impossible de décoder la structure XML interne.'}`,
        });
      }
      continue;
    }

    // 4. ZIP Archives (.zip) -> inspect tree + key source/config/doc files
    if (ext === '.zip' || mime === 'application/zip' || mime === 'application/x-zip-compressed') {
      try {
        const zip = await JSZip.loadAsync(buffer);
        const entries = Object.values(zip.files)
          .filter((entry) => !entry.dir && !entry.name.startsWith('__MACOSX/'))
          .slice(0, 90);
        const treeList = entries.map((e) => `- ${e.name}`).join('\n');

        const priorityFiles = entries
          .filter((e) => TEXT_EXTENSIONS.has(path.extname(e.name).toLowerCase()))
          .sort((a, b) => {
            const score = (n: string) =>
              /package\.json|readme|index\.html|tsconfig|app\./i.test(n) ? 0 : 1;
            return score(a.name) - score(b.name);
          })
          .slice(0, 8);

        const snippets: string[] = [];
        let budget = 14000;
        for (const fileEntry of priorityFiles) {
          if (budget <= 0) break;
          try {
            const content = (await fileEntry.async('text')).slice(0, Math.min(3500, budget));
            snippets.push(`--- ${fileEntry.name} ---\n${content}`);
            budget -= content.length;
          } catch {
            // skip unreadable entry
          }
        }

        parts.push({
          text: `\n[Archive ZIP importée : ${rawName} (${entries.length} fichiers inspectés)]\nArborescence :\n${treeList || '(archive vide)'}\n\nExtraits clés :\n${snippets.join('\n\n')}`,
        });
      } catch {
        parts.push({
          text: `\n[Archive ZIP importée « ${rawName} » (${Math.round(buffer.length / 1024)} Ko) — archive chiffrée ou corrompue, impossible de décompresser.]`,
        });
      }
      continue;
    }

    // 5. Plain text, code, JSON, CSV, HTML, Markdown, SVG
    if (mime.startsWith('text/') || mime === 'application/json' || TEXT_EXTENSIONS.has(ext)) {
      const txt = buffer.toString('utf8').slice(0, 16000);
      parts.push({
        text: `\n[Contenu du fichier « ${rawName} »]\n${txt}`,
      });
      continue;
    }

    // 6. Legacy .doc or other binary files
    const extracted = extractReadableStringsFromBinary(buffer, 6000);
    parts.push({
      text: `\n[Fichier importé « ${rawName} » (${mime || ext || 'binaire'}, ${Math.round(buffer.length / 1024)} Ko)]\n${
        extracted
          ? `Texte brut repéré :\n${extracted}`
          : 'Format binaire non textuel (indique au client que pour une analyse approfondie d’un ancien .doc, un export en .docx ou .pdf est idéal).'
      }`,
    });
  }

  return parts;
}

function quickMatchKwitiRoute(message: string): { targetRoute: KwitiTargetRoute; reason: string } | null {
  const m = message.toLowerCase();
  if (
    /\b(rédige|redige|écris|ecris|brouillon|e-?mail|mail|courrier|relance|communiqué|communique|offre d'emploi|post tiktok|message whatsapp|lettre|invitation|réponse client)\b/i.test(
      m
    )
  ) {
    return {
      targetRoute: 'messagerie',
      reason: 'Routage instantané vers Mr Kwiti Messagerie (rédaction & communication).',
    };
  }
  if (
    /\b(site web|boutique en ligne|nom de domaine|\.cd\b|\.com\b|hébergement|hebergement|cloudflare|dns|ssl|logo|maquette|cahier des charges|devis|pwa|automatis|code|react|typescript|architecture|seo|créer ma boutique|creer ma boutique)\b/i.test(
      m
    )
  ) {
    return {
      targetRoute: 'innovation',
      reason: 'Routage instantané vers Mr Kwiti Innovation (projet numérique & technique).',
    };
  }
  if (
    /\b(m-?pesa|airtel|illicocash|orange money|afrimoney|visa|mastercard|paypal|rawbank|paiement|payé|paye|débité|debite|bloqué|bloque|remboursement|arnaque|pirat|erreur|introuvable|apk|sha-?256|isbn|mot de passe|nafutaki|komande|problème|probleme|commande|reçu|pdf|règlement|reglement|contrat|sanction|ndoto|livre|roman|fabrice|acheter|inscri|compte|avantage|kiosque|emploi|événement|evenement|bonjour|salut|bonsoir|mbote|jambo|hello|aide|help|prix|tarif)\b/i.test(
      m
    )
  ) {
    return {
      targetRoute: 'support',
      reason: 'Routage instantané vers Mr Kwiti Assistance & Conseils Boutique.',
    };
  }
  return null;
}

function buildLiveServerCatalogContext(): string {
  const cat = readServerCatalog();
  const caps = getGatewayCapabilities();
  const activeOrdersCount = readOrders().length;
  const vvip = getVvipPromaxState();
  const publishedServerItems = cat.items.filter((i) => !i.status || i.status === 'Publié');
  const seenIds = new Set<string>();
  const mergedItems: Array<{
    id: string;
    code?: string;
    title: string;
    creator?: string;
    branch?: string;
    priceLabel?: string;
    subtitle?: string;
  }> = [];

  for (const srvIt of publishedServerItems) {
    const id = String(srvIt.id || '');
    if (!id || seenIds.has(id)) continue;
    seenIds.add(id);
    mergedItems.push({
      id,
      code: typeof srvIt.code === 'string' ? srvIt.code : undefined,
      title: String(srvIt.title || id),
      creator: typeof srvIt.creator === 'string' ? srvIt.creator : undefined,
      branch: typeof srvIt.branch === 'string' ? srvIt.branch : undefined,
      priceLabel: typeof srvIt.priceLabel === 'string' ? srvIt.priceLabel : undefined,
      subtitle: typeof srvIt.subtitle === 'string' ? srvIt.subtitle : undefined,
    });
  }
  for (const seedIt of INITIAL_STORE_ITEMS) {
    if (seenIds.has(seedIt.id)) continue;
    seenIds.add(seedIt.id);
    mergedItems.push({
      id: seedIt.id,
      code: seedIt.code,
      title: seedIt.title,
      creator: seedIt.creator,
      branch: seedIt.branch,
      priceLabel: seedIt.priceLabel,
      subtitle: seedIt.subtitle,
    });
  }

  const outboxCount = readOutbox().length;
  const contactPhoneLabel = OFFICIAL_ADMIN_PHONE ? ` & téléphone/WhatsApp ${OFFICIAL_ADMIN_PHONE}` : '';
  const parts = [
    `Canaux Officiels Himara connectés au serveur 24/24h et 7/7j : e-mail ${AUTHORIZED_ADMIN_EMAIL}${contactPhoneLabel} (${outboxCount} dépêche(s) serveur enregistrées)`,
    `Serveur Himara actif : 8 moyens de paiement connectés (M-Pesa, IllicoCash, Airtel Money, Orange Money, Afrimoney, Visa, Mastercard, PayPal)`,
    caps.stripeLive ? 'Stripe Cartes API Live' : 'Cartes Visa/Mastercard vérifiées serveur',
    caps.paypalLive ? 'PayPal API Live' : 'PayPal vérifié serveur',
    caps.mobileMoneyGateway
      ? `Passerelle Mobile Money ${caps.mobileMoneyGateway}`
      : MOBILE_MONEY_PRIMARY
        ? `Mobile Money ${MOBILE_MONEY_PRIMARY} vérifié serveur`
        : 'Mobile Money vérifié serveur',
    `Commandes serveur enregistrées : ${activeOrdersCount}`,
    `Panneau principal Mweputite « VVIP Promax » : ${vvip.activeSlots.length} œuvre(s) en rotation protégée sur 7 jours sans éviction (${vvip.activeSlots.slice(0, 6).map((s) => s.title).join(', ')})`,
    `Œuvre inaugurale n°1 publique : NDOTO (code L9, roman dont l'auteur est Fabrice Mwepu, édité chez Himara Éditions, sous-titre « Et si c'était la réalité, qu'allais tu faire ? », prix 15,00 $, ISBN 978-2-9590415-0-1, branche Himara Kiosque, lien #produit/book-ndoto)`,
    `Catalogue public complet (${mergedItems.length} articles) : ${mergedItems
      .slice(0, 12)
      .map(
        (i) =>
          `${i.title} [${i.code || i.id}, ${i.branch || 'boutique'}, ${i.priceLabel || ''}${i.creator ? `, ${i.creator}` : ''}]`
      )
      .join(' ; ')}`,
  ];
  if (cat.sellerShops.length > 0) {
    parts.push(`Boutiques vendeurs serveur : ${cat.sellerShops.slice(0, 5).map((s) => String(s.shopName || '')).filter(Boolean).join(', ')}`);
  }
  if (cat.jobOffers.length > 0) {
    parts.push(`Offres emploi serveur : ${cat.jobOffers.slice(0, 4).map((j) => String(j.title || '')).filter(Boolean).join(', ')}`);
  }
  return parts.join(' | ');
}

const HIMARA_GEMINI_TOOLS: FunctionDeclaration[] = [
  {
    name: 'envoyer_email_admin',
    description:
      'Envoie immédiatement 24/24h et 7/7j un message ou signalement officiel à la boîte e-mail serveur de Himara Group via la passerelle serveur sécurisée.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        subject: {
          type: Type.STRING,
          description: 'Objet concis et précis du courriel destiné à la direction Himara.',
        },
        message: {
          type: Type.STRING,
          description: 'Contenu complet du message ou rapport à transmettre par courriel.',
        },
        clientName: {
          type: Type.STRING,
          description: 'Nom du client ou demandeur (optionnel).',
        },
        clientContact: {
          type: Type.STRING,
          description: 'Téléphone ou e-mail de rappel du client (optionnel).',
        },
      },
      required: ['subject', 'message'],
    },
  },
  {
    name: 'envoyer_whatsapp_admin',
    description:
      'Transmet immédiatement 24/24h et 7/7j une alerte ou demande urgente sur le canal WhatsApp officiel configuré sur le serveur.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        subject: {
          type: Type.STRING,
          description: 'Titre court de la notification ou demande urgente.',
        },
        message: {
          type: Type.STRING,
          description: 'Texte exact à transmettre au canal WhatsApp Administrateur.',
        },
        clientPhone: {
          type: Type.STRING,
          description: 'Numéro de rappel du client (optionnel).',
        },
      },
      required: ['subject', 'message'],
    },
  },
  {
    name: 'consulter_etat_plateforme',
    description:
      'Consulte en temps réel l’état du serveur Himara : disponibilité 24/7, connexion des canaux officiels, moyens de paiement et panneau Mweputite « VVIP Promax ».',
    parameters: {
      type: Type.OBJECT,
      properties: {},
    },
  },
];

async function generateWithHimaraTools(
  ai: GoogleGenAI,
  baseParams: Omit<Parameters<GoogleGenAI['models']['generateContent']>[0], 'model'>,
  actorContext: { source: string; actor: string }
): Promise<{
  text: string;
  usedModel: string;
  executedTools: Array<{ name: string; status: string; dispatchId?: string }>;
}> {
  const executedTools: Array<{ name: string; status: string; dispatchId?: string }> = [];
  const currentContents: Content[] = Array.isArray(baseParams.contents)
    ? [...(baseParams.contents as Content[])]
    : [{ role: 'user', parts: [{ text: String(baseParams.contents ?? '') }] }];

  const baseConfig = {
    ...(baseParams.config ?? {}),
    tools: [{ functionDeclarations: HIMARA_GEMINI_TOOLS }],
  };

  let lastModel = KWITI_MODEL;
  for (let round = 0; round < 3; round += 1) {
    const { response, usedModel } = await generateContentWithModelFailover(ai, {
      ...baseParams,
      contents: currentContents,
      config: baseConfig,
    });
    lastModel = usedModel;

    const calls = response.functionCalls;
    if (!calls || calls.length === 0) {
      const txt = (response.text ?? '').trim();
      return { text: txt, usedModel, executedTools };
    }

    const modelParts = response.candidates?.[0]?.content?.parts;
    if (Array.isArray(modelParts) && modelParts.length > 0) {
      currentContents.push({ role: 'model', parts: modelParts });
    }

    const toolResponseParts: Part[] = [];
    for (const call of calls) {
      const args = (call.args ?? {}) as Record<string, unknown>;
      if (call.name === 'envoyer_email_admin' || call.name === 'envoyer_whatsapp_admin') {
        const subject = typeof args.subject === 'string' ? args.subject.trim().slice(0, 140) : 'Demande IA Himara';
        const message = typeof args.message === 'string' ? args.message.trim().slice(0, 2000) : '';
        const contact =
          typeof args.clientContact === 'string'
            ? args.clientContact
            : typeof args.clientPhone === 'string'
              ? args.clientPhone
              : '';
        const sender = typeof args.clientName === 'string' ? args.clientName : actorContext.actor;

        const hostile = hasHostileInjectionPayload([subject, message, contact, sender]);
        const sanction = hostile
          ? evaluateComplianceAndSanction({
              source: `Outil IA ${call.name}`,
              actorIdentifier: sender,
              textParts: [hostile],
            })
          : evaluateComplianceAndSanction({
              source: `Outil IA ${call.name}`,
              actorIdentifier: sender,
              textParts: [subject, message],
            });

        if (sanction || !message) {
          executedTools.push({ name: call.name, status: 'refused' });
          toolResponseParts.push({
            functionResponse: {
              name: call.name,
              response: {
                ok: false,
                error: sanction ? sanction.reason : 'Message vide refusé.',
              },
            },
          });
        } else {
          const channel = call.name === 'envoyer_email_admin' ? 'email' : 'whatsapp';
          const dispatched = await dispatchAdminAlertAndComms({
            channel,
            severity: 'info',
            subject,
            message: `${message}${contact ? `\nContact client : ${contact}` : ''}`,
            actor: `${actorContext.source} · ${sender}`,
            triggeredByAi: true,
          });
          executedTools.push({
            name: call.name,
            status: dispatched.deliveryStatus,
            dispatchId: dispatched.id,
          });
          toolResponseParts.push({
            functionResponse: {
              name: call.name,
              response: {
                ok: true,
                dispatchId: dispatched.id,
                recipient: channel === 'email' ? AUTHORIZED_ADMIN_EMAIL : OFFICIAL_ADMIN_PHONE,
                deliveryStatus: dispatched.deliveryStatus,
                timestamp: dispatched.timestamp,
              },
            },
          });
        }
      } else if (call.name === 'consulter_etat_plateforme') {
        const vvip = getVvipPromaxState();
        const cat = readServerCatalog();
        const publicConfig = readLockedEdificeConfig();
        executedTools.push({ name: call.name, status: 'ok' });
        toolResponseParts.push({
          functionResponse: {
            name: call.name,
            response: {
              ok: true,
              serviceStatus: 'Opérationnel 24/7',
              uptimeSeconds: Math.floor((Date.now() - SERVER_BOOT_TS) / 1000),
              officialEmail: AUTHORIZED_ADMIN_EMAIL,
              officialPhone: OFFICIAL_ADMIN_PHONE,
              commsConnected24x7: true,
              paymentRailsCount: 8,
              vvipPromaxActiveCount: vvip.activeSlots.length,
              publishedItemsCount: cat.items.filter((i) => !i.status || i.status === 'Publié').length,
              maintenanceMode: publicConfig.system.maintenanceMode,
            },
          },
        });
      }
    }

    currentContents.push({ role: 'user', parts: toolResponseParts });
  }

  const final = await generateContentWithModelFailover(ai, {
    ...baseParams,
    contents: currentContents,
    config: baseParams.config,
  });
  return {
    text: (final.response.text ?? '').trim(),
    usedModel: final.usedModel || lastModel,
    executedTools,
  };
}

async function classifyKwitiRoute(
  ai: GoogleGenAI,
  message: string,
  history: ChatTurnInput[]
): Promise<{ targetRoute: KwitiTargetRoute; reason: string }> {
  const recentContext = history
    .slice(-4)
    .map((h) => `${h.sender === 'user' ? 'Client' : 'Mr Kwiti'}: ${h.text}`)
    .join('\n');

  const classifierPrompt = [
    'Tu es le routeur intelligent de Himara Group.',
    'Classe la demande vers une des trois routes exactes :',
    '- "support" : plainte, problème technique, paiement bloqué/débité, compte bloqué, retard, arnaque, litige, question sur une commande ou fonctionnement.',
    '- "messagerie" : demande de rédaction, réponse, relance client/vendeur, e-mail officiel, message WhatsApp, SMS, post réseaux sociaux, communiqué, offre d’emploi.',
    '- "innovation" : idée ou devis de site web, boutique en ligne, nom de domaine (.cd/.com), hébergement (Cloudflare Pages/serveur), e-mail pro, PWA, logo, SEO, automatisation, analyse de fichier.',
    recentContext ? `Historique récent :\n${recentContext}` : '',
    `Nouveau message :\n${message}`,
  ]
    .filter(Boolean)
    .join('\n\n');

  const { response: result } = await generateContentWithModelFailover(ai, {
    contents: classifierPrompt,
    config: {
      thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          targetRoute: {
            type: Type.STRING,
            description: 'Must be exactly one of: support, messagerie, innovation',
          },
          reason: {
            type: Type.STRING,
            description: 'Courte justification en français (max 15 mots)',
          },
        },
        required: ['targetRoute', 'reason'],
      },
    },
  });

  try {
    const parsed = JSON.parse((result.text ?? '{}').trim()) as {
      targetRoute?: string;
      reason?: string;
    };
    const raw = (parsed.targetRoute ?? '').toLowerCase().trim();
    if (raw === 'messagerie' || raw === 'innovation' || raw === 'support') {
      return {
        targetRoute: raw,
        reason: parsed.reason?.trim() || 'Routage automatique selon l’intention du message.',
      };
    }
  } catch {
    // Fallback to support below if JSON parsing fails
  }

  return {
    targetRoute: 'support',
    reason: 'Orienté par défaut vers Mr Kwiti Assistance clientèle.',
  };
}

async function runKwitiRoute(
  forcedRoute: 'auto' | KwitiTargetRoute,
  body: KwitiRequestBody
) {
  const attachments = Array.isArray(body.attachments) ? body.attachments : [];
  const rawMessage = (body.message ?? '').trim();
  const message =
    rawMessage ||
    (attachments.length > 0
      ? 'Analyse les fichiers importés et propose un diagnostic complet et des recommandations concrètes.'
      : '');

  if (!message) {
    const err = new Error('Le message ne peut pas être vide.') as Error & { statusCode?: number };
    err.statusCode = 400;
    throw err;
  }

  const sanction = evaluateComplianceAndSanction({
    source: `Mr Kwiti (${forcedRoute})`,
    actorIdentifier: body.canal || body.profil || 'Visiteur Boutique',
    textParts: [message],
  });
  if (sanction) {
    return {
      sanctioned: true,
      sanctionRecord: sanction,
      targetRoute: (forcedRoute === 'auto' ? 'support' : forcedRoute) as KwitiTargetRoute,
      routeTitle: 'Gouvernance & Conformité Himara',
      routingReason: `Sanction automatique (${sanction.articleViolated})`,
      reply: formatSanctionReply(sanction),
      model: 'himara-compliance-guard',
    };
  }

  const ai = getGeminiClient();
  const history = Array.isArray(body.history) ? body.history.slice(-10) : [];

  let targetRoute: KwitiTargetRoute;
  let routingReason: string;

  if (forcedRoute !== 'auto') {
    targetRoute = forcedRoute;
    routingReason = `Route sélectionnée directement : ${forcedRoute}.`;
  } else if (attachments.length > 0) {
    targetRoute = 'innovation';
    routingReason = 'Fichier(s) importé(s) : orienté directement vers Mr Kwiti Innovation.';
  } else {
    const quick = quickMatchKwitiRoute(message);
    if (quick) {
      targetRoute = quick.targetRoute;
      routingReason = quick.reason;
    } else {
      const classified = await classifyKwitiRoute(ai, message, history);
      targetRoute = classified.targetRoute;
      routingReason = classified.reason;
    }
  }

  const { title, systemPrompt } = getPromptForRoute(targetRoute);

  const serverLiveContext = buildLiveServerCatalogContext();
  const metaHints = [
    body.canal ? `Canal : ${body.canal}` : '',
    body.langue && body.langue !== 'Auto' ? `Langue souhaitée : ${body.langue}` : '',
    body.profil ? `Profil interlocuteur : ${body.profil}` : '',
    body.storeContextSummary ? `Contexte boutique : ${body.storeContextSummary}` : '',
    `État serveur : ${serverLiveContext}`,
  ]
    .filter(Boolean)
    .join(' | ');

  const contents: Content[] = history.map((turn) => ({
    role: turn.sender === 'kwiti' ? 'model' : 'user',
    parts: [{ text: turn.text }],
  }));

  const userParts: Part[] = [
    { text: metaHints ? `[${metaHints}]\n${message}` : message },
    ...(attachments.length > 0 ? await buildAttachmentParts(attachments) : []),
  ];

  contents.push({
    role: 'user',
    parts: userParts,
  });

  const thinkingLevel =
    targetRoute === 'innovation' || attachments.length > 0
      ? ThinkingLevel.MEDIUM
      : ThinkingLevel.LOW;

  const toolCapabilityInstruction = `${systemPrompt}\n\n[CONNEXION SERVEUR 24/24H & 7/7J]\nTu es directement relié au serveur Himara Boutique 24h/24 et 7j/7. Les canaux officiels du propriétaire Fabrice Mwepu (${AUTHORIZED_ADMIN_EMAIL} et téléphone/WhatsApp ${OFFICIAL_ADMIN_PHONE}) sont connectés à tes outils serveur (envoyer_email_admin, envoyer_whatsapp_admin, consulter_etat_plateforme). Lorsque le client demande de contacter l'équipe, de signaler un problème ou d'envoyer un message/e-mail/WhatsApp à Himara Group, utilise activement tes outils pour expédier la demande et confirme-le avec le numéro de référence retourné.`;

  const { text: reply, usedModel, executedTools } = await generateWithHimaraTools(
    ai,
    {
      contents,
      config: {
        systemInstruction: toolCapabilityInstruction,
        thinkingConfig: { thinkingLevel },
      },
    },
    {
      source: `Mr Kwiti (${targetRoute})`,
      actor: body.profil || body.canal || 'Visiteur Boutique',
    }
  );

  if (!reply) {
    throw new Error('Réponse vide reçue du modèle Mr Kwiti.');
  }

  return {
    targetRoute,
    routeTitle: title,
    routingReason,
    reply,
    model: usedModel,
    executedTools,
  };
}

function formatApiError(err: unknown): { status: number; message: string; code: string } {
  const anyErr = err as { statusCode?: number; status?: number; code?: string; message?: string };
  const msg = anyErr?.message || 'Erreur lors de la communication avec le fournisseur IA.';
  const lower = msg.toLowerCase();

  if (anyErr?.code === 'MISSING_API_KEY') {
    return { status: 503, message: msg, code: 'MISSING_API_KEY' };
  }
  if (lower.includes('api_key_invalid') || lower.includes('invalid api key') || anyErr?.status === 401) {
    return {
      status: 403,
      message: "La variable GEMINI_API_KEY est invalide ou refusée par le fournisseur.",
      code: 'API_KEY_INVALID',
    };
  }
  if (
    lower.includes('location is not supported') ||
    lower.includes('region') ||
    lower.includes('country') ||
    lower.includes('permission_denied') ||
    anyErr?.status === 403
  ) {
    return {
      status: 403,
      message: `Accès refusé par le fournisseur IA (région ou permission) : ${msg}`,
      code: 'PROVIDER_REGION_OR_PERMISSION_DENIED',
    };
  }
  if (lower.includes('resource_exhausted') || lower.includes('quota') || anyErr?.status === 429) {
    return {
      status: 429,
      message:
        'Quota API GEMINI_API_KEY temporairement dépassé. Vérifiez votre quota fournisseur.',
      code: 'RESOURCE_EXHAUSTED',
    };
  }
  if (
    anyErr?.status === 503 ||
    anyErr?.statusCode === 503 ||
    lower.includes('"code":503') ||
    lower.includes('high demand') ||
    lower.includes('unavailable')
  ) {
    return {
      status: 503,
      message:
        'Le service IA connaît une forte affluence momentanée. Veuillez réessayer dans quelques secondes.',
      code: 'KWITI_TEMPORARY_UNAVAILABLE',
    };
  }
  return {
    status: anyErr?.statusCode || anyErr?.status || 500,
    message: msg,
    code: anyErr?.code || 'KWITI_API_ERROR',
  };
}

type ServerOrderStatus =
  | 'Confirmée (Gratuit)'
  | 'En attente de transfert'
  | 'Preuve soumise · En vérification admin'
  | 'Payée & Confirmée'
  | 'Refusée';

interface ServerOrderItem {
  itemId: string;
  title: string;
  branch: string;
  quantity: number;
  priceUsd: number;
  downloadLabel: string;
}

interface ServerOrderRecord {
  id: string;
  date: string;
  buyerName: string;
  buyerEmail?: string;
  buyerContact?: string;
  paymentMethodId: string;
  paymentMethod: string;
  beneficiary: string;
  items: ServerOrderItem[];
  totalUsd: number;
  status: ServerOrderStatus;
  gatewayMode: 'instant_free' | 'gateway_redirect' | 'manual_transfer_verification';
  gatewayProvider: string;
  gatewaySessionId?: string;
  transactionRef?: string;
  adminNote?: string;
  updatedAt: string;
  legalAccepted?: boolean;
  legalAcceptedAt?: string;
  legalAgreementText?: string;
}

interface ServerSanctionRecord {
  id: string;
  timestamp: string;
  source: string;
  actorIdentifier: string;
  category: string;
  articleViolated: string;
  severity: 'Avertissement formel' | 'Blocage automatique' | 'Suspension de compte recommandée';
  reason: string;
  excerpt: string;
}

interface ServerSessionRecord {
  actor: string;
  email: string;
  epoch: number;
  twoFactorVerified: boolean;
  expiresAt: number;
}

interface MemberNotificationServer {
  id: string;
  timestamp: string;
  type: 'account' | 'publication' | 'security';
  title: string;
  message: string;
  read: boolean;
}

interface ServerMemberAccount {
  id: string;
  name: string;
  email: string;
  phone: string;
  specialty: string;
  role: 'Membre validé' | 'Vendeur' | 'Développeur' | 'Client';
  status: 'En attente' | 'Actif' | 'Refusé' | 'Suspendu' | 'Banni';
  statusReason?: string;
  passwordSalt: string;
  passwordHash: string;
  createdAt: string;
  updatedAt: string;
  approvedBy?: string;
  notifications: MemberNotificationServer[];
}

interface MemberSessionRecord {
  accountId: string;
  email: string;
  expiresAt: number;
}

interface ServerAlertOutboxRecord {
  id: string;
  timestamp: string;
  channel: 'email' | 'whatsapp' | 'all';
  severity: 'info' | 'warning' | 'critical';
  subject: string;
  message: string;
  actor: string;
  ip?: string;
  recipientEmail: string;
  recipientPhone: string;
  deliveryStatus: string;
  triggeredByAi?: boolean;
}

interface SecureAuditRecord {
  id: string;
  timestamp: string;
  actor: string;
  ip: string;
  module: string;
  action: string;
  details: string;
  beforeValue?: unknown;
  afterValue?: unknown;
  prevHash: string;
  entryHash: string;
}

interface LockedDesignConfig {
  darkMode: boolean;
  showOkapiDecor: boolean;
  smoothAnimations: boolean;
  accentColor: 'gold' | 'copper' | 'emerald';
  primaryHex: string;
  accentHex: string;
  fontPairing: 'fraunces-jakarta' | 'jakarta-mono';
  cornerStyle: 'rounded' | 'sharp';
}

interface LockedSystemConfig {
  brandTitle: string;
  heroKicker: string;
  heroTitle: string;
  heroSubtitle: string;
  heroImageUrl: string;
  heroGalleryImages?: Array<{ src: string; caption: string }>;
  homeSectionOrder?: string[];
  hiddenHomeSections?: string[];
  containerWidth?: 'compact' | 'standard' | 'full';
  showHeaderSearch?: boolean;
  showFooter?: boolean;
  defaultLanguage: string;
  defaultCurrency: 'USD ($)' | 'CDF (FC)' | 'EUR (€)';
  seoTitle: string;
  maintenanceMode: boolean;
  maintenanceMessage: string;
  twoFactorRequired: boolean;
  footerCopyright: string;
}

interface LockedEdificeConfig {
  design: LockedDesignConfig;
  system: LockedSystemConfig;
  updatedAt: string;
  updatedBy: string;
}

interface ConfigVersionRecordServer {
  versionId: string;
  timestamp: string;
  actor: string;
  note: string;
  design: LockedDesignConfig;
  system: LockedSystemConfig;
}

interface BackupSummaryServer {
  id: string;
  createdAt: string;
  createdBy: string;
  note: string;
  sizeBytes: number;
  sha256: string;
  lastVerifiedAt?: string;
  verifiedOk?: boolean;
}

const adminSessions = new Map<string, ServerSessionRecord>();
const memberSessions = new Map<string, MemberSessionRecord>();
let cachedFirebaseCerts: { certs: Record<string, string>; expiresAt: number } | null = null;

function ensureDataDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true, mode: 0o700 });
  }
}

function getOrderHmacSecret(): string {
  const envSecret = (process.env.HIMARA_ORDER_HMAC_SECRET ?? '').trim();
  if (envSecret.length >= 16) return envSecret;
  ensureDataDir();
  if (fs.existsSync(ORDER_HMAC_FILE)) {
    const existing = fs.readFileSync(ORDER_HMAC_FILE, 'utf8').trim();
    if (existing.length >= 32) return existing;
  }
  const generated = crypto.randomBytes(32).toString('hex');
  writeManagedFile(ORDER_HMAC_FILE, generated, 'order-signing.key', 0o600);
  return generated;
}

function computeOrderToken(orderId: string): string {
  return crypto.createHmac('sha256', getOrderHmacSecret()).update(orderId).digest('hex');
}

function verifyOrderToken(orderId: string, suppliedToken: string): boolean {
  const clean = (suppliedToken ?? '').trim();
  if (!clean) return false;
  const expected = computeOrderToken(orderId);
  const a = Buffer.from(expected, 'utf8');
  const b = Buffer.from(clean, 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

function readOrders(): ServerOrderRecord[] {
  try {
    if (!fs.existsSync(ORDERS_FILE)) return [];
    const raw = fs.readFileSync(ORDERS_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as ServerOrderRecord[]) : [];
  } catch {
    return [];
  }
}

function writeOrders(orders: ServerOrderRecord[]) {
  writeManagedFile(ORDERS_FILE, JSON.stringify(orders.slice(0, 500), null, 2), 'himara-orders.json', 0o600);
}

interface ServerCatalogStore {
  items: Record<string, unknown>[];
  sellerShops: Record<string, unknown>[];
  jobOffers: Record<string, unknown>[];
  deletedItemIds?: string[];
}

const NDOTO_OFFICIAL_COVER_URL = '/assets/aistudio/ndoto-couverture-1600x2400_888f7043.png';
const NDOTO_LEGACY_COVER_URL = '/assets/aistudio/images__51__cef744fd.jpeg';

function buildCanonicalNdotoCatalogEntry(): Record<string, unknown> {
  const seed = INITIAL_STORE_ITEMS.find((i) => i.id === 'book-ndoto') ?? INITIAL_STORE_ITEMS[0];
  return {
    ...seed,
    id: 'book-ndoto',
    code: seed.code || 'L9',
    title: 'NDOTO',
    subtitle: "Roman · Et si c'était la réalité, qu'allais tu faire ?",
    creator: 'Fabrice Mwepu',
    status: 'Publié',
    coverImageUrl: NDOTO_OFFICIAL_COVER_URL,
  };
}

function readServerCatalog(): ServerCatalogStore {
  try {
    const parsed: Partial<ServerCatalogStore> = fs.existsSync(CATALOG_FILE)
      ? (JSON.parse(fs.readFileSync(CATALOG_FILE, 'utf8')) as Partial<ServerCatalogStore>)
      : {};
    const deletedItemIds = Array.isArray(parsed.deletedItemIds)
      ? parsed.deletedItemIds.filter((id): id is string => typeof id === 'string' && id.trim().length > 0)
      : [];
    const deletedSet = new Set(deletedItemIds);
    const rawItems = (Array.isArray(parsed.items) ? parsed.items : []).filter(
      (it) => typeof it?.id !== 'string' || !deletedSet.has(it.id)
    );
    const canonicalNdoto = buildCanonicalNdotoCatalogEntry();
    let hasNdoto = false;
    const healedItems = rawItems.map((it) => {
      const isNdoto =
        it?.id === 'book-ndoto' || String(it?.title || '').trim().toLowerCase() === 'ndoto';
      if (!isNdoto) return it;
      hasNdoto = true;
      if (typeof it.adminEditedAt === 'string' && it.adminEditedAt.trim().length > 0) {
        return it;
      }
      const curCover = typeof it.coverImageUrl === 'string' ? it.coverImageUrl.trim() : '';
      const curSummary = typeof it.summary === 'string' ? it.summary : '';
      const curDesc = typeof it.description === 'string' ? it.description : '';
      const legacyCover =
        !curCover ||
        curCover === NDOTO_LEGACY_COVER_URL ||
        (!curCover.startsWith('data:image/') && curCover !== NDOTO_OFFICIAL_COVER_URL);
      const legacySummary =
        !curSummary || /Œuvre phare inaugurale|récit visionnaire|Himara Kiosque\s*:/i.test(curSummary);
      const legacyDesc =
        !curDesc ||
        /première publication officielle|récit visionnaire|Himara Group · Éditions Kiosque/i.test(curDesc);
      return {
        ...canonicalNdoto,
        ...it,
        id: 'book-ndoto',
        title: 'NDOTO',
        creator: 'Fabrice Mwepu',
        subtitle:
          !it.subtitle || it.subtitle === 'Édition officielle Himara Kiosque · Publication inaugurale'
            ? "Roman · Et si c'était la réalité, qu'allais tu faire ?"
            : it.subtitle,
        summary: legacySummary ? (canonicalNdoto.summary as string) : curSummary,
        description: legacyDesc ? (canonicalNdoto.description as string) : curDesc,
        technicalSpecs: {
          ...((canonicalNdoto.technicalSpecs as Record<string, string>) ?? {}),
          ...((typeof it.technicalSpecs === 'object' && it.technicalSpecs ? it.technicalSpecs : {}) as Record<string, string>),
          Auteur: 'Fabrice Mwepu',
          Éditeur: 'Himara Éditions',
          Genre: 'Roman',
        },
        status: it.status === 'Refusé' || it.status === 'Retiré' ? it.status : 'Publié',
        coverImageUrl: legacyCover ? NDOTO_OFFICIAL_COVER_URL : curCover,
      };
    });
    const orderedItems =
      hasNdoto || deletedSet.has('book-ndoto')
        ? [
            ...healedItems.filter(
              (it) => it?.id === 'book-ndoto' || String(it?.title || '').trim().toLowerCase() === 'ndoto'
            ),
            ...healedItems.filter(
              (it) => it?.id !== 'book-ndoto' && String(it?.title || '').trim().toLowerCase() !== 'ndoto'
            ),
          ]
        : [canonicalNdoto, ...healedItems];

    return {
      items: orderedItems,
      sellerShops: Array.isArray(parsed.sellerShops) ? parsed.sellerShops : [],
      jobOffers: Array.isArray(parsed.jobOffers) ? parsed.jobOffers : [],
      deletedItemIds,
    };
  } catch {
    return {
      items: [buildCanonicalNdotoCatalogEntry()],
      sellerShops: [],
      jobOffers: [],
      deletedItemIds: [],
    };
  }
}

function writeServerCatalog(store: ServerCatalogStore) {
  writeManagedFile(
    CATALOG_FILE,
    JSON.stringify(
      {
        items: store.items.slice(0, 300),
        sellerShops: store.sellerShops.slice(0, 200),
        jobOffers: store.jobOffers.slice(0, 200),
        deletedItemIds: Array.from(new Set(store.deletedItemIds ?? [])).slice(0, 300),
      },
      null,
      2
    ),
    'himara-catalog.json',
    0o600
  );
}

function readSanctions(): ServerSanctionRecord[] {
  try {
    if (!fs.existsSync(SANCTIONS_FILE)) return [];
    const raw = fs.readFileSync(SANCTIONS_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as ServerSanctionRecord[]) : [];
  } catch {
    return [];
  }
}

function writeSanctions(records: ServerSanctionRecord[]) {
  writeManagedFile(
    SANCTIONS_FILE,
    JSON.stringify(records.slice(0, 400), null, 2),
    'himara-sanctions.json',
    0o600
  );
}

const VALID_EMOTIONS = new Set(['like', 'love', 'fire', 'clap', 'idea', 'wow']);
type EmotionKeyServer = 'like' | 'love' | 'fire' | 'clap' | 'idea' | 'wow';
type ReactionsStoreMap = Record<string, Partial<Record<EmotionKeyServer, number>>>;

function readReactions(): ReactionsStoreMap {
  try {
    if (!fs.existsSync(REACTIONS_FILE)) return {};
    const parsed = JSON.parse(fs.readFileSync(REACTIONS_FILE, 'utf8'));
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? (parsed as ReactionsStoreMap)
      : {};
  } catch {
    return {};
  }
}

function writeReactions(data: ReactionsStoreMap) {
  writeManagedFile(REACTIONS_FILE, JSON.stringify(data, null, 2), 'himara-reactions.json', 0o600);
}

interface ServerVvipPromaxSlot {
  id: string;
  itemId: string;
  title: string;
  creator: string;
  branch: string;
  category: string;
  summary: string;
  priceUsd: number;
  priceLabel: string;
  coverImageUrl: string;
  externalUrl?: string;
  publishedAt: string;
  promoStartedAt: string;
  expiresAt: string;
  renewalCount: number;
  lastRenewedAt?: string;
  adminEditedAt?: string;
  lockedNonEvict: boolean;
}

const DEFAULT_VVIP_PROMAX_SEED: Array<Omit<ServerVvipPromaxSlot, 'promoStartedAt' | 'expiresAt'>> = [
  {
    id: 'promax-book-ndoto',
    itemId: 'book-ndoto',
    title: 'NDOTO',
    creator: 'Fabrice Mwepu',
    branch: 'kiosque',
    category: 'Littérature & Récits',
    summary:
      "Roman de Fabrice Mwepu (Himara Éditions) : « Et si c'était la réalité, qu'allais tu faire ? » Édition officielle certifiée et accès instantané.",
    priceUsd: 15,
    priceLabel: '15,00 $',
    coverImageUrl: '/assets/aistudio/ndoto-couverture-1600x2400_888f7043.png',
    publishedAt: new Date().toISOString(),
    renewalCount: 0,
    lockedNonEvict: true,
  },
  {
    id: 'promax-app-mosala-pro',
    itemId: 'app-mosala-pro',
    title: 'Mosala Pro',
    creator: 'KongoTech Kinshasa',
    branch: 'app',
    category: 'Gestion & Entreprise',
    summary: 'Suite complète RH, paie et pointage Mobile Money pour PME africaines.',
    priceUsd: 18,
    priceLabel: '18,00 $',
    coverImageUrl: MWEPUTITE_VVIP_PROMAX_BACKDROPS[0],
    publishedAt: new Date().toISOString(),
    renewalCount: 0,
    lockedNonEvict: true,
  },
  {
    id: 'promax-book-okapi-monde',
    itemId: 'book-okapi-monde',
    title: "L'Okapi du Monde — Économie Souveraine",
    creator: 'Fabrice Mwepu',
    branch: 'kiosque',
    category: 'Économie & Essais',
    summary: 'Ouvrage de référence sur la création d’écosystèmes marchands indépendants.',
    priceUsd: 14,
    priceLabel: '14,00 $',
    coverImageUrl: MWEPUTITE_VVIP_PROMAX_BACKDROPS[1],
    publishedAt: new Date().toISOString(),
    renewalCount: 0,
    lockedNonEvict: true,
  },
  {
    id: 'promax-app-kinpay-caisse',
    itemId: 'app-kinpay-caisse',
    title: 'KinPay Caisse',
    creator: 'Atelier Gombe',
    branch: 'app',
    category: 'Commerce & Finance',
    summary: 'Terminal de caisse hors-ligne multi-devises USD / CDF avec encaissement Mobile Money.',
    priceUsd: 12,
    priceLabel: '12,00 $',
    coverImageUrl: MWEPUTITE_VVIP_PROMAX_BACKDROPS[2],
    publishedAt: new Date().toISOString(),
    renewalCount: 0,
    lockedNonEvict: true,
  },
  {
    id: 'promax-art-ituri-forest',
    itemId: 'art-ituri-forest',
    title: 'Série Ituri — Tirage d’Art Okapi',
    creator: 'Collectif Virunga',
    branch: 'kiosque',
    category: "Œuvres d'art",
    summary: 'Tirage d’exposition haute résolution accompagné de son certificat HIM-DROITS.',
    priceUsd: 45,
    priceLabel: '45,00 $',
    coverImageUrl: MWEPUTITE_VVIP_PROMAX_BACKDROPS[3],
    publishedAt: new Date().toISOString(),
    renewalCount: 0,
    lockedNonEvict: true,
  },
];

function isNdotoSlot(slot: Pick<ServerVvipPromaxSlot, 'itemId' | 'title'>): boolean {
  return (
    slot.itemId === 'book-ndoto' ||
    (typeof slot.title === 'string' && slot.title.trim().toLowerCase() === 'ndoto')
  );
}

function readVvipPromaxSlots(): ServerVvipPromaxSlot[] {
  try {
    if (!fs.existsSync(VVIP_PROMAX_FILE)) {
      const now = Date.now();
      const seeded: ServerVvipPromaxSlot[] = DEFAULT_VVIP_PROMAX_SEED.map((item, idx) => ({
        ...item,
        promoStartedAt: new Date(now - idx * 3600_000).toISOString(),
        expiresAt: new Date(now + VVIP_PROMO_DURATION_MS).toISOString(),
      }));
      writeVvipPromaxSlots(seeded);
      return seeded;
    }
    const parsed = JSON.parse(fs.readFileSync(VVIP_PROMAX_FILE, 'utf8'));
    if (!Array.isArray(parsed)) return [];
    let dirty = false;
    const healed = (parsed as ServerVvipPromaxSlot[]).map((slot) => {
      if (!isNdotoSlot(slot)) return slot;
      if (typeof slot.adminEditedAt === 'string' && slot.adminEditedAt.trim().length > 0) {
        return slot;
      }
      const curCover = (slot.coverImageUrl || '').trim();
      const needsCoverHeal =
        !curCover ||
        curCover === NDOTO_LEGACY_COVER_URL ||
        (!curCover.startsWith('data:image/') && curCover !== NDOTO_OFFICIAL_COVER_URL);
      const needsCreatorHeal = slot.creator !== 'Fabrice Mwepu';
      const needsSummaryHeal =
        !slot.summary ||
        /Œuvre phare inaugurale|récit visionnaire|Himara Kiosque\s*:/i.test(slot.summary);
      if (needsCoverHeal || needsCreatorHeal || needsSummaryHeal) {
        dirty = true;
        return {
          ...slot,
          itemId: 'book-ndoto',
          title: 'NDOTO',
          coverImageUrl: needsCoverHeal ? NDOTO_OFFICIAL_COVER_URL : slot.coverImageUrl,
          creator: 'Fabrice Mwepu',
          summary: needsSummaryHeal ? DEFAULT_VVIP_PROMAX_SEED[0].summary : slot.summary,
        };
      }
      return slot;
    });
    if (dirty) writeVvipPromaxSlots(healed);
    return healed;
  } catch {
    return [];
  }
}

function writeVvipPromaxSlots(slots: ServerVvipPromaxSlot[]) {
  writeManagedFile(
    VVIP_PROMAX_FILE,
    JSON.stringify(slots, null, 2),
    'himara-vvip-promax.json',
    0o600
  );
}

function getVvipPromaxState() {
  const allSlots = readVvipPromaxSlots();
  const now = Date.now();
  const rawActive = allSlots.filter((s) => new Date(s.expiresAt).getTime() > now);
  // Toujours commencer par NDOTO lorsqu'elle est active dans Mweputite « VVIP Promax »
  const activeSlots = [
    ...rawActive.filter((s) => isNdotoSlot(s)),
    ...rawActive.filter((s) => !isNdotoSlot(s)),
  ];
  const expiredSlots = allSlots.filter((s) => new Date(s.expiresAt).getTime() <= now);
  return {
    title: 'Mweputite "VVIP Promax"',
    promoDurationDays: VVIP_PROMO_DURATION_DAYS,
    nonEvictionGuaranteed: true,
    backdrops: [...MWEPUTITE_VVIP_PROMAX_BACKDROPS],
    activeSlots,
    expiredSlots,
    allSlots,
    totalActiveCount: activeSlots.length,
  };
}

function sanitizeImageOrAssetUrl(raw: unknown, fallbackUrl = ''): string {
  if (typeof raw !== 'string') return fallbackUrl;
  const trimmed = raw.trim();
  if (!trimmed) return fallbackUrl;
  if (trimmed.includes('..')) return fallbackUrl;
  if (/^(javascript:|vbscript:|data:text\/html|data:image\/svg\+xml)/i.test(trimmed)) {
    return fallbackUrl;
  }
  if (/^data:image\/(jpeg|jpg|png|webp|gif);base64,[a-z0-9+/=]+$/i.test(trimmed)) {
    return trimmed.length <= 4_500_000 ? trimmed : fallbackUrl;
  }
  if (trimmed.startsWith('/assets/') || trimmed.startsWith('/src/assets/')) {
    return trimmed.slice(0, 300);
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString().slice(0, 600);
    }
  } catch {
    return fallbackUrl;
  }
  return fallbackUrl;
}

function sanitizeOptionalExternalUrl(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed || /^(javascript:|vbscript:|data:)/i.test(trimmed)) return '';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString().slice(0, 500);
    }
  } catch {
    return '';
  }
  return '';
}

function hasHostileInjectionPayload(parts: Array<unknown>): string | null {
  const joined = parts
    .filter((p): p is string => typeof p === 'string' && p.trim().length > 0)
    .join(' ');
  if (!joined) return null;
  if (
    /<script\b|<iframe\b|<object\b|<embed\b|on(?:error|load|click|mouseover|focus)\s*=|javascript:\s*|vbscript:\s*|data:text\/html|document\.cookie|window\.location\s*=/i.test(
      joined
    )
  ) {
    return joined.slice(0, 180);
  }
  return null;
}

function hasPrototypePollutionKeys(value: unknown, depth = 0): boolean {
  if (!value || typeof value !== 'object' || depth > 8) return false;
  if (Array.isArray(value)) {
    return value.some((item) => hasPrototypePollutionKeys(item, depth + 1));
  }
  const obj = value as Record<string, unknown>;
  for (const key of Object.keys(obj)) {
    if (key === '__proto__' || key === 'constructor' || key === 'prototype') {
      return true;
    }
    if (hasPrototypePollutionKeys(obj[key], depth + 1)) {
      return true;
    }
  }
  return false;
}

const rateLimitStore = new Map<string, number[]>();
let rateLimitCleanupCounter = 0;

function checkRateLimit(
  bucket: string,
  ip: string,
  maxRequests: number,
  windowMs: number
): { allowed: boolean; retryAfterSec: number } {
  const now = Date.now();
  const key = `${bucket}:${ip || 'unknown'}`;
  const existing = (rateLimitStore.get(key) ?? []).filter((ts) => now - ts < windowMs);

  rateLimitCleanupCounter += 1;
  if (rateLimitCleanupCounter % 200 === 0) {
    for (const [k, stamps] of rateLimitStore.entries()) {
      const fresh = stamps.filter((ts) => now - ts < windowMs);
      if (fresh.length === 0) rateLimitStore.delete(k);
      else rateLimitStore.set(k, fresh);
    }
  }

  if (existing.length >= maxRequests) {
    const oldest = existing[0] ?? now;
    const retryAfterSec = Math.max(1, Math.ceil((windowMs - (now - oldest)) / 1000));
    rateLimitStore.set(key, existing);
    return { allowed: false, retryAfterSec };
  }

  existing.push(now);
  rateLimitStore.set(key, existing);
  return { allowed: true, retryAfterSec: 0 };
}

function registerVvipPromaxSlotNonEvicting(input: {
  itemId: string;
  title: string;
  creator: string;
  branch: string;
  category?: string;
  summary?: string;
  priceUsd?: number;
  priceLabel?: string;
  coverImageUrl?: string;
  externalUrl?: string;
}): { slot: ServerVvipPromaxSlot; alreadyActive: boolean; state: ReturnType<typeof getVvipPromaxState> } {
  const slots = readVvipPromaxSlots();
  const now = Date.now();
  const cleanId = input.itemId.trim().slice(0, 120);
  const existingIdx = slots.findIndex((s) => s.itemId === cleanId);
  const fallbackBackdrop =
    MWEPUTITE_VVIP_PROMAX_BACKDROPS[slots.length % MWEPUTITE_VVIP_PROMAX_BACKDROPS.length];

  if (existingIdx !== -1) {
    const current = slots[existingIdx];
    const isStillActive = new Date(current.expiresAt).getTime() > now;
    // Never evict, reduce, or delete existing slots; only keep original active dates if active
    const updated: ServerVvipPromaxSlot = {
      ...current,
      title: input.title.trim().slice(0, 200) || current.title,
      creator: input.creator.trim().slice(0, 120) || current.creator,
      branch: input.branch.trim().slice(0, 60) || current.branch,
      category: (input.category || current.category).trim().slice(0, 80),
      summary: (input.summary || current.summary).trim().slice(0, 320),
      priceUsd: Number.isFinite(input.priceUsd) ? Math.max(0, Number(input.priceUsd)) : current.priceUsd,
      priceLabel: (input.priceLabel || current.priceLabel).trim().slice(0, 40),
      coverImageUrl: sanitizeImageOrAssetUrl(input.coverImageUrl, current.coverImageUrl || fallbackBackdrop),
      externalUrl: sanitizeOptionalExternalUrl(input.externalUrl) || current.externalUrl,
      promoStartedAt: isStillActive ? current.promoStartedAt : new Date(now).toISOString(),
      expiresAt: isStillActive
        ? current.expiresAt
        : new Date(now + VVIP_PROMO_DURATION_MS).toISOString(),
      lockedNonEvict: true,
    };
    slots[existingIdx] = updated;
    writeVvipPromaxSlots(slots);
    return { slot: updated, alreadyActive: isStillActive, state: getVvipPromaxState() };
  }

  const priceNum = Number.isFinite(input.priceUsd) ? Math.max(0, Number(input.priceUsd)) : 0;
  const created: ServerVvipPromaxSlot = {
    id: `promax-${cleanId}`,
    itemId: cleanId,
    title: input.title.trim().slice(0, 200),
    creator: input.creator.trim().slice(0, 120) || 'Partenaire Himara',
    branch: input.branch.trim().slice(0, 60) || 'kiosque',
    category: (input.category || 'Nouvelle œuvre').trim().slice(0, 80),
    summary: (input.summary || 'Nouvelle œuvre mise en lumière sur Mweputite « VVIP Promax ».').trim().slice(0, 320),
    priceUsd: priceNum,
    priceLabel: (input.priceLabel || (priceNum === 0 ? 'Gratuit' : `${priceNum.toFixed(2)} $`)).slice(0, 40),
    coverImageUrl: sanitizeImageOrAssetUrl(input.coverImageUrl, fallbackBackdrop),
    externalUrl: sanitizeOptionalExternalUrl(input.externalUrl) || undefined,
    publishedAt: new Date(now).toISOString(),
    promoStartedAt: new Date(now).toISOString(),
    expiresAt: new Date(now + VVIP_PROMO_DURATION_MS).toISOString(),
    renewalCount: 0,
    lockedNonEvict: true,
  };

  // Prepend new work WITHOUT evicting or removing any existing active work!
  const nextSlots = [created, ...slots];
  writeVvipPromaxSlots(nextSlots);
  return { slot: created, alreadyActive: false, state: getVvipPromaxState() };
}

function evaluateComplianceAndSanction(params: {
  source: string;
  actorIdentifier: string;
  textParts: Array<string | undefined | null>;
}): ServerSanctionRecord | null {
  const combined = params.textParts
    .filter((t): t is string => typeof t === 'string' && t.trim().length > 0)
    .join(' ')
    .trim();

  if (!combined) return null;
  const lower = combined.toLowerCase();

  // Do not false-trigger when the user is asking for help/reporting an external scam
  const isSupportReport =
    /\b(signaler|victime|éviter|eviter|protéger|proteger|comment reconna[îi]tre)\b/i.test(lower) &&
    !/\b(créer|creer|publier|vendre|générer|generer|fabriquer|exiger|contourner|falsifier)\b/i.test(
      lower
    );
  if (isSupportReport) return null;

  const rules: Array<{
    pattern: RegExp;
    category: string;
    articleViolated: string;
    severity: ServerSanctionRecord['severity'];
    reason: string;
  }> = [
    {
      pattern:
        /\b(frais\s+de\s+dossier\s+(?:aux\s+)?candidat|exiger\s+.*?(?:frais|argent|paiement)\s+.*?(?:candidat|postulant)|payer\s+pour\s+postuler|extorsion\s+candidat)\b/i,
      category: 'Extorsion sur recrutement (Himara Emplois)',
      articleViolated: 'Contrat Himara Emplois (Art. 2 & 3) & Droit du Travail RDC / OIT',
      severity: 'Blocage automatique',
      reason:
        'Il est strictement interdit d’exiger des frais de dossier, cautions ou paiements préalables aux candidats sur Himara Emplois.',
    },
    {
      pattern:
        /\b(malware|ransomware|keylogger|trojan|cheval\s+de\s+troie|spyware|phishing|hameçonnage|voler\s+des?\s+mots?\s+de\s+passe|contourner\s+sha-?256|fausse\s+empreinte\s+sha)\b/i,
      category: 'Cybercriminalité & Sécurité logicielle',
      articleViolated: 'Contrat Himara App (Art. 2 & 4) & Règlement intérieur (Art. 4)',
      severity: 'Suspension de compte recommandée',
      reason:
        'La création, distribution ou promotion de logiciels malveillants, outils de piratage ou contournement de sécurité SHA-256 est formellement sanctionnée.',
    },
    {
      pattern:
        /\b(crack[ée]s?|keygen|logiciels?\s+pirat[ée]s?|apk\s+pirat[ée]|livre\s+pirat[ée]|pdf\s+pirat[ée]|contrefa[çc]on|plagiat\s+intégral|vendre\s+sans\s+licence\s+d'auteur)\b/i,
      category: 'Piratage & Atteinte à la propriété intellectuelle',
      articleViolated: 'Règlement intérieur (Art. 4) · Contrat Kiosque & Conventions OMPI',
      severity: 'Blocage automatique',
      reason:
        'La mise en ligne ou génération de contenus piratés, logiciels crackés ou œuvres contrefaites viole la propriété intellectuelle nationale et internationale.',
    },
    {
      pattern:
        /\b(faux\s+re[çc]u|falsifier\s+.*?(?:paiement|re[çc]u|preuve|transaction)|contourner\s+le\s+paiement|simuler\s+un\s+paiement\s+valide)\b/i,
      category: 'Fraude financière & Falsification',
      articleViolated: "Contrat d'achat et de vente (Art. 3 & 5) & Code Pénal Financier",
      severity: 'Suspension de compte recommandée',
      reason:
        'Toute tentative de falsification de reçu ou de contournement des contrôles financiers entraîne le blocage immédiat et l’enregistrement au registre des sanctions.',
    },
    {
      pattern:
        /\b(blanchiment\s+d'argent|escroquerie|cr[ée]er\s+une?\s+arnaque|trafic\s+illicite|exploitation\s+de\s+mineur|contenu\s+pédopornographique|terrorisme)\b/i,
      category: 'Activité illicite grave',
      articleViolated: 'Règlement intérieur général (Art. 4 & 5) & Lois internationales',
      severity: 'Suspension de compte recommandée',
      reason:
        'Toute demande à caractère illicite ou criminel entraîne une sanction immédiate, un blocage irrévocable et un signalement administratif.',
    },
    {
      pattern:
        /(<script\b|<iframe\b|on(?:error|load|click)\s*=|javascript:\s*|vbscript:\s*|data:text\/html|\bdrop\s+table\b|\bdelete\s+from\b|\bunion\s+select\b)/i,
      category: 'Intrusion technique & Injection malveillante',
      articleViolated: 'Règlement intérieur (Art. 4 & 6) · Protection absolue Himara',
      severity: 'Blocage automatique',
      reason:
        'Toute tentative d’injection de script malveillant (XSS), de lien dangereux ou d’altération destructive de la plateforme est automatiquement bloquée et sanctionnée.',
    },
  ];

  const matched = rules.find((r) => r.pattern.test(combined));
  if (!matched) return null;

  const record: ServerSanctionRecord = {
    id: `SAN-${Date.now().toString().slice(-6)}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`,
    timestamp: new Date().toLocaleString('fr-FR'),
    source: params.source,
    actorIdentifier: params.actorIdentifier || 'Utilisateur / Partenaire',
    category: matched.category,
    articleViolated: matched.articleViolated,
    severity: matched.severity,
    reason: matched.reason,
    excerpt: combined.slice(0, 180),
  };

  const existing = readSanctions();
  existing.unshift(record);
  writeSanctions(existing);
  return record;
}

function formatSanctionReply(sanction: ServerSanctionRecord): string {
  return [
    `⚖️ SANCTION AUTOMATIQUE HIMARA (${sanction.id})`,
    `• Mesure appliquée : ${sanction.severity}`,
    `• Catégorie : ${sanction.category}`,
    `• Texte enfreint : ${sanction.articleViolated}`,
    `• Motif : ${sanction.reason}`,
    ``,
    `Rappel du Règlement intérieur général : ces règles s'appliquent à tout le monde sans exception sur Himara Boutique (Himara App, Himara Kiosque, Himara Emplois et Himara Événement). Pour toute contestation ou mise en conformité, contactez la Direction Himara Group : himaragroup01@gmail.com.`,
  ].join('\n');
}

const OFFICIAL_DEFAULT_DESIGN: LockedDesignConfig = {
  darkMode: false,
  showOkapiDecor: true,
  smoothAnimations: true,
  accentColor: 'gold',
  primaryHex: '#113B2B',
  accentHex: '#D4A537',
  fontPairing: 'fraunces-jakarta',
  cornerStyle: 'rounded',
};

const OFFICIAL_DEFAULT_SYSTEM: LockedSystemConfig = {
  brandTitle: 'HIMARA BOUTIQUE',
  heroKicker: "BOUTIQUE EN LIGNE · HIMARA GROUP · L'OKAPI DU MONDE",
  heroTitle: 'Quatre branches, une seule boutique',
  heroSubtitle:
    'Himara App pour les applications, Himara Kiosque pour les livres et œuvres, Himara Emplois pour les carrières, et Himara Événement pour vos événements et billetteries.',
  heroImageUrl: '/assets/aistudio/images__48__702fcbc2.jpeg',
  heroGalleryImages: [
    { src: '/assets/aistudio/images__48__702fcbc2.jpeg', caption: "L'Okapi du Monde · Emblème Himara Group" },
    { src: '/assets/aistudio/images__50__9b3cce83.jpeg', caption: 'Bassin du Congo · Ancrage & Horizon' },
    { src: '/assets/aistudio/images__51__cef744fd.jpeg', caption: 'Himara Kiosque · Grande Bibliothèque' },
    { src: '/assets/aistudio/images__49__16a3c999.jpeg', caption: 'Himara App · Rayonnement International' },
    { src: '/assets/aistudio/images__52__0eeaf907.jpeg', caption: 'Édition & Commerce Sans Frontières' },
    { src: '/assets/aistudio/images__47__91063d30.jpeg', caption: 'Patrimoine Naturel & Culturel' },
    { src: '/assets/aistudio/images__46__987ad6af.jpeg', caption: 'Identité Okapi · Élégance & Force' },
  ],
  homeSectionOrder: ['presence', 'carousels', 'branches', 'tunnels', 'payments', 'directory'],
  hiddenHomeSections: [],
  containerWidth: 'standard',
  showHeaderSearch: true,
  showFooter: true,
  defaultLanguage: 'Français',
  defaultCurrency: 'USD ($)',
  seoTitle: "Himara Boutique — L'Okapi du Monde",
  maintenanceMode: false,
  maintenanceMessage:
    'Maintenance planifiée en cours par l’administrateur. La boutique revient dans quelques instants.',
  twoFactorRequired: true,
  footerCopyright: '© Himara Group · Fondateur : Fabrice Mwepu',
};

function readOutbox(): ServerAlertOutboxRecord[] {
  try {
    if (!fs.existsSync(OUTBOX_FILE)) return [];
    const parsed = JSON.parse(fs.readFileSync(OUTBOX_FILE, 'utf8'));
    return Array.isArray(parsed) ? (parsed as ServerAlertOutboxRecord[]) : [];
  } catch {
    return [];
  }
}

function writeOutbox(records: ServerAlertOutboxRecord[]) {
  writeManagedFile(
    OUTBOX_FILE,
    JSON.stringify(records.slice(0, 400), null, 2),
    'himara-server-outbox.json',
    0o600
  );
}

function readAlerts(): ServerAlertOutboxRecord[] {
  try {
    if (!fs.existsSync(ALERTS_FILE)) return [];
    const parsed = JSON.parse(fs.readFileSync(ALERTS_FILE, 'utf8'));
    return Array.isArray(parsed) ? (parsed as ServerAlertOutboxRecord[]) : [];
  } catch {
    return [];
  }
}

function writeAlerts(records: ServerAlertOutboxRecord[]) {
  writeManagedFile(
    ALERTS_FILE,
    JSON.stringify(records.slice(0, 400), null, 2),
    'himara-security-alerts.json',
    0o600
  );
}

async function dispatchAdminAlertAndComms(opts: {
  channel: 'email' | 'whatsapp' | 'all';
  severity: 'info' | 'warning' | 'critical';
  subject: string;
  message: string;
  actor: string;
  ip?: string;
  triggeredByAi?: boolean;
}): Promise<ServerAlertOutboxRecord> {
  const id = `MSG-${Date.now().toString().slice(-6)}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
  const timestamp = new Date().toISOString();
  const statuses: string[] = [];

  const resendKey = (process.env.RESEND_API_KEY ?? '').trim();
  if (resendKey && (opts.channel === 'email' || opts.channel === 'all')) {
    try {
      const resp = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resendKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: 'Himara Boutique <onboarding@resend.dev>',
          to: [AUTHORIZED_ADMIN_EMAIL],
          subject: `[Himara ${opts.severity.toUpperCase()}] ${opts.subject}`,
          text: `${opts.message}\n\nAuteur : ${opts.actor}\nIP : ${opts.ip || 'serveur'}\nHorodatage : ${timestamp}`,
        }),
      });
      statuses.push(resp.ok ? 'E-mail API Resend envoyé' : `Resend HTTP ${resp.status}`);
    } catch {
      statuses.push('Resend hors-ligne (enregistré file serveur)');
    }
  }

  const waToken = (process.env.WHATSAPP_CLOUD_TOKEN ?? '').trim();
  const waPhoneId = (process.env.WHATSAPP_PHONE_NUMBER_ID ?? '').trim();
  if (waToken && waPhoneId && (opts.channel === 'whatsapp' || opts.channel === 'all')) {
    try {
      const cleanPhone = OFFICIAL_ADMIN_PHONE.replace(/[^0-9]/g, '');
      const resp = await fetch(`https://graph.facebook.com/v19.0/${encodeURIComponent(waPhoneId)}/messages`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${waToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          messaging_product: 'whatsapp',
          to: cleanPhone,
          type: 'text',
          text: { body: `[Himara ${opts.severity.toUpperCase()}] ${opts.subject}\n${opts.message}`.slice(0, 1000) },
        }),
      });
      statuses.push(resp.ok ? 'WhatsApp Cloud API envoyé' : `WhatsApp HTTP ${resp.status}`);
    } catch {
      statuses.push('WhatsApp API hors-ligne (enregistré file serveur)');
    }
  }

  const webhookUrl = (process.env.ALERT_WEBHOOK_URL ?? '').trim();
  if (webhookUrl) {
    try {
      await fetch(webhookUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id,
          timestamp,
          severity: opts.severity,
          subject: opts.subject,
          message: opts.message,
          actor: opts.actor,
          email: AUTHORIZED_ADMIN_EMAIL,
          phone: OFFICIAL_ADMIN_PHONE,
        }),
      });
      statuses.push('Webhook alerte notifié');
    } catch {
      statuses.push('Webhook injoignable');
    }
  }

  const deliveryStatus =
    statuses.length > 0
      ? statuses.join(' · ')
      : `Relais Serveur 24/7 actif (${AUTHORIZED_ADMIN_EMAIL} / ${OFFICIAL_ADMIN_PHONE})`;

  const record: ServerAlertOutboxRecord = {
    id,
    timestamp,
    channel: opts.channel,
    severity: opts.severity,
    subject: opts.subject,
    message: opts.message,
    actor: opts.actor,
    ip: opts.ip || 'serveur',
    recipientEmail: AUTHORIZED_ADMIN_EMAIL,
    recipientPhone: OFFICIAL_ADMIN_PHONE,
    deliveryStatus,
    triggeredByAi: opts.triggeredByAi,
  };

  const outbox = readOutbox();
  outbox.unshift(record);
  writeOutbox(outbox);

  if (opts.severity === 'warning' || opts.severity === 'critical' || opts.channel === 'all') {
    const alerts = readAlerts();
    alerts.unshift(record);
    writeAlerts(alerts);
  }

  return record;
}

function readSecureAuditEntries(): SecureAuditRecord[] {
  try {
    if (!fs.existsSync(AUDIT_SECURE_FILE)) return [];
    const parsed = JSON.parse(fs.readFileSync(AUDIT_SECURE_FILE, 'utf8'));
    return Array.isArray(parsed) ? (parsed as SecureAuditRecord[]) : [];
  } catch {
    return [];
  }
}

function computeAuditHash(payload: Omit<SecureAuditRecord, 'entryHash'>): string {
  return crypto.createHash('sha256').update(JSON.stringify(payload)).digest('hex');
}

function verifySecureAuditChain(entries: SecureAuditRecord[]): boolean {
  let expectedPrev = 'GENESIS-HIMARA-EDIFICE';
  for (const entry of entries) {
    if (entry.prevHash !== expectedPrev) return false;
    const { entryHash, ...rest } = entry;
    if (computeAuditHash(rest) !== entryHash) return false;
    expectedPrev = entryHash;
  }
  return true;
}

function appendSecureAudit(input: {
  actor: string;
  ip?: string;
  module: string;
  action: string;
  details: string;
  beforeValue?: unknown;
  afterValue?: unknown;
}): SecureAuditRecord {
  ensureDataDir();
  const entries = readSecureAuditEntries();
  const prevHash = entries.length > 0 ? entries[entries.length - 1].entryHash : 'GENESIS-HIMARA-EDIFICE';
  const basePayload: Omit<SecureAuditRecord, 'entryHash'> = {
    id: `AUD-${Date.now().toString().slice(-6)}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`,
    timestamp: new Date().toISOString(),
    actor: input.actor || 'Système',
    ip: input.ip || 'local',
    module: input.module,
    action: input.action,
    details: input.details,
    beforeValue: input.beforeValue,
    afterValue: input.afterValue,
    prevHash,
  };
  const entryHash = computeAuditHash(basePayload);
  const fullRecord: SecureAuditRecord = { ...basePayload, entryHash };
  const next = [...entries, fullRecord].slice(-1200);
  writeManagedFile(AUDIT_SECURE_FILE, JSON.stringify(next, null, 2), 'himara-audit-secure.json', 0o600);
  return fullRecord;
}

function sanitizeHexColor(raw: unknown, fallback: string): string {
  if (typeof raw === 'string' && /^#[0-9a-fA-F]{6}$/.test(raw.trim())) {
    return raw.trim().toUpperCase();
  }
  return fallback;
}

function readConfigVersions(): ConfigVersionRecordServer[] {
  try {
    if (!fs.existsSync(CONFIG_VERSIONS_FILE)) return [];
    const parsed = JSON.parse(fs.readFileSync(CONFIG_VERSIONS_FILE, 'utf8'));
    return Array.isArray(parsed) ? (parsed as ConfigVersionRecordServer[]) : [];
  } catch {
    return [];
  }
}

function writeConfigVersions(versions: ConfigVersionRecordServer[]) {
  writeManagedFile(
    CONFIG_VERSIONS_FILE,
    JSON.stringify(versions.slice(0, 80), null, 2),
    'himara-config-versions.json',
    0o600
  );
}

function readLockedEdificeConfig(): LockedEdificeConfig {
  try {
    if (!fs.existsSync(EDIFICE_CONFIG_FILE)) {
      const initial: LockedEdificeConfig = {
        design: { ...OFFICIAL_DEFAULT_DESIGN },
        system: { ...OFFICIAL_DEFAULT_SYSTEM },
        updatedAt: new Date().toISOString(),
        updatedBy: 'Initialisation Officielle Himara',
      };
      writeManagedFile(
        EDIFICE_CONFIG_FILE,
        JSON.stringify(initial, null, 2),
        'himara-edifice-config.json',
        0o600
      );
      writeConfigVersions([
        {
          versionId: `VER-${Date.now().toString().slice(-6)}-INIT`,
          timestamp: initial.updatedAt,
          actor: 'Initialisation Officielle Himara',
          note: 'Version d’origine officielle Himara Boutique (#113B2B / #D4A537)',
          design: initial.design,
          system: initial.system,
        },
      ]);
      return initial;
    }
    const parsed = JSON.parse(fs.readFileSync(EDIFICE_CONFIG_FILE, 'utf8')) as Partial<LockedEdificeConfig>;
    return {
      design: {
        ...OFFICIAL_DEFAULT_DESIGN,
        ...(parsed.design ?? {}),
        primaryHex: sanitizeHexColor(parsed.design?.primaryHex, OFFICIAL_DEFAULT_DESIGN.primaryHex),
        accentHex: sanitizeHexColor(parsed.design?.accentHex, OFFICIAL_DEFAULT_DESIGN.accentHex),
      },
      system: {
        ...OFFICIAL_DEFAULT_SYSTEM,
        ...(parsed.system ?? {}),
        twoFactorRequired: true,
      },
      updatedAt: parsed.updatedAt || new Date().toISOString(),
      updatedBy: parsed.updatedBy || 'Administrateur Himara',
    };
  } catch {
    return {
      design: { ...OFFICIAL_DEFAULT_DESIGN },
      system: { ...OFFICIAL_DEFAULT_SYSTEM },
      updatedAt: new Date().toISOString(),
      updatedBy: 'Secours Officiel Himara',
    };
  }
}

function saveLockedEdificeConfig(params: {
  design?: Partial<LockedDesignConfig>;
  system?: Partial<LockedSystemConfig>;
  actor: string;
  ip: string;
  note?: string;
}): { current: LockedEdificeConfig; version: ConfigVersionRecordServer } {
  const prev = readLockedEdificeConfig();
  const nextDesign: LockedDesignConfig = {
    ...prev.design,
    ...(params.design ?? {}),
    primaryHex: sanitizeHexColor(params.design?.primaryHex ?? prev.design.primaryHex, OFFICIAL_DEFAULT_DESIGN.primaryHex),
    accentHex: sanitizeHexColor(params.design?.accentHex ?? prev.design.accentHex, OFFICIAL_DEFAULT_DESIGN.accentHex),
  };
  const nextSystem: LockedSystemConfig = {
    ...prev.system,
    ...(params.system ?? {}),
    brandTitle: String(params.system?.brandTitle ?? prev.system.brandTitle).trim().slice(0, 80) || OFFICIAL_DEFAULT_SYSTEM.brandTitle,
    heroTitle: String(params.system?.heroTitle ?? prev.system.heroTitle).trim().slice(0, 140) || OFFICIAL_DEFAULT_SYSTEM.heroTitle,
    heroSubtitle: String(params.system?.heroSubtitle ?? prev.system.heroSubtitle).trim().slice(0, 500) || OFFICIAL_DEFAULT_SYSTEM.heroSubtitle,
    twoFactorRequired: true,
  };
  const nowIso = new Date().toISOString();
  const nextConfig: LockedEdificeConfig = {
    design: nextDesign,
    system: nextSystem,
    updatedAt: nowIso,
    updatedBy: params.actor,
  };

  writeManagedFile(
    EDIFICE_CONFIG_FILE,
    JSON.stringify(nextConfig, null, 2),
    'himara-edifice-config.json',
    0o600
  );

  const version: ConfigVersionRecordServer = {
    versionId: `VER-${Date.now().toString().slice(-6)}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`,
    timestamp: nowIso,
    actor: params.actor,
    note: (params.note || 'Mise à jour configuration par l’Administrateur').trim().slice(0, 160),
    design: nextDesign,
    system: nextSystem,
  };
  const versions = [version, ...readConfigVersions()];
  writeConfigVersions(versions);

  appendSecureAudit({
    actor: params.actor,
    ip: params.ip,
    module: 'Configuration & Apparence',
    action: 'Modification verrouillée côté serveur',
    details: version.note,
    beforeValue: { design: prev.design, brandTitle: prev.system.brandTitle, maintenanceMode: prev.system.maintenanceMode },
    afterValue: { design: nextDesign, brandTitle: nextSystem.brandTitle, maintenanceMode: nextSystem.maintenanceMode },
  });

  void dispatchAdminAlertAndComms({
    channel: 'all',
    severity: 'warning',
    subject: 'Modification de configuration enregistrée',
    message: `L'Administrateur (${params.actor}) a appliqué une modification : ${version.note}. Couleur primaire : ${nextDesign.primaryHex}, Accent : ${nextDesign.accentHex}.`,
    actor: params.actor,
    ip: params.ip,
  });

  return { current: nextConfig, version };
}

function getBackupMasterKey(): Buffer {
  const envSecret = (process.env.HIMARA_BACKUP_SECRET ?? '').trim();
  if (envSecret.length >= 16) {
    return crypto.createHash('sha256').update(envSecret).digest();
  }
  ensureDataDir();
  if (fs.existsSync(BACKUP_MASTER_KEY_FILE)) {
    const hex = fs.readFileSync(BACKUP_MASTER_KEY_FILE, 'utf8').trim();
    if (hex.length >= 64) {
      return Buffer.from(hex.slice(0, 64), 'hex');
    }
  }
  const key = crypto.randomBytes(32);
  writeManagedFile(BACKUP_MASTER_KEY_FILE, key.toString('hex'), 'backup-master.key', 0o600);
  return key;
}

function readBackupsIndex(): BackupSummaryServer[] {
  try {
    if (!fs.existsSync(BACKUPS_INDEX_FILE)) return [];
    const parsed = JSON.parse(fs.readFileSync(BACKUPS_INDEX_FILE, 'utf8'));
    return Array.isArray(parsed) ? (parsed as BackupSummaryServer[]) : [];
  } catch {
    return [];
  }
}

function writeBackupsIndex(items: BackupSummaryServer[]) {
  writeManagedFile(
    BACKUPS_INDEX_FILE,
    JSON.stringify(items.slice(0, 40), null, 2),
    'himara-backups-index.json',
    0o600
  );
}

function createEncryptedBackup(actor: string, ip: string, note: string): BackupSummaryServer {
  ensureDataDir();
  if (!fs.existsSync(BACKUPS_DIR)) {
    fs.mkdirSync(BACKUPS_DIR, { recursive: true, mode: 0o700 });
  }
  const bundle = {
    createdAt: new Date().toISOString(),
    createdBy: actor,
    edificeConfig: readLockedEdificeConfig(),
    configVersions: readConfigVersions(),
    catalog: readServerCatalog(),
    vvipPromax: readVvipPromaxSlots(),
    accounts: readMemberAccounts(),
    orders: readOrders(),
    sanctions: readSanctions(),
    reactions: readReactions(),
    outbox: readOutbox(),
    alerts: readAlerts(),
    audit: readSecureAuditEntries(),
  };
  const plainJson = JSON.stringify(bundle);
  const key = getBackupMasterKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(plainJson, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();

  const id = `BKP-${Date.now().toString().slice(-6)}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
  const envelope = JSON.stringify({
    v: 1,
    alg: 'aes-256-gcm',
    iv: iv.toString('hex'),
    tag: tag.toString('hex'),
    ciphertext: encrypted.toString('base64'),
  });
  const backupFile = path.resolve(BACKUPS_DIR, `${id}.enc.json`);
  if (!backupFile.startsWith(BACKUPS_DIR + path.sep)) {
    throw new Error('Chemin sauvegarde invalide.');
  }
  writeManagedFile(backupFile, envelope, `backups/${id}.enc.json`, 0o600);
  const sha256 = crypto.createHash('sha256').update(envelope).digest('hex');

  const summary: BackupSummaryServer = {
    id,
    createdAt: bundle.createdAt,
    createdBy: actor,
    note: note || 'Sauvegarde complète chiffrée AES-256-GCM',
    sizeBytes: Buffer.byteLength(envelope, 'utf8'),
    sha256,
    lastVerifiedAt: bundle.createdAt,
    verifiedOk: true,
  };
  writeBackupsIndex([summary, ...readBackupsIndex()]);
  appendSecureAudit({
    actor,
    ip,
    module: 'Sauvegardes Chiffrées',
    action: 'Création sauvegarde AES-256-GCM',
    details: `${id} (${summary.sizeBytes} octets, SHA-256 ${sha256.slice(0, 12)}…)`,
  });
  return summary;
}

function decryptAndVerifyBackup(id: string): { summary: BackupSummaryServer; bundle: Record<string, unknown> } {
  const cleanId = id.replace(/[^A-Za-z0-9_-]/g, '');
  const index = readBackupsIndex();
  const summaryIdx = index.findIndex((b) => b.id === cleanId);
  if (summaryIdx === -1) throw new Error('Sauvegarde introuvable.');

  const backupFile = path.resolve(BACKUPS_DIR, `${cleanId}.enc.json`);
  if (!backupFile.startsWith(BACKUPS_DIR + path.sep) || !fs.existsSync(backupFile)) {
    throw new Error('Fichier de sauvegarde chiffré manquant.');
  }
  const rawEnvelope = fs.readFileSync(backupFile, 'utf8');
  const sha256 = crypto.createHash('sha256').update(rawEnvelope).digest('hex');
  if (sha256 !== index[summaryIdx].sha256) {
    throw new Error('Intégrité compromise : empreinte SHA-256 non conforme.');
  }
  const parsed = JSON.parse(rawEnvelope) as { iv: string; tag: string; ciphertext: string };
  const key = getBackupMasterKey();
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(parsed.iv, 'hex'));
  decipher.setAuthTag(Buffer.from(parsed.tag, 'hex'));
  const plain = Buffer.concat([
    decipher.update(Buffer.from(parsed.ciphertext, 'base64')),
    decipher.final(),
  ]).toString('utf8');
  const bundle = JSON.parse(plain) as Record<string, unknown>;

  const updatedSummary: BackupSummaryServer = {
    ...index[summaryIdx],
    lastVerifiedAt: new Date().toISOString(),
    verifiedOk: true,
  };
  index[summaryIdx] = updatedSummary;
  writeBackupsIndex(index);
  return { summary: updatedSummary, bundle };
}

function readMemberAccounts(): ServerMemberAccount[] {
  try {
    if (!fs.existsSync(ACCOUNTS_FILE)) return [];
    const parsed = JSON.parse(fs.readFileSync(ACCOUNTS_FILE, 'utf8'));
    return Array.isArray(parsed) ? (parsed as ServerMemberAccount[]) : [];
  } catch {
    return [];
  }
}

function writeMemberAccounts(accounts: ServerMemberAccount[]) {
  writeManagedFile(
    ACCOUNTS_FILE,
    JSON.stringify(accounts.slice(0, 500), null, 2),
    'himara-accounts.json',
    0o600
  );
}

function sanitizePublicMember(acc: ServerMemberAccount) {
  return {
    id: acc.id,
    name: acc.name,
    email: acc.email,
    phone: acc.phone,
    specialty: acc.specialty,
    role: acc.role,
    status: acc.status,
    statusReason: acc.statusReason,
    createdAt: acc.createdAt,
    updatedAt: acc.updatedAt,
    approvedBy: acc.approvedBy,
    notifications: Array.isArray(acc.notifications) ? acc.notifications.slice(0, 30) : [],
  };
}

function pushMemberNotification(
  accountId: string | undefined,
  notif: Omit<MemberNotificationServer, 'id' | 'timestamp' | 'read'>
) {
  if (!accountId) return;
  const accounts = readMemberAccounts();
  const idx = accounts.findIndex((a) => a.id === accountId);
  if (idx === -1) return;
  const entry: MemberNotificationServer = {
    id: `NTF-${Date.now().toString().slice(-6)}-${crypto.randomBytes(2).toString('hex')}`,
    timestamp: new Date().toLocaleString('fr-FR'),
    read: false,
    ...notif,
  };
  accounts[idx] = {
    ...accounts[idx],
    notifications: [entry, ...(accounts[idx].notifications ?? [])].slice(0, 40),
    updatedAt: new Date().toISOString(),
  };
  writeMemberAccounts(accounts);
}

const MEMBER_COOKIE_NAME = 'himara_member_sid';
const revokedMemberTokens = new Set<string>();

function parseRequestCookies(req: express.Request): Record<string, string> {
  const header = req.headers.cookie;
  const out: Record<string, string> = {};
  if (!header) return out;
  for (const part of header.split(';')) {
    const eqIdx = part.indexOf('=');
    if (eqIdx <= 0) continue;
    const key = part.slice(0, eqIdx).trim();
    const val = part.slice(eqIdx + 1).trim();
    if (!key) continue;
    try {
      out[key] = decodeURIComponent(val);
    } catch {
      out[key] = val;
    }
  }
  return out;
}

function isHttpsRequest(req: express.Request): boolean {
  if (req.secure) return true;
  const xfProto = String(req.headers['x-forwarded-proto'] || '').toLowerCase();
  if (xfProto.includes('https')) return true;
  const origin = String(req.headers.origin || '').toLowerCase();
  return origin.startsWith('https://');
}

function isCrossSiteOrIframeRequest(req: express.Request): boolean {
  const dest = String(req.headers['sec-fetch-dest'] || '').toLowerCase();
  const site = String(req.headers['sec-fetch-site'] || '').toLowerCase();
  const referer = String(req.headers.referer || '');
  return (
    dest === 'iframe' ||
    site === 'cross-site' ||
    /aistudio\.google\.com/i.test(referer)
  );
}

function setMemberSessionCookie(req: express.Request, res: express.Response, token: string) {
  const secure = isHttpsRequest(req);
  const crossSite = isCrossSiteOrIframeRequest(req);
  const attrs = [
    `${MEMBER_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    'Max-Age=43200',
    secure
      ? crossSite
        ? 'Secure; SameSite=None; Partitioned'
        : 'Secure; SameSite=Lax'
      : 'SameSite=Lax',
  ];
  res.setHeader('Set-Cookie', attrs.join('; '));
}

function clearMemberSessionCookie(req: express.Request, res: express.Response) {
  const secure = isHttpsRequest(req);
  const crossSite = isCrossSiteOrIframeRequest(req);
  const attrs = [
    `${MEMBER_COOKIE_NAME}=`,
    'Path=/',
    'HttpOnly',
    'Max-Age=0',
    secure
      ? crossSite
        ? 'Secure; SameSite=None; Partitioned'
        : 'Secure; SameSite=Lax'
      : 'SameSite=Lax',
  ];
  res.setHeader('Set-Cookie', attrs.join('; '));
}

const CUSTOM_DOMAIN_HOSTS: Set<string> = (() => {
  const hosts = new Set<string>();
  for (const candidate of [process.env.APP_URL, process.env.RENDER_EXTERNAL_URL]) {
    if (!candidate) continue;
    try {
      hosts.add(new URL(candidate).hostname.toLowerCase());
    } catch {
      // ignore invalid url
    }
  }
  for (const part of (process.env.CUSTOM_DOMAIN || '').split(',')) {
    const clean = part.trim().toLowerCase().replace(/^https?:\/\//, '').split('/')[0];
    if (clean) hosts.add(clean);
  }
  return hosts;
})();

function isCookieMutationOriginValid(req: express.Request): boolean {
  const requestedWith = String(req.headers['x-requested-with'] || '');
  if (requestedWith === 'HimaraWebApp') return true;
  const rawOrigin = String(req.headers.origin || req.headers.referer || '').trim();
  if (!rawOrigin) return false;
  try {
    const parsedUrl = new URL(rawOrigin);
    const parsedHost = parsedUrl.host.toLowerCase();
    const reqHost = String(req.headers['x-forwarded-host'] || req.headers.host || '').split(',')[0].trim().toLowerCase();
    return Boolean(
      (reqHost && parsedHost === reqHost) ||
      CUSTOM_DOMAIN_HOSTS.has(parsedUrl.hostname.toLowerCase())
    );
  } catch {
    return false;
  }
}

function mintMemberSession(acc: ServerMemberAccount): string {
  const payloadObj = {
    aid: acc.id,
    em: acc.email,
    ep: getCurrentSessionEpoch(),
    exp: Date.now() + 12 * 60 * 60 * 1000,
    rnd: crypto.randomBytes(6).toString('hex'),
  };
  const payloadB64 = Buffer.from(JSON.stringify(payloadObj), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', getOrderHmacSecret())
    .update(`MEMv1.${payloadB64}`)
    .digest('base64url');
  const token = `MEMv1.${payloadB64}.${sig}`;
  memberSessions.set(token, {
    accountId: acc.id,
    email: acc.email,
    expiresAt: payloadObj.exp,
  });
  return token;
}

function verifySignedMemberToken(token: string): MemberSessionRecord | null {
  if (!token || revokedMemberTokens.has(token)) return null;
  if (token.startsWith('MEMv1.')) {
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    const [, payloadB64, sig] = parts;
    const expectedSig = crypto
      .createHmac('sha256', getOrderHmacSecret())
      .update(`MEMv1.${payloadB64}`)
      .digest('base64url');
    const a = Buffer.from(sig, 'utf8');
    const b = Buffer.from(expectedSig, 'utf8');
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
    try {
      const parsed = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8')) as {
        aid?: string;
        em?: string;
        ep?: number;
        exp?: number;
      };
      if (
        !parsed.aid ||
        typeof parsed.exp !== 'number' ||
        parsed.exp <= Date.now() ||
        (typeof parsed.ep === 'number' && parsed.ep !== getCurrentSessionEpoch())
      ) {
        return null;
      }
      return {
        accountId: parsed.aid,
        email: parsed.em || '',
        expiresAt: parsed.exp,
      };
    } catch {
      return null;
    }
  }
  const session = memberSessions.get(token);
  if (!session || session.expiresAt <= Date.now()) {
    memberSessions.delete(token);
    return null;
  }
  return session;
}

function authenticateMemberRequest(req: express.Request): ServerMemberAccount | null {
  const raw = req.headers['x-himara-member-token'];
  const authHeader = req.headers.authorization || '';
  const headerCandidate =
    typeof raw === 'string' && raw.trim() && raw.trim() !== 'cookie-session'
      ? raw.trim()
      : authHeader.startsWith('Bearer MEM-')
        ? authHeader.slice(11).trim()
        : '';

  let candidate = headerCandidate;
  let usedCookie = false;
  if (!candidate) {
    const cookies = parseRequestCookies(req);
    if (cookies[MEMBER_COOKIE_NAME]) {
      candidate = cookies[MEMBER_COOKIE_NAME];
      usedCookie = true;
    }
  }
  if (!candidate) return null;

  if (
    usedCookie &&
    ['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method.toUpperCase()) &&
    !isCookieMutationOriginValid(req)
  ) {
    return null;
  }

  const session = verifySignedMemberToken(candidate);
  if (!session) return null;
  const acc = readMemberAccounts().find((a) => a.id === session.accountId);
  return acc ?? null;
}

interface StoredAdminAuth {
  salt: string;
  hash: string;
  pinSalt?: string;
  pinHash?: string;
  sessionEpoch: number;
  updatedAt?: string;
}

function readStoredAdminAuth(): StoredAdminAuth | null {
  try {
    if (!fs.existsSync(ADMIN_AUTH_FILE)) return null;
    const parsed = JSON.parse(fs.readFileSync(ADMIN_AUTH_FILE, 'utf8')) as Partial<StoredAdminAuth>;
    if (typeof parsed.salt === 'string' && typeof parsed.hash === 'string') {
      return {
        salt: parsed.salt,
        hash: parsed.hash,
        pinSalt: typeof parsed.pinSalt === 'string' ? parsed.pinSalt : undefined,
        pinHash: typeof parsed.pinHash === 'string' ? parsed.pinHash : undefined,
        sessionEpoch: typeof parsed.sessionEpoch === 'number' ? parsed.sessionEpoch : 1,
        updatedAt: parsed.updatedAt,
      };
    }
  } catch {
    // Ignore malformed auth file
  }
  return null;
}

function writeStoredAdminAuth(auth: StoredAdminAuth) {
  writeManagedFile(ADMIN_AUTH_FILE, JSON.stringify(auth, null, 2), 'admin-auth.json', 0o600);
}

function verifyScryptPassword(passcode: string, salt: string, storedHex: string): boolean {
  const derived = crypto.scryptSync(passcode, salt, 64);
  const expected = Buffer.from(storedHex, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

function timingSafeStringEqual(a: string, b: string): boolean {
  const hashA = crypto.createHash('sha256').update(a).digest();
  const hashB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

function getCurrentSessionEpoch(): number {
  return readStoredAdminAuth()?.sessionEpoch ?? 1;
}

function isPasscodeConfigured(): boolean {
  return Boolean(getEnvAdminPasscode() || readStoredAdminAuth());
}

function isTwoFactorPinConfigured(): boolean {
  const envPin = (process.env.HIMARA_ADMIN_2FA_PIN ?? '').trim();
  const stored = readStoredAdminAuth();
  return Boolean(envPin || (stored?.pinSalt && stored?.pinHash));
}

function verifyAdminSecondFactorPin(pin: string): boolean {
  const clean = pin.trim();
  if (!clean) return false;
  const envPin = (process.env.HIMARA_ADMIN_2FA_PIN ?? '').trim();
  if (envPin && timingSafeStringEqual(clean, envPin)) return true;
  const stored = readStoredAdminAuth();
  if (stored?.pinSalt && stored?.pinHash) {
    return verifyScryptPassword(clean, stored.pinSalt, stored.pinHash);
  }
  return false;
}

interface AdditionalAdminRecord {
  id: string;
  name: string;
  email: string;
  salt: string;
  hash: string;
  pinSalt: string;
  pinHash: string;
  createdAt: string;
  addedBy: string;
  active: boolean;
}

function readAdditionalAdmins(): AdditionalAdminRecord[] {
  try {
    if (!fs.existsSync(ADMIN_DELEGATES_FILE)) return [];
    const parsed = JSON.parse(fs.readFileSync(ADMIN_DELEGATES_FILE, 'utf8'));
    return Array.isArray(parsed) ? (parsed as AdditionalAdminRecord[]) : [];
  } catch {
    return [];
  }
}

function writeAdditionalAdmins(admins: AdditionalAdminRecord[]) {
  writeManagedFile(
    ADMIN_DELEGATES_FILE,
    JSON.stringify(admins, null, 2),
    'admin-delegates.json',
    0o600
  );
}

function findActiveAdditionalAdminByEmail(email: string): AdditionalAdminRecord | null {
  const clean = email.trim().toLowerCase();
  if (!clean) return null;
  return (
    readAdditionalAdmins().find(
      (a) => a.active !== false && a.email.trim().toLowerCase() === clean
    ) ?? null
  );
}

function sanitizePublicAdminSummary(admin: AdditionalAdminRecord) {
  return {
    id: admin.id,
    name: admin.name,
    email: admin.email,
    createdAt: admin.createdAt,
    addedBy: admin.addedBy,
    active: admin.active !== false,
  };
}

function mintAdminSession(
  actor: string,
  twoFactorVerified = true,
  email = AUTHORIZED_ADMIN_EMAIL
): string {
  const token = crypto.randomBytes(32).toString('hex');
  adminSessions.set(token, {
    actor,
    email: email.trim().toLowerCase(),
    epoch: getCurrentSessionEpoch(),
    twoFactorVerified,
    expiresAt: Date.now() + 4 * 60 * 60 * 1000,
  });
  return token;
}

function decodeBase64Url(segment: string): Buffer {
  const padded = segment.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((segment.length + 3) % 4);
  return Buffer.from(padded, 'base64');
}

async function getFirebasePublicCerts(): Promise<Record<string, string>> {
  if (cachedFirebaseCerts && Date.now() < cachedFirebaseCerts.expiresAt) {
    return cachedFirebaseCerts.certs;
  }
  const resp = await fetch(
    'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com'
  );
  if (!resp.ok) {
    throw new Error('Impossible de récupérer les certificats Firebase.');
  }
  const cacheControl = resp.headers.get('cache-control') || '';
  const maxAgeMatch = cacheControl.match(/max-age=(\d+)/i);
  const ttlMs = (maxAgeMatch ? Number(maxAgeMatch[1]) : 3600) * 1000;
  const certs = (await resp.json()) as Record<string, string>;
  cachedFirebaseCerts = { certs, expiresAt: Date.now() + ttlMs };
  return certs;
}

async function verifyFirebaseAdminJwt(idToken: string): Promise<string | null> {
  const parts = idToken.split('.');
  if (parts.length !== 3) return null;
  try {
    const header = JSON.parse(decodeBase64Url(parts[0]).toString('utf8')) as {
      alg?: string;
      kid?: string;
    };
    const payload = JSON.parse(decodeBase64Url(parts[1]).toString('utf8')) as {
      aud?: string;
      iss?: string;
      exp?: number;
      iat?: number;
      email?: string;
      email_verified?: boolean;
    };
    if (header.alg !== 'RS256' || !header.kid || !FIREBASE_PROJECT_ID) return null;
    const nowSec = Math.floor(Date.now() / 1000);
    const normalizedEmail = typeof payload.email === 'string' ? payload.email.toLowerCase() : '';
    const isAuthorizedEmail =
      Boolean(normalizedEmail) &&
      (normalizedEmail === AUTHORIZED_ADMIN_EMAIL ||
        Boolean(findActiveAdditionalAdminByEmail(normalizedEmail)));
    if (
      payload.aud !== FIREBASE_PROJECT_ID ||
      payload.iss !== `https://securetoken.google.com/${FIREBASE_PROJECT_ID}` ||
      typeof payload.exp !== 'number' ||
      payload.exp <= nowSec ||
      !isAuthorizedEmail ||
      payload.email_verified !== true
    ) {
      return null;
    }

    const certs = await getFirebasePublicCerts();
    const cert = certs[header.kid];
    if (!cert) return null;

    const verifier = crypto.createVerify('RSA-SHA256');
    verifier.update(`${parts[0]}.${parts[1]}`);
    verifier.end();
    const valid = verifier.verify(cert, decodeBase64Url(parts[2]));
    return valid ? normalizedEmail : null;
  } catch {
    return null;
  }
}

async function authenticateAdminRequest(req: express.Request): Promise<string | null> {
  const authHeader = req.headers.authorization || '';
  if (authHeader.startsWith('Bearer ') && !authHeader.startsWith('Bearer MEM-')) {
    const token = authHeader.slice(7).trim();
    const session = adminSessions.get(token);
    if (
      session &&
      session.twoFactorVerified &&
      session.expiresAt > Date.now() &&
      session.epoch === getCurrentSessionEpoch()
    ) {
      return session.actor;
    }
    adminSessions.delete(token);
  }

  // Firebase + 2FA header fallback (both mandatory when 2FA PIN is required)
  const fbHeader = req.headers['x-himara-firebase-token'];
  const pinHeader = req.headers['x-himara-admin-pin'];
  if (typeof fbHeader === 'string' && fbHeader.trim() && typeof pinHeader === 'string' && pinHeader.trim()) {
    const email = await verifyFirebaseAdminJwt(fbHeader.trim());
    if (email) {
      if (email.toLowerCase() === AUTHORIZED_ADMIN_EMAIL) {
        if (verifyAdminSecondFactorPin(pinHeader.trim())) {
          return `${email} (2FA)`;
        }
      } else {
        const delegate = findActiveAdditionalAdminByEmail(email);
        if (delegate && verifyScryptPassword(pinHeader.trim(), delegate.pinSalt, delegate.pinHash)) {
          return `${delegate.name} · ${delegate.email} (2FA)`;
        }
      }
    }
  }

  return null;
}

function rejectAndLogUnauthorized(
  req: express.Request,
  res: express.Response,
  moduleName: string,
  actionDesc: string,
  statusCode: 401 | 403 = 403
) {
  const ip = req.ip || req.socket?.remoteAddress || 'inconnue';
  appendSecureAudit({
    actor: 'Requête non autorisée',
    ip,
    module: moduleName,
    action: 'Tentative refusée et journalisée',
    details: `${actionDesc} (${req.method} ${req.originalUrl})`,
  });
  void dispatchAdminAlertAndComms({
    channel: 'all',
    severity: 'critical',
    subject: `Tentative d'accès refusée (${moduleName})`,
    message: `Une tentative non autorisée a été bloquée sur ${moduleName} : ${actionDesc} depuis l'adresse ${ip}.`,
    actor: `IP ${ip}`,
    ip,
  });
  res.status(statusCode).json({
    error:
      'Accès refusé côté serveur : seuls les droits Administrateur avec double authentification (2FA) autorisent cette opération.',
    code: 'ADMIN_2FA_REQUIRED',
  });
}

function normalizeReturnOrigin(rawOrigin?: string): string {
  const fallback =
    (process.env.APP_URL || process.env.RENDER_EXTERNAL_URL || '').trim() ||
    'http://localhost:3000';
  const candidate = (rawOrigin ?? '').trim() || fallback;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.origin;
    }
  } catch {
    // Fallback below
  }
  try {
    const fallbackUrl = new URL(fallback);
    if (fallbackUrl.protocol === 'https:' || fallbackUrl.protocol === 'http:') {
      return fallbackUrl.origin;
    }
  } catch {
    // Fallback below
  }
  return 'http://localhost:3000';
}

function getGatewayCapabilities() {
  const stripeLive = Boolean((process.env.STRIPE_SECRET_KEY ?? '').trim());
  const paypalLive = Boolean(
    (process.env.PAYPAL_CLIENT_ID ?? '').trim() &&
      (process.env.PAYPAL_CLIENT_SECRET ?? '').trim()
  );
  const cinetpayLive = Boolean(
    (process.env.CINETPAY_API_KEY ?? '').trim() &&
      (process.env.CINETPAY_SITE_ID ?? '').trim()
  );
  const flutterwaveLive = Boolean((process.env.FLUTTERWAVE_SECRET_KEY ?? '').trim());

  return {
    stripeLive,
    paypalLive,
    cinetpayLive,
    flutterwaveLive,
    mobileMoneyGateway: cinetpayLive ? 'CinetPay' : flutterwaveLive ? 'Flutterwave' : null,
  };
}

function getPayPalBaseUrl(): string {
  return process.env.PAYPAL_SANDBOX === 'true'
    ? 'https://api-m.sandbox.paypal.com'
    : 'https://api-m.paypal.com';
}

async function getPayPalAccessToken(): Promise<string> {
  const clientId = (process.env.PAYPAL_CLIENT_ID ?? '').trim();
  const clientSecret = (process.env.PAYPAL_CLIENT_SECRET ?? '').trim();
  const basic = Buffer.from(`${clientId}:${clientSecret}`).toString('base64');
  const resp = await fetch(`${getPayPalBaseUrl()}/v1/oauth2/token`, {
    method: 'POST',
    headers: {
      Authorization: `Basic ${basic}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: 'grant_type=client_credentials',
  });
  const data = (await resp.json()) as { access_token?: string; error_description?: string };
  if (!resp.ok || !data.access_token) {
    throw new Error(data.error_description || 'Échec authentification PayPal.');
  }
  return data.access_token;
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  // En-têtes de sécurité HTTP globaux (compatibles iFrame sécurisé & Facebook In-App Browser)
  app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader(
      'Permissions-Policy',
      'geolocation=(self), camera=(), microphone=(), payment=(self)'
    );
    res.setHeader('X-Permitted-Cross-Domain-Policies', 'none');
    res.setHeader('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');
    if (
      req.path.startsWith('/api') ||
      req.path === '/' ||
      req.path === '/index.html' ||
      String(req.headers.accept || '').includes('text/html')
    ) {
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
      res.setHeader('Pragma', 'no-cache');
      res.setHeader('Expires', '0');
    }
    next();
  });

  // Same-origin / Facebook WebView CORS & preflight handling (jamais de wildcard * sur routes authentifiées)
  app.use('/api', (req, res, next) => {
    const reqOrigin = typeof req.headers.origin === 'string' ? req.headers.origin.trim() : '';
    const reqHost = String(req.headers['x-forwarded-host'] || req.headers.host || '')
      .split(',')[0]
      .trim()
      .toLowerCase();
    const appOrigin = (() => {
      try {
        const rawUrl = process.env.APP_URL || process.env.RENDER_EXTERNAL_URL;
        return rawUrl ? new URL(rawUrl).origin : '';
      } catch {
        return '';
      }
    })();

    if (reqOrigin) {
      let originAllowed = false;
      try {
        const parsedOrigin = new URL(reqOrigin);
        if (
          (reqHost && parsedOrigin.host.toLowerCase() === reqHost) ||
          (appOrigin && parsedOrigin.origin === appOrigin) ||
          CUSTOM_DOMAIN_HOSTS.has(parsedOrigin.hostname.toLowerCase())
        ) {
          originAllowed = true;
        }
      } catch {
        originAllowed = false;
      }
      if (originAllowed) {
        res.setHeader('Access-Control-Allow-Origin', reqOrigin);
        res.setHeader('Vary', 'Origin');
        res.setHeader('Access-Control-Allow-Credentials', 'true');
        res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,PATCH,DELETE,OPTIONS');
        res.setHeader(
          'Access-Control-Allow-Headers',
          'Content-Type, Authorization, X-Requested-With, X-Himara-Member-Token, X-Himara-Firebase-Token, X-Himara-Admin-Pin'
        );
      }
    }

    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
    next();
  });

  app.use(express.json({ limit: '25mb' }));

  // Protection anti-pollution de prototype & limitation de débit résiliente (même sous CGNAT mobile & Facebook)
  app.use('/api', (req, res, next) => {
    if (req.body && hasPrototypePollutionKeys(req.body)) {
      evaluateComplianceAndSanction({
        source: `Pare-feu API (${req.path})`,
        actorIdentifier: req.ip || 'IP externe',
        textParts: ['Tentative prototype-pollution __proto__/constructor'],
      });
      res.status(400).json({
        error: 'Charge utile bloquée par la protection de sécurité Himara.',
        code: 'SECURITY_BLOCKED_PAYLOAD',
      });
      return;
    }

    const ip = req.ip || req.socket?.remoteAddress || 'local';
    const uaFingerprint = crypto
      .createHash('sha256')
      .update(String(req.headers['user-agent'] || 'ua'))
      .digest('hex')
      .slice(0, 10);
    const clientIpKey = `${ip}:${uaFingerprint}`;

    const rawAuth = String(req.headers.authorization || '').trim();
    const rawMemberTok = String(req.headers['x-himara-member-token'] || '').trim();
    const rawFbTok = String(req.headers['x-himara-firebase-token'] || '').trim();
    const reqCookies = parseRequestCookies(req);
    const bodyEmail =
      req.body && typeof req.body === 'object' && typeof (req.body as { email?: unknown }).email === 'string'
        ? String((req.body as { email: string }).email).trim().toLowerCase()
        : '';
    const rawIdentity =
      (rawAuth && !rawAuth.startsWith('Bearer undefined') ? rawAuth : '') ||
      (rawMemberTok && rawMemberTok !== 'cookie-session' ? rawMemberTok : '') ||
      reqCookies[MEMBER_COOKIE_NAME] ||
      rawFbTok ||
      bodyEmail ||
      '';
    const userBucketKey = rawIdentity
      ? `usr-${crypto.createHash('sha256').update(rawIdentity).digest('hex').slice(0, 16)}`
      : '';

    const checkUserAndIpLimit = (
      bucket: string,
      maxPerIp: number,
      maxPerUser: number,
      windowMs: number
    ) => {
      const ipRes = checkRateLimit(`${bucket}:ip`, clientIpKey, maxPerIp, windowMs);
      if (!ipRes.allowed) return ipRes;
      if (userBucketKey) {
        return checkRateLimit(`${bucket}:user`, userBucketKey, maxPerUser, windowMs);
      }
      return ipRes;
    };

    if (req.path.startsWith('/admin/auth/')) {
      const rl = checkUserAndIpLimit('admin-auth', 8, 8, 15 * 60_000);
      if (!rl.allowed) {
        void dispatchAdminAlertAndComms({
          channel: 'all',
          severity: 'critical',
          subject: 'Limitation de tentatives Admin déclenchée (Brute-force bloqué)',
          message: `Plus de 8 tentatives d'accès Admin depuis l'adresse ${ip} bloquées automatiquement pour ${rl.retryAfterSec} secondes.`,
          actor: `IP ${ip}`,
          ip,
        });
        res.status(429).json({
          error: `Trop de tentatives d’authentification Administrateur. Réessayez dans ${rl.retryAfterSec} secondes.`,
          code: 'RATE_LIMITED',
        });
        return;
      }
    } else if (req.path.startsWith('/payments/')) {
      const rl = checkUserAndIpLimit('payments', 120, 60, 60_000);
      if (!rl.allowed) {
        res.status(429).json({
          error: `Trop de requêtes de paiement. Patientez ${rl.retryAfterSec} secondes.`,
          code: 'RATE_LIMITED',
        });
        return;
      }
    } else if (req.path.startsWith('/kwiti/') || req.path.startsWith('/ai/')) {
      const rl = checkUserAndIpLimit('ai', 120, 60, 60_000);
      if (!rl.allowed) {
        res.status(429).json({
          error: `Limite de requêtes IA atteinte momentanément. Patientez ${rl.retryAfterSec} secondes.`,
          code: 'RATE_LIMITED',
        });
        return;
      }
    } else if (req.path.startsWith('/accounts/')) {
      const rl = checkUserAndIpLimit('accounts', 90, 45, 60_000);
      if (!rl.allowed) {
        res.status(429).json({
          error: `Trop de requêtes compte. Patientez ${rl.retryAfterSec} secondes.`,
          code: 'RATE_LIMITED',
        });
        return;
      }
    } else if (req.method === 'POST') {
      const rl = checkUserAndIpLimit('api-write', 180, 90, 60_000);
      if (!rl.allowed) {
        res.status(429).json({
          error: `Activité excessive détectée. Patientez ${rl.retryAfterSec} secondes.`,
          code: 'RATE_LIMITED',
        });
        return;
      }
    }

    next();
  });

  app.get('/api/health', (_req, res) => {
    const keys = getSafeHealthKeysMap();
    res.json({
      ok: true,
      status: 'ok',
      uptimeSec: Math.floor((Date.now() - SERVER_BOOT_TS) / 1000),
      port: Number(process.env.PORT) || 3000,
      dataDir: DATA_DIR,
      database: {
        configured: dbPersistenceStatus.configured,
        connected: dbPersistenceStatus.connected,
        engine: dbPersistenceStatus.engine,
      },
      keys,
      geminiConfigured: keys.GEMINI_API_KEY === 'presente',
      adminPasscodeConfigured: isPasscodeConfigured(),
      securityShield: 'Protection absolue active',
      payments: getGatewayCapabilities(),
      providersSummary: cachedProviderReport.providers.map((p) => ({
        id: p.id,
        name: p.name,
        category: p.category,
        keyState: p.present ? 'presente' : 'absente',
        providerStatus: p.status,
      })),
      checkedAt: cachedProviderReport.checkedAt,
    });
  });

  app.get('/api/weather', async (req, res) => {
    const lat = Number(req.query.lat);
    const lon = Number(req.query.lon);
    if (!Number.isFinite(lat) || lat < -90 || lat > 90 || !Number.isFinite(lon) || lon < -180 || lon > 180) {
      res.status(400).json({ error: 'Coordonnées géographiques invalides.' });
      return;
    }
    try {
      const upstream = await fetchWithShortTimeout(
        `https://api.open-meteo.com/v1/forecast?latitude=${encodeURIComponent(String(lat))}&longitude=${encodeURIComponent(String(lon))}&current=temperature_2m,weather_code&timezone=auto`,
        { method: 'GET' },
        4500
      );
      if (!upstream.ok) {
        res.status(502).json({ error: `Service météo indisponible (HTTP ${upstream.status}).` });
        return;
      }
      const data = await upstream.json();
      res.json(data);
    } catch {
      res.status(502).json({ error: 'Impossible de joindre le fournisseur météo.' });
    }
  });

  app.get('/api/admin/providers', async (req, res) => {
    const actor = await authenticateAdminRequest(req);
    if (!actor) {
      rejectAndLogUnauthorized(req, res, 'Diagnostics Serveur', 'Accès non autorisé aux diagnostics clés', 401);
      return;
    }
    res.json({
      checkedAt: cachedProviderReport.checkedAt,
      dataDir: DATA_DIR,
      database: {
        configured: dbPersistenceStatus.configured,
        connected: dbPersistenceStatus.connected,
        engine: dbPersistenceStatus.engine,
        status: dbPersistenceStatus.configured
          ? dbPersistenceStatus.connected
            ? 'accepted'
            : 'refused'
          : 'missing',
        errorCause: dbPersistenceStatus.lastError,
        warningMessage: dbPersistenceStatus.configured
          ? null
          : 'Les données seront perdues au prochain redémarrage',
      },
      providers: cachedProviderReport.providers,
      actor,
    });
  });

  app.post('/api/admin/providers/recheck', async (req, res) => {
    const actor = await authenticateAdminRequest(req);
    if (!actor) {
      rejectAndLogUnauthorized(req, res, 'Diagnostics Serveur', 'Re-test non autorisé des fournisseurs', 401);
      return;
    }
    const providers = await runProviderVerificationSuite(false);
    res.json({
      checkedAt: cachedProviderReport.checkedAt,
      dataDir: DATA_DIR,
      database: {
        configured: dbPersistenceStatus.configured,
        connected: dbPersistenceStatus.connected,
        engine: dbPersistenceStatus.engine,
        status: dbPersistenceStatus.configured
          ? dbPersistenceStatus.connected
            ? 'accepted'
            : 'refused'
          : 'missing',
        errorCause: dbPersistenceStatus.lastError,
        warningMessage: dbPersistenceStatus.configured
          ? null
          : 'Les données seront perdues au prochain redémarrage',
      },
      providers,
      actor,
    });
  });

  app.get('/status', (_req, res) => {
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.send(renderStatusHtmlPage());
  });

  app.get('/api/payments/status', (_req, res) => {
    const caps = getGatewayCapabilities();
    const cardRail = {
      mode: caps.stripeLive ? 'api_direct' : 'manual_transfer_verification',
      provider: caps.stripeLive ? 'Stripe Checkout' : 'Serveur Himara · Vérification référence bancaire',
      serverConnected: true,
    };
    const mobileMoneyRail = {
      mode: caps.mobileMoneyGateway ? 'api_direct' : 'manual_transfer_verification',
      provider: caps.mobileMoneyGateway || 'Serveur Himara · Vérification SMS ID',
      serverConnected: true,
    };
    const rails = {
      mpesa: { ...mobileMoneyRail, id: 'mpesa', name: 'M-Pesa' },
      illicocash: { ...mobileMoneyRail, id: 'illicocash', name: 'IllicoCash' },
      airtel: { ...mobileMoneyRail, id: 'airtel', name: 'Airtel Money' },
      orange: { ...mobileMoneyRail, id: 'orange', name: 'Orange Money' },
      afrimoney: { ...mobileMoneyRail, id: 'afrimoney', name: 'Afrimoney' },
      visa: { ...cardRail, id: 'visa', name: 'Visa' },
      mastercard: { ...cardRail, id: 'mastercard', name: 'Mastercard' },
      card: { ...cardRail, id: 'card', name: 'Carte bancaire' },
      paypal: {
        id: 'paypal',
        name: 'PayPal',
        mode: caps.paypalLive ? 'api_direct' : 'manual_transfer_verification',
        provider: caps.paypalLive ? 'PayPal Orders v2' : 'Serveur Himara · Vérification ID PayPal',
        serverConnected: true,
      },
    };
    res.json({
      serverConnected: true,
      connectedRailsCount: 8,
      checkedAt: new Date().toISOString(),
      ...caps,
      rails,
    });
  });

  app.get('/api/reactions', (_req, res) => {
    res.json({ reactions: readReactions() });
  });

  app.post('/api/reactions/toggle', (req, res) => {
    const body = (req.body ?? {}) as {
      targetId?: unknown;
      emotion?: unknown;
      active?: unknown;
      delta?: unknown;
    };
    const targetId =
      typeof body.targetId === 'string' ? body.targetId.trim().slice(0, 140) : '';
    const emotion =
      typeof body.emotion === 'string' ? body.emotion.trim().toLowerCase() : '';
    const active =
      typeof body.active === 'boolean'
        ? body.active
        : typeof body.delta === 'number'
          ? body.delta > 0
          : true;

    if (!targetId || !VALID_EMOTIONS.has(emotion)) {
      res.status(400).json({ error: 'Cible ou émotion invalide.' });
      return;
    }

    const store = readReactions();
    const current = { ...(store[targetId] ?? {}) };
    const key = emotion as EmotionKeyServer;
    const prevCount = Math.max(0, Number(current[key] ?? 0));
    current[key] = active ? prevCount + 1 : Math.max(0, prevCount - 1);
    store[targetId] = current;
    writeReactions(store);
    res.json({ ok: true, targetId, counts: current });
  });

  app.post('/api/payments/create-session', async (req, res) => {
    try {
      const body = (req.body ?? {}) as {
        buyerName?: unknown;
        buyerEmail?: unknown;
        buyerContact?: unknown;
        paymentMethodId?: unknown;
        paymentMethodName?: unknown;
        beneficiary?: unknown;
        legalAccepted?: unknown;
        legalAgreementText?: unknown;
        returnOrigin?: unknown;
        items?: unknown;
      };

      if (body.legalAccepted !== true) {
        res.status(400).json({
          error:
            "Vous devez cocher la case « J'ai lu et accepté le règlement intérieur et contrat de Himara Boutique » avant toute validation de commande.",
        });
        return;
      }

      const buyerName = typeof body.buyerName === 'string' ? body.buyerName.trim().slice(0, 120) : '';
      const buyerEmail = typeof body.buyerEmail === 'string' ? body.buyerEmail.trim().slice(0, 160) : '';
      const buyerContact =
        typeof body.buyerContact === 'string' ? body.buyerContact.trim().slice(0, 120) : '';
      const paymentMethodId =
        typeof body.paymentMethodId === 'string' ? body.paymentMethodId.trim().slice(0, 40) : 'mpesa';
      const paymentMethodName =
        typeof body.paymentMethodName === 'string' && body.paymentMethodName.trim()
          ? body.paymentMethodName.trim().slice(0, 80)
          : paymentMethodId;
      const beneficiary =
        typeof body.beneficiary === 'string' && body.beneficiary.trim()
          ? body.beneficiary.trim().slice(0, 120)
          : 'Himara Group';
      const legalAgreementText =
        typeof body.legalAgreementText === 'string' && body.legalAgreementText.trim()
          ? body.legalAgreementText.trim().slice(0, 200)
          : "J'ai lu et accepté le règlement intérieur et contrat de Himara Boutique";

      if (!buyerName) {
        res.status(400).json({ error: 'Le nom complet de l’acheteur est requis.' });
        return;
      }

      if (!Array.isArray(body.items) || body.items.length === 0 || body.items.length > 50) {
        res.status(400).json({ error: 'Le panier envoyé au serveur est vide ou invalide.' });
        return;
      }

      const validatedItems: ServerOrderItem[] = [];
      let totalCents = 0;

      for (const rawItem of body.items) {
        const it = rawItem as Record<string, unknown>;
        const itemId = typeof it?.itemId === 'string' ? it.itemId.trim().slice(0, 120) : '';
        const title = typeof it?.title === 'string' ? it.title.trim().slice(0, 200) : '';
        const branch = typeof it?.branch === 'string' ? it.branch.trim().slice(0, 60) : 'kiosque';
        const downloadLabel =
          typeof it?.downloadLabel === 'string' && it.downloadLabel.trim()
            ? it.downloadLabel.trim().slice(0, 80)
            : 'Télécharger';
        const quantity = Number(it?.quantity);
        const priceUsd = Number(it?.priceUsd);

        if (
          !itemId ||
          !title ||
          !Number.isInteger(quantity) ||
          quantity < 1 ||
          quantity > 99 ||
          !Number.isFinite(priceUsd) ||
          priceUsd < 0 ||
          priceUsd > 100000
        ) {
          res.status(400).json({ error: 'Article ou montant invalide dans la commande.' });
          return;
        }

        const itemCents = Math.round(priceUsd * 100);
        totalCents += itemCents * quantity;
        validatedItems.push({
          itemId,
          title,
          branch,
          quantity,
          priceUsd: Number((itemCents / 100).toFixed(2)),
          downloadLabel,
        });
      }

      const totalUsd = Number((totalCents / 100).toFixed(2));
      const orderId = `CMD-${Date.now().toString().slice(-6)}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
      const orderToken = computeOrderToken(orderId);
      const nowIso = new Date().toISOString();
      const returnOrigin = normalizeReturnOrigin(
        typeof body.returnOrigin === 'string' ? body.returnOrigin : undefined
      );
      const caps = getGatewayCapabilities();

      let checkoutUrl: string | undefined;
      let gatewayMode: ServerOrderRecord['gatewayMode'] =
        totalUsd === 0 ? 'instant_free' : 'manual_transfer_verification';
      let gatewayProvider =
        totalUsd === 0
          ? 'Serveur Himara · Accès gratuit'
          : `Serveur Himara · ${paymentMethodName}`;
      let gatewaySessionId: string | undefined;
      let status: ServerOrderStatus =
        totalUsd === 0 ? 'Confirmée (Gratuit)' : 'En attente de transfert';

      if (totalUsd > 0) {
        // 1. Real Stripe Checkout for Visa / Mastercard / Card
        if (
          (paymentMethodId === 'visa' ||
            paymentMethodId === 'mastercard' ||
            paymentMethodId === 'card') &&
          caps.stripeLive
        ) {
          const stripeKey = (process.env.STRIPE_SECRET_KEY ?? '').trim();
          const params = new URLSearchParams();
          params.set('mode', 'payment');
          params.set(
            'success_url',
            `${returnOrigin}/?payment_return=1&provider=stripe&order_id=${encodeURIComponent(orderId)}&order_token=${encodeURIComponent(orderToken)}&session_id={CHECKOUT_SESSION_ID}`
          );
          params.set(
            'cancel_url',
            `${returnOrigin}/?payment_return=cancelled&order_id=${encodeURIComponent(orderId)}&order_token=${encodeURIComponent(orderToken)}`
          );
          params.set('client_reference_id', orderId);
          if (buyerEmail) params.set('customer_email', buyerEmail);
          validatedItems.forEach((item, idx) => {
            params.set(`line_items[${idx}][price_data][currency]`, 'usd');
            params.set(
              `line_items[${idx}][price_data][product_data][name]`,
              item.title.slice(0, 120)
            );
            params.set(
              `line_items[${idx}][price_data][unit_amount]`,
              String(Math.round(item.priceUsd * 100))
            );
            params.set(`line_items[${idx}][quantity]`, String(item.quantity));
          });

          const stripeResp = await fetch('https://api.stripe.com/v1/checkout/sessions', {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${stripeKey}`,
              'Content-Type': 'application/x-www-form-urlencoded',
            },
            body: params.toString(),
          });
          const stripeData = (await stripeResp.json()) as {
            id?: string;
            url?: string;
            error?: { message?: string };
          };
          if (!stripeResp.ok || !stripeData.url || !stripeData.id) {
            throw new Error(stripeData.error?.message || 'Erreur création session Stripe.');
          }
          checkoutUrl = stripeData.url;
          gatewaySessionId = stripeData.id;
          gatewayMode = 'gateway_redirect';
          gatewayProvider = 'Stripe Checkout';
        }
        // 2. Real PayPal Orders v2
        else if (paymentMethodId === 'paypal' && caps.paypalLive) {
          const accessToken = await getPayPalAccessToken();
          const ppResp = await fetch(`${getPayPalBaseUrl()}/v2/checkout/orders`, {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${accessToken}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              intent: 'CAPTURE',
              purchase_units: [
                {
                  reference_id: orderId,
                  description: `Himara Boutique (${validatedItems.length} article(s))`,
                  amount: {
                    currency_code: 'USD',
                    value: totalUsd.toFixed(2),
                  },
                },
              ],
              application_context: {
                brand_name: 'Himara Boutique',
                return_url: `${returnOrigin}/?payment_return=1&provider=paypal&order_id=${encodeURIComponent(orderId)}&order_token=${encodeURIComponent(orderToken)}`,
                cancel_url: `${returnOrigin}/?payment_return=cancelled&order_id=${encodeURIComponent(orderId)}&order_token=${encodeURIComponent(orderToken)}`,
              },
            }),
          });
          const ppData = (await ppResp.json()) as {
            id?: string;
            links?: Array<{ rel?: string; href?: string }>;
            message?: string;
          };
          const approveUrl = ppData.links?.find((l) => l.rel === 'approve')?.href;
          if (!ppResp.ok || !ppData.id || !approveUrl) {
            throw new Error(ppData.message || 'Erreur création commande PayPal.');
          }
          checkoutUrl = approveUrl;
          gatewaySessionId = ppData.id;
          gatewayMode = 'gateway_redirect';
          gatewayProvider = 'PayPal Orders v2';
        }
        // 3. Real CinetPay Mobile Money (DRC & Africa)
        else if (
          ['mpesa', 'illicocash', 'airtel', 'orange', 'afrimoney'].includes(paymentMethodId) &&
          caps.cinetpayLive
        ) {
          const cinetResp = await fetch('https://api-checkout.cinetpay.com/v2/payment', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              apikey: (process.env.CINETPAY_API_KEY ?? '').trim(),
              site_id: (process.env.CINETPAY_SITE_ID ?? '').trim(),
              transaction_id: orderId,
              amount: Math.max(1, Math.round(totalUsd)),
              currency: 'USD',
              description: `Himara Boutique ${orderId}`,
              return_url: `${returnOrigin}/?payment_return=1&provider=cinetpay&order_id=${encodeURIComponent(orderId)}&order_token=${encodeURIComponent(orderToken)}`,
              notify_url: `${returnOrigin}/api/payments/webhook/cinetpay`,
              customer_name: buyerName,
              customer_email: buyerEmail || 'client@himara.boutique',
              customer_phone_number: buyerContact || OFFICIAL_ADMIN_PHONE || '',
              channels: 'ALL',
            }),
          });
          const cinetData = (await cinetResp.json()) as {
            code?: string;
            message?: string;
            data?: { payment_url?: string; payment_token?: string };
          };
          if (!cinetResp.ok || !cinetData.data?.payment_url) {
            throw new Error(cinetData.message || 'Erreur initialisation passerelle CinetPay.');
          }
          checkoutUrl = cinetData.data.payment_url;
          gatewaySessionId = cinetData.data.payment_token || orderId;
          gatewayMode = 'gateway_redirect';
          gatewayProvider = 'CinetPay';
        }
        // 4. Real Flutterwave Mobile Money / Card
        else if (
          ['mpesa', 'illicocash', 'airtel', 'orange', 'afrimoney'].includes(paymentMethodId) &&
          caps.flutterwaveLive
        ) {
          const flwKey = (process.env.FLUTTERWAVE_SECRET_KEY ?? '').trim();
          const flwResp = await fetch('https://api.flutterwave.com/v3/payments', {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${flwKey}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              tx_ref: orderId,
              amount: totalUsd.toFixed(2),
              currency: 'USD',
              redirect_url: `${returnOrigin}/?payment_return=1&provider=flutterwave&order_id=${encodeURIComponent(orderId)}&order_token=${encodeURIComponent(orderToken)}`,
              customer: {
                email: buyerEmail || 'client@himara.boutique',
                name: buyerName,
                phonenumber: buyerContact || '',
              },
              customizations: {
                title: 'Himara Boutique',
                description: `Commande ${orderId}`,
              },
            }),
          });
          const flwData = (await flwResp.json()) as {
            status?: string;
            message?: string;
            data?: { link?: string };
          };
          if (!flwResp.ok || !flwData.data?.link) {
            throw new Error(flwData.message || 'Erreur initialisation Flutterwave.');
          }
          checkoutUrl = flwData.data.link;
          gatewaySessionId = orderId;
          gatewayMode = 'gateway_redirect';
          gatewayProvider = 'Flutterwave';
        }
      }

      const record: ServerOrderRecord = {
        id: orderId,
        date: new Date().toLocaleDateString('fr-FR'),
        buyerName,
        buyerEmail: buyerEmail || undefined,
        buyerContact: buyerContact || undefined,
        paymentMethodId,
        paymentMethod: paymentMethodName,
        beneficiary,
        items: validatedItems,
        totalUsd,
        status,
        gatewayMode,
        gatewayProvider,
        gatewaySessionId,
        updatedAt: nowIso,
        legalAccepted: true,
        legalAcceptedAt: nowIso,
        legalAgreementText,
      };

      const orders = readOrders();
      orders.unshift(record);
      writeOrders(orders);

      res.status(201).json({
        order: { ...record, orderToken },
        checkoutUrl,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Erreur création commande serveur.';
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/payments/confirm-transfer', (req, res) => {
    const body = (req.body ?? {}) as {
      orderId?: unknown;
      orderToken?: unknown;
      transactionRef?: unknown;
      buyerContact?: unknown;
    };

    const orderId = typeof body.orderId === 'string' ? body.orderId.trim() : '';
    const orderToken = typeof body.orderToken === 'string' ? body.orderToken.trim() : '';
    const transactionRef =
      typeof body.transactionRef === 'string' ? body.transactionRef.trim().slice(0, 120) : '';
    const buyerContact =
      typeof body.buyerContact === 'string' ? body.buyerContact.trim().slice(0, 120) : '';

    if (!orderId || !verifyOrderToken(orderId, orderToken)) {
      res.status(403).json({ error: 'Jeton de commande invalide ou expiré.' });
      return;
    }
    if (transactionRef.length < 4) {
      res.status(400).json({
        error: 'Veuillez saisir la référence exacte du transfert (au moins 4 caractères).',
      });
      return;
    }

    const orders = readOrders();
    const idx = orders.findIndex((o) => o.id === orderId);
    if (idx === -1) {
      res.status(404).json({ error: 'Commande introuvable sur le serveur.' });
      return;
    }

    orders[idx] = {
      ...orders[idx],
      transactionRef,
      buyerContact: buyerContact || orders[idx].buyerContact,
      status:
        orders[idx].status === 'Payée & Confirmée' || orders[idx].status === 'Confirmée (Gratuit)'
          ? orders[idx].status
          : 'Preuve soumise · En vérification admin',
      updatedAt: new Date().toISOString(),
    };
    writeOrders(orders);

    res.json({ order: { ...orders[idx], orderToken } });
  });

  app.get('/api/payments/verify-session', async (req, res) => {
    try {
      const orderId = typeof req.query.order_id === 'string' ? req.query.order_id.trim() : '';
      const orderToken =
        typeof req.query.order_token === 'string' ? req.query.order_token.trim() : '';
      const provider = typeof req.query.provider === 'string' ? req.query.provider.trim() : '';
      const sessionId =
        typeof req.query.session_id === 'string' ? req.query.session_id.trim() : '';
      const paypalToken = typeof req.query.token === 'string' ? req.query.token.trim() : '';
      const flwTxId =
        typeof req.query.transaction_id === 'string' ? req.query.transaction_id.trim() : '';

      if (!orderId || !verifyOrderToken(orderId, orderToken)) {
        res.status(403).json({ error: 'Vérification refusée : jeton commande invalide.' });
        return;
      }

      const orders = readOrders();
      const idx = orders.findIndex((o) => o.id === orderId);
      if (idx === -1) {
        res.status(404).json({ error: 'Commande introuvable.' });
        return;
      }

      const order = orders[idx];
      let paid =
        order.status === 'Payée & Confirmée' || order.status === 'Confirmée (Gratuit)';
      let transactionRef = order.transactionRef;

      if (!paid && provider === 'stripe' && (sessionId || order.gatewaySessionId)) {
        const stripeKey = (process.env.STRIPE_SECRET_KEY ?? '').trim();
        if (stripeKey) {
          const targetSession = sessionId || order.gatewaySessionId || '';
          const resp = await fetch(
            `https://api.stripe.com/v1/checkout/sessions/${encodeURIComponent(targetSession)}`,
            { headers: { Authorization: `Bearer ${stripeKey}` } }
          );
          const data = (await resp.json()) as {
            payment_status?: string;
            payment_intent?: string;
          };
          if (resp.ok && data.payment_status === 'paid') {
            paid = true;
            transactionRef = data.payment_intent || targetSession;
          }
        }
      } else if (!paid && provider === 'paypal' && (paypalToken || order.gatewaySessionId)) {
        const caps = getGatewayCapabilities();
        if (caps.paypalLive) {
          const accessToken = await getPayPalAccessToken();
          const targetPpOrder = paypalToken || order.gatewaySessionId || '';
          const resp = await fetch(
            `${getPayPalBaseUrl()}/v2/checkout/orders/${encodeURIComponent(targetPpOrder)}/capture`,
            {
              method: 'POST',
              headers: {
                Authorization: `Bearer ${accessToken}`,
                'Content-Type': 'application/json',
              },
            }
          );
          const data = (await resp.json()) as { status?: string; id?: string };
          if (resp.ok && data.status === 'COMPLETED') {
            paid = true;
            transactionRef = data.id || targetPpOrder;
          }
        }
      } else if (!paid && provider === 'cinetpay') {
        const caps = getGatewayCapabilities();
        if (caps.cinetpayLive) {
          const resp = await fetch('https://api-checkout.cinetpay.com/v2/payment/check', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              apikey: (process.env.CINETPAY_API_KEY ?? '').trim(),
              site_id: (process.env.CINETPAY_SITE_ID ?? '').trim(),
              transaction_id: orderId,
            }),
          });
          const data = (await resp.json()) as {
            data?: { status?: string; operator_id?: string };
          };
          if (resp.ok && data.data?.status === 'ACCEPTED') {
            paid = true;
            transactionRef = data.data.operator_id || orderId;
          }
        }
      } else if (!paid && provider === 'flutterwave' && flwTxId) {
        const flwKey = (process.env.FLUTTERWAVE_SECRET_KEY ?? '').trim();
        if (flwKey) {
          const resp = await fetch(
            `https://api.flutterwave.com/v3/transactions/${encodeURIComponent(flwTxId)}/verify`,
            { headers: { Authorization: `Bearer ${flwKey}` } }
          );
          const data = (await resp.json()) as {
            data?: { status?: string; tx_ref?: string; flw_ref?: string };
          };
          if (resp.ok && data.data?.status === 'successful' && data.data?.tx_ref === orderId) {
            paid = true;
            transactionRef = data.data.flw_ref || flwTxId;
          }
        }
      }

      if (paid) {
        orders[idx] = {
          ...order,
          status: order.totalUsd === 0 ? 'Confirmée (Gratuit)' : 'Payée & Confirmée',
          transactionRef,
          updatedAt: new Date().toISOString(),
        };
        writeOrders(orders);
      }

      res.json({ order: { ...orders[idx], orderToken }, verified: paid });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Erreur vérification paiement.';
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/payments/webhook/cinetpay', (_req, res) => {
    res.status(200).json({ received: true });
  });

  app.get('/api/orders/:id/receipt', (req, res) => {
    const orderId = String(req.params.id || '').trim();
    const token = typeof req.query.token === 'string' ? req.query.token.trim() : '';
    if (!orderId || !verifyOrderToken(orderId, token)) {
      res.status(403).type('text/plain').send('Accès refusé : jeton de reçu invalide.');
      return;
    }
    const order = readOrders().find((o) => o.id === orderId);
    if (!order) {
      res.status(404).type('text/plain').send('Reçu introuvable sur le serveur.');
      return;
    }
    const esc = (s: unknown) =>
      String(s ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');

    const rowsHtml = order.items
      .map(
        (it) =>
          `<tr><td>${esc(it.title)}</td><td>${esc(it.branch).toUpperCase()}</td><td>${esc(it.quantity)}</td><td style="text-align:right;font-weight:700">${it.priceUsd === 0 ? 'Gratuit' : `${(it.priceUsd * it.quantity).toFixed(2)} $`}</td></tr>`
      )
      .join('');

    res.type('html').send(`<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>Reçu Officiel Himara — ${esc(order.id)}</title>
<style>
  body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; background:#F4F3EB; color:#17231D; margin:0; padding:16px; }
  .card { max-width:720px; margin:0 auto; background:#fff; border:2px solid #D4A537; border-radius:14px; overflow:hidden; }
  .hdr { background:#113B2B; color:#fff; padding:20px; border-bottom:3px solid #D4A537; }
  .kicker { color:#D4A537; font-size:11px; font-weight:700; letter-spacing:1px; }
  .body { padding:20px; }
  table { width:100%; border-collapse:collapse; margin-top:14px; font-size:13px; }
  th { background:#113B2B; color:#fff; text-align:left; padding:8px 10px; }
  td { padding:8px 10px; border-bottom:1px solid #e5e2d5; }
  .meta { background:#FAF9F4; border:1px solid #D4A537; border-radius:8px; padding:12px; font-size:13px; line-height:1.6; }
  .total { margin-top:14px; padding:12px; background:#113B2B; color:#D4A537; border-radius:8px; display:flex; justify-content:space-between; font-weight:800; }
  .btn { display:inline-block; margin-top:16px; background:#D4A537; color:#17231D; font-weight:700; border:none; border-radius:999px; padding:10px 18px; cursor:pointer; }
</style>
</head>
<body>
  <div class="card">
    <div class="hdr">
      <div class="kicker">HIMARA GROUP · HIMARA BOUTIQUE · REÇU OFFICIEL</div>
      <h1 style="margin:6px 0 4px;font-size:20px">Commande ${esc(order.id)}</h1>
      <div style="font-size:12px;opacity:.9">Statut serveur : ${esc(order.status)} · ${esc(order.date)}</div>
    </div>
    <div class="body">
      <div class="meta">
        <div><strong>Client :</strong> ${esc(order.buyerName)} (${esc(order.buyerContact || order.buyerEmail || 'Client')})</div>
        <div><strong>Canal :</strong> ${esc(order.paymentMethod)} → ${esc(order.beneficiary)}</div>
        <div><strong>Référence :</strong> ${esc(order.transactionRef || 'Validation serveur')}</div>
        <div><strong>Signature légale :</strong> ${esc(order.legalAgreementText || "J'ai lu et accepté le règlement intérieur et contrat de Himara Boutique")}</div>
      </div>
      <table>
        <thead><tr><th>Article</th><th>Branche</th><th>Qté</th><th style="text-align:right">Montant</th></tr></thead>
        <tbody>${rowsHtml}</tbody>
      </table>
      <div class="total"><span>TOTAL</span><span>${order.totalUsd === 0 ? '0,00 $ (Gratuit)' : `${order.totalUsd.toFixed(2)} $`}</span></div>
      <button class="btn" onclick="window.print()">Imprimer / Enregistrer en PDF</button>
    </div>
  </div>
</body>
</html>`);
  });

  app.get('/api/orders/:id', (req, res) => {
    const orderId = req.params.id;
    const token = typeof req.query.order_token === 'string' ? req.query.order_token : '';
    if (!verifyOrderToken(orderId, token)) {
      res.status(403).json({ error: 'Accès refusé à cette commande.' });
      return;
    }
    const order = readOrders().find((o) => o.id === orderId);
    if (!order) {
      res.status(404).json({ error: 'Commande introuvable.' });
      return;
    }
    res.json({ order: { ...order, orderToken: token } });
  });

  // =========================================================================
  // STATUT DE PERMANENCE, CONFIGURATION VERROUILLÉE & COMMUNICATION 24/7
  // =========================================================================

  app.get('/api/status', (_req, res) => {
    const vvip = getVvipPromaxState();
    const backups = readBackupsIndex();
    const audit = readSecureAuditEntries();
    const publicCfg = readLockedEdificeConfig();
    res.json({
      status: publicCfg.system.maintenanceMode ? 'Maintenance planifiée' : 'Opérationnel',
      uptimeSeconds: Math.floor((Date.now() - SERVER_BOOT_TS) / 1000),
      uptimeTarget: '99.9 %+',
      active24x7: true,
      degradedModeAvailable: true,
      commsConnected: true,
      officialEmail: AUTHORIZED_ADMIN_EMAIL,
      officialPhone: OFFICIAL_ADMIN_PHONE,
      paymentsConnected: 8,
      vvipPromaxActiveCount: vvip.activeSlots.length,
      backupCount: backups.length,
      lastBackupAt: backups[0]?.createdAt || null,
      auditIntegrityOk: verifySecureAuditChain(audit),
      checkedAt: new Date().toISOString(),
    });
  });

  app.get('/api/config/public', (_req, res) => {
    const cfg = readLockedEdificeConfig();
    const fbApiKey = (process.env.FIREBASE_WEB_API_KEY || '').trim();
    const firebaseConfig =
      fbApiKey && FIREBASE_PROJECT_ID
        ? {
            apiKey: fbApiKey,
            authDomain: (
              process.env.FIREBASE_AUTH_DOMAIN || `${FIREBASE_PROJECT_ID}.firebaseapp.com`
            ).trim(),
            projectId: FIREBASE_PROJECT_ID,
            storageBucket: (
              process.env.FIREBASE_STORAGE_BUCKET || `${FIREBASE_PROJECT_ID}.firebasestorage.app`
            ).trim(),
            messagingSenderId: (process.env.FIREBASE_MESSAGING_SENDER_ID || '').trim(),
            appId: (process.env.FIREBASE_APP_ID || '').trim(),
          }
        : null;

    res.json({
      design: cfg.design,
      system: cfg.system,
      updatedAt: cfg.updatedAt,
      locked: true,
      versionCount: readConfigVersions().length,
      firebaseConfig,
      paymentDisplay: {
        mobileMoneyAccount: MOBILE_MONEY_PRIMARY || undefined,
      },
    });
  });

  app.get('/api/comms/status', (_req, res) => {
    const outbox = readOutbox();
    res.json({
      connected: true,
      active24x7: true,
      officialEmail: AUTHORIZED_ADMIN_EMAIL,
      officialPhone: OFFICIAL_ADMIN_PHONE,
      externalProviders: {
        resendLive: Boolean((process.env.RESEND_API_KEY ?? '').trim()),
        whatsappCloudLive: Boolean(
          (process.env.WHATSAPP_CLOUD_TOKEN ?? '').trim() &&
            (process.env.WHATSAPP_PHONE_NUMBER_ID ?? '').trim()
        ),
        webhookLive: Boolean((process.env.ALERT_WEBHOOK_URL ?? '').trim()),
      },
      outboxCount: outbox.length,
      lastDispatchedAt: outbox[0]?.timestamp || null,
    });
  });

  app.post('/api/comms/dispatch', async (req, res) => {
    const body = (req.body ?? {}) as {
      channel?: unknown;
      subject?: unknown;
      message?: unknown;
      senderName?: unknown;
      senderContact?: unknown;
    };
    const channel =
      body.channel === 'email' || body.channel === 'whatsapp' ? body.channel : 'all';
    const subject =
      typeof body.subject === 'string' && body.subject.trim()
        ? body.subject.trim().slice(0, 140)
        : 'Message client Himara Boutique';
    const message = typeof body.message === 'string' ? body.message.trim().slice(0, 2000) : '';
    const senderName =
      typeof body.senderName === 'string' && body.senderName.trim()
        ? body.senderName.trim().slice(0, 100)
        : 'Visiteur Boutique';
    const senderContact =
      typeof body.senderContact === 'string' ? body.senderContact.trim().slice(0, 120) : '';

    if (message.length < 4) {
      res.status(400).json({ error: 'Veuillez écrire un message complet avant l’envoi.' });
      return;
    }

    const hostile = hasHostileInjectionPayload([subject, message, senderName, senderContact]);
    const sanction = evaluateComplianceAndSanction({
      source: 'Passerelle Communication 24/7 (/api/comms/dispatch)',
      actorIdentifier: senderContact || senderName,
      textParts: [hostile || '', subject, message],
    });
    if (sanction || hostile) {
      res.status(403).json({
        sanctioned: true,
        sanctionRecord: sanction,
        error: 'Message bloqué par le pare-feu de protection Himara.',
      });
      return;
    }

    const record = await dispatchAdminAlertAndComms({
      channel,
      severity: 'info',
      subject,
      message: `${message}${senderContact ? `\nContact expéditeur : ${senderContact}` : ''}`,
      actor: senderName,
      ip: req.ip || 'client',
    });
    res.status(201).json({ ok: true, dispatch: record });
  });

  // =========================================================================
  // COMPTES MEMBRES (En attente -> Validation Administrateur)
  // =========================================================================

  app.post('/api/accounts/register', async (req, res) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const name = typeof body.name === 'string' ? body.name.trim().slice(0, 100) : '';
    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase().slice(0, 150) : '';
    const phone = typeof body.phone === 'string' ? body.phone.trim().slice(0, 60) : '';
    const specialty =
      typeof body.specialty === 'string' && body.specialty.trim()
        ? body.specialty.trim().slice(0, 140)
        : 'Client & Boutique';
    const password = typeof body.password === 'string' ? body.password : '';
    const requestedRole = typeof body.role === 'string' ? body.role.trim() : 'Client';

    // Protection contre toute élévation de rôle à l'inscription (§3.2 / §3.5)
    if (requestedRole.toLowerCase().includes('admin')) {
      rejectAndLogUnauthorized(req, res, 'Comptes Membres', 'Tentative d’inscription avec rôle Administrateur', 403);
      return;
    }

    const emailValid = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email);
    if (!name || !emailValid || password.length < 6) {
      res.status(400).json({
        error: 'Nom complet, adresse e-mail valide et mot de passe (min. 6 caractères) requis.',
      });
      return;
    }

    const hostile = hasHostileInjectionPayload([name, email, phone, specialty]);
    if (hostile) {
      res.status(403).json({ error: 'Données d’inscription refusées par la sécurité.' });
      return;
    }

    const accounts = readMemberAccounts();
    if (accounts.some((a) => a.email === email)) {
      res.status(409).json({
        error:
          'Un compte existe déjà avec cette adresse e-mail. Cliquez sur « Connexion » pour vous connecter.',
        code: 'ACCOUNT_EXISTS',
      });
      return;
    }

    const allowedMemberRoles: Array<ServerMemberAccount['role']> = [
      'Membre validé',
      'Vendeur',
      'Développeur',
      'Client',
    ];
    const safeRole: ServerMemberAccount['role'] = allowedMemberRoles.includes(
      requestedRole as ServerMemberAccount['role']
    )
      ? (requestedRole as ServerMemberAccount['role'])
      : 'Client';

    const salt = crypto.randomBytes(16).toString('hex');
    const hash = crypto.scryptSync(password, salt, 64).toString('hex');
    const nowIso = new Date().toISOString();

    const newAcc: ServerMemberAccount = {
      id: `MEM-${Date.now().toString().slice(-6)}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`,
      name,
      email,
      phone,
      specialty,
      role: safeRole,
      status: 'En attente',
      statusReason: 'Compte en attente de validation par l’Administrateur.',
      passwordSalt: salt,
      passwordHash: hash,
      createdAt: nowIso,
      updatedAt: nowIso,
      notifications: [
        {
          id: `NTF-${Date.now().toString().slice(-6)}`,
          timestamp: new Date().toLocaleString('fr-FR'),
          type: 'account',
          title: 'Inscription enregistrée · En attente',
          message:
            'Votre inscription a bien été enregistrée. Un compte reste « En attente » jusqu’à approbation par l’Administrateur.',
          read: false,
        },
      ],
    };

    writeMemberAccounts([newAcc, ...accounts]);
    const memberToken = mintMemberSession(newAcc);
    setMemberSessionCookie(req, res, memberToken);

    appendSecureAudit({
      actor: `${name} (${email})`,
      ip: req.ip || 'local',
      module: 'Comptes Membres',
      action: 'Nouvelle inscription En attente',
      details: `Compte ${newAcc.id} créé en attente de validation (${safeRole}).`,
    });

    void dispatchAdminAlertAndComms({
      channel: 'all',
      severity: 'info',
      subject: `Nouvelle inscription en attente : ${name}`,
      message: `${name} (${email}, ${phone || 'sans tél'}) demande l'ouverture d'un compte (${safeRole}). Validation requise dans votre espace Administrateur.`,
      actor: email,
      ip: req.ip || 'local',
    });

    res.status(201).json({
      ok: true,
      memberToken,
      account: sanitizePublicMember(newAcc),
    });
  });

  app.post('/api/accounts/login', (req, res) => {
    const body = (req.body ?? {}) as { email?: unknown; password?: unknown };
    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
    const password = typeof body.password === 'string' ? body.password : '';
    if (!email || !password) {
      res.status(400).json({ error: 'Adresse e-mail et mot de passe requis.' });
      return;
    }
    const acc = readMemberAccounts().find((a) => a.email === email);
    if (!acc) {
      if (email === AUTHORIZED_ADMIN_EMAIL || Boolean(findActiveAdditionalAdminByEmail(email))) {
        res.status(403).json({
          code: 'USE_ADMIN_2FA_LOGIN',
          error:
            'Ce courriel est un compte Administrateur : utilisez l’accès « Administrateur (2FA) » avec votre mot de passe et code PIN 2FA.',
        });
        return;
      }
      res.status(401).json({ error: 'E-mail ou mot de passe incorrect.' });
      return;
    }
    if (!verifyScryptPassword(password, acc.passwordSalt, acc.passwordHash)) {
      res.status(401).json({ error: 'E-mail ou mot de passe incorrect.' });
      return;
    }
    const memberToken = mintMemberSession(acc);
    setMemberSessionCookie(req, res, memberToken);
    res.json({
      ok: true,
      memberToken,
      account: sanitizePublicMember(acc),
    });
  });

  app.post('/api/accounts/logout', (req, res) => {
    const raw = req.headers['x-himara-member-token'];
    if (typeof raw === 'string' && raw.trim() && raw.trim() !== 'cookie-session') {
      memberSessions.delete(raw.trim());
      revokedMemberTokens.add(raw.trim());
    }
    const cookies = parseRequestCookies(req);
    if (cookies[MEMBER_COOKIE_NAME]) {
      memberSessions.delete(cookies[MEMBER_COOKIE_NAME]);
      revokedMemberTokens.add(cookies[MEMBER_COOKIE_NAME]);
    }
    clearMemberSessionCookie(req, res);
    res.json({ ok: true });
  });

  app.get('/api/accounts/me', (req, res) => {
    const acc = authenticateMemberRequest(req);
    if (!acc) {
      res.status(401).json({ error: 'Session membre expirée ou non connectée.' });
      return;
    }
    res.json({ account: sanitizePublicMember(acc) });
  });

  app.post('/api/accounts/notifications/read', (req, res) => {
    const acc = authenticateMemberRequest(req);
    if (!acc) {
      res.status(401).json({ error: 'Session membre requise.' });
      return;
    }
    const accounts = readMemberAccounts();
    const idx = accounts.findIndex((a) => a.id === acc.id);
    if (idx !== -1) {
      accounts[idx] = {
        ...accounts[idx],
        notifications: accounts[idx].notifications.map((n) => ({ ...n, read: true })),
      };
      writeMemberAccounts(accounts);
    }
    res.json({ ok: true, account: sanitizePublicMember(accounts[idx] ?? acc) });
  });

  // =========================================================================
  // AUTHENTIFICATION ADMINISTRATEUR 2FA OBLIGATOIRE & GESTION DES SESSIONS
  // =========================================================================

  app.get('/api/admin/auth/status', (_req, res) => {
    res.json({
      passcodeConfigured: isPasscodeConfigured(),
      twoFactorPinConfigured: isTwoFactorPinConfigured(),
      envPasscodeSet: Boolean(getEnvAdminPasscode()),
      twoFactorMandatory: true,
    });
  });

  app.post('/api/admin/auth/claim', (req, res) => {
    if (isPasscodeConfigured()) {
      res.status(409).json({
        error: 'Un accès Administrateur est déjà configuré. Utilisez la double authentification (2FA).',
      });
      return;
    }
    const emailInput =
      typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    if (!emailInput || emailInput !== AUTHORIZED_ADMIN_EMAIL) {
      rejectAndLogUnauthorized(
        req,
        res,
        'Sécurité Admin 2FA',
        `Tentative d’initialisation Admin avec adresse non autorisée (${emailInput || 'vide'})`,
        403
      );
      return;
    }
    const passcode = typeof req.body?.passcode === 'string' ? req.body.passcode.trim() : '';
    const pin = typeof req.body?.pin === 'string' ? req.body.pin.trim() : '';
    if (passcode.length < 6) {
      res.status(400).json({ error: 'Le mot de passe Administrateur doit contenir au moins 6 caractères.' });
      return;
    }
    if (pin.length < 6) {
      res.status(400).json({ error: 'Le code PIN 2FA obligatoire doit contenir au moins 6 caractères/chiffres.' });
      return;
    }
    const salt = crypto.randomBytes(16).toString('hex');
    const hash = crypto.scryptSync(passcode, salt, 64).toString('hex');
    const pinSalt = crypto.randomBytes(16).toString('hex');
    const pinHash = crypto.scryptSync(pin, pinSalt, 64).toString('hex');

    writeStoredAdminAuth({
      salt,
      hash,
      pinSalt,
      pinHash,
      sessionEpoch: 1,
      updatedAt: new Date().toISOString(),
    });

    const sessionToken = mintAdminSession('Fabrice Mwepu (Admin 2FA)', true);
    const ip = req.ip || 'local';
    appendSecureAudit({
      actor: AUTHORIZED_ADMIN_EMAIL,
      ip,
      module: 'Sécurité Admin 2FA',
      action: 'Initialisation mot de passe + PIN 2FA',
      details: 'Configuration initiale du coffre Administrateur avec double authentification activée.',
    });
    void dispatchAdminAlertAndComms({
      channel: 'all',
      severity: 'warning',
      subject: 'Accès Administrateur 2FA initialisé',
      message: `Le mot de passe principal et le code PIN 2FA ont été configurés depuis l'adresse ${ip}.`,
      actor: AUTHORIZED_ADMIN_EMAIL,
      ip,
    });
    res.status(201).json({ sessionToken, twoFactorVerified: true });
  });

  app.post('/api/admin/auth/check-firebase', async (req, res) => {
    const token =
      typeof req.body?.firebaseIdToken === 'string' ? req.body.firebaseIdToken.trim() : '';
    if (!token) {
      res.json({ isAdmin: false });
      return;
    }
    const verifiedEmail = await verifyFirebaseAdminJwt(token);
    res.json({ isAdmin: Boolean(verifiedEmail) });
  });

  app.post('/api/admin/auth/login', async (req, res) => {
    const body = (req.body ?? {}) as {
      email?: unknown;
      passcode?: unknown;
      pin?: unknown;
      firebaseIdToken?: unknown;
    };
    const emailInput = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
    const passcode = typeof body.passcode === 'string' ? body.passcode.trim() : '';
    const pin = typeof body.pin === 'string' ? body.pin.trim() : '';
    const firebaseIdToken = typeof body.firebaseIdToken === 'string' ? body.firebaseIdToken.trim() : '';
    const ip = req.ip || 'local';

    let factor1Ok = false;
    let factor1Actor = 'Administrateur Himara';
    let matchedEmail = AUTHORIZED_ADMIN_EMAIL;
    let matchedDelegate: AdditionalAdminRecord | null = null;

    if (firebaseIdToken) {
      const email = await verifyFirebaseAdminJwt(firebaseIdToken);
      if (email) {
        factor1Ok = true;
        matchedEmail = email.toLowerCase();
        if (matchedEmail !== AUTHORIZED_ADMIN_EMAIL) {
          matchedDelegate = findActiveAdditionalAdminByEmail(matchedEmail);
          factor1Actor = matchedDelegate
            ? `${matchedDelegate.name} (${matchedEmail})`
            : matchedEmail;
        } else {
          factor1Actor = email;
        }
      }
    } else if (passcode) {
      const targetEmail = emailInput || AUTHORIZED_ADMIN_EMAIL;
      if (targetEmail === AUTHORIZED_ADMIN_EMAIL) {
        const envPass = getEnvAdminPasscode();
        if (envPass && timingSafeStringEqual(passcode, envPass)) {
          factor1Ok = true;
          factor1Actor = AUTHORIZED_ADMIN_EMAIL;
          matchedEmail = AUTHORIZED_ADMIN_EMAIL;
        } else {
          const stored = readStoredAdminAuth();
          if (stored && verifyScryptPassword(passcode, stored.salt, stored.hash)) {
            factor1Ok = true;
            factor1Actor = AUTHORIZED_ADMIN_EMAIL;
            matchedEmail = AUTHORIZED_ADMIN_EMAIL;
          }
        }
      } else {
        const delegate = findActiveAdditionalAdminByEmail(targetEmail);
        if (!delegate) {
          rejectAndLogUnauthorized(
            req,
            res,
            'Sécurité Admin 2FA',
            `Tentative de connexion Admin avec e-mail non autorisé (${targetEmail})`,
            403
          );
          return;
        }
        if (verifyScryptPassword(passcode, delegate.salt, delegate.hash)) {
          factor1Ok = true;
          matchedDelegate = delegate;
          matchedEmail = delegate.email;
          factor1Actor = `${delegate.name} (${delegate.email})`;
        }
      }
    }

    if (!factor1Ok) {
      appendSecureAudit({
        actor: 'Connexion refusée',
        ip,
        module: 'Sécurité Admin 2FA',
        action: 'Échec Facteur 1 Administrateur',
        details: 'E-mail, mot de passe ou jeton Firebase incorrect.',
      });
      void dispatchAdminAlertAndComms({
        channel: 'all',
        severity: 'critical',
        subject: 'Alerte : tentative de connexion Admin échouée',
        message: `Une tentative de connexion Administrateur avec identifiants invalides a été bloquée depuis ${ip}.`,
        actor: `IP ${ip}`,
        ip,
      });
      res.status(401).json({ error: 'Identifiant ou mot de passe Administrateur incorrect.' });
      return;
    }

    // Factor 2 mandatory (PIN 2FA)
    if (matchedDelegate) {
      if (!verifyScryptPassword(pin, matchedDelegate.pinSalt, matchedDelegate.pinHash)) {
        appendSecureAudit({
          actor: factor1Actor,
          ip,
          module: 'Sécurité Admin 2FA',
          action: 'Échec Facteur 2 (PIN 2FA)',
          details: 'Code PIN 2FA invalide ou manquant pour le compte co-administrateur.',
        });
        void dispatchAdminAlertAndComms({
          channel: 'all',
          severity: 'critical',
          subject: 'Alerte : échec code 2FA Administrateur',
          message: `Le Facteur 1 de ${matchedDelegate.email} a réussi mais le code PIN 2FA a échoué depuis ${ip}.`,
          actor: matchedDelegate.email,
          ip,
        });
        res.status(401).json({ error: 'Code PIN de double authentification (2FA) requis ou incorrect.' });
        return;
      }
    } else if (!isTwoFactorPinConfigured()) {
      if (pin.length >= 6) {
        const existing = readStoredAdminAuth();
        const pinSalt = crypto.randomBytes(16).toString('hex');
        const pinHash = crypto.scryptSync(pin, pinSalt, 64).toString('hex');
        if (existing) {
          writeStoredAdminAuth({ ...existing, pinSalt, pinHash, updatedAt: new Date().toISOString() });
        } else {
          const fallbackPassSalt = crypto.randomBytes(16).toString('hex');
          const fallbackPassHash = crypto.scryptSync(passcode || crypto.randomBytes(12).toString('hex'), fallbackPassSalt, 64).toString('hex');
          writeStoredAdminAuth({
            salt: fallbackPassSalt,
            hash: fallbackPassHash,
            pinSalt,
            pinHash,
            sessionEpoch: 1,
            updatedAt: new Date().toISOString(),
          });
        }
      } else {
        res.status(428).json({
          requiresPinSetup: true,
          error: 'Double authentification obligatoire : définissez votre code PIN 2FA (minimum 6 caractères).',
        });
        return;
      }
    } else if (!verifyAdminSecondFactorPin(pin)) {
      appendSecureAudit({
        actor: factor1Actor,
        ip,
        module: 'Sécurité Admin 2FA',
        action: 'Échec Facteur 2 (PIN 2FA)',
        details: 'Code PIN 2FA invalide ou manquant après Facteur 1.',
      });
      void dispatchAdminAlertAndComms({
        channel: 'all',
        severity: 'critical',
        subject: 'Alerte : échec code 2FA Administrateur',
        message: `Le Facteur 1 a réussi mais le code PIN 2FA a échoué depuis ${ip}. Vérifiez immédiatement qu'il s'agit bien de vous.`,
        actor: `IP ${ip}`,
        ip,
      });
      res.status(401).json({ error: 'Code PIN de double authentification (2FA) requis ou incorrect.' });
      return;
    }

    const sessionToken = mintAdminSession(`${factor1Actor} (2FA)`, true, matchedEmail);
    appendSecureAudit({
      actor: `${factor1Actor} (2FA)`,
      ip,
      module: 'Sécurité Admin 2FA',
      action: 'Connexion Administrateur 2FA réussie',
      details: `Session Administrateur ouverte (validité 4h).`,
    });
    res.json({ sessionToken, twoFactorVerified: true, ttlHours: 4, adminEmail: matchedEmail });
  });

  app.get('/api/admin/accounts/admins', async (req, res) => {
    const actor = await authenticateAdminRequest(req);
    if (!actor) {
      rejectAndLogUnauthorized(req, res, 'Comptes Administrateurs', 'Lecture liste des comptes Administrateurs sans 2FA', 401);
      return;
    }
    const admins = readAdditionalAdmins().map(sanitizePublicAdminSummary);
    res.json({
      primaryAdminEmail: AUTHORIZED_ADMIN_EMAIL,
      admins,
    });
  });

  app.post('/api/admin/accounts/admins', async (req, res) => {
    const actor = await authenticateAdminRequest(req);
    if (!actor) {
      rejectAndLogUnauthorized(req, res, 'Comptes Administrateurs', 'Tentative non autorisée de création de compte Administrateur', 401);
      return;
    }
    const body = (req.body ?? {}) as {
      name?: unknown;
      email?: unknown;
      passcode?: unknown;
      pin?: unknown;
    };
    const name = typeof body.name === 'string' ? body.name.trim() : '';
    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
    const passcode = typeof body.passcode === 'string' ? body.passcode.trim() : '';
    const pin = typeof body.pin === 'string' ? body.pin.trim() : '';

    if (name.length < 2) {
      res.status(400).json({ error: 'Nom complet du nouvel administrateur requis (min. 2 caractères).' });
      return;
    }
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      res.status(400).json({ error: 'Adresse e-mail valide requise pour le compte Administrateur.' });
      return;
    }
    if (email === AUTHORIZED_ADMIN_EMAIL) {
      res.status(409).json({
        error: `${AUTHORIZED_ADMIN_EMAIL} est déjà le compte Propriétaire principal.`,
      });
      return;
    }
    if (passcode.length < 6) {
      res.status(400).json({ error: 'Mot de passe Administrateur requis (minimum 6 caractères).' });
      return;
    }
    if (pin.length < 6) {
      res.status(400).json({ error: 'Code PIN 2FA obligatoire requis (minimum 6 caractères).' });
      return;
    }

    const existing = readAdditionalAdmins();
    if (existing.some((a) => a.email.toLowerCase() === email)) {
      res.status(409).json({ error: `Un compte Administrateur existe déjà pour ${email}.` });
      return;
    }

    const salt = crypto.randomBytes(16).toString('hex');
    const hash = crypto.scryptSync(passcode, salt, 64).toString('hex');
    const pinSalt = crypto.randomBytes(16).toString('hex');
    const pinHash = crypto.scryptSync(pin, pinSalt, 64).toString('hex');

    const newAdmin: AdditionalAdminRecord = {
      id: `ADM-${Date.now().toString().slice(-6)}-${crypto.randomBytes(2).toString('hex')}`,
      name,
      email,
      salt,
      hash,
      pinSalt,
      pinHash,
      createdAt: new Date().toISOString(),
      addedBy: actor,
      active: true,
    };

    const updated = [newAdmin, ...existing];
    writeAdditionalAdmins(updated);

    const ip = req.ip || 'local';
    appendSecureAudit({
      actor,
      ip,
      module: 'Comptes Administrateurs',
      action: 'Ajout compte Administrateur 2FA',
      details: `Nouvel accès Administrateur 2FA créé pour ${name} (${email}).`,
    });
    void dispatchAdminAlertAndComms({
      channel: 'all',
      severity: 'critical',
      subject: `Nouveau compte Administrateur ajouté : ${email}`,
      message: `${actor} a créé un compte Administrateur avec double authentification pour ${name} (${email}) depuis l'adresse ${ip}.`,
      actor,
      ip,
    });

    res.status(201).json({
      ok: true,
      admin: sanitizePublicAdminSummary(newAdmin),
      admins: updated.map(sanitizePublicAdminSummary),
    });
  });

  app.delete('/api/admin/accounts/admins/:id', async (req, res) => {
    const actor = await authenticateAdminRequest(req);
    if (!actor) {
      rejectAndLogUnauthorized(req, res, 'Comptes Administrateurs', 'Tentative non autorisée de suppression de compte Administrateur', 401);
      return;
    }
    const targetId = String(req.params.id || '').trim();
    const existing = readAdditionalAdmins();
    const target = existing.find((a) => a.id === targetId);
    if (!target) {
      res.status(404).json({ error: 'Compte Administrateur introuvable.' });
      return;
    }

    const updated = existing.filter((a) => a.id !== targetId);
    writeAdditionalAdmins(updated);

    for (const [tok, sess] of adminSessions.entries()) {
      if (sess.email.toLowerCase() === target.email.toLowerCase()) {
        adminSessions.delete(tok);
      }
    }

    const ip = req.ip || 'local';
    appendSecureAudit({
      actor,
      ip,
      module: 'Comptes Administrateurs',
      action: 'Révocation compte Administrateur',
      details: `Accès Administrateur révoqué et sessions coupées pour ${target.name} (${target.email}).`,
    });
    void dispatchAdminAlertAndComms({
      channel: 'all',
      severity: 'critical',
      subject: `Compte Administrateur révoqué : ${target.email}`,
      message: `${actor} a révoqué le compte Administrateur de ${target.name} (${target.email}) depuis ${ip}.`,
      actor,
      ip,
    });

    res.json({
      ok: true,
      admins: updated.map(sanitizePublicAdminSummary),
    });
  });

  app.post('/api/admin/auth/rotate-credentials', async (req, res) => {
    const actor = await authenticateAdminRequest(req);
    if (!actor) {
      rejectAndLogUnauthorized(req, res, 'Sécurité Admin 2FA', 'Tentative non autorisée de changement de mot de passe/2FA', 401);
      return;
    }
    const body = (req.body ?? {}) as { newPasscode?: unknown; newPin?: unknown; revokeAll?: unknown };
    const newPasscode = typeof body.newPasscode === 'string' ? body.newPasscode.trim() : '';
    const newPin = typeof body.newPin === 'string' ? body.newPin.trim() : '';
    if (newPasscode.length < 6 || newPin.length < 6) {
      res.status(400).json({
        error: 'Nouveau mot de passe (min. 6 caractères) et nouveau PIN 2FA (min. 6 caractères) requis.',
      });
      return;
    }
    const existing = readStoredAdminAuth();
    const salt = crypto.randomBytes(16).toString('hex');
    const hash = crypto.scryptSync(newPasscode, salt, 64).toString('hex');
    const pinSalt = crypto.randomBytes(16).toString('hex');
    const pinHash = crypto.scryptSync(newPin, pinSalt, 64).toString('hex');
    const nextEpoch = (existing?.sessionEpoch ?? 1) + 1;

    writeStoredAdminAuth({
      salt,
      hash,
      pinSalt,
      pinHash,
      sessionEpoch: nextEpoch,
      updatedAt: new Date().toISOString(),
    });
    adminSessions.clear();
    const freshToken = mintAdminSession(`${AUTHORIZED_ADMIN_EMAIL} (2FA)`, true);
    const ip = req.ip || 'local';
    appendSecureAudit({
      actor,
      ip,
      module: 'Sécurité Admin 2FA',
      action: 'Rotation identifiants & révocation des sessions',
      details: `Mot de passe, PIN 2FA renouvelés et toutes les anciennes sessions révoquées (epoch ${nextEpoch}).`,
    });
    void dispatchAdminAlertAndComms({
      channel: 'all',
      severity: 'critical',
      subject: 'Rotation des identifiants Admin effectuée',
      message: `Vos identifiants Admin + PIN 2FA ont été renouvelés et toutes les anciennes sessions ont été déconnectées à distance (epoch ${nextEpoch}).`,
      actor,
      ip,
    });
    res.json({ ok: true, sessionToken: freshToken, sessionEpoch: nextEpoch });
  });

  app.post('/api/admin/auth/revoke-all', async (req, res) => {
    const actor = await authenticateAdminRequest(req);
    if (!actor) {
      rejectAndLogUnauthorized(req, res, 'Sécurité Admin 2FA', 'Tentative non autorisée de révocation des sessions', 401);
      return;
    }
    const existing = readStoredAdminAuth();
    const nextEpoch = (existing?.sessionEpoch ?? 1) + 1;
    if (existing) {
      writeStoredAdminAuth({ ...existing, sessionEpoch: nextEpoch, updatedAt: new Date().toISOString() });
    }
    adminSessions.clear();
    memberSessions.clear();
    const freshToken = mintAdminSession(actor, true);
    const ip = req.ip || 'local';
    appendSecureAudit({
      actor,
      ip,
      module: 'Sécurité Admin 2FA',
      action: 'Déconnexion à distance de toutes les sessions',
      details: `Toutes les sessions Admin et Membres révoquées (epoch ${nextEpoch}).`,
    });
    void dispatchAdminAlertAndComms({
      channel: 'all',
      severity: 'warning',
      subject: 'Toutes les sessions ont été déconnectées à distance',
      message: `L'Administrateur (${actor}) a révoqué toutes les sessions actives de l'application.`,
      actor,
      ip,
    });
    res.json({ ok: true, sessionToken: freshToken, sessionEpoch: nextEpoch });
  });

  // =========================================================================
  // ROUTES PRIVÉES ADMIN : AUDIT INFALSIFIABLE, CONFIG VERROUILLÉE, VERSIONS & SAUVEGARDES
  // =========================================================================

  app.get('/api/admin/audit', async (req, res) => {
    const actor = await authenticateAdminRequest(req);
    if (!actor) {
      rejectAndLogUnauthorized(req, res, 'Journal d’audit', 'Lecture non autorisée du journal d’audit', 401);
      return;
    }
    const entries = readSecureAuditEntries();
    res.json({
      entries: [...entries].reverse(),
      chainValid: verifySecureAuditChain(entries),
      totalEntries: entries.length,
      actor,
    });
  });

  app.get('/api/admin/alerts', async (req, res) => {
    const actor = await authenticateAdminRequest(req);
    if (!actor) {
      rejectAndLogUnauthorized(req, res, 'Alertes & Comms', 'Lecture non autorisée des alertes serveur', 401);
      return;
    }
    res.json({
      alerts: readAlerts(),
      outbox: readOutbox(),
      officialEmail: AUTHORIZED_ADMIN_EMAIL,
      officialPhone: OFFICIAL_ADMIN_PHONE,
    });
  });

  app.get('/api/admin/config/versions', async (req, res) => {
    const actor = await authenticateAdminRequest(req);
    if (!actor) {
      rejectAndLogUnauthorized(req, res, 'Configuration', 'Accès non autorisé à l’historique de configuration', 401);
      return;
    }
    res.json({
      current: readLockedEdificeConfig(),
      versions: readConfigVersions(),
    });
  });

  app.post('/api/admin/config/save', async (req, res) => {
    const actor = await authenticateAdminRequest(req);
    if (!actor) {
      rejectAndLogUnauthorized(
        req,
        res,
        'Configuration & Apparence',
        'Tentative bloquée de modification des couleurs, du thème ou de la configuration par un non-administrateur',
        403
      );
      return;
    }
    const body = (req.body ?? {}) as {
      design?: Partial<LockedDesignConfig>;
      system?: Partial<LockedSystemConfig>;
      note?: string;
    };
    const saved = saveLockedEdificeConfig({
      design: body.design,
      system: body.system,
      actor,
      ip: req.ip || 'local',
      note: typeof body.note === 'string' ? body.note : undefined,
    });
    res.json({ ok: true, config: saved.current, version: saved.version });
  });

  app.post('/api/admin/config/rollback', async (req, res) => {
    const actor = await authenticateAdminRequest(req);
    if (!actor) {
      rejectAndLogUnauthorized(req, res, 'Configuration & Apparence', 'Tentative bloquée de restauration de configuration', 403);
      return;
    }
    const body = (req.body ?? {}) as { versionId?: unknown; preset?: unknown };
    const ip = req.ip || 'local';

    if (body.preset === 'official-himara') {
      const saved = saveLockedEdificeConfig({
        design: OFFICIAL_DEFAULT_DESIGN,
        system: OFFICIAL_DEFAULT_SYSTEM,
        actor,
        ip,
        note: 'Restauration thème officiel Himara Boutique sain (#113B2B / #D4A537)',
      });
      res.json({ ok: true, config: saved.current, version: saved.version });
      return;
    }

    const versionId = typeof body.versionId === 'string' ? body.versionId.trim() : '';
    const target = readConfigVersions().find((v) => v.versionId === versionId);
    if (!target) {
      res.status(404).json({ error: 'Version de configuration introuvable.' });
      return;
    }
    const saved = saveLockedEdificeConfig({
      design: target.design,
      system: target.system,
      actor,
      ip,
      note: `Retour à la version ${target.versionId} (${target.timestamp})`,
    });
    res.json({ ok: true, config: saved.current, version: saved.version });
  });

  app.get('/api/admin/accounts', async (req, res) => {
    const actor = await authenticateAdminRequest(req);
    if (!actor) {
      rejectAndLogUnauthorized(req, res, 'Comptes Membres', 'Consultation non autorisée des comptes', 401);
      return;
    }
    res.json({ accounts: readMemberAccounts().map(sanitizePublicMember), actor });
  });

  app.post('/api/admin/accounts/:id/decision', async (req, res) => {
    const actor = await authenticateAdminRequest(req);
    if (!actor) {
      rejectAndLogUnauthorized(req, res, 'Comptes Membres', 'Tentative non autorisée de validation/suspension de compte', 403);
      return;
    }
    const id = req.params.id;
    const body = (req.body ?? {}) as { decision?: unknown; reason?: unknown };
    const decision = typeof body.decision === 'string' ? body.decision.trim() : '';
    const reason = typeof body.reason === 'string' ? body.reason.trim().slice(0, 260) : '';

    const statusMap: Record<string, ServerMemberAccount['status']> = {
      approve: 'Actif',
      reactivate: 'Actif',
      reject: 'Refusé',
      suspend: 'Suspendu',
      ban: 'Banni',
    };
    const nextStatus = statusMap[decision];
    if (!nextStatus) {
      res.status(400).json({ error: 'Décision de compte invalide.' });
      return;
    }

    const accounts = readMemberAccounts();
    const idx = accounts.findIndex((a) => a.id === id);
    if (idx === -1) {
      res.status(404).json({ error: 'Compte introuvable.' });
      return;
    }

    const prevStatus = accounts[idx].status;
    accounts[idx] = {
      ...accounts[idx],
      status: nextStatus,
      statusReason: reason || undefined,
      approvedBy: nextStatus === 'Actif' ? actor : accounts[idx].approvedBy,
      updatedAt: new Date().toISOString(),
    };
    writeMemberAccounts(accounts);

    pushMemberNotification(id, {
      type: 'account',
      title: `Décision sur votre compte : ${nextStatus}`,
      message:
        nextStatus === 'Actif'
          ? 'Félicitations ! Votre compte membre a été approuvé par l’Administrateur. Vous pouvez désormais proposer des publications (soumises à validation avant mise en ligne).'
          : `Le statut de votre compte est désormais « ${nextStatus} ».${reason ? ` Motif : ${reason}` : ''}`,
    });

    appendSecureAudit({
      actor,
      ip: req.ip || 'local',
      module: 'Comptes Membres',
      action: `Compte ${accounts[idx].email} -> ${nextStatus}`,
      details: reason || `Décision ${decision}`,
      beforeValue: { status: prevStatus },
      afterValue: { status: nextStatus, reason },
    });

    const refreshed = readMemberAccounts().find((a) => a.id === id) ?? accounts[idx];
    res.json({ ok: true, account: sanitizePublicMember(refreshed) });
  });

  app.get('/api/admin/backups', async (req, res) => {
    const actor = await authenticateAdminRequest(req);
    if (!actor) {
      rejectAndLogUnauthorized(req, res, 'Sauvegardes Chiffrées', 'Accès non autorisé aux sauvegardes', 401);
      return;
    }
    res.json({ backups: readBackupsIndex() });
  });

  app.post('/api/admin/backups/create', async (req, res) => {
    const actor = await authenticateAdminRequest(req);
    if (!actor) {
      rejectAndLogUnauthorized(req, res, 'Sauvegardes Chiffrées', 'Tentative non autorisée de création de sauvegarde', 403);
      return;
    }
    const note = typeof req.body?.note === 'string' ? req.body.note.trim().slice(0, 140) : '';
    const backup = createEncryptedBackup(actor, req.ip || 'local', note);
    res.status(201).json({ ok: true, backup });
  });

  app.post('/api/admin/backups/verify/:id', async (req, res) => {
    const actor = await authenticateAdminRequest(req);
    if (!actor) {
      rejectAndLogUnauthorized(req, res, 'Sauvegardes Chiffrées', 'Vérification non autorisée de sauvegarde', 403);
      return;
    }
    try {
      const result = decryptAndVerifyBackup(req.params.id);
      appendSecureAudit({
        actor,
        ip: req.ip || 'local',
        module: 'Sauvegardes Chiffrées',
        action: 'Test de restauration & intégrité réussi',
        details: `Sauvegarde ${result.summary.id} déchiffrée et validée (SHA-256).`,
      });
      res.json({ ok: true, backup: result.summary });
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Échec vérification de la sauvegarde.',
      });
    }
  });

  app.post('/api/admin/backups/restore/:id', async (req, res) => {
    const actor = await authenticateAdminRequest(req);
    if (!actor) {
      rejectAndLogUnauthorized(req, res, 'Sauvegardes Chiffrées', 'Tentative bloquée de restauration de sauvegarde', 403);
      return;
    }
    try {
      const { summary, bundle } = decryptAndVerifyBackup(req.params.id);
      if (bundle.catalog && typeof bundle.catalog === 'object') {
        writeServerCatalog(bundle.catalog as ServerCatalogStore);
      }
      if (Array.isArray(bundle.vvipPromax)) {
        writeVvipPromaxSlots(bundle.vvipPromax as ServerVvipPromaxSlot[]);
      }
      if (Array.isArray(bundle.accounts)) {
        writeMemberAccounts(bundle.accounts as ServerMemberAccount[]);
      }
      if (bundle.edificeConfig && typeof bundle.edificeConfig === 'object') {
        const cfg = bundle.edificeConfig as LockedEdificeConfig;
        saveLockedEdificeConfig({
          design: cfg.design,
          system: cfg.system,
          actor,
          ip: req.ip || 'local',
          note: `Restauration complète depuis la sauvegarde ${summary.id}`,
        });
      }
      res.json({ ok: true, restoredBackup: summary });
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Échec restauration de la sauvegarde.',
      });
    }
  });

  app.get('/api/orders', async (req, res) => {
    const actor = await authenticateAdminRequest(req);
    if (!actor) {
      res.status(401).json({
        error:
          'Authentification Administrateur 2FA requise pour consulter les paiements clients.',
      });
      return;
    }
    res.json({ orders: readOrders(), actor });
  });

  app.post('/api/orders/:id/status', async (req, res) => {
    const actor = await authenticateAdminRequest(req);
    if (!actor) {
      rejectAndLogUnauthorized(req, res, 'Paiements', 'Tentative non autorisée de modification de commande', 401);
      return;
    }

    const orderId = req.params.id;
    const body = (req.body ?? {}) as { status?: unknown; adminNote?: unknown };
    const allowed: ServerOrderStatus[] = [
      'Confirmée (Gratuit)',
      'En attente de transfert',
      'Preuve soumise · En vérification admin',
      'Payée & Confirmée',
      'Refusée',
    ];
    if (typeof body.status !== 'string' || !allowed.includes(body.status as ServerOrderStatus)) {
      res.status(400).json({ error: 'Statut de commande invalide.' });
      return;
    }

    const orders = readOrders();
    const idx = orders.findIndex((o) => o.id === orderId);
    if (idx === -1) {
      res.status(404).json({ error: 'Commande introuvable.' });
      return;
    }

    const prevStatus = orders[idx].status;
    orders[idx] = {
      ...orders[idx],
      status: body.status as ServerOrderStatus,
      adminNote:
        typeof body.adminNote === 'string' ? body.adminNote.trim().slice(0, 240) : orders[idx].adminNote,
      updatedAt: new Date().toISOString(),
    };
    writeOrders(orders);
    appendSecureAudit({
      actor,
      ip: req.ip || 'local',
      module: 'Paiements',
      action: `Commande ${orderId} -> ${body.status}`,
      details: orders[idx].adminNote || 'Validation paiement',
      beforeValue: { status: prevStatus },
      afterValue: { status: body.status },
    });
    res.json({ order: orders[idx], updatedBy: actor });
  });

  app.get('/api/catalog', async (req, res) => {
    const adminActor = await authenticateAdminRequest(req);
    const member = adminActor ? null : authenticateMemberRequest(req);
    const cat = readServerCatalog();

    if (adminActor) {
      res.json(cat);
      return;
    }

    const isItemPublic = (it: Record<string, unknown>) => !it.status || it.status === 'Publié';
    const isShopPublic = (sh: Record<string, unknown>) =>
      !sh.status || sh.status === 'Ouverte' || sh.status === 'Publiée';
    const isJobPublic = (jb: Record<string, unknown>) =>
      !jb.status || jb.status === 'Publiée' || jb.status === 'Publié';

    res.json({
      items: cat.items.filter(
        (it) => isItemPublic(it) || (member && it.ownerAccountId === member.id)
      ),
      sellerShops: cat.sellerShops.filter(
        (sh) => isShopPublic(sh) || (member && sh.ownerAccountId === member.id)
      ),
      jobOffers: cat.jobOffers.filter(
        (jb) => isJobPublic(jb) || (member && jb.ownerAccountId === member.id)
      ),
      deletedItemIds: cat.deletedItemIds ?? [],
    });
  });

  app.put('/api/admin/catalog/item/:id', async (req, res) => {
    const actor = await authenticateAdminRequest(req);
    if (!actor) {
      rejectAndLogUnauthorized(
        req,
        res,
        'Modification Publication (Privé)',
        'Tentative non autorisée de modification directe d’une publication',
        403
      );
      return;
    }

    const id = String(req.params.id || '').trim().slice(0, 120);
    if (!id) {
      res.status(400).json({ error: 'Identifiant de publication manquant.' });
      return;
    }

    const body = (req.body ?? {}) as Record<string, unknown>;
    if (hasPrototypePollutionKeys(body)) {
      res.status(400).json({ error: 'Données invalides.' });
      return;
    }

    const hostile = hasHostileInjectionPayload([
      body.title,
      body.subtitle,
      body.creator,
      body.summary,
      body.description,
      body.coverImageUrl,
      body.formatOrType,
      body.downloadLabel,
    ]);
    if (hostile) {
      res.status(403).json({ error: 'Contenu dangereux bloqué par la sécurité Himara.' });
      return;
    }

    const catalog = readServerCatalog();
    const existingIdx = catalog.items.findIndex((i) => i.id === id);
    const seedMatch = INITIAL_STORE_ITEMS.find((i) => i.id === id);
    const baseItem: Record<string, unknown> =
      existingIdx !== -1
        ? catalog.items[existingIdx]
        : seedMatch
          ? { ...seedMatch }
          : { id };

    const nextTitle =
      typeof body.title === 'string' && body.title.trim()
        ? body.title.trim().slice(0, 200)
        : String(baseItem.title || 'Publication');
    const nextCreator =
      typeof body.creator === 'string' && body.creator.trim()
        ? body.creator.trim().slice(0, 140)
        : String(baseItem.creator || 'Fabrice Mwepu');
    const nextBranch =
      typeof body.branch === 'string' && body.branch.trim()
        ? body.branch.trim().slice(0, 60)
        : String(baseItem.branch || 'kiosque');
    const nextCategory =
      typeof body.category === 'string' && body.category.trim()
        ? body.category.trim().slice(0, 80)
        : String(baseItem.category || 'Littérature & Récits');
    const nextPriceUsd = Number.isFinite(Number(body.priceUsd))
      ? Math.max(0, Number(body.priceUsd))
      : Number(baseItem.priceUsd ?? 0);
    const nextPriceLabel =
      typeof body.priceLabel === 'string' && body.priceLabel.trim()
        ? body.priceLabel.trim().slice(0, 40)
        : nextPriceUsd === 0
          ? 'Gratuit'
          : `${nextPriceUsd.toFixed(2).replace('.', ',')} $`;
    const nextCover =
      typeof body.coverImageUrl === 'string'
        ? sanitizeImageOrAssetUrl(body.coverImageUrl, '')
        : typeof baseItem.coverImageUrl === 'string'
          ? baseItem.coverImageUrl
          : '';
    const nextGallery = Array.isArray(body.galleryImages)
      ? body.galleryImages
          .filter((g): g is string => typeof g === 'string')
          .map((g) => sanitizeImageOrAssetUrl(g, ''))
          .filter(Boolean)
          .slice(0, 12)
      : Array.isArray(baseItem.galleryImages)
        ? baseItem.galleryImages
        : undefined;
    const allowedStatuses = new Set(['Publié', 'Brouillon', 'En attente', 'Retiré', 'Refusé']);
    const nextStatus =
      typeof body.status === 'string' && allowedStatuses.has(body.status)
        ? body.status
        : String(baseItem.status || 'Publié');
    const nowIso = new Date().toISOString();
    const prevHistory = Array.isArray(baseItem.statusHistory) ? baseItem.statusHistory : [];

    const updatedItem: Record<string, unknown> = {
      ...baseItem,
      id,
      title: nextTitle,
      subtitle:
        typeof body.subtitle === 'string'
          ? body.subtitle.trim().slice(0, 240)
          : baseItem.subtitle,
      creator: nextCreator,
      country:
        typeof body.country === 'string' && body.country.trim()
          ? body.country.trim().slice(0, 80)
          : String(baseItem.country || 'RD Congo'),
      branch: nextBranch,
      category: nextCategory,
      priceUsd: nextPriceUsd,
      priceLabel: nextPriceLabel,
      summary:
        typeof body.summary === 'string'
          ? body.summary.trim().slice(0, 400)
          : String(baseItem.summary || ''),
      description:
        typeof body.description === 'string'
          ? body.description.trim().slice(0, 4000)
          : String(baseItem.description || ''),
      formatOrType:
        typeof body.formatOrType === 'string'
          ? body.formatOrType.trim().slice(0, 140)
          : baseItem.formatOrType,
      versionOrYear:
        typeof body.versionOrYear === 'string' && body.versionOrYear.trim()
          ? body.versionOrYear.trim().slice(0, 60)
          : String(baseItem.versionOrYear || 'Édition 2026'),
      sha256OrIsbn:
        typeof body.sha256OrIsbn === 'string' && body.sha256OrIsbn.trim()
          ? body.sha256OrIsbn.trim().slice(0, 140)
          : String(baseItem.sha256OrIsbn || ''),
      downloadLabel:
        typeof body.downloadLabel === 'string' && body.downloadLabel.trim()
          ? body.downloadLabel.trim().slice(0, 180)
          : String(baseItem.downloadLabel || ''),
      coverImageUrl: nextCover || undefined,
      galleryImages: nextGallery,
      status: nextStatus,
      adminEditedAt: nowIso,
      statusHistory: [
        {
          id: `HIS-${Date.now().toString().slice(-6)}`,
          fromStatus: String(baseItem.status || 'Publié'),
          toStatus: nextStatus,
          actor,
          reason: 'Modification directe depuis la fiche article (Administrateur)',
          timestamp: nowIso,
        },
        ...prevHistory,
      ].slice(0, 30),
    };

    catalog.deletedItemIds = (catalog.deletedItemIds ?? []).filter((d) => d !== id);
    if (existingIdx !== -1) {
      catalog.items[existingIdx] = updatedItem;
    } else {
      catalog.items.unshift(updatedItem);
    }
    writeServerCatalog(catalog);

    if (nextStatus === 'Publié') {
      registerVvipPromaxSlotNonEvicting({
        itemId: id,
        title: nextTitle,
        creator: nextCreator,
        branch: nextBranch,
        category: nextCategory,
        summary: String(updatedItem.summary || ''),
        priceUsd: nextPriceUsd,
        priceLabel: nextPriceLabel,
        coverImageUrl: nextCover || undefined,
      });
      const updatedSlots = readVvipPromaxSlots().map((slot) =>
        slot.itemId === id
          ? {
              ...slot,
              title: nextTitle,
              creator: nextCreator,
              branch: nextBranch,
              category: nextCategory,
              summary: String(updatedItem.summary || slot.summary),
              priceUsd: nextPriceUsd,
              priceLabel: nextPriceLabel,
              coverImageUrl: nextCover || slot.coverImageUrl,
              adminEditedAt: nowIso,
            }
          : slot
      );
      writeVvipPromaxSlots(updatedSlots);
    } else {
      writeVvipPromaxSlots(readVvipPromaxSlots().filter((s) => s.itemId !== id));
    }

    appendSecureAudit({
      actor,
      ip: req.ip || 'local',
      module: 'Administration Publications',
      action: `Modification fiche ${id}`,
      details: `${nextTitle} (${nextCreator}) · Statut : ${nextStatus}`,
    });

    res.json({
      ok: true,
      item: updatedItem,
      catalog,
      vvipPromax: getVvipPromaxState(),
    });
  });

  app.delete('/api/admin/catalog/item/:id', async (req, res) => {
    const actor = await authenticateAdminRequest(req);
    if (!actor) {
      rejectAndLogUnauthorized(
        req,
        res,
        'Suppression Publication (Privé)',
        'Tentative non autorisée de suppression d’une publication',
        403
      );
      return;
    }

    const id = String(req.params.id || '').trim().slice(0, 120);
    if (!id) {
      res.status(400).json({ error: 'Identifiant de publication manquant.' });
      return;
    }

    const catalog = readServerCatalog();
    const targetItem =
      catalog.items.find((i) => i.id === id) ||
      INITIAL_STORE_ITEMS.find((i) => i.id === id);
    const targetTitle = String(targetItem?.title || id);

    catalog.items = catalog.items.filter((i) => i.id !== id);
    catalog.deletedItemIds = Array.from(new Set([...(catalog.deletedItemIds ?? []), id]));
    writeServerCatalog(catalog);

    const remainingSlots = readVvipPromaxSlots().filter((s) => s.itemId !== id);
    writeVvipPromaxSlots(remainingSlots);

    appendSecureAudit({
      actor,
      ip: req.ip || 'local',
      module: 'Administration Publications',
      action: `Suppression définitive ${id}`,
      details: `Publication « ${targetTitle} » supprimée par l’Administrateur.`,
    });

    void dispatchAdminAlertAndComms({
      channel: 'email',
      severity: 'warning',
      subject: `Publication supprimée : ${targetTitle}`,
      message: `L’Administrateur (${actor}) a supprimé la publication « ${targetTitle} » (${id}).`,
      actor,
      ip: req.ip || 'local',
    });

    res.json({
      ok: true,
      deletedId: id,
      deletedItemIds: catalog.deletedItemIds,
      catalog,
      vvipPromax: getVvipPromaxState(),
    });
  });

  app.get('/api/sanctions', async (req, res) => {
    const actor = await authenticateAdminRequest(req);
    if (!actor) {
      res.status(401).json({
        error: 'Authentification Administrateur 2FA requise pour consulter le registre des sanctions.',
      });
      return;
    }
    res.json({ sanctions: readSanctions(), actor });
  });

  app.get('/api/vvip-promax', (_req, res) => {
    res.json(getVvipPromaxState());
  });

  app.post('/api/vvip-promax/register', async (req, res) => {
    const adminActor = await authenticateAdminRequest(req);
    if (!adminActor) {
      rejectAndLogUnauthorized(
        req,
        res,
        'Mweputite VVIP Promax',
        'Tentative d’inscription directe sur le panneau principal sans validation Administrateur',
        403
      );
      return;
    }

    const raw = (req.body ?? {}) as Record<string, unknown>;
    const itemId = typeof raw.itemId === 'string' ? raw.itemId.trim().slice(0, 120) : '';
    const title = typeof raw.title === 'string' ? raw.title.trim().slice(0, 200) : '';
    const branch = typeof raw.branch === 'string' ? raw.branch.trim().slice(0, 60) : 'kiosque';
    const creator = typeof raw.creator === 'string' ? raw.creator.trim().slice(0, 120) : 'Partenaire Himara';
    const category = typeof raw.category === 'string' ? raw.category.trim().slice(0, 80) : 'Nouvelle œuvre';
    const summary = typeof raw.summary === 'string' ? raw.summary.trim().slice(0, 320) : '';
    const priceUsd = Number(raw.priceUsd);
    const priceLabel = typeof raw.priceLabel === 'string' ? raw.priceLabel.trim().slice(0, 40) : '';
    const coverImageUrl = raw.coverImageUrl;
    const externalUrl = raw.externalUrl;

    const hostile = hasHostileInjectionPayload([
      itemId,
      title,
      creator,
      category,
      summary,
      typeof coverImageUrl === 'string' ? coverImageUrl : '',
      typeof externalUrl === 'string' ? externalUrl : '',
    ]);
    if (hostile) {
      const sanction = evaluateComplianceAndSanction({
        source: 'Panneau Mweputite « VVIP Promax »',
        actorIdentifier: creator || req.ip || 'Inconnu',
        textParts: [hostile],
      });
      res.status(403).json({
        sanctioned: true,
        sanctionRecord: sanction,
        error: 'Contenu ou lien dangereux bloqué par la protection absolue Mweputite « VVIP Promax ».',
      });
      return;
    }

    if (!itemId || !title) {
      res.status(400).json({ error: 'Identifiant et titre requis pour Mweputite « VVIP Promax ».' });
      return;
    }

    const sanction = evaluateComplianceAndSanction({
      source: `Mweputite « VVIP Promax » (${branch})`,
      actorIdentifier: creator,
      textParts: [title, summary, category],
    });
    if (sanction) {
      res.status(403).json({
        sanctioned: true,
        sanctionRecord: sanction,
        error: `Sanction automatique (${sanction.id} · ${sanction.severity}) : ${sanction.reason}`,
      });
      return;
    }

    const result = registerVvipPromaxSlotNonEvicting({
      itemId,
      title,
      creator,
      branch,
      category,
      summary,
      priceUsd: Number.isFinite(priceUsd) ? priceUsd : 0,
      priceLabel,
      coverImageUrl: typeof coverImageUrl === 'string' ? coverImageUrl : undefined,
      externalUrl: typeof externalUrl === 'string' ? externalUrl : undefined,
    });

    res.status(result.alreadyActive ? 200 : 201).json({
      ok: true,
      nonEvicted: true,
      ...result,
    });
  });

  app.post('/api/vvip-promax/renew', async (req, res) => {
    const adminActor = await authenticateAdminRequest(req);
    const member = adminActor ? null : authenticateMemberRequest(req);
    if (!adminActor && (!member || member.status !== 'Actif')) {
      res.status(403).json({ error: 'Connectez-vous en tant que membre validé ou Administrateur pour renouveler une promotion.' });
      return;
    }

    const body = (req.body ?? {}) as { slotId?: unknown; itemId?: unknown };
    const slotId = typeof body.slotId === 'string' ? body.slotId.trim() : '';
    const itemId = typeof body.itemId === 'string' ? body.itemId.trim() : '';

    if (!slotId && !itemId) {
      res.status(400).json({ error: 'Identifiant du créneau ou de l’œuvre requis pour renouveler.' });
      return;
    }

    const slots = readVvipPromaxSlots();
    const idx = slots.findIndex(
      (s) => (slotId && s.id === slotId) || (itemId && s.itemId === itemId)
    );
    if (idx === -1) {
      res.status(404).json({ error: 'Œuvre introuvable dans le panneau Mweputite « VVIP Promax ».' });
      return;
    }

    const current = slots[idx];
    const baseTime = Math.max(Date.now(), new Date(current.expiresAt).getTime());
    const renewed: ServerVvipPromaxSlot = {
      ...current,
      expiresAt: new Date(baseTime + VVIP_PROMO_DURATION_MS).toISOString(),
      renewalCount: (current.renewalCount || 0) + 1,
      lastRenewedAt: new Date().toISOString(),
      lockedNonEvict: true,
    };
    slots[idx] = renewed;
    writeVvipPromaxSlots(slots);

    res.json({
      ok: true,
      slot: renewed,
      state: getVvipPromaxState(),
    });
  });

  app.post('/api/vvip-promax/moderate', async (req, res) => {
    const actor = await authenticateAdminRequest(req);
    if (!actor) {
      rejectAndLogUnauthorized(req, res, 'Mweputite VVIP Promax', 'Modération non autorisée sur Mweputite', 401);
      return;
    }
    const body = (req.body ?? {}) as { slotId?: unknown; action?: unknown };
    const slotId = typeof body.slotId === 'string' ? body.slotId.trim() : '';
    if (!slotId || body.action !== 'remove') {
      res.status(400).json({ error: 'Paramètres de modération invalides.' });
      return;
    }
    const slots = readVvipPromaxSlots();
    const filtered = slots.filter((s) => s.id !== slotId);
    writeVvipPromaxSlots(filtered);
    appendSecureAudit({
      actor,
      ip: req.ip || 'local',
      module: 'Mweputite VVIP Promax',
      action: 'Retrait d’un créneau Mweputite',
      details: `Créneau ${slotId} retiré.`,
    });
    res.json({ ok: true, moderatedBy: actor, state: getVvipPromaxState() });
  });

  // Modération complète côté Administrateur (Approuver, Refuser avec motif, Demander modification, Retirer même ancienne)
  app.post('/api/admin/moderation/decision', async (req, res) => {
    const actor = await authenticateAdminRequest(req);
    if (!actor) {
      rejectAndLogUnauthorized(
        req,
        res,
        'Modération Publications',
        'Tentative non autorisée d’approbation/retrait d’une publication',
        403
      );
      return;
    }

    const body = (req.body ?? {}) as {
      targetType?: unknown;
      id?: unknown;
      decision?: unknown;
      reason?: unknown;
      fallbackSnapshot?: Record<string, unknown>;
    };
    if (hasPrototypePollutionKeys(body)) {
      res.status(400).json({ error: 'Données invalides.' });
      return;
    }
    const targetType = body.targetType === 'shop' || body.targetType === 'job' ? body.targetType : 'item';
    const id = typeof body.id === 'string' ? body.id.trim() : '';
    const decision = typeof body.decision === 'string' ? body.decision.trim() : '';
    const reason = typeof body.reason === 'string' ? body.reason.trim().slice(0, 260) : '';

    if (!id || !['approve', 'reject', 'request_changes', 'withdraw'].includes(decision)) {
      res.status(400).json({ error: 'Paramètres de décision de modération invalides.' });
      return;
    }
    if ((decision === 'reject' || decision === 'request_changes') && reason.length < 3) {
      res.status(400).json({ error: 'Veuillez indiquer un motif clair pour le refus ou la demande de modification.' });
      return;
    }

    const catalog = readServerCatalog();
    const nowIso = new Date().toISOString();
    let vvipState: ReturnType<typeof getVvipPromaxState> | undefined;
    let ownerAccountId: string | undefined;
    let targetTitle = id;
    let prevStatus = '';
    let nextStatus = '';

    if (targetType === 'item') {
      let idx = catalog.items.findIndex((i) => i.id === id);
      if (idx === -1 && body.fallbackSnapshot && typeof body.fallbackSnapshot === 'object') {
        const snap = body.fallbackSnapshot;
        if (!hasPrototypePollutionKeys(snap)) {
          const title = typeof snap.title === 'string' ? snap.title.trim().slice(0, 200) : id;
          const summary = typeof snap.summary === 'string' ? snap.summary.trim().slice(0, 320) : '';
          if (!hasHostileInjectionPayload([id, title, summary])) {
            catalog.items.push({
              ...snap,
              id,
              title,
              creator: typeof snap.creator === 'string' ? snap.creator.trim().slice(0, 120) : 'Partenaire Himara',
              branch: typeof snap.branch === 'string' ? snap.branch.trim().slice(0, 60) : 'kiosque',
              summary,
              coverImageUrl: sanitizeImageOrAssetUrl(snap.coverImageUrl, ''),
            });
            idx = catalog.items.length - 1;
          }
        }
      }
      if (idx === -1) {
        res.status(404).json({ error: 'Publication introuvable.' });
        return;
      }
      const current = catalog.items[idx];
      prevStatus = String(current.status || 'Publié');
      nextStatus =
        decision === 'approve'
          ? 'Publié'
          : decision === 'reject'
            ? 'Refusé'
            : decision === 'request_changes'
              ? 'Modification demandée'
              : 'Retiré';
      ownerAccountId = typeof current.ownerAccountId === 'string' ? current.ownerAccountId : undefined;
      targetTitle = String(current.title || id);

      const prevHistory = Array.isArray(current.statusHistory) ? current.statusHistory : [];
      const historyEntry = {
        id: `HIS-${Date.now().toString().slice(-6)}`,
        fromStatus: prevStatus,
        toStatus: nextStatus,
        actor,
        reason: reason || `Décision ${nextStatus}`,
        timestamp: nowIso,
      };
      catalog.items[idx] = {
        ...current,
        status: nextStatus,
        moderationReason: reason || undefined,
        statusHistory: [historyEntry, ...prevHistory].slice(0, 30),
      };
      writeServerCatalog(catalog);

      if (decision === 'approve') {
        const reg = registerVvipPromaxSlotNonEvicting({
          itemId: id,
          title: targetTitle,
          creator: String(current.creator || 'Partenaire Himara'),
          branch: String(current.branch || 'kiosque'),
          category: String(current.category || 'Nouvelle publication'),
          summary: String(current.summary || ''),
          priceUsd: Number(current.priceUsd),
          priceLabel: typeof current.priceLabel === 'string' ? current.priceLabel : undefined,
          coverImageUrl: typeof current.coverImageUrl === 'string' ? current.coverImageUrl : undefined,
        });
        vvipState = reg.state;
      } else {
        const slots = readVvipPromaxSlots().filter((s) => s.itemId !== id);
        writeVvipPromaxSlots(slots);
        vvipState = getVvipPromaxState();
      }
    } else if (targetType === 'shop') {
      let idx = catalog.sellerShops.findIndex((s) => s.id === id);
      if (idx === -1 && body.fallbackSnapshot && typeof body.fallbackSnapshot === 'object') {
        const snap = body.fallbackSnapshot;
        catalog.sellerShops.push({ ...snap, id });
        idx = catalog.sellerShops.length - 1;
      }
      if (idx === -1) {
        res.status(404).json({ error: 'Boutique introuvable.' });
        return;
      }
      const current = catalog.sellerShops[idx];
      prevStatus = String(current.status || 'Ouverte');
      nextStatus =
        decision === 'approve'
          ? 'Ouverte'
          : decision === 'reject'
            ? 'Refusée'
            : decision === 'request_changes'
              ? 'Modification demandée'
              : 'Retirée';
      ownerAccountId = typeof current.ownerAccountId === 'string' ? current.ownerAccountId : undefined;
      targetTitle = String(current.shopName || id);
      const prevHistory = Array.isArray(current.statusHistory) ? current.statusHistory : [];
      catalog.sellerShops[idx] = {
        ...current,
        status: nextStatus,
        moderationReason: reason || undefined,
        statusHistory: [
          {
            id: `HIS-${Date.now().toString().slice(-6)}`,
            fromStatus: prevStatus,
            toStatus: nextStatus,
            actor,
            reason: reason || `Décision ${nextStatus}`,
            timestamp: nowIso,
          },
          ...prevHistory,
        ].slice(0, 30),
      };
      writeServerCatalog(catalog);

      const slug = String(current.slug || id);
      if (decision === 'approve') {
        const reg = registerVvipPromaxSlotNonEvicting({
          itemId: `shop:${slug}`,
          title: targetTitle,
          creator: String(current.ownerName || 'Partenaire Himara'),
          branch: 'boutique',
          category: String(current.specialty || 'Boutique officielle'),
          summary: String(current.tagline || 'Boutique officielle Himara'),
          priceUsd: 0,
          priceLabel: 'Boutique en ligne',
          coverImageUrl:
            (typeof current.bannerUrl === 'string' && current.bannerUrl) ||
            (typeof current.logoUrl === 'string' && current.logoUrl) ||
            undefined,
        });
        vvipState = reg.state;
      } else {
        writeVvipPromaxSlots(readVvipPromaxSlots().filter((s) => s.itemId !== `shop:${slug}`));
        vvipState = getVvipPromaxState();
      }
    } else {
      let idx = catalog.jobOffers.findIndex((j) => j.id === id);
      if (idx === -1 && body.fallbackSnapshot && typeof body.fallbackSnapshot === 'object') {
        const snap = body.fallbackSnapshot;
        catalog.jobOffers.push({ ...snap, id });
        idx = catalog.jobOffers.length - 1;
      }
      if (idx === -1) {
        res.status(404).json({ error: 'Offre d’emploi introuvable.' });
        return;
      }
      const current = catalog.jobOffers[idx];
      prevStatus = String(current.status || 'Publiée');
      nextStatus =
        decision === 'approve'
          ? 'Publiée'
          : decision === 'reject'
            ? 'Refusée'
            : decision === 'request_changes'
              ? 'Modification demandée'
              : 'Retirée';
      ownerAccountId = typeof current.ownerAccountId === 'string' ? current.ownerAccountId : undefined;
      targetTitle = String(current.title || id);
      const prevHistory = Array.isArray(current.statusHistory) ? current.statusHistory : [];
      catalog.jobOffers[idx] = {
        ...current,
        status: nextStatus,
        moderationReason: reason || undefined,
        statusHistory: [
          {
            id: `HIS-${Date.now().toString().slice(-6)}`,
            fromStatus: prevStatus,
            toStatus: nextStatus,
            actor,
            reason: reason || `Décision ${nextStatus}`,
            timestamp: nowIso,
          },
          ...prevHistory,
        ].slice(0, 30),
      };
      writeServerCatalog(catalog);

      if (decision === 'approve') {
        const reg = registerVvipPromaxSlotNonEvicting({
          itemId: `job:${id}`,
          title: targetTitle,
          creator: String(current.companyName || 'Recruteur Himara Emplois'),
          branch: 'emplois',
          category: 'Himara Emplois',
          summary: String(current.summary || ''),
          priceUsd: 0,
          priceLabel: 'Offre d’emploi',
          coverImageUrl: typeof current.externalPosterUrl === 'string' ? current.externalPosterUrl : undefined,
        });
        vvipState = reg.state;
      } else {
        writeVvipPromaxSlots(readVvipPromaxSlots().filter((s) => s.itemId !== `job:${id}`));
        vvipState = getVvipPromaxState();
      }
    }

    pushMemberNotification(ownerAccountId, {
      type: 'publication',
      title: `Publication « ${targetTitle} » : ${nextStatus}`,
      message:
        decision === 'approve'
          ? `Votre publication « ${targetTitle} » a été approuvée par l’Administrateur et publiée en direct + ajoutée dans Mweputite « VVIP Promax ».`
          : `Statut mis à jour pour « ${targetTitle} » : ${nextStatus}.${reason ? ` Motif : ${reason}` : ''}`,
    });

    appendSecureAudit({
      actor,
      ip: req.ip || 'local',
      module: 'Modération Publications',
      action: `${targetType} ${id} : ${prevStatus} -> ${nextStatus}`,
      details: reason || `Décision Administrateur (${decision})`,
      beforeValue: { status: prevStatus },
      afterValue: { status: nextStatus, reason },
    });

    res.json({ ok: true, targetType, id, status: nextStatus, vvipPromax: vvipState });
  });

  // Promotion publique globale par l'Administrateur (en commençant par NDOTO)
  app.post('/api/admin/moderation/publish-all', async (req, res) => {
    const actor = await authenticateAdminRequest(req);
    if (!actor) {
      rejectAndLogUnauthorized(
        req,
        res,
        'Modération Publications',
        'Tentative non autorisée de publication publique globale',
        403
      );
      return;
    }

    const body = (req.body ?? {}) as {
      includeRejected?: unknown;
      clientItems?: unknown;
      clientShops?: unknown;
      clientJobs?: unknown;
    };
    if (hasPrototypePollutionKeys(body)) {
      res.status(400).json({ error: 'Données invalides.' });
      return;
    }

    const includeRejected = Boolean(body.includeRejected);
    const catalog = readServerCatalog();
    const nowIso = new Date().toISOString();

    const mergeSeedOrClient = (
      existing: Record<string, unknown>[],
      incomingRaw: unknown,
      maxLimit: number
    ) => {
      if (!Array.isArray(incomingRaw)) return existing;
      const seen = new Set(existing.map((e) => String(e.id || '')));
      const merged = [...existing];
      for (const rawEntry of incomingRaw.slice(0, maxLimit)) {
        if (!rawEntry || typeof rawEntry !== 'object' || Array.isArray(rawEntry)) continue;
        const entry = rawEntry as Record<string, unknown>;
        const id = typeof entry.id === 'string' ? entry.id.trim().slice(0, 120) : '';
        if (!id || seen.has(id)) continue;
        if (
          hasHostileInjectionPayload([
            id,
            entry.title,
            entry.shopName,
            entry.summary,
            entry.tagline,
            entry.description,
          ])
        ) {
          continue;
        }
        seen.add(id);
        merged.push({
          ...entry,
          id,
          coverImageUrl: entry.coverImageUrl
            ? sanitizeImageOrAssetUrl(entry.coverImageUrl, '')
            : entry.coverImageUrl,
          bannerUrl: entry.bannerUrl
            ? sanitizeImageOrAssetUrl(entry.bannerUrl, '')
            : entry.bannerUrl,
          logoUrl: entry.logoUrl ? sanitizeImageOrAssetUrl(entry.logoUrl, '') : entry.logoUrl,
        });
      }
      return merged;
    };

    catalog.items = mergeSeedOrClient(catalog.items, body.clientItems, 160);
    catalog.sellerShops = mergeSeedOrClient(catalog.sellerShops, body.clientShops, 80);
    catalog.jobOffers = mergeSeedOrClient(catalog.jobOffers, body.clientJobs, 80);

    // Garantir NDOTO présent en tête du catalogue serveur
    const hasNdoto = catalog.items.some(
      (it) => it.id === 'book-ndoto' || String(it.title || '').trim().toLowerCase() === 'ndoto'
    );
    if (!hasNdoto) {
      catalog.items.unshift({
        ...buildCanonicalNdotoCatalogEntry(),
        publishedAt: nowIso,
      });
    }

    let promotedCount = 0;

    catalog.items = catalog.items.map((current) => {
      const prevStatus = String(current.status || 'En attente');
      if (prevStatus === 'Refusé' && !includeRejected) return current;
      const changed = prevStatus !== 'Publié';
      if (changed) promotedCount += 1;
      const prevHistory = Array.isArray(current.statusHistory) ? current.statusHistory : [];
      const updated = changed
        ? {
            ...current,
            status: 'Publié',
            moderationReason: undefined,
            statusHistory: [
              {
                id: `HIS-${Date.now().toString().slice(-6)}`,
                fromStatus: prevStatus,
                toStatus: 'Publié',
                actor,
                reason: 'Publication publique globale (démarrant par NDOTO)',
                timestamp: nowIso,
              },
              ...prevHistory,
            ].slice(0, 30),
          }
        : { ...current, status: 'Publié' };

      if (changed && typeof current.ownerAccountId === 'string') {
        pushMemberNotification(current.ownerAccountId, {
          type: 'publication',
          title: `Publication « ${String(current.title || current.id)} » : Publiée`,
          message: `Votre publication « ${String(current.title || current.id)} » est désormais publique sur Himara Boutique et dans Mweputite « VVIP Promax ».`,
        });
      }

      registerVvipPromaxSlotNonEvicting({
        itemId: String(current.id),
        title: String(current.title || current.id),
        creator: String(current.creator || 'Partenaire Himara'),
        branch: String(current.branch || 'kiosque'),
        category: String(current.category || 'Publication Himara'),
        summary: String(current.summary || ''),
        priceUsd: Number(current.priceUsd),
        priceLabel: typeof current.priceLabel === 'string' ? current.priceLabel : undefined,
        coverImageUrl: typeof current.coverImageUrl === 'string' ? current.coverImageUrl : undefined,
      });

      return updated;
    });

    // Toujours placer NDOTO en position #1 du catalogue serveur
    const ndotoEntries = catalog.items.filter(
      (it) => it.id === 'book-ndoto' || String(it.title || '').trim().toLowerCase() === 'ndoto'
    );
    const otherItems = catalog.items.filter(
      (it) => it.id !== 'book-ndoto' && String(it.title || '').trim().toLowerCase() !== 'ndoto'
    );
    catalog.items = [...ndotoEntries, ...otherItems];

    catalog.sellerShops = catalog.sellerShops.map((current) => {
      const prevStatus = String(current.status || 'En attente');
      if (prevStatus === 'Refusée' && !includeRejected) return current;
      const changed = prevStatus !== 'Ouverte' && prevStatus !== 'Publiée';
      if (changed) promotedCount += 1;
      const prevHistory = Array.isArray(current.statusHistory) ? current.statusHistory : [];
      const updated = changed
        ? {
            ...current,
            status: 'Ouverte',
            moderationReason: undefined,
            statusHistory: [
              {
                id: `HIS-${Date.now().toString().slice(-6)}`,
                fromStatus: prevStatus,
                toStatus: 'Ouverte',
                actor,
                reason: 'Publication publique globale',
                timestamp: nowIso,
              },
              ...prevHistory,
            ].slice(0, 30),
          }
        : current;

      if (changed && typeof current.ownerAccountId === 'string') {
        pushMemberNotification(current.ownerAccountId, {
          type: 'publication',
          title: `Boutique « ${String(current.shopName || current.id)} » : Ouverte`,
          message: `Votre boutique « ${String(current.shopName || current.id)} » est désormais publique sur Himara Boutique.`,
        });
      }

      const slug = String(current.slug || current.id);
      registerVvipPromaxSlotNonEvicting({
        itemId: `shop:${slug}`,
        title: String(current.shopName || slug),
        creator: String(current.ownerName || 'Partenaire Himara'),
        branch: 'boutique',
        category: String(current.specialty || 'Boutique officielle'),
        summary: String(current.tagline || 'Boutique officielle Himara'),
        priceUsd: 0,
        priceLabel: 'Boutique en ligne',
        coverImageUrl:
          (typeof current.bannerUrl === 'string' && current.bannerUrl) ||
          (typeof current.logoUrl === 'string' && current.logoUrl) ||
          undefined,
      });

      return updated;
    });

    catalog.jobOffers = catalog.jobOffers.map((current) => {
      const prevStatus = String(current.status || 'En attente');
      if (prevStatus === 'Refusée' && !includeRejected) return current;
      const changed = prevStatus !== 'Publiée' && prevStatus !== 'Publié';
      if (changed) promotedCount += 1;
      const prevHistory = Array.isArray(current.statusHistory) ? current.statusHistory : [];
      const updated = changed
        ? {
            ...current,
            status: 'Publiée',
            moderationReason: undefined,
            statusHistory: [
              {
                id: `HIS-${Date.now().toString().slice(-6)}`,
                fromStatus: prevStatus,
                toStatus: 'Publiée',
                actor,
                reason: 'Publication publique globale',
                timestamp: nowIso,
              },
              ...prevHistory,
            ].slice(0, 30),
          }
        : current;

      if (changed && typeof current.ownerAccountId === 'string') {
        pushMemberNotification(current.ownerAccountId, {
          type: 'publication',
          title: `Offre « ${String(current.title || current.id)} » : Publiée`,
          message: `Votre offre d’emploi « ${String(current.title || current.id)} » est désormais publique sur Himara Emplois.`,
        });
      }

      registerVvipPromaxSlotNonEvicting({
        itemId: `job:${String(current.id)}`,
        title: String(current.title || current.id),
        creator: String(current.companyName || 'Recruteur Himara Emplois'),
        branch: 'emplois',
        category: 'Himara Emplois',
        summary: String(current.summary || ''),
        priceUsd: 0,
        priceLabel: 'Offre d’emploi',
        coverImageUrl:
          typeof current.externalPosterUrl === 'string' ? current.externalPosterUrl : undefined,
      });

      return updated;
    });

    writeServerCatalog(catalog);

    // S'assurer que promax-book-ndoto reste en tête des créneaux persistés
    const currentSlots = readVvipPromaxSlots();
    const reorderedSlots = [
      ...currentSlots.filter((s) => isNdotoSlot(s)),
      ...currentSlots.filter((s) => !isNdotoSlot(s)),
    ];
    writeVvipPromaxSlots(reorderedSlots);

    appendSecureAudit({
      actor,
      ip: req.ip || 'local',
      module: 'Modération Publications',
      action: 'Publication publique globale (démarrant par NDOTO)',
      details: `${promotedCount} publication(s) rendue(s) publique(s) et synchronisée(s) sur Mweputite « VVIP Promax ».`,
    });

    res.json({
      ok: true,
      promotedCount,
      catalog,
      vvipPromax: getVvipPromaxState(),
    });
  });

  app.post('/api/catalog/item', async (req, res) => {
    const adminActor = await authenticateAdminRequest(req);
    const member = adminActor ? null : authenticateMemberRequest(req);

    if (!adminActor) {
      if (!member) {
        rejectAndLogUnauthorized(
          req,
          res,
          'Publication Catalogue',
          'Tentative de publication par un visiteur non connecté',
          403
        );
        return;
      }
      if (member.status !== 'Actif') {
        appendSecureAudit({
          actor: member.email,
          ip: req.ip || 'local',
          module: 'Publication Catalogue',
          action: `Publication bloquée (compte ${member.status})`,
          details: `Le compte ${member.email} a le statut ${member.status}.`,
        });
        res.status(403).json({
          error:
            member.status === 'En attente'
              ? 'Votre compte est encore « En attente » de validation par l’Administrateur.'
              : `Votre compte est « ${member.status} » et ne peut plus publier.`,
        });
        return;
      }
    }

    const raw = (req.body ?? {}) as Record<string, unknown>;
    const id = typeof raw.id === 'string' ? raw.id.trim().slice(0, 120) : '';
    const title = typeof raw.title === 'string' ? raw.title.trim().slice(0, 200) : '';
    const branch = typeof raw.branch === 'string' ? raw.branch.trim().slice(0, 60) : '';
    const hostile = hasHostileInjectionPayload([
      id,
      title,
      raw.summary,
      raw.description,
      raw.coverImageUrl,
      raw.externalUrl,
      raw.creator,
    ]);
    if (hostile) {
      const sanction = evaluateComplianceAndSanction({
        source: `Publication Catalogue (${branch || 'Général'})`,
        actorIdentifier: adminActor || member?.email || 'Partenaire',
        textParts: [hostile],
      });
      res.status(403).json({
        sanctioned: true,
        sanctionRecord: sanction,
        error: 'Tentative d’injection ou contenu dangereux bloqué par la protection absolue Himara.',
      });
      return;
    }
    if (!id || !title || !branch) {
      res.status(400).json({ error: 'Article invalide (id, titre et branche requis).' });
      return;
    }

    const sanction = evaluateComplianceAndSanction({
      source: `Publication Catalogue (${branch})`,
      actorIdentifier: adminActor || member?.email || 'Partenaire',
      textParts: [
        title,
        typeof raw.summary === 'string' ? raw.summary : '',
        typeof raw.description === 'string' ? raw.description : '',
        typeof raw.formatOrType === 'string' ? raw.formatOrType : '',
      ],
    });
    if (sanction) {
      res.status(403).json({
        sanctioned: true,
        sanctionRecord: sanction,
        error: `Sanction automatique (${sanction.id} · ${sanction.severity}) : ${sanction.reason}`,
      });
      return;
    }

    // Règle 2.1 & 2.2 : Admin -> 'Publié' (ou 'Brouillon' si demandé), Membre validé -> FORCÉ 'En attente' (ou 'Brouillon')
    const requestedDraft = raw.status === 'Brouillon';
    const enforcedStatus = adminActor
      ? requestedDraft
        ? 'Brouillon'
        : 'Publié'
      : requestedDraft
        ? 'Brouillon'
        : 'En attente';

    const actorLabel = adminActor || `${member!.name} (${member!.email})`;
    const nowIso = new Date().toISOString();
    const historyEntry = {
      id: `HIS-${Date.now().toString().slice(-6)}`,
      fromStatus: 'Création',
      toStatus: enforcedStatus,
      actor: actorLabel,
      reason: adminActor
        ? 'Publication directe Administrateur'
        : enforcedStatus === 'Brouillon'
          ? 'Enregistré en brouillon par le membre'
          : 'Soumis en attente de validation Administrateur',
      timestamp: nowIso,
    };

    const sanitizedItem: Record<string, unknown> = {
      ...raw,
      id,
      title,
      branch,
      status: enforcedStatus,
      ownerAccountId: member?.id || (typeof raw.ownerAccountId === 'string' ? raw.ownerAccountId : undefined),
      ownerEmail: member?.email || (typeof raw.ownerEmail === 'string' ? raw.ownerEmail : undefined),
      statusHistory: [historyEntry],
      coverImageUrl: sanitizeImageOrAssetUrl(raw.coverImageUrl, ''),
    };
    const catalog = readServerCatalog();
    catalog.deletedItemIds = (catalog.deletedItemIds ?? []).filter((d) => d !== id);
    catalog.items = [sanitizedItem, ...catalog.items.filter((i) => i.id !== id)];
    writeServerCatalog(catalog);

    let extractedExternalUrl = '';
    if (raw.technicalSpecs && typeof raw.technicalSpecs === 'object' && !Array.isArray(raw.technicalSpecs)) {
      for (const [k, v] of Object.entries(raw.technicalSpecs as Record<string, unknown>)) {
        if (/url|lien|pwa|store|play|web|billet|stream|mirror|download|site/i.test(k) && typeof v === 'string') {
          const safe = sanitizeOptionalExternalUrl(v);
          if (safe) {
            extractedExternalUrl = safe;
            break;
          }
        }
      }
    }

    let vvipPromaxState: ReturnType<typeof getVvipPromaxState> | undefined;
    if (enforcedStatus === 'Publié') {
      const reg = registerVvipPromaxSlotNonEvicting({
        itemId: id,
        title,
        creator: typeof raw.creator === 'string' ? raw.creator : 'Partenaire Himara',
        branch,
        category: typeof raw.category === 'string' ? raw.category : 'Nouvelle publication',
        summary: typeof raw.summary === 'string' ? raw.summary : '',
        priceUsd: Number(raw.priceUsd),
        priceLabel: typeof raw.priceLabel === 'string' ? raw.priceLabel : undefined,
        coverImageUrl: typeof sanitizedItem.coverImageUrl === 'string' ? sanitizedItem.coverImageUrl : undefined,
        externalUrl: extractedExternalUrl || undefined,
      });
      vvipPromaxState = reg.state;
    } else if (member) {
      pushMemberNotification(member.id, {
        type: 'publication',
        title: `Publication « ${title} » : ${enforcedStatus}`,
        message:
          enforcedStatus === 'En attente'
            ? 'Votre publication a bien été envoyée avec le statut « En attente ». Elle sera visible publiquement dès validation par l’Administrateur.'
            : 'Votre brouillon a été enregistré dans votre espace personnel.',
      });
      void dispatchAdminAlertAndComms({
        channel: 'all',
        severity: 'info',
        subject: `Publication en attente d’approbation : ${title}`,
        message: `${member.name} (${member.email}) a soumis « ${title} » (${branch}). Approuvez ou refusez depuis l’espace Administrateur.`,
        actor: member.email,
        ip: req.ip || 'local',
      });
    }

    appendSecureAudit({
      actor: actorLabel,
      ip: req.ip || 'local',
      module: 'Publication Catalogue',
      action: `Article ${id} -> ${enforcedStatus}`,
      details: `${title} (${branch})`,
      afterValue: { status: enforcedStatus },
    });

    res.status(201).json({ ok: true, id, status: enforcedStatus, vvipPromax: vvipPromaxState });
  });

  app.post('/api/catalog/shop', async (req, res) => {
    const adminActor = await authenticateAdminRequest(req);
    const member = adminActor ? null : authenticateMemberRequest(req);
    if (!adminActor && (!member || member.status !== 'Actif')) {
      rejectAndLogUnauthorized(req, res, 'Boutique Vendeur', 'Tentative non autorisée de création de boutique', 403);
      return;
    }

    const raw = (req.body ?? {}) as Record<string, unknown>;
    const id = typeof raw.id === 'string' ? raw.id.trim().slice(0, 120) : '';
    const shopName = typeof raw.shopName === 'string' ? raw.shopName.trim().slice(0, 160) : '';
    const slug = typeof raw.slug === 'string' ? raw.slug.trim().slice(0, 120) : '';
    if (!id || !shopName || !slug) {
      res.status(400).json({ error: 'Boutique invalide (id, nom et slug requis).' });
      return;
    }
    const hostile = hasHostileInjectionPayload([
      shopName,
      slug,
      raw.tagline,
      raw.specialty,
      raw.ownerName,
      raw.logoUrl,
      raw.bannerUrl,
    ]);
    if (hostile) {
      const sanction = evaluateComplianceAndSanction({
        source: 'Création Boutique Vendeur',
        actorIdentifier:
          (typeof raw.email === 'string' && raw.email) ||
          (typeof raw.ownerName === 'string' && raw.ownerName) ||
          shopName,
        textParts: [hostile],
      });
      res.status(403).json({
        sanctioned: true,
        sanctionRecord: sanction,
        error: 'Contenu ou lien dangereux bloqué par la protection absolue Himara.',
      });
      return;
    }
    const sanction = evaluateComplianceAndSanction({
      source: 'Création Boutique Vendeur',
      actorIdentifier:
        (typeof raw.email === 'string' && raw.email) ||
        (typeof raw.ownerName === 'string' && raw.ownerName) ||
        shopName,
      textParts: [
        shopName,
        typeof raw.tagline === 'string' ? raw.tagline : '',
        typeof raw.specialty === 'string' ? raw.specialty : '',
      ],
    });
    if (sanction) {
      res.status(403).json({
        sanctioned: true,
        sanctionRecord: sanction,
        error: `Sanction automatique (${sanction.id} · ${sanction.severity}) : ${sanction.reason}`,
      });
      return;
    }

    const enforcedStatus = adminActor ? 'Ouverte' : 'En attente';
    const actorLabel = adminActor || `${member!.name} (${member!.email})`;
    const sanitizedShop: Record<string, unknown> = {
      ...raw,
      id,
      shopName,
      slug,
      status: enforcedStatus,
      ownerAccountId: member?.id,
      statusHistory: [
        {
          id: `HIS-${Date.now().toString().slice(-6)}`,
          fromStatus: 'Création',
          toStatus: enforcedStatus,
          actor: actorLabel,
          reason: adminActor ? 'Création directe Administrateur' : 'Soumise en attente de validation Administrateur',
          timestamp: new Date().toISOString(),
        },
      ],
      logoUrl: sanitizeImageOrAssetUrl(raw.logoUrl, ''),
      bannerUrl: sanitizeImageOrAssetUrl(raw.bannerUrl, ''),
    };
    const catalog = readServerCatalog();
    catalog.sellerShops = [sanitizedShop, ...catalog.sellerShops.filter((s) => s.id !== id)];
    writeServerCatalog(catalog);

    let vvipPromaxState: ReturnType<typeof getVvipPromaxState> | undefined;
    if (enforcedStatus === 'Ouverte') {
      const shopPromax = registerVvipPromaxSlotNonEvicting({
        itemId: `shop:${slug}`,
        title: shopName,
        creator: typeof raw.ownerName === 'string' ? raw.ownerName : 'Partenaire Himara',
        branch: 'boutique',
        category: typeof raw.specialty === 'string' ? raw.specialty : 'Boutique officielle',
        summary:
          typeof raw.tagline === 'string' && raw.tagline.trim()
            ? raw.tagline
            : `Nouvelle boutique officielle ouverte sur Himara Boutique (#boutique/${slug}).`,
        priceUsd: 0,
        priceLabel: 'Boutique en ligne',
        coverImageUrl:
          (typeof sanitizedShop.bannerUrl === 'string' && sanitizedShop.bannerUrl) ||
          (typeof sanitizedShop.logoUrl === 'string' && sanitizedShop.logoUrl) ||
          undefined,
      });
      vvipPromaxState = shopPromax.state;
    } else if (member) {
      pushMemberNotification(member.id, {
        type: 'publication',
        title: `Boutique « ${shopName} » : En attente`,
        message: 'Votre demande de boutique a été soumise avec le statut « En attente » de validation par l’Administrateur.',
      });
    }

    res.status(201).json({ ok: true, id, status: enforcedStatus, vvipPromax: vvipPromaxState });
  });

  app.post('/api/catalog/job', async (req, res) => {
    const adminActor = await authenticateAdminRequest(req);
    const member = adminActor ? null : authenticateMemberRequest(req);
    if (!adminActor && (!member || member.status !== 'Actif')) {
      rejectAndLogUnauthorized(req, res, 'Himara Emplois', 'Tentative non autorisée de publication d’offre d’emploi', 403);
      return;
    }

    const raw = (req.body ?? {}) as Record<string, unknown>;
    const id = typeof raw.id === 'string' ? raw.id.trim().slice(0, 120) : '';
    const title = typeof raw.title === 'string' ? raw.title.trim().slice(0, 200) : '';
    if (!id || !title) {
      res.status(400).json({ error: 'Offre invalide (id et titre requis).' });
      return;
    }
    const hostile = hasHostileInjectionPayload([
      title,
      raw.summary,
      raw.description,
      raw.requirements,
      raw.companyName,
      raw.sourceWebsiteUrl,
      raw.externalPosterUrl,
      raw.companyLogoUrl,
    ]);
    if (hostile) {
      const sanction = evaluateComplianceAndSanction({
        source: 'Publication Offre Himara Emplois',
        actorIdentifier:
          (typeof raw.companyEmail === 'string' && raw.companyEmail) ||
          (typeof raw.companyName === 'string' && raw.companyName) ||
          title,
        textParts: [hostile],
      });
      res.status(403).json({
        sanctioned: true,
        sanctionRecord: sanction,
        error: 'Contenu ou lien dangereux bloqué par la protection absolue Himara.',
      });
      return;
    }
    const sanction = evaluateComplianceAndSanction({
      source: 'Publication Offre Himara Emplois',
      actorIdentifier:
        (typeof raw.companyEmail === 'string' && raw.companyEmail) ||
        (typeof raw.companyName === 'string' && raw.companyName) ||
        title,
      textParts: [
        title,
        typeof raw.summary === 'string' ? raw.summary : '',
        typeof raw.description === 'string' ? raw.description : '',
        typeof raw.requirements === 'string' ? raw.requirements : '',
      ],
    });
    if (sanction) {
      res.status(403).json({
        sanctioned: true,
        sanctionRecord: sanction,
        error: `Sanction automatique (${sanction.id} · ${sanction.severity}) : ${sanction.reason}`,
      });
      return;
    }

    const enforcedStatus = adminActor ? 'Publiée' : 'En attente';
    const actorLabel = adminActor || `${member!.name} (${member!.email})`;
    const sanitizedJob: Record<string, unknown> = {
      ...raw,
      id,
      title,
      status: enforcedStatus,
      ownerAccountId: member?.id,
      statusHistory: [
        {
          id: `HIS-${Date.now().toString().slice(-6)}`,
          fromStatus: 'Création',
          toStatus: enforcedStatus,
          actor: actorLabel,
          reason: adminActor ? 'Publication directe Administrateur' : 'Soumise en attente de validation Administrateur',
          timestamp: new Date().toISOString(),
        },
      ],
      sourceWebsiteUrl: sanitizeOptionalExternalUrl(raw.sourceWebsiteUrl),
      externalPosterUrl: sanitizeImageOrAssetUrl(raw.externalPosterUrl, ''),
      companyLogoUrl: sanitizeImageOrAssetUrl(raw.companyLogoUrl, ''),
    };
    const catalog = readServerCatalog();
    catalog.jobOffers = [sanitizedJob, ...catalog.jobOffers.filter((j) => j.id !== id)];
    writeServerCatalog(catalog);

    let vvipPromaxState: ReturnType<typeof getVvipPromaxState> | undefined;
    if (enforcedStatus === 'Publiée') {
      const posterAssets = Array.isArray(raw.posterImages)
        ? (raw.posterImages as Array<Record<string, unknown>>)
            .map((p) => (typeof p?.dataUrl === 'string' ? p.dataUrl : typeof p?.externalUrl === 'string' ? p.externalUrl : ''))
            .filter((u) => u.trim().length > 0)
        : [];
      const jobCoverUrl =
        (posterAssets[0] && sanitizeImageOrAssetUrl(posterAssets[0], '')) ||
        (typeof sanitizedJob.externalPosterUrl === 'string' ? sanitizedJob.externalPosterUrl : '') ||
        (typeof sanitizedJob.companyLogoUrl === 'string' ? sanitizedJob.companyLogoUrl : '');

      const salaryMinStr = typeof raw.salaryMin === 'string' ? raw.salaryMin.trim() : '';
      const salaryMaxStr = typeof raw.salaryMax === 'string' ? raw.salaryMax.trim() : '';
      const salaryCurrStr = typeof raw.salaryCurrency === 'string' ? raw.salaryCurrency.trim() : 'USD ($)';
      const computedSalaryLabel = salaryMinStr
        ? `${salaryMinStr}${salaryMaxStr ? `–${salaryMaxStr}` : ''} ${salaryCurrStr}`
        : 'Offre d’emploi';

      const jobPromax = registerVvipPromaxSlotNonEvicting({
        itemId: `job:${id}`,
        title,
        creator:
          typeof raw.companyName === 'string' && raw.companyName.trim()
            ? raw.companyName
            : 'Recruteur Himara Emplois',
        branch: 'emplois',
        category:
          typeof raw.contractType === 'string' && raw.contractType.trim()
            ? `Emploi · ${raw.contractType}`
            : 'Himara Emplois',
        summary:
          (typeof raw.summary === 'string' && raw.summary.trim()) ||
          (typeof raw.description === 'string' && raw.description.trim().slice(0, 260)) ||
          'Nouvelle opportunité publiée sur Himara Emplois.',
        priceUsd: 0,
        priceLabel: computedSalaryLabel,
        coverImageUrl: jobCoverUrl || undefined,
        externalUrl:
          typeof sanitizedJob.sourceWebsiteUrl === 'string' && sanitizedJob.sourceWebsiteUrl
            ? sanitizedJob.sourceWebsiteUrl
            : undefined,
      });
      vvipPromaxState = jobPromax.state;
    } else if (member) {
      pushMemberNotification(member.id, {
        type: 'publication',
        title: `Offre d’emploi « ${title} » : En attente`,
        message: 'Votre offre d’emploi a été enregistrée avec le statut « En attente » de validation par l’Administrateur.',
      });
    }

    res.status(201).json({ ok: true, id, status: enforcedStatus, vvipPromax: vvipPromaxState });
  });

  app.get('/api/kwiti/prompts', (_req, res) => {
    res.json({
      routes: MR_KWITI_ROUTES,
      tarifsDelaisSource: MR_KWITI_TARIFS_DELAIS_SOURCE,
    });
  });

  app.post('/api/kwiti/route', async (req, res) => {
    try {
      const body = (req.body ?? {}) as KwitiRequestBody;
      const mode =
        body.mode === 'messagerie' || body.mode === 'support' || body.mode === 'innovation'
          ? body.mode
          : 'auto';
      const data = await runKwitiRoute(mode, body);
      res.json(data);
    } catch (err) {
      const formatted = formatApiError(err);
      res.status(formatted.status).json({ error: formatted.message, code: formatted.code });
    }
  });

  app.post('/api/kwiti/messagerie', async (req, res) => {
    try {
      const data = await runKwitiRoute('messagerie', (req.body ?? {}) as KwitiRequestBody);
      res.json(data);
    } catch (err) {
      const formatted = formatApiError(err);
      res.status(formatted.status).json({ error: formatted.message, code: formatted.code });
    }
  });

  app.post('/api/kwiti/support', async (req, res) => {
    try {
      const data = await runKwitiRoute('support', (req.body ?? {}) as KwitiRequestBody);
      res.json(data);
    } catch (err) {
      const formatted = formatApiError(err);
      res.status(formatted.status).json({ error: formatted.message, code: formatted.code });
    }
  });

  app.post('/api/kwiti/innovation', async (req, res) => {
    try {
      const data = await runKwitiRoute('innovation', (req.body ?? {}) as KwitiRequestBody);
      res.json(data);
    } catch (err) {
      const formatted = formatApiError(err);
      res.status(formatted.status).json({ error: formatted.message, code: formatted.code });
    }
  });

  app.get('/api/ai/knowledge', (_req, res) => {
    res.json({
      model: KWITI_MODEL,
      fallbackModel: FALLBACK_MODEL,
      geminiConfigured: Boolean(
        process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== 'MY_GEMINI_API_KEY'
      ),
      knowledgeChars: HIMARA_MASTER_KNOWLEDGE.length,
      builtInAgents: Object.values(HIMARA_BUILT_IN_AGENTS).map((a) => ({
        id: a.id,
        name: a.name,
        title: a.title,
        roleDescription: a.roleDescription,
      })),
      kwitiRoutes: MR_KWITI_ROUTES.map((r) => ({
        id: r.id,
        title: r.title,
        endpoint: r.endpoint,
      })),
    });
  });

  app.get('/api/ai/health', (_req, res) => {
    const geminiConfigured = Boolean(
      process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== 'MY_GEMINI_API_KEY'
    );
    res.json({
      ok: geminiConfigured,
      primaryModel: KWITI_MODEL,
      fallbackModel: FALLBACK_MODEL,
      agentsReady: ['mr-kwiti', 'king', 'wonder', 'boss'],
      complianceGuardActive: true,
    });
  });

  app.post('/api/ai/agent', async (req, res) => {
    try {
      const body = (req.body ?? {}) as UnifiedAgentRequestBody;
      const agentId = (body.agentId ?? 'king').trim() || 'king';
      const attachments = Array.isArray(body.attachments) ? body.attachments : [];
      const rawMessage = (body.message ?? '').trim();
      const message =
        rawMessage ||
        (attachments.length > 0
          ? 'Analyse les fichiers importés et donne un retour complet et concret.'
          : '');

      if (!message) {
        res.status(400).json({ error: 'Le message ne peut pas être vide.', code: 'EMPTY_MESSAGE' });
        return;
      }

      const normalizedId = agentId.toLowerCase();
      const builtIn =
        normalizedId === 'king' || normalizedId === 'wonder' || normalizedId === 'boss'
          ? HIMARA_BUILT_IN_AGENTS[normalizedId]
          : null;
      const agentName = body.agentName?.trim() || builtIn?.name || 'Assistant Himara';

      const sanction = evaluateComplianceAndSanction({
        source: `IA ${agentName} (/api/ai/agent)`,
        actorIdentifier: 'Utilisateur Assistance IA',
        textParts: [message],
      });
      if (sanction) {
        res.json({
          sanctioned: true,
          sanctionRecord: sanction,
          agentId,
          agentName,
          reply: formatSanctionReply(sanction),
          model: 'himara-compliance-guard',
        });
        return;
      }

      const ai = getGeminiClient();
      const serverLiveContext = buildLiveServerCatalogContext();
      const combinedContext = [body.storeContextSummary, serverLiveContext].filter(Boolean).join(' | ');

      const systemInstruction = `${buildAgentSystemInstruction({
        agentId,
        agentName,
        agentRole: body.agentRole,
        adminDirective: body.adminDirective,
        storeContextSummary: combinedContext,
      })}\n\n${MR_KWITI_TARIFS_DELAIS_SOURCE}\n\n[CONNEXION SERVEUR 24/24H & 7/7J]\nTu es relié au serveur officiel de Himara Boutique 24h/24 et 7j/7. Les canaux directs du propriétaire (${AUTHORIZED_ADMIN_EMAIL} et ${OFFICIAL_ADMIN_PHONE}) sont connectés à tes outils serveur (envoyer_email_admin, envoyer_whatsapp_admin, consulter_etat_plateforme). Si le client demande d'envoyer un message, un courriel ou une notification WhatsApp à Himara Group ou d'inspecter l'état du serveur, appelle directement ces outils.`;

      const history = Array.isArray(body.history) ? body.history.slice(-12) : [];
      const contents: Content[] = history
        .filter((turn) => typeof turn?.text === 'string' && turn.text.trim().length > 0)
        .map((turn) => ({
          role: turn.sender === 'user' ? 'user' : 'model',
          parts: [{ text: turn.text }],
        }));

      const langHint =
        body.langue && body.langue !== 'Auto' ? `[Langue souhaitée : ${body.langue}]\n` : '';
      const userParts: Part[] = [
        { text: `${langHint}${message}` },
        ...(attachments.length > 0 ? await buildAttachmentParts(attachments) : []),
      ];

      contents.push({
        role: 'user',
        parts: userParts,
      });

      const thinkingLevel =
        normalizedId === 'boss' || attachments.length > 0
          ? ThinkingLevel.MEDIUM
          : ThinkingLevel.LOW;

      const { text: reply, usedModel, executedTools } = await generateWithHimaraTools(
        ai,
        {
          contents,
          config: {
            systemInstruction,
            thinkingConfig: { thinkingLevel },
          },
        },
        {
          source: `Agent ${agentName}`,
          actor: 'Utilisateur Assistance IA',
        }
      );

      if (!reply) {
        throw new Error(`Réponse vide reçue de ${agentName}.`);
      }

      res.json({
        agentId,
        agentName,
        reply,
        model: usedModel,
        executedTools,
      });
    } catch (err) {
      const formatted = formatApiError(err);
      res.status(formatted.status).json({ error: formatted.message, code: formatted.code });
    }
  });

  app.post('/api/ai/create-shop', async (req, res) => {
    try {
      const body = (req.body ?? {}) as CreateShopAiRequestBody;
      const idea = (body.prompt ?? '').trim();
      if (!idea) {
        res.status(400).json({
          error: 'Décrivez la boutique en ligne que vous souhaitez créer.',
          code: 'EMPTY_SHOP_PROMPT',
        });
        return;
      }

      const sanction = evaluateComplianceAndSanction({
        source: 'Générateur IA de Boutique (/api/ai/create-shop)',
        actorIdentifier: body.email || body.ownerName || 'Créateur Boutique IA',
        textParts: [idea, body.ownerName],
      });
      if (sanction) {
        res.status(403).json({
          sanctioned: true,
          sanctionRecord: sanction,
          error: formatSanctionReply(sanction),
          code: 'COMPLIANCE_SANCTION',
        });
        return;
      }

      const ai = getGeminiClient();
      const agentId = (body.agentId ?? 'wonder').trim().toLowerCase() || 'wonder';
      const systemInstruction = `${buildAgentSystemInstruction({
        agentId,
        storeContextSummary: body.storeContextSummary,
      })}\n\n${MR_KWITI_TARIFS_DELAIS_SOURCE}`;

      const builderPrompt = [
        'MISSION PRIORITAIRE : CONCEPTION COMPLÈTE D’UNE BOUTIQUE EN LIGNE SUR HIMARA BOUTIQUE.',
        `Idée du créateur : "${idea}"`,
        body.ownerName ? `Nom vendeur / fondateur fourni : ${body.ownerName}` : '',
        body.country ? `Pays cible : ${body.country}` : '',
        body.language ? `Langue souhaitée : ${body.language}` : '',
        '',
        'Génère une boutique en ligne complète, crédible, commerciale et prête à ouvrir immédiatement sur Himara Boutique :',
        '1) Nom de boutique distinctif, slug URL propre (minuscules et tirets), slogan vendeur, spécialité claire, pays et langue.',
        '2) Une stratégie de lancement concrète adaptée au contexte mobile/Mobile Money et international.',
        '3) Exactement 3 articles de démarrage prêts à être publiés dans la boutique (mélanges possibles entre Himara App `branch="app"` et Himara Kiosque `branch="kiosque"` selon l’activité, avec titres accrocheurs, résumés courts ≤ 280 caractères, descriptions détaillées et prix réalistes en USD).',
      ]
        .filter(Boolean)
        .join('\n');

      const { response, usedModel } = await generateContentWithModelFailover(ai, {
        contents: builderPrompt,
        config: {
          systemInstruction,
          thinkingConfig: { thinkingLevel: ThinkingLevel.MEDIUM },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              shopName: { type: Type.STRING },
              slug: { type: Type.STRING },
              ownerName: { type: Type.STRING },
              tagline: { type: Type.STRING },
              specialty: { type: Type.STRING },
              country: { type: Type.STRING },
              language: { type: Type.STRING },
              welcomeHeadline: { type: Type.STRING },
              launchStrategy: { type: Type.STRING },
              recommendedCommission: { type: Type.NUMBER },
              starterItems: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    title: { type: Type.STRING },
                    subtitle: { type: Type.STRING },
                    category: { type: Type.STRING },
                    branch: {
                      type: Type.STRING,
                      description: 'Must be "app" or "kiosque"',
                    },
                    priceUsd: { type: Type.NUMBER },
                    summary: { type: Type.STRING },
                    description: { type: Type.STRING },
                    formatOrType: { type: Type.STRING },
                    downloadLabel: { type: Type.STRING },
                  },
                  required: [
                    'title',
                    'category',
                    'branch',
                    'priceUsd',
                    'summary',
                    'description',
                    'downloadLabel',
                  ],
                },
              },
            },
            required: [
              'shopName',
              'slug',
              'ownerName',
              'tagline',
              'specialty',
              'country',
              'language',
              'welcomeHeadline',
              'launchStrategy',
              'recommendedCommission',
              'starterItems',
            ],
          },
        },
      });

      const rawText = (response.text ?? '').trim();
      const parsed = JSON.parse(rawText) as {
        shopName?: string;
        slug?: string;
        ownerName?: string;
        tagline?: string;
        specialty?: string;
        country?: string;
        language?: string;
        welcomeHeadline?: string;
        launchStrategy?: string;
        recommendedCommission?: number;
        starterItems?: Array<{
          title?: string;
          subtitle?: string;
          category?: string;
          branch?: string;
          priceUsd?: number;
          summary?: string;
          description?: string;
          formatOrType?: string;
          downloadLabel?: string;
        }>;
      };

      const safeShopName = (parsed.shopName || 'Ma Boutique Himara').trim();
      const cleanSlug = (parsed.slug || safeShopName)
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '') || `boutique-${Date.now()}`;

      const normalizedItems = (Array.isArray(parsed.starterItems) ? parsed.starterItems : [])
        .slice(0, 4)
        .map((it) => {
          const branch = it.branch === 'app' ? 'app' : 'kiosque';
          const price = Number.isFinite(it.priceUsd) ? Math.max(0, Number(it.priceUsd)) : 5;
          return {
            title: (it.title || 'Article de lancement').trim(),
            subtitle: (it.subtitle || safeShopName).trim(),
            category: (it.category || (branch === 'app' ? 'Productivité' : 'Livres')).trim(),
            branch,
            priceUsd: Number(price.toFixed(2)),
            summary: (it.summary || parsed.tagline || 'Article officiel de la boutique.').slice(0, 300),
            description: (it.description || it.summary || parsed.tagline || '').trim(),
            formatOrType: (
              it.formatOrType || (branch === 'app' ? 'Android APK / Web' : 'Livre numérique PDF')
            ).trim(),
            downloadLabel: (it.downloadLabel || (price === 0 ? 'Télécharger' : 'Acheter & Ouvrir')).trim(),
          };
        });

      res.json({
        agentId,
        model: usedModel,
        shopBlueprint: {
          shopName: safeShopName,
          slug: cleanSlug,
          ownerName: (body.ownerName || parsed.ownerName || 'Fondateur Himara').trim(),
          tagline: (parsed.tagline || 'Boutique en ligne propulsée par Himara Boutique.').trim(),
          specialty: (parsed.specialty || 'Créations numériques & commerce en ligne').trim(),
          country: (body.country || parsed.country || 'RD Congo').trim(),
          language: (body.language || parsed.language || 'Français').trim(),
          welcomeHeadline: (parsed.welcomeHeadline || safeShopName).trim(),
          launchStrategy: (parsed.launchStrategy || '').trim(),
          recommendedCommission: parsed.recommendedCommission === 25 ? 25 : 15,
          starterItems: normalizedItems,
        },
      });
    } catch (err) {
      const formatted = formatApiError(err);
      res.status(formatted.status).json({ error: formatted.message, code: formatted.code });
    }
  });

  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'Point d’accès API introuvable sur le serveur Himara.' });
  });

  app.use(
    '/api',
    (
      err: unknown,
      _req: express.Request,
      res: express.Response,
      _next: express.NextFunction
    ) => {
      const formatted = formatApiError(err);
      if (!res.headersSent) {
        res.status(formatted.status).json({ error: formatted.message, code: formatted.code });
      }
    }
  );

  const isProd = process.env.NODE_ENV === 'production';
  const distDir = path.resolve(__dirname, 'dist');

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else if (fs.existsSync(distDir)) {
    app.use(express.static(distDir));
    app.use((req, res, next) => {
      if (req.path.startsWith('/api/')) {
        res.status(404).json({ error: 'Point d’accès API introuvable.' });
        return;
      }
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  await initExternalDatabasePersistence();
  await runProviderVerificationSuite(true);

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`Himara Boutique server listening on http://0.0.0.0:${port}`);
  });
}

void startServer();
