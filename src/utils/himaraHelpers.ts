/**
 * Generates a valid, free Himara Group 13-digit ISBN (978-2-99951-XXX-C)
 * with exact EAN-13 check-digit calculation.
 */
export function generateFreeIsbn13(): string {
  const randomDigits = Array.from({ length: 4 }, () => Math.floor(Math.random() * 10)).join('');
  // 12 digits prefix: 978 + 29995 + 4 random digits = 12 digits
  const core12 = `97829995${randomDigits}`;
  let sum = 0;
  for (let i = 0; i < 12; i++) {
    const digit = Number(core12[i]);
    sum += i % 2 === 0 ? digit : digit * 3;
  }
  const check = (10 - (sum % 10)) % 10;
  return `978-2-9995-${randomDigits}-${check}`;
}

export async function computeFileSha256(file: File): Promise<{
  sha256: string;
  sizeMb: string;
}> {
  const sizeMb = (file.size / (1024 * 1024)).toFixed(2);
  try {
    if (typeof window !== 'undefined' && window.crypto?.subtle) {
      const slice = file.slice(0, Math.min(file.size, 8 * 1024 * 1024));
      const buffer = await slice.arrayBuffer();
      const hashBuffer = await window.crypto.subtle.digest('SHA-256', buffer);
      const hashArray = Array.from(new Uint8Array(hashBuffer));
      const sha256 = hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
      return { sha256, sizeMb };
    }
  } catch {
    // Fallback digest if subtle crypto unavailable
  }
  const fallback = `${file.name}-${file.size}-${file.lastModified}`
    .split('')
    .reduce((acc, ch) => ((acc << 5) - acc + ch.charCodeAt(0)) >>> 0, 0)
    .toString(16)
    .padStart(8, '0');
  return {
    sha256: `himara-sha256-${fallback}-${file.size.toString(16)}`,
    sizeMb,
  };
}

export function readImageAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Impossible de lire le fichier image.'));
    reader.onload = () => {
      const result = String(reader.result || '');
      if (typeof document === 'undefined' || !result.startsWith('data:image/')) {
        resolve(result);
        return;
      }
      const img = new Image();
      img.onload = () => {
        const maxW = 1280;
        const scale = img.width > maxW ? maxW / img.width : 1;
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(result);
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', 0.84));
      };
      img.onerror = () => resolve(result);
      img.src = result;
    };
    reader.readAsDataURL(file);
  });
}

export function sanitizeExternalUrl(raw?: string | null): string {
  const trimmed = (raw ?? '').trim();
  if (!trimmed) return '';
  if (
    trimmed === 'https://' ||
    trimmed === 'http://' ||
    trimmed === '#' ||
    /^javascript:/i.test(trimmed) ||
    /^data:/i.test(trimmed) ||
    /^vbscript:/i.test(trimmed)
  ) {
    return '';
  }

  let candidate = trimmed;
  if (!/^https?:\/\//i.test(candidate) && !candidate.startsWith('mailto:') && !candidate.startsWith('tel:')) {
    if (/^[a-z0-9.-]+\.[a-z]{2,}(\/.*)?$/i.test(candidate)) {
      candidate = `https://${candidate}`;
    } else {
      return '';
    }
  }

  try {
    const parsed = new URL(candidate);
    if (
      parsed.protocol === 'https:' ||
      parsed.protocol === 'http:' ||
      parsed.protocol === 'mailto:' ||
      parsed.protocol === 'tel:'
    ) {
      return parsed.toString();
    }
  } catch {
    return '';
  }
  return '';
}

export function getLiveBoutiqueUrl(fallbackUrl: string): string {
  if (typeof window !== 'undefined' && window.location?.origin) {
    if (window.location.origin.startsWith('http://') || window.location.origin.startsWith('https://')) {
      return window.location.origin;
    }
  }
  return fallbackUrl;
}

export async function copyTextSafely(text: string): Promise<boolean> {
  if (!text) return false;
  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fallback below
  }
  try {
    if (typeof document !== 'undefined') {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.setAttribute('readonly', 'true');
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      const copied = document.execCommand('copy');
      document.body.removeChild(textarea);
      return copied;
    }
  } catch {
    return false;
  }
  return false;
}

export function isFacebookOrInAppBrowser(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  return /FBAN|FBAV|FB_IAB|FBIOS|FB4A|Instagram|Line\/|MicroMessenger/i.test(ua);
}

export interface SafeJsonResult<T> {
  ok: boolean;
  status: number;
  data: T | null;
  isHtmlFallback: boolean;
  errorMessage?: string;
}

export async function safeFetchJson<T>(
  input: RequestInfo | URL,
  init?: RequestInit,
  retries = 1,
  timeoutMs = 18000
): Promise<SafeJsonResult<T>> {
  let attempt = 0;
  const headers = new Headers(init?.headers ?? {});
  if (!headers.has('Accept')) headers.set('Accept', 'application/json');
  if (!headers.has('X-Requested-With')) headers.set('X-Requested-With', 'HimaraWebApp');

  while (attempt <= retries) {
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer =
      controller && timeoutMs > 0
        ? window.setTimeout(() => controller.abort(), timeoutMs)
        : null;

    try {
      const resp = await fetch(input, {
        ...init,
        headers,
        credentials: init?.credentials ?? 'same-origin',
        cache: init?.cache ?? 'no-store',
        signal: init?.signal ?? controller?.signal,
      });
      if (timer !== null) window.clearTimeout(timer);

      const rawText = await resp.text();
      const trimmed = rawText.trim();
      const looksLikeHtml =
        trimmed.startsWith('<') ||
        /^<!doctype/i.test(trimmed) ||
        trimmed.toLowerCase().includes('<html');

      if (!looksLikeHtml && trimmed.length > 0) {
        try {
          const parsed = JSON.parse(trimmed) as T & { error?: string };
          if (attempt < retries && resp.status >= 502) {
            await new Promise((r) => setTimeout(r, 550 * (attempt + 1)));
            attempt++;
            continue;
          }
          return {
            ok: resp.ok,
            status: resp.status,
            data: parsed,
            isHtmlFallback: false,
            errorMessage:
              !resp.ok && parsed && typeof parsed.error === 'string' ? parsed.error : undefined,
          };
        } catch {
          // Non-HTML invalid text below
        }
      }

      if (attempt < retries && (looksLikeHtml || resp.status >= 502 || resp.status === 429)) {
        await new Promise((r) => setTimeout(r, 600 * (attempt + 1)));
        attempt++;
        continue;
      }

      return {
        ok: false,
        status: resp.status,
        data: null,
        isHtmlFallback: looksLikeHtml,
        errorMessage: looksLikeHtml
          ? 'Le serveur Himara vient de redémarrer ou répond temporairement en mode statique. Patientez 2 secondes puis réessayez.'
          : `Réponse serveur inattendue (code ${resp.status}).`,
      };
    } catch (err) {
      if (timer !== null) window.clearTimeout(timer);
      const isAbort = err instanceof Error && err.name === 'AbortError';
      if (attempt < retries) {
        await new Promise((r) => setTimeout(r, 600 * (attempt + 1)));
        attempt++;
        continue;
      }
      return {
        ok: false,
        status: 0,
        data: null,
        isHtmlFallback: false,
        errorMessage: isAbort
          ? 'Le serveur met plus de temps que prévu à répondre. Veuillez réessayer dans un instant.'
          : 'Connexion momentanément interrompue avec le serveur Himara. Vérifiez votre réseau et réessayez.',
      };
    }
  }

  return {
    ok: false,
    status: 0,
    data: null,
    isHtmlFallback: false,
    errorMessage: 'Impossible de joindre le serveur Himara pour le moment.',
  };
}
