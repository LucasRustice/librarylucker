/**
 * Biblioteca Digital Lucker — Backend Cloudflare Worker & Core API
 * Integração direta com Google Drive API v3 (somente leitura) usando Service Account JWT RS256.
 * Compatível nativamente com Cloudflare Workers e adaptável para preview local Node/Express.
 */

const DEFAULT_ROOT_FOLDER_ID = '1BF4wr1jUg4QcCw-iVNDPokMt9C-nCtOv';
const DEFAULT_TIMEZONE = 'America/Sao_Paulo';
const DRIVE_API_BASE = 'https://www.googleapis.com/drive/v3';
const OAUTH_TOKEN_URL = 'https://oauth2.googleapis.com/token';
const DRIVE_SCOPE = 'https://www.googleapis.com/auth/drive.readonly';

const MAX_PAGE_SIZE = 100;
const DEFAULT_PAGE_SIZE = 60;
const MAX_SEARCH_RESULTS = 60;
const MAX_ANCESTOR_DEPTH = 32;

const FOLDER_MIME = 'application/vnd.google-apps.folder';
const GOOGLE_DOCS_MIME = 'application/vnd.google-apps.document';
const GOOGLE_SHEETS_MIME = 'application/vnd.google-apps.spreadsheet';
const GOOGLE_SLIDES_MIME = 'application/vnd.google-apps.presentation';
const GOOGLE_DRAWINGS_MIME = 'application/vnd.google-apps.drawing';

const WORKSPACE_EXPORTS = {
  [GOOGLE_DOCS_MIME]: {
    mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    ext: '.docx',
    previewMimeType: 'application/pdf',
  },
  [GOOGLE_SHEETS_MIME]: {
    mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    ext: '.xlsx',
    previewMimeType: 'application/pdf',
  },
  [GOOGLE_SLIDES_MIME]: {
    mimeType: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    ext: '.pptx',
    previewMimeType: 'application/pdf',
  },
  [GOOGLE_DRAWINGS_MIME]: {
    mimeType: 'application/pdf',
    ext: '.pdf',
    previewMimeType: 'application/pdf',
  },
};

// Caches em memória por isolate (limitados para respeitar memória do Worker)
let cachedAccessToken = null;
let cachedTokenExpiresAt = 0;
let cachedCredentialsHash = '';

const itemMetaCache = new Map(); // id -> { data, expiresAt }
const folderPageCache = new Map(); // cacheKey -> { data, expiresAt }
const ancestorCache = new Map(); // id -> { inside, chain, expiresAt }
const rateLimitMap = new Map(); // ip:bucket -> { count, resetAt }

const ITEM_CACHE_TTL_MS = 180_000; // 3 min
const FOLDER_CACHE_TTL_MS = 90_000; // 1.5 min
const ANCESTOR_CACHE_TTL_MS = 300_000; // 5 min

function pruneCache(map, maxSize) {
  if (map.size <= maxSize) return;
  const now = Date.now();
  for (const [k, v] of map.entries()) {
    if (v.expiresAt && v.expiresAt < now) {
      map.delete(k);
    }
    if (map.size <= maxSize * 0.75) break;
  }
  while (map.size > maxSize) {
    const firstKey = map.keys().next().value;
    if (firstKey === undefined) break;
    map.delete(firstKey);
  }
}

function getConfig(env = {}) {
  const rootFolderId = String(env.GOOGLE_DRIVE_ROOT_FOLDER_ID || DEFAULT_ROOT_FOLDER_ID).trim();
  const timeZone = String(env.LIBRARY_TIMEZONE || DEFAULT_TIMEZONE).trim();
  const allowedOrigins = String(env.ALLOWED_ORIGINS || '')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);

  let clientEmail = String(env.GOOGLE_CLIENT_EMAIL || '').trim();
  let privateKey = String(env.GOOGLE_PRIVATE_KEY || '').trim();

  if (env.GOOGLE_SERVICE_ACCOUNT_JSON) {
    try {
      const parsed =
        typeof env.GOOGLE_SERVICE_ACCOUNT_JSON === 'string'
          ? JSON.parse(env.GOOGLE_SERVICE_ACCOUNT_JSON)
          : env.GOOGLE_SERVICE_ACCOUNT_JSON;
      if (parsed && typeof parsed === 'object') {
        clientEmail = String(parsed.client_email || clientEmail).trim();
        privateKey = String(parsed.private_key || privateKey).trim();
      }
    } catch {
      // Ignora JSON malformado; validação abaixo reportará configuração incompleta.
    }
  }

  if (privateKey) {
    privateKey = privateKey.replace(/\\n/g, '\n');
  }

  return {
    rootFolderId,
    timeZone,
    allowedOrigins,
    clientEmail,
    privateKey,
    configured: Boolean(clientEmail && privateKey && isValidDriveId(rootFolderId)),
  };
}

function isValidDriveId(id) {
  return typeof id === 'string' && /^[a-zA-Z0-9_-]{10,120}$/.test(id);
}

function buildCorsHeaders(request, config) {
  const origin = request.headers.get('Origin');
  const headers = new Headers();
  headers.set('Vary', 'Origin');

  if (!origin) return headers;

  const requestOrigin = new URL(request.url).origin;
  const allowed =
    origin === requestOrigin ||
    config.allowedOrigins.includes('*') ||
    config.allowedOrigins.includes(origin);

  if (allowed) {
    headers.set('Access-Control-Allow-Origin', origin);
    headers.set('Access-Control-Allow-Methods', 'GET, HEAD, OPTIONS');
    headers.set('Access-Control-Allow-Headers', 'Content-Type, Range');
    headers.set('Access-Control-Expose-Headers', 'Content-Disposition, Content-Length, Content-Range, Accept-Ranges');
  }

  return headers;
}

function jsonResponse(data, status = 200, extraHeaders = {}, corsHeaders = null) {
  const headers = new Headers(corsHeaders || undefined);
  headers.set('Content-Type', 'application/json; charset=utf-8');
  headers.set('X-Content-Type-Options', 'nosniff');
  headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  for (const [key, value] of Object.entries(extraHeaders)) {
    headers.set(key, value);
  }
  return new Response(JSON.stringify(data), { status, headers });
}

function errorResponse(code, message, status = 400, corsHeaders = null) {
  return jsonResponse({ error: { code, message } }, status, { 'Cache-Control': 'no-store' }, corsHeaders);
}

function checkRateLimit(request, bucket, limit, windowMs = 60_000) {
  const ip =
    request.headers.get('CF-Connecting-IP') ||
    request.headers.get('X-Forwarded-For')?.split(',')[0]?.trim() ||
    'local';
  const key = `${ip}:${bucket}`;
  const now = Date.now();
  const entry = rateLimitMap.get(key);

  if (!entry || entry.resetAt <= now) {
    pruneCache(rateLimitMap, 1500);
    rateLimitMap.set(key, { count: 1, resetAt: now + windowMs, expiresAt: now + windowMs });
    return { allowed: true, retryAfter: 0 };
  }

  entry.count += 1;
  if (entry.count > limit) {
    return { allowed: false, retryAfter: Math.max(1, Math.ceil((entry.resetAt - now) / 1000)) };
  }
  return { allowed: true, retryAfter: 0 };
}

// --- Autenticação JWT RS256 para Google Service Account (Web Crypto) ---

function base64UrlEncodeBytes(bytes) {
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlEncodeText(text) {
  return base64UrlEncodeBytes(new TextEncoder().encode(text));
}

function pemToArrayBuffer(pem) {
  const clean = pem
    .replace(/-----BEGIN PRIVATE KEY-----/g, '')
    .replace(/-----END PRIVATE KEY-----/g, '')
    .replace(/\s+/g, '');
  const binary = atob(clean);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
}

async function getAccessToken(config) {
  const credHash = `${config.clientEmail}:${config.privateKey.length}`;
  const now = Date.now();

  if (cachedAccessToken && cachedCredentialsHash === credHash && cachedTokenExpiresAt - 60_000 > now) {
    return cachedAccessToken;
  }

  const iat = Math.floor(now / 1000);
  const exp = iat + 3600;

  const header = base64UrlEncodeText(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const claim = base64UrlEncodeText(
    JSON.stringify({
      iss: config.clientEmail,
      scope: DRIVE_SCOPE,
      aud: OAUTH_TOKEN_URL,
      iat,
      exp,
    })
  );
  const signingInput = `${header}.${claim}`;

  const cryptoKey = await crypto.subtle.importKey(
    'pkcs8',
    pemToArrayBuffer(config.privateKey),
    { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
    false,
    ['sign']
  );

  const signatureBuffer = await crypto.subtle.sign(
    'RSASSA-PKCS1-v1_5',
    cryptoKey,
    new TextEncoder().encode(signingInput)
  );
  const jwt = `${signingInput}.${base64UrlEncodeBytes(new Uint8Array(signatureBuffer))}`;

  const tokenRes = await fetch(OAUTH_TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion: jwt,
    }),
  });

  if (!tokenRes.ok) {
    const errText = await tokenRes.text().catch(() => '');
    throw new DriveError(
      'AUTH_FAILED',
      'Não foi possível autenticar com a conta de serviço do Google Drive.',
      502,
      errText
    );
  }

  const tokenData = await tokenRes.json();
  if (!tokenData.access_token) {
    throw new DriveError('AUTH_FAILED', 'Token de acesso não retornado pelo Google OAuth.', 502);
  }

  cachedAccessToken = tokenData.access_token;
  cachedCredentialsHash = credHash;
  cachedTokenExpiresAt = now + (Number(tokenData.expires_in) || 3600) * 1000;

  return cachedAccessToken;
}

class DriveError extends Error {
  constructor(code, message, status = 500, detail = '') {
    super(message);
    this.code = code;
    this.status = status;
    this.detail = detail;
  }
}

async function driveFetch(url, token, init = {}, retries = 1) {
  const headers = new Headers(init.headers || {});
  headers.set('Authorization', `Bearer ${token}`);

  const response = await fetch(url, { ...init, headers });

  if ((response.status === 429 || response.status === 503) && retries > 0) {
    await new Promise((r) => setTimeout(r, 450));
    return driveFetch(url, token, init, retries - 1);
  }

  return response;
}

async function driveJson(url, token) {
  const res = await driveFetch(url, token);
  if (!res.ok) {
    let message = 'Falha ao consultar o Google Drive.';
    let code = 'DRIVE_API_ERROR';
    try {
      const payload = await res.json();
      const apiErr = payload?.error;
      if (res.status === 404) {
        code = 'NOT_FOUND';
        message = 'Item não encontrado ou sem permissão de leitura na conta de serviço.';
      } else if (res.status === 403) {
        code = 'FORBIDDEN';
        message = 'A conta de serviço não tem acesso ou a cota da API foi atingida.';
      } else if (apiErr?.message) {
        message = apiErr.message;
      }
    } catch {
      // Mantém mensagem padrão
    }
    throw new DriveError(code, message, res.status >= 400 && res.status < 600 ? res.status : 502);
  }
  return res.json();
}

// --- Metadados, Formatação e Confinamento na Pasta Raiz ---

function detectCategory(mimeType, name = '') {
  const mime = String(mimeType || '').toLowerCase();
  const ext = String(name || '').toLowerCase().split('.').pop() || '';

  if (mime === FOLDER_MIME) return 'folder';
  if (mime === 'application/pdf' || ext === 'pdf') return 'pdf';
  if (mime.startsWith('image/')) return 'image';
  if (mime.startsWith('video/')) return 'video';
  if (mime.startsWith('audio/')) return 'audio';
  if (
    mime === GOOGLE_SHEETS_MIME ||
    mime.includes('spreadsheet') ||
    mime.includes('excel') ||
    ['xls', 'xlsx', 'csv', 'ods'].includes(ext)
  ) {
    return 'spreadsheet';
  }
  if (
    mime === GOOGLE_SLIDES_MIME ||
    mime.includes('presentation') ||
    mime.includes('powerpoint') ||
    ['ppt', 'pptx', 'odp', 'key'].includes(ext)
  ) {
    return 'presentation';
  }
  if (
    mime === GOOGLE_DOCS_MIME ||
    mime.includes('wordprocessing') ||
    mime.includes('msword') ||
    mime.startsWith('text/') ||
    ['doc', 'docx', 'odt', 'rtf', 'txt', 'md', 'epub'].includes(ext)
  ) {
    return 'document';
  }
  if (
    mime.includes('zip') ||
    mime.includes('rar') ||
    mime.includes('7z') ||
    mime.includes('tar') ||
    mime.includes('gzip') ||
    ['zip', 'rar', '7z', 'tar', 'gz'].includes(ext)
  ) {
    return 'archive';
  }
  return 'other';
}

function detectPreviewKind(mimeType, category) {
  const mime = String(mimeType || '').toLowerCase();
  if (category === 'folder') return 'none';
  if (category === 'image') return 'image';
  if (category === 'pdf') return 'pdf';
  if (mime in WORKSPACE_EXPORTS) return 'pdf';
  if (category === 'video') return 'video';
  if (category === 'audio') return 'audio';
  if (
    mime === 'text/plain' ||
    mime === 'text/markdown' ||
    mime === 'text/csv' ||
    mime === 'application/json'
  ) {
    return 'text';
  }
  return 'none';
}

function getFileTypeLabel(mimeType, category, name = '') {
  const mime = String(mimeType || '').toLowerCase();
  const extMatch = String(name || '').match(/\.([a-zA-Z0-9]{1,8})$/);
  const ext = extMatch ? extMatch[1].toUpperCase() : '';

  if (category === 'folder') return 'Pasta';
  if (mime === GOOGLE_DOCS_MIME) return 'Google Docs';
  if (mime === GOOGLE_SHEETS_MIME) return 'Google Planilhas';
  if (mime === GOOGLE_SLIDES_MIME) return 'Google Apresentações';
  if (mime === GOOGLE_DRAWINGS_MIME) return 'Google Desenhos';
  if (category === 'pdf') return 'PDF';
  if (category === 'image') return ext ? `Imagem ${ext}` : 'Imagem';
  if (category === 'video') return ext ? `Vídeo ${ext}` : 'Vídeo';
  if (category === 'audio') return ext ? `Áudio ${ext}` : 'Áudio';
  if (category === 'spreadsheet') return ext ? `Planilha ${ext}` : 'Planilha';
  if (category === 'presentation') return ext ? `Apresentação ${ext}` : 'Apresentação';
  if (category === 'document') return ext ? `Documento ${ext}` : 'Documento';
  if (category === 'archive') return ext ? `Arquivo ${ext}` : 'Compactado';
  return ext || 'Arquivo';
}

function readableSize(bytesRaw) {
  const bytes = Number(bytesRaw);
  if (!Number.isFinite(bytes) || bytes <= 0) return '';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  const index = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  const value = bytes / Math.pow(1024, index);
  return `${value.toFixed(index === 0 ? 0 : 1).replace('.', ',')} ${units[index]}`;
}

function formatDateTz(isoString, timeZone) {
  if (!isoString) return '';
  try {
    const date = new Date(isoString);
    if (Number.isNaN(date.getTime())) return '';
    return new Intl.DateTimeFormat('pt-BR', {
      timeZone,
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(date);
  } catch {
    return '';
  }
}

function serializeItem(raw, config, extraPath = null) {
  const category = detectCategory(raw.mimeType, raw.name);
  const isFolder = category === 'folder';
  const sizeBytes = raw.size !== undefined && raw.size !== null ? Number(raw.size) : null;
  const previewKind = detectPreviewKind(raw.mimeType, category);
  const hasThumbnail = Boolean(!isFolder && (raw.hasThumbnail || raw.thumbnailLink || category === 'image'));

  return {
    id: raw.id,
    name: raw.name || 'Sem título',
    type: isFolder ? 'folder' : 'file',
    category,
    mimeType: raw.mimeType || 'application/octet-stream',
    typeLabel: getFileTypeLabel(raw.mimeType, category, raw.name),
    sizeBytes: Number.isFinite(sizeBytes) ? sizeBytes : null,
    size: readableSize(sizeBytes),
    createdTime: raw.createdTime || null,
    createdAt: formatDateTz(raw.createdTime, config.timeZone),
    modifiedTime: raw.modifiedTime || null,
    updatedAt: formatDateTz(raw.modifiedTime, config.timeZone),
    previewKind,
    hasPreview: previewKind !== 'none',
    hasThumbnail,
    thumbnailUrl: hasThumbnail ? `/api/files/${encodeURIComponent(raw.id)}/thumbnail` : null,
    previewUrl: previewKind !== 'none' ? `/api/files/${encodeURIComponent(raw.id)}/preview` : null,
    downloadUrl: isFolder ? null : `/api/files/${encodeURIComponent(raw.id)}/download`,
    driveUrl: raw.webViewLink || null,
    dimensions:
      raw.imageMediaMetadata?.width && raw.imageMediaMetadata?.height
        ? `${raw.imageMediaMetadata.width} × ${raw.imageMediaMetadata.height}`
        : null,
    path: extraPath || undefined,
  };
}

async function getItemMeta(itemId, token, bypassCache = false) {
  const now = Date.now();
  if (!bypassCache) {
    const hit = itemMetaCache.get(itemId);
    if (hit && hit.expiresAt > now) {
      return hit.data;
    }
  }

  const fields =
    'id,name,mimeType,parents,trashed,size,createdTime,modifiedTime,hasThumbnail,thumbnailLink,webViewLink,imageMediaMetadata(width,height)';
  const url = `${DRIVE_API_BASE}/files/${encodeURIComponent(itemId)}?fields=${encodeURIComponent(fields)}&supportsAllDrives=true`;
  const data = await driveJson(url, token);

  if (data.trashed) {
    throw new DriveError('NOT_FOUND', 'Este item foi removido ou está na lixeira.', 404);
  }

  pruneCache(itemMetaCache, 2000);
  itemMetaCache.set(itemId, { data, expiresAt: now + ITEM_CACHE_TTL_MS });
  return data;
}

/**
 * Verifica estritamente se itemId pertence à árvore da pasta targetRootId.
 * Retorna { inside, chain } onde chain é a lista de ancestrais [{ id, name }] da raiz até o item.
 */
async function resolveConfinement(itemId, targetRootId, token, bypassCache = false) {
  const cacheKey = `${targetRootId}:${itemId}`;
  const now = Date.now();

  if (!bypassCache) {
    const cached = ancestorCache.get(cacheKey);
    if (cached && cached.expiresAt > now) {
      return { inside: cached.inside, chain: cached.chain };
    }
  }

  if (itemId === targetRootId) {
    const rootMeta = await getItemMeta(targetRootId, token, bypassCache);
    const result = { inside: true, chain: [{ id: rootMeta.id, name: rootMeta.name }] };
    pruneCache(ancestorCache, 2500);
    ancestorCache.set(cacheKey, { ...result, expiresAt: now + ANCESTOR_CACHE_TTL_MS });
    return result;
  }

  const visited = new Set();
  const reverseChain = [];
  let currentId = itemId;
  let inside = false;

  for (let depth = 0; depth < MAX_ANCESTOR_DEPTH; depth++) {
    if (visited.has(currentId)) break;
    visited.add(currentId);

    // Verifica se este nó intermediário já tem resultado em cache para a raiz
    if (depth > 0 && !bypassCache) {
      const midCached = ancestorCache.get(`${targetRootId}:${currentId}`);
      if (midCached && midCached.expiresAt > now) {
        inside = midCached.inside;
        if (inside) {
          const fullChain = [...midCached.chain, ...reverseChain.reverse()];
          pruneCache(ancestorCache, 2500);
          ancestorCache.set(cacheKey, { inside: true, chain: fullChain, expiresAt: now + ANCESTOR_CACHE_TTL_MS });
          return { inside: true, chain: fullChain };
        }
        break;
      }
    }

    const meta = await getItemMeta(currentId, token, bypassCache);
    reverseChain.push({ id: meta.id, name: meta.name });

    if (meta.id === targetRootId) {
      inside = true;
      break;
    }

    const parents = Array.isArray(meta.parents) ? meta.parents : [];
    if (!parents.length) {
      inside = false;
      break;
    }

    if (parents.includes(targetRootId)) {
      const rootMeta = await getItemMeta(targetRootId, token, bypassCache);
      reverseChain.push({ id: rootMeta.id, name: rootMeta.name });
      inside = true;
      break;
    }

    currentId = parents[0];
  }

  const chain = inside ? reverseChain.reverse() : [];
  pruneCache(ancestorCache, 2500);
  ancestorCache.set(cacheKey, { inside, chain, expiresAt: now + ANCESTOR_CACHE_TTL_MS });

  return { inside, chain };
}

function mapOrderBy(sort) {
  switch (sort) {
    case 'name_desc':
      return 'folder,name_natural desc';
    case 'modified_desc':
      return 'folder,modifiedTime desc';
    case 'size_desc':
      return 'folder,quotaBytesUsed desc,name_natural';
    case 'name_asc':
    default:
      return 'folder,name_natural';
  }
}

function sanitizeDownloadFilename(name) {
  const cleaned = String(name || 'arquivo')
    .replace(/[\r\n"]/g, '')
    .replace(/[\\/:*?<>|]/g, '_')
    .trim();
  return cleaned || 'arquivo';
}

function withExtension(name, ext) {
  const clean = String(name || 'arquivo').replace(/\.[^.]+$/, '');
  return `${clean}${ext}`;
}

// --- Handlers dos Endpoints HTTP ---

async function handleGetLibrary(config, corsHeaders) {
  if (!config.configured) {
    return jsonResponse(
      {
        configured: false,
        rootFolderId: config.rootFolderId,
        timeZone: config.timeZone,
        name: 'Biblioteca Digital Lucker',
        message: 'Credenciais da Conta de Serviço do Google Drive ainda não configuradas no ambiente.',
      },
      200,
      { 'Cache-Control': 'no-store' },
      corsHeaders
    );
  }

  const token = await getAccessToken(config);
  const rootMeta = await getItemMeta(config.rootFolderId, token);

  return jsonResponse(
    {
      configured: true,
      id: rootMeta.id,
      name: rootMeta.name || 'Biblioteca Digital Lucker',
      timeZone: config.timeZone,
      updatedAt: formatDateTz(new Date().toISOString(), config.timeZone),
    },
    200,
    { 'Cache-Control': 'public, max-age=120' },
    corsHeaders
  );
}

async function handleGetFolder(folderId, url, config, corsHeaders) {
  if (!config.configured) {
    return errorResponse(
      'CREDENTIALS_MISSING',
      'Configure GOOGLE_SERVICE_ACCOUNT_JSON nos Secrets para conectar ao Google Drive.',
      503,
      corsHeaders
    );
  }

  if (!isValidDriveId(folderId)) {
    return errorResponse('INVALID_ID', 'Identificador de pasta inválido.', 400, corsHeaders);
  }

  const pageToken = url.searchParams.get('pageToken') || '';
  const rawSize = Number(url.searchParams.get('pageSize') || DEFAULT_PAGE_SIZE);
  const pageSize = Math.min(MAX_PAGE_SIZE, Math.max(1, Number.isFinite(rawSize) ? rawSize : DEFAULT_PAGE_SIZE));
  const sort = url.searchParams.get('sort') || 'name_asc';
  const bypassCache = url.searchParams.get('refresh') === '1';

  const cacheKey = `${folderId}:${pageToken}:${pageSize}:${sort}`;
  const now = Date.now();
  if (!bypassCache) {
    const cached = folderPageCache.get(cacheKey);
    if (cached && cached.expiresAt > now) {
      return jsonResponse(cached.data, 200, { 'Cache-Control': 'public, max-age=60' }, corsHeaders);
    }
  }

  const token = await getAccessToken(config);
  const confinement = await resolveConfinement(folderId, config.rootFolderId, token, bypassCache);

  if (!confinement.inside) {
    return errorResponse('FORBIDDEN_SCOPE', 'Esta pasta não pertence à Biblioteca Digital Lucker.', 403, corsHeaders);
  }

  const folderMeta = await getItemMeta(folderId, token, bypassCache);
  if (folderMeta.mimeType !== FOLDER_MIME) {
    return errorResponse('NOT_A_FOLDER', 'O identificador informado não corresponde a uma pasta.', 400, corsHeaders);
  }

  const q = `'${folderId}' in parents and trashed = false`;
  const fields =
    'nextPageToken,files(id,name,mimeType,size,createdTime,modifiedTime,hasThumbnail,thumbnailLink,webViewLink,imageMediaMetadata(width,height))';

  const params = new URLSearchParams({
    q,
    fields,
    pageSize: String(pageSize),
    orderBy: mapOrderBy(sort),
    supportsAllDrives: 'true',
    includeItemsFromAllDrives: 'true',
  });
  if (pageToken) params.set('pageToken', pageToken);

  const listData = await driveJson(`${DRIVE_API_BASE}/files?${params.toString()}`, token);
  const rawFiles = Array.isArray(listData.files) ? listData.files : [];

  const serialized = rawFiles.map((f) => serializeItem(f, config));
  const folders = serialized.filter((item) => item.type === 'folder');
  const files = serialized.filter((item) => item.type === 'file');

  // Apenas categorias reais presentes nesta pasta
  const categoriesSet = new Set(serialized.map((item) => item.category));
  const payload = {
    folder: {
      id: folderMeta.id,
      name: folderMeta.name,
      ancestors: confinement.chain,
    },
    folders,
    files,
    items: [...folders, ...files],
    nextPageToken: listData.nextPageToken || null,
    counts: {
      folders: folders.length,
      files: files.length,
      total: serialized.length,
    },
    categoriesPresent: Array.from(categoriesSet),
    fetchedAt: formatDateTz(new Date().toISOString(), config.timeZone),
  };

  pruneCache(folderPageCache, 400);
  folderPageCache.set(cacheKey, { data: payload, expiresAt: now + FOLDER_CACHE_TTL_MS });

  return jsonResponse(
    payload,
    200,
    { 'Cache-Control': bypassCache ? 'no-store' : 'public, max-age=60' },
    corsHeaders
  );
}

async function handleSearch(url, config, corsHeaders) {
  if (!config.configured) {
    return errorResponse(
      'CREDENTIALS_MISSING',
      'Configure GOOGLE_SERVICE_ACCOUNT_JSON nos Secrets para pesquisar na biblioteca.',
      503,
      corsHeaders
    );
  }

  const rawQuery = String(url.searchParams.get('q') || '').trim();
  if (!rawQuery) {
    return jsonResponse({ query: '', results: [], nextPageToken: null }, 200, {}, corsHeaders);
  }
  if (rawQuery.length > 120) {
    return errorResponse('QUERY_TOO_LONG', 'A pesquisa deve ter no máximo 120 caracteres.', 400, corsHeaders);
  }

  const scope = url.searchParams.get('scope') === 'folder' ? 'folder' : 'global';
  const scopeFolderId = url.searchParams.get('folderId') || config.rootFolderId;
  const pageToken = url.searchParams.get('pageToken') || '';

  if (!isValidDriveId(scopeFolderId)) {
    return errorResponse('INVALID_ID', 'Identificador de pasta para pesquisa inválido.', 400, corsHeaders);
  }

  const token = await getAccessToken(config);

  // Garante que a pasta de escopo também está dentro da raiz autorizada
  if (scope === 'folder') {
    const scopeCheck = await resolveConfinement(scopeFolderId, config.rootFolderId, token);
    if (!scopeCheck.inside) {
      return errorResponse('FORBIDDEN_SCOPE', 'Pasta fora da biblioteca autorizada.', 403, corsHeaders);
    }
  }

  const escapedQuery = rawQuery.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
  const q = `trashed = false and name contains '${escapedQuery}'`;
  const fields =
    'nextPageToken,files(id,name,mimeType,parents,size,modifiedTime,hasThumbnail,thumbnailLink,webViewLink,imageMediaMetadata(width,height))';

  const targetAnchorId = scope === 'folder' ? scopeFolderId : config.rootFolderId;
  const verifiedResults = [];
  let currentToken = pageToken;
  let pagesChecked = 0;

  // Coleta até MAX_SEARCH_RESULTS itens que pertençam comprovadamente à árvore da biblioteca
  while (verifiedResults.length < MAX_SEARCH_RESULTS && pagesChecked < 3) {
    const params = new URLSearchParams({
      q,
      fields,
      pageSize: '80',
      orderBy: 'folder,name_natural',
      supportsAllDrives: 'true',
      includeItemsFromAllDrives: 'true',
    });
    if (currentToken) params.set('pageToken', currentToken);

    const listData = await driveJson(`${DRIVE_API_BASE}/files?${params.toString()}`, token);
    const candidates = Array.isArray(listData.files) ? listData.files : [];

    // Validação em lotes concorrentes controlados
    const checks = await Promise.all(
      candidates.map(async (item) => {
        if (item.id === targetAnchorId) return null;
        try {
          const check = await resolveConfinement(item.id, targetAnchorId, token);
          if (!check.inside) return null;
          // Remove o próprio item do final para montar o caminho das pastas pai
          const parentNames = check.chain.slice(0, -1).map((node) => node.name);
          return serializeItem(item, config, parentNames);
        } catch {
          return null;
        }
      })
    );

    for (const verified of checks) {
      if (verified && verifiedResults.length < MAX_SEARCH_RESULTS) {
        verifiedResults.push(verified);
      }
    }

    currentToken = listData.nextPageToken || '';
    pagesChecked += 1;
    if (!currentToken) break;
  }

  return jsonResponse(
    {
      query: rawQuery,
      scope,
      folderId: targetAnchorId,
      results: verifiedResults,
      total: verifiedResults.length,
      nextPageToken: currentToken || null,
      categoriesPresent: Array.from(new Set(verifiedResults.map((r) => r.category))),
    },
    200,
    { 'Cache-Control': 'public, max-age=30' },
    corsHeaders
  );
}

async function handleFileThumbnail(fileId, config, corsHeaders) {
  if (!config.configured) {
    return errorResponse('CREDENTIALS_MISSING', 'Credenciais não configuradas.', 503, corsHeaders);
  }
  if (!isValidDriveId(fileId)) {
    return errorResponse('INVALID_ID', 'Identificador de arquivo inválido.', 400, corsHeaders);
  }

  const token = await getAccessToken(config);
  const confinement = await resolveConfinement(fileId, config.rootFolderId, token);
  if (!confinement.inside) {
    return errorResponse('FORBIDDEN_SCOPE', 'Este arquivo não pertence à biblioteca.', 403, corsHeaders);
  }

  const meta = await getItemMeta(fileId, token);
  if (meta.mimeType === FOLDER_MIME) {
    return errorResponse('NOT_A_FILE', 'Pastas não possuem miniatura de arquivo.', 400, corsHeaders);
  }

  let upstream = null;
  if (meta.thumbnailLink) {
    // Aumenta resolução da miniatura quando suportado pelo Googleusercontent (=s640)
    const thumbUrl = meta.thumbnailLink.replace(/=s\d+$/, '=s640');
    upstream = await driveFetch(thumbUrl, token);
    if (!upstream.ok) {
      upstream = await driveFetch(meta.thumbnailLink, token);
    }
  } else if (String(meta.mimeType || '').startsWith('image/') && Number(meta.size || 0) <= 6 * 1024 * 1024) {
    upstream = await driveFetch(
      `${DRIVE_API_BASE}/files/${encodeURIComponent(fileId)}?alt=media&supportsAllDrives=true`,
      token
    );
  }

  if (!upstream || !upstream.ok) {
    return errorResponse('THUMBNAIL_UNAVAILABLE', 'Miniatura indisponível para este item.', 404, corsHeaders);
  }

  const headers = new Headers(corsHeaders);
  headers.set('Content-Type', upstream.headers.get('Content-Type') || 'image/jpeg');
  headers.set('Cache-Control', 'public, max-age=3600');
  headers.set('X-Content-Type-Options', 'nosniff');

  return new Response(upstream.body, { status: 200, headers });
}

async function handleFileProxy(fileId, mode, request, config, corsHeaders) {
  if (!config.configured) {
    return errorResponse('CREDENTIALS_MISSING', 'Credenciais não configuradas.', 503, corsHeaders);
  }
  if (!isValidDriveId(fileId)) {
    return errorResponse('INVALID_ID', 'Identificador de arquivo inválido.', 400, corsHeaders);
  }

  const token = await getAccessToken(config);
  const confinement = await resolveConfinement(fileId, config.rootFolderId, token);
  if (!confinement.inside) {
    return errorResponse('FORBIDDEN_SCOPE', 'Este item não pertence à biblioteca.', 403, corsHeaders);
  }

  const meta = await getItemMeta(fileId, token);

  if (meta.mimeType === FOLDER_MIME) {
    return errorResponse(
      'FOLDER_DOWNLOAD_UNSUPPORTED',
      'Pastas inteiras não são compactadas para preservar desempenho em bibliotecas acima de 1 TB. Abra a pasta e baixe os arquivos individualmente.',
      400,
      corsHeaders
    );
  }

  const exportRule = WORKSPACE_EXPORTS[meta.mimeType];
  let driveUrl;
  let finalFilename = sanitizeDownloadFilename(meta.name);
  let fallbackMime = meta.mimeType || 'application/octet-stream';

  if (exportRule) {
    const targetMime = mode === 'preview' ? exportRule.previewMimeType : exportRule.mimeType;
    const targetExt = mode === 'preview' ? '.pdf' : exportRule.ext;
    driveUrl = `${DRIVE_API_BASE}/files/${encodeURIComponent(fileId)}/export?mimeType=${encodeURIComponent(targetMime)}`;
    finalFilename = sanitizeDownloadFilename(withExtension(meta.name, targetExt));
    fallbackMime = targetMime;
  } else {
    driveUrl = `${DRIVE_API_BASE}/files/${encodeURIComponent(fileId)}?alt=media&supportsAllDrives=true`;
  }

  const fetchHeaders = {};
  const rangeHeader = request.headers.get('Range');
  if (rangeHeader && mode === 'preview' && !exportRule) {
    fetchHeaders['Range'] = rangeHeader;
  }

  const upstream = await driveFetch(driveUrl, token, { headers: fetchHeaders });

  if (!upstream.ok && upstream.status !== 206) {
    return errorResponse(
      'UPSTREAM_FILE_ERROR',
      'Não foi possível transmitir este arquivo do Google Drive no momento.',
      upstream.status === 404 ? 404 : 502,
      corsHeaders
    );
  }

  const headers = new Headers(corsHeaders);
  const rawContentType = upstream.headers.get('Content-Type') || fallbackMime;

  // Bloqueia execução de scripts em prévia caso o arquivo seja HTML ou SVG enviado ao Drive
  if (mode === 'preview' && (rawContentType.includes('text/html') || rawContentType.includes('image/svg+xml'))) {
    headers.set('Content-Security-Policy', "default-src 'none'; img-src data:; style-src 'unsafe-inline';");
    headers.set('Content-Type', rawContentType.includes('text/html') ? 'text/plain; charset=utf-8' : rawContentType);
  } else {
    headers.set('Content-Type', rawContentType);
  }

  const contentLength = upstream.headers.get('Content-Length');
  if (contentLength) headers.set('Content-Length', contentLength);

  const contentRange = upstream.headers.get('Content-Range');
  if (contentRange) headers.set('Content-Range', contentRange);

  const acceptRanges = upstream.headers.get('Accept-Ranges');
  if (acceptRanges || (!exportRule && mode === 'preview')) {
    headers.set('Accept-Ranges', acceptRanges || 'bytes');
  }

  const asciiName = finalFilename.replace(/[^\x20-\x7E]/g, '_');
  const encodedName = encodeURIComponent(finalFilename);
  const dispositionType = mode === 'download' ? 'attachment' : 'inline';
  headers.set('Content-Disposition', `${dispositionType}; filename="${asciiName}"; filename*=UTF-8''${encodedName}`);
  headers.set('X-Content-Type-Options', 'nosniff');
  headers.set('Cache-Control', mode === 'download' ? 'private, no-store' : 'private, max-age=300');

  return new Response(upstream.body, {
    status: upstream.status,
    headers,
  });
}

async function handleGetFileMeta(fileId, config, corsHeaders) {
  if (!config.configured) {
    return errorResponse('CREDENTIALS_MISSING', 'Credenciais não configuradas.', 503, corsHeaders);
  }
  if (!isValidDriveId(fileId)) {
    return errorResponse('INVALID_ID', 'Identificador de arquivo inválido.', 400, corsHeaders);
  }

  const token = await getAccessToken(config);
  const confinement = await resolveConfinement(fileId, config.rootFolderId, token);
  if (!confinement.inside) {
    return errorResponse('FORBIDDEN_SCOPE', 'Este item não pertence à biblioteca.', 403, corsHeaders);
  }

  const meta = await getItemMeta(fileId, token);
  const parentNames = confinement.chain.slice(0, -1).map((node) => node.name);
  return jsonResponse(
    {
      item: serializeItem(meta, config, parentNames),
      ancestors: confinement.chain,
    },
    200,
    { 'Cache-Control': 'public, max-age=120' },
    corsHeaders
  );
}

async function handleGetUpdates(url, config, corsHeaders) {
  if (!config.configured) {
    return errorResponse(
      'CREDENTIALS_MISSING',
      'Credenciais da Conta de Serviço do Google Drive ainda não configuradas no ambiente.',
      503,
      corsHeaders
    );
  }

  const rawLimit = Number(url.searchParams.get('limit') || 12);
  const limit = Math.min(24, Math.max(1, Number.isFinite(rawLimit) ? rawLimit : 12));
  const bypassCache = url.searchParams.get('refresh') === '1';

  const cacheKey = `updates:${config.rootFolderId}:${limit}`;
  const now = Date.now();
  if (!bypassCache) {
    const cached = folderPageCache.get(cacheKey);
    if (cached && cached.expiresAt > now) {
      return jsonResponse(cached.data, 200, { 'Cache-Control': 'public, max-age=60' }, corsHeaders);
    }
  }

  const token = await getAccessToken(config);
  const q = `trashed = false and mimeType != '${FOLDER_MIME}'`;
  const fields =
    'nextPageToken,files(id,name,mimeType,parents,size,createdTime,modifiedTime,hasThumbnail,thumbnailLink,webViewLink,imageMediaMetadata(width,height))';

  const verifiedUpdates = [];
  let pageToken = '';
  let pagesChecked = 0;

  while (verifiedUpdates.length < limit && pagesChecked < 3) {
    const params = new URLSearchParams({
      q,
      fields,
      pageSize: '40',
      orderBy: 'createdTime desc',
      supportsAllDrives: 'true',
      includeItemsFromAllDrives: 'true',
    });
    if (pageToken) params.set('pageToken', pageToken);

    const listData = await driveJson(`${DRIVE_API_BASE}/files?${params.toString()}`, token);
    const candidates = Array.isArray(listData.files) ? listData.files : [];

    const checks = await Promise.all(
      candidates.map(async (item) => {
        try {
          const check = await resolveConfinement(item.id, config.rootFolderId, token, bypassCache);
          if (!check.inside) return null;
          const parentNames = check.chain.slice(0, -1).map((node) => node.name);
          return serializeItem(item, config, parentNames);
        } catch {
          return null;
        }
      })
    );

    for (const item of checks) {
      if (item && verifiedUpdates.length < limit) {
        verifiedUpdates.push(item);
      }
    }

    pageToken = listData.nextPageToken || '';
    pagesChecked += 1;
    if (!pageToken) break;
  }

  const payload = {
    updates: verifiedUpdates,
    total: verifiedUpdates.length,
    fetchedAt: formatDateTz(new Date().toISOString(), config.timeZone),
  };

  pruneCache(folderPageCache, 400);
  folderPageCache.set(cacheKey, { data: payload, expiresAt: now + FOLDER_CACHE_TTL_MS });

  return jsonResponse(
    payload,
    200,
    { 'Cache-Control': bypassCache ? 'no-store' : 'public, max-age=60' },
    corsHeaders
  );
}

/**
 * Roteador principal da API — usado diretamente pelo Cloudflare Worker e pelo servidor Express de preview.
 */
export async function handleApiRequest(request, env = {}) {
  const url = new URL(request.url);
  const config = getConfig(env);
  const corsHeaders = buildCorsHeaders(request, config);

  if (request.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: corsHeaders });
  }

  if (request.method !== 'GET' && request.method !== 'HEAD') {
    return errorResponse('METHOD_NOT_ALLOWED', 'Operação somente leitura permitida.', 405, corsHeaders);
  }

  const path = url.pathname;
  const isMediaRoute =
    path.endsWith('/thumbnail') || path.endsWith('/preview') || path.endsWith('/download');

  const rate = checkRateLimit(request, isMediaRoute ? 'media' : 'api', isMediaRoute ? 320 : 140);
  if (!rate.allowed) {
    return errorResponse(
      'RATE_LIMITED',
      'Muitas requisições em sequência. Aguarde alguns segundos e tente novamente.',
      429,
      corsHeaders
    );
  }

  try {
    if (path === '/api/health') {
      return jsonResponse({ ok: true, configured: config.configured }, 200, {}, corsHeaders);
    }

    if (path === '/api/library') {
      return await handleGetLibrary(config, corsHeaders);
    }

    if (path === '/api/updates') {
      return await handleGetUpdates(url, config, corsHeaders);
    }

    if (path === '/api/search') {
      return await handleSearch(url, config, corsHeaders);
    }

    const folderMatch = path.match(/^\/api\/folders\/([^/]+)$/);
    if (folderMatch) {
      return await handleGetFolder(decodeURIComponent(folderMatch[1]), url, config, corsHeaders);
    }

    const fileActionMatch = path.match(/^\/api\/files\/([^/]+)\/(thumbnail|preview|download)$/);
    if (fileActionMatch) {
      const fileId = decodeURIComponent(fileActionMatch[1]);
      const action = fileActionMatch[2];
      if (action === 'thumbnail') {
        return await handleFileThumbnail(fileId, config, corsHeaders);
      }
      return await handleFileProxy(fileId, action, request, config, corsHeaders);
    }

    const fileMetaMatch = path.match(/^\/api\/files\/([^/]+)$/);
    if (fileMetaMatch) {
      return await handleGetFileMeta(decodeURIComponent(fileMetaMatch[1]), config, corsHeaders);
    }

    return errorResponse('ROUTE_NOT_FOUND', 'Endpoint não encontrado.', 404, corsHeaders);
  } catch (err) {
    if (err instanceof DriveError) {
      return errorResponse(err.code, err.message, err.status, corsHeaders);
    }
    return errorResponse(
      'INTERNAL_ERROR',
      'Erro interno ao processar a solicitação na biblioteca.',
      500,
      corsHeaders
    );
  }
}

/**
 * Entrypoint oficial para Cloudflare Workers (wrangler deploy).
 */
export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);

    if (url.pathname.startsWith('/api/')) {
      // Aproveita Cloudflare Cache API apenas para listagens JSON públicas em GET
      const canEdgeCache =
        typeof caches !== 'undefined' &&
        caches.default &&
        request.method === 'GET' &&
        (url.pathname === '/api/library' ||
          url.pathname === '/api/updates' ||
          url.pathname.startsWith('/api/folders/')) &&
        url.searchParams.get('refresh') !== '1';

      if (canEdgeCache) {
        const cacheKey = new Request(url.toString(), { method: 'GET' });
        const cachedRes = await caches.default.match(cacheKey);
        if (cachedRes) return cachedRes;

        const freshRes = await handleApiRequest(request, env);
        if (freshRes.ok) {
          ctx.waitUntil(caches.default.put(cacheKey, freshRes.clone()));
        }
        return freshRes;
      }

      return handleApiRequest(request, env);
    }

    if (env.ASSETS) {
      return env.ASSETS.fetch(request);
    }

    return new Response('Biblioteca Digital Lucker Worker ativo.', { status: 200 });
  },
};
