const http = require('http');
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const PORT = Number(process.env.PORT) || 3000;
const HOST = process.env.HOST || '0.0.0.0';
const PUBLIC_DIR = path.join(__dirname, 'public');
const BUNDLED_UPLOADS_DIR = path.join(PUBLIC_DIR, 'uploads');
const BUNDLED_DB_PATH = path.join(__dirname, 'data', 'db.json');

const STORAGE_DIR = String(process.env.STORAGE_DIR || process.env.RAILWAY_VOLUME_MOUNT_PATH || '').trim();
const DATA_DIR = String(process.env.DATA_DIR || (STORAGE_DIR ? STORAGE_DIR : path.join(__dirname, 'data'))).trim();
const UPLOADS_DIR = path.resolve(
  String(process.env.UPLOADS_DIR || (STORAGE_DIR ? path.join(STORAGE_DIR, 'uploads') : BUNDLED_UPLOADS_DIR)).trim()
);
const DB_PATH = path.resolve(path.join(DATA_DIR, 'db.json'));
const IS_EXTERNAL_STORAGE = Boolean(STORAGE_DIR || process.env.DATA_DIR || process.env.UPLOADS_DIR);
const DEPLOY_BUNDLES_DIR = path.resolve(process.env.DEPLOY_BUNDLES_DIR || path.join(__dirname, '..', 'deploy-bundles'));

const ADMIN_PASSCODE = process.env.ADMIN_PASSCODE || 'media2026';
const SERVER_STARTED_AT = Date.now();

function initStorage() {
  fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });

  if (!fs.existsSync(DB_PATH)) {
    if (fs.existsSync(BUNDLED_DB_PATH)) {
      fs.copyFileSync(BUNDLED_DB_PATH, DB_PATH);
    } else {
      fs.writeFileSync(DB_PATH, JSON.stringify({ studio: {}, projects: [], inquiries: [] }, null, 2), 'utf-8');
    }
  }

  const resolvedBundledUploads = path.resolve(BUNDLED_UPLOADS_DIR);
  if (UPLOADS_DIR !== resolvedBundledUploads && fs.existsSync(resolvedBundledUploads)) {
    try {
      const files = fs.readdirSync(resolvedBundledUploads);
      for (const name of files) {
        if (name.startsWith('.')) continue;
        const src = path.join(resolvedBundledUploads, name);
        const dest = path.join(UPLOADS_DIR, name);
        try {
          if (!fs.existsSync(dest) && fs.statSync(src).isFile()) {
            fs.copyFileSync(src, dest);
          }
        } catch {}
      }
    } catch {}
  }
}

initStorage();

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
  '.mp4': 'video/mp4',
  '.m4v': 'video/mp4',
  '.webm': 'video/webm',
  '.mov': 'video/quicktime',
  '.ico': 'image/x-icon'
};

function sanitizeVideos(rawList) {
  if (!Array.isArray(rawList)) return [];
  return rawList
    .map((v, idx) => {
      if (!v || !v.url) return null;
      return {
        id: String(v.id || `vid-${Date.now()}-${idx}`).trim(),
        title: String(v.title || `Video ${idx + 1}`).trim(),
        kind: String(v.kind || 'file').trim(),
        url: String(v.url).trim(),
        mimeType: String(v.mimeType || 'video/mp4').trim(),
        durationText: String(v.durationText || '').trim(),
        poster: String(v.poster || '').trim()
      };
    })
    .filter(Boolean);
}

let dbCacheJson = '';
let dbCacheMtimeMs = -1;

function readDb() {
  const stat = fs.statSync(DB_PATH);
  if (dbCacheJson && stat.mtimeMs === dbCacheMtimeMs) {
    return JSON.parse(dbCacheJson);
  }
  const raw = fs.readFileSync(DB_PATH, 'utf-8');
  JSON.parse(raw); // kiểm tra tính toàn vẹn trước khi lưu cache
  dbCacheJson = raw;
  dbCacheMtimeMs = stat.mtimeMs;
  return JSON.parse(raw);
}

function writeDb(data) {
  const serialized = JSON.stringify(data, null, 2);
  const tmpPath = `${DB_PATH}.tmp-${process.pid}`;
  fs.writeFileSync(tmpPath, serialized, 'utf-8');
  fs.renameSync(tmpPath, DB_PATH);
  dbCacheJson = serialized;
  try {
    dbCacheMtimeMs = fs.statSync(DB_PATH).mtimeMs;
  } catch {
    dbCacheMtimeMs = -1;
  }
}

function sendJson(res, status, payload, req = null) {
  if (res.headersSent || res.writableEnded) {
    try { res.end(); } catch {}
    return;
  }
  const raw = Buffer.from(JSON.stringify(payload), 'utf-8');
  const acceptEnc = req ? String(req.headers['accept-encoding'] || '') : '';
  if (raw.length > 1024 && /\bgzip\b/i.test(acceptEnc)) {
    const zipped = zlib.gzipSync(raw, { level: 6 });
    res.writeHead(status, {
      'Content-Type': 'application/json; charset=utf-8',
      'Content-Encoding': 'gzip',
      'Content-Length': zipped.length,
      'Vary': 'Accept-Encoding',
      'Cache-Control': 'no-store'
    });
    res.end(zipped);
    return;
  }
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': raw.length,
    'Cache-Control': 'no-store'
  });
  res.end(raw);
}

function pipeFileSafely(filePath, opts, res, transform = null) {
  const stream = opts ? fs.createReadStream(filePath, opts) : fs.createReadStream(filePath);
  const cleanupErr = () => {
    if (!res.headersSent) {
      try { res.writeHead(500); } catch {}
    }
    try { res.end(); } catch {}
  };
  stream.on('error', cleanupErr);
  res.on('close', () => {
    try { stream.destroy(); } catch {}
  });
  if (transform) {
    transform.on('error', cleanupErr);
    stream.pipe(transform).pipe(res);
  } else {
    stream.pipe(res);
  }
}

function parseBody(req, limitBytes = 150 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    let total = 0;
    const chunks = [];
    req.on('data', (chunk) => {
      total += chunk.length;
      if (total > limitBytes) {
        reject(new Error('Dữ liệu tải lên quá lớn (tối đa 150MB mỗi lượt).'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      try {
        const text = Buffer.concat(chunks).toString('utf-8');
        resolve(text ? JSON.parse(text) : {});
      } catch (err) {
        reject(new Error('Dữ liệu JSON không hợp lệ.'));
      }
    });
    req.on('error', reject);
  });
}

function getActivePasscode(db) {
  const custom = db && db.admin && typeof db.admin.passcode === 'string'
    ? db.admin.passcode.trim()
    : '';
  return custom || ADMIN_PASSCODE;
}

function isAdminAuthorized(req, db = null, urlObj = null) {
  let token = String(req.headers['x-admin-passcode'] || '').trim();
  if (!token) {
    try {
      const parsed = urlObj || new URL(req.url, `http://${req.headers.host || 'localhost:' + PORT}`);
      token = String(parsed.searchParams.get('owner_key') || '').trim();
    } catch {}
  }
  if (!token) return false;
  const activeDb = db || readDb();
  const activePass = getActivePasscode(activeDb);
  if (token === activePass) return true;
  if (process.env.ADMIN_PASSCODE && token === process.env.ADMIN_PASSCODE) return true;
  return false;
}

function isBuiltinSampleId(id) {
  return /^prj-(?:0[1-9]|1[0-4])$/.test(String(id || '').trim());
}

const server = http.createServer(async (req, res) => {
  let pathname = req.url || '/';
  res.on('finish', () => {
    if (pathname !== '/healthz') {
      console.log(`[HTTP] ${req.method} ${pathname} -> ${res.statusCode}`);
    }
  });

  try {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, HEAD, POST, PUT, PATCH, DELETE, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, x-admin-passcode, x-file-ext');
    res.setHeader('Access-Control-Max-Age', '86400');
    if (req.method === 'OPTIONS') {
      res.writeHead(204);
      return res.end();
    }

    const urlObj = new URL(req.url || '/', 'http://localhost');
    pathname = urlObj.pathname;

    if (pathname === '/healthz' && (req.method === 'GET' || req.method === 'HEAD')) {
      const payload = JSON.stringify({
        ok: true,
        status: 'healthy',
        uptimeSec: Math.round((Date.now() - SERVER_STARTED_AT) / 1000)
      });
      res.writeHead(200, {
        'Content-Type': 'application/json; charset=utf-8',
        'Content-Length': Buffer.byteLength(payload),
        'Cache-Control': 'no-store'
      });
      return res.end(req.method === 'HEAD' ? undefined : payload);
    }
    // Public / Owner-aware API: get portfolio data (projects + studio)
    if (pathname === '/api/portfolio' && req.method === 'GET') {
      const db = readDb();
      const isOwner = isAdminAuthorized(req, db, urlObj);
      const visibleProjects = isOwner
        ? db.projects
        : (db.projects || []).filter((p) => !p.hidden);
      return sendJson(res, 200, {
        studio: db.studio,
        projects: visibleProjects,
        isOwner,
        role: isOwner ? 'OWNER_ROOT' : 'GUEST',
        inquiriesCount: isOwner ? (db.inquiries || []).length : undefined
      }, req);
    }

    // Super-Admin API: System Health & Storage Diagnostics
    if (pathname === '/api/admin/health' && req.method === 'GET') {
      const db = readDb();
      if (!isAdminAuthorized(req, db, urlObj)) return sendJson(res, 401, { error: 'Chưa xác thực quyền Chủ sở hữu.' });
      const projects = db.projects || [];
      let totalPhotosCount = 0;
      let totalVideosCount = 0;
      let customProjectsCount = 0;
      let hiddenCount = 0;
      let pinnedCount = 0;
      for (const p of projects) {
        if (!isBuiltinSampleId(p.id)) customProjectsCount++;
        if (p.hidden) hiddenCount++;
        if (p.pinned) pinnedCount++;
        if (Array.isArray(p.gallery)) totalPhotosCount += p.gallery.length;
        else if (p.thumbnail && p.mediaType !== 'video') totalPhotosCount += 1;
        if (Array.isArray(p.videos) && p.videos.length) totalVideosCount += p.videos.length;
        else if (p.mediaType === 'video' && p.mediaUrl) totalVideosCount += 1;
      }
      let uploadsFileCount = 0;
      let uploadsBytes = 0;
      const seenUploadNames = new Set();
      const scanUploadDir = (dirPath) => {
        try {
          if (!fs.existsSync(dirPath)) return;
          const names = fs.readdirSync(dirPath);
          for (const name of names) {
            if (name.startsWith('.') || seenUploadNames.has(name)) continue;
            try {
              const st = fs.statSync(path.join(dirPath, name));
              if (st.isFile()) {
                seenUploadNames.add(name);
                uploadsFileCount++;
                uploadsBytes += st.size;
              }
            } catch {}
          }
        } catch {}
      };
      scanUploadDir(UPLOADS_DIR);
      if (UPLOADS_DIR !== path.resolve(BUNDLED_UPLOADS_DIR)) {
        scanUploadDir(BUNDLED_UPLOADS_DIR);
      }
      let dbBytes = 0;
      try { dbBytes = fs.statSync(DB_PATH).size; } catch {}
      const hasDeployBundles = fs.existsSync(path.join(DEPLOY_BUNDLES_DIR, 'trinh-quoc-kien-media-website.zip'));
      return sendJson(res, 200, {
        ok: true,
        role: 'OWNER_ROOT',
        storageMode: IS_EXTERNAL_STORAGE ? 'PERSISTENT_VOLUME' : 'LOCAL_FILESYSTEM',
        hasDeployBundles,
        uptimeSec: Math.round((Date.now() - SERVER_STARTED_AT) / 1000),
        projectsCount: projects.length,
        customProjectsCount,
        hiddenCount,
        pinnedCount,
        totalPhotosCount,
        totalVideosCount,
        inquiriesCount: (db.inquiries || []).length,
        uploadsFileCount,
        uploadsTotalMB: Number((uploadsBytes / (1024 * 1024)).toFixed(2)),
        dbSizeKB: Number((dbBytes / 1024).toFixed(1)),
        serverTime: new Date().toISOString()
      }, req);
    }

const BUNDLE_FILES = {
  core: { filename: 'trinh-quoc-kien-media-code-cot-loi.zip', mime: 'application/zip' },
  full: { filename: 'trinh-quoc-kien-media-website.zip', mime: 'application/zip' },
  web: { filename: 'trinh-quoc-kien-media-web-upload.zip', mime: 'application/zip' },
  uploads1: { filename: 'uploads-anh-goc-phan-1.zip', mime: 'application/zip' },
  uploads2: { filename: 'uploads-anh-goc-phan-2.zip', mime: 'application/zip' },
  uploads3: { filename: 'uploads-anh-goc-phan-3.zip', mime: 'application/zip' },
  uploads4: { filename: 'uploads-anh-goc-phan-4.zip', mime: 'application/zip' },
  backup: { filename: 'trinh-quoc-kien-media-full-backup.json', mime: 'application/json; charset=utf-8' }
};

    // Super-Admin API: Tải gói triển khai Website (.ZIP) hoặc bản sao lưu di động kèm ảnh gốc (.JSON)
    if (pathname === '/api/admin/deploy-bundle' && req.method === 'GET') {
      const db = readDb();
      if (!isAdminAuthorized(req, db, urlObj)) {
        return sendJson(res, 401, { error: 'Chưa xác thực quyền Chủ sở hữu.' });
      }
      const kind = String(urlObj.searchParams.get('kind') || 'full').trim().toLowerCase();
      const entry = Object.prototype.hasOwnProperty.call(BUNDLE_FILES, kind) ? BUNDLE_FILES[kind] : null;
      if (!entry) {
        return sendJson(res, 400, { error: 'Loại gói tải không hợp lệ.' });
      }

      if (kind !== 'backup') {
        const zipPath = path.join(DEPLOY_BUNDLES_DIR, entry.filename);
        if (!fs.existsSync(zipPath)) {
          return sendJson(res, 404, { error: 'Gói ZIP triển khai chỉ có sẵn trên môi trường đóng gói ban đầu.' });
        }
        const st = fs.statSync(zipPath);
        res.writeHead(200, {
          'Content-Type': entry.mime,
          'Content-Length': st.size,
          'Content-Disposition': `attachment; filename="${entry.filename}"`,
          'Cache-Control': 'no-store'
        });
        pipeFileSafely(zipPath, null, res);
        return;
      }

      const prebuiltPath = path.join(DEPLOY_BUNDLES_DIR, entry.filename);
      let usePrebuilt = false;
      if (!IS_EXTERNAL_STORAGE && fs.existsSync(prebuiltPath)) {
        try {
          if (fs.statSync(DB_PATH).mtimeMs <= fs.statSync(prebuiltPath).mtimeMs) {
            usePrebuilt = true;
          }
        } catch {}
      }
      if (usePrebuilt) {
        const st = fs.statSync(prebuiltPath);
        res.writeHead(200, {
          'Content-Type': entry.mime,
          'Content-Length': st.size,
          'Content-Disposition': `attachment; filename="${entry.filename}"`,
          'Cache-Control': 'no-store'
        });
        pipeFileSafely(prebuiltPath, null, res);
        return;
      }

      const embedCache = new Map();
      const resolvedBundled = path.resolve(BUNDLED_UPLOADS_DIR);
      const embedUploadUrl = (val) => {
        const s = String(val || '').trim();
        if (!s.startsWith('/uploads/')) return s;
        if (embedCache.has(s)) return embedCache.get(s);
        const safeName = path.basename(s.split('?')[0]);
        const ext = path.extname(safeName).toLowerCase();
        const mimeMap = { '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp' };
        const mime = mimeMap[ext];
        if (!mime) {
          embedCache.set(s, s);
          return s;
        }
        const candidates = [path.join(UPLOADS_DIR, safeName)];
        if (UPLOADS_DIR !== resolvedBundled) candidates.push(path.join(resolvedBundled, safeName));
        for (const cand of candidates) {
          try {
            if (fs.existsSync(cand)) {
              const st = fs.statSync(cand);
              if (st.isFile() && st.size <= 15 * 1024 * 1024) {
                const dataUri = `data:${mime};base64,${fs.readFileSync(cand).toString('base64')}`;
                embedCache.set(s, dataUri);
                return dataUri;
              }
            }
          } catch {}
        }
        embedCache.set(s, s);
        return s;
      };

      const clonedStudio = { ...(db.studio || {}) };
      if (clonedStudio.logoUrl) clonedStudio.logoUrl = embedUploadUrl(clonedStudio.logoUrl);
      if (clonedStudio.heroCoverUrl) clonedStudio.heroCoverUrl = embedUploadUrl(clonedStudio.heroCoverUrl);

      const clonedProjects = (db.projects || []).map((p) => ({
        ...p,
        thumbnail: embedUploadUrl(p.thumbnail),
        gallery: Array.isArray(p.gallery) ? p.gallery.map(embedUploadUrl) : p.gallery,
        videos: Array.isArray(p.videos)
          ? p.videos.map((v) => ({ ...v, poster: embedUploadUrl(v.poster) }))
          : p.videos
      }));

      const payload = JSON.stringify({
        exportedAt: new Date().toISOString(),
        format: 'trinh-quoc-kien-media-portable-backup-v1',
        studio: clonedStudio,
        projects: clonedProjects,
        inquiries: db.inquiries || []
      });
      const buf = Buffer.from(payload, 'utf-8');
      res.writeHead(200, {
        'Content-Type': entry.mime,
        'Content-Length': buf.length,
        'Content-Disposition': `attachment; filename="${entry.filename}"`,
        'Cache-Control': 'no-store'
      });
      res.end(buf);
      return;
    }

    // Super-Admin API: Tải từng mảnh 2MB (/api/admin/deploy-chunk) để vượt giới hạn proxy & tránh đứt kết nối
    if (pathname === '/api/admin/deploy-chunk' && req.method === 'GET') {
      const db = readDb();
      if (!isAdminAuthorized(req, db, urlObj)) {
        return sendJson(res, 401, { error: 'Chưa xác thực quyền Chủ sở hữu.' });
      }
      if (urlObj.searchParams.get('all') === '1') {
        const bundles = {};
        for (const [k, info] of Object.entries(BUNDLE_FILES)) {
          const fp = path.join(DEPLOY_BUNDLES_DIR, info.filename);
          try {
            if (fs.existsSync(fp)) {
              const st = fs.statSync(fp);
              if (st.isFile()) {
                bundles[k] = {
                  kind: k,
                  filename: info.filename,
                  mime: info.mime,
                  size: st.size
                };
              }
            }
          } catch {}
        }
        return sendJson(res, 200, { ok: true, bundles }, req);
      }

      const kind = String(urlObj.searchParams.get('kind') || '').trim().toLowerCase();
      const entry = Object.prototype.hasOwnProperty.call(BUNDLE_FILES, kind) ? BUNDLE_FILES[kind] : null;
      if (!entry) {
        return sendJson(res, 400, { error: 'Loại gói tải không hợp lệ.' });
      }
      const filePath = path.join(DEPLOY_BUNDLES_DIR, entry.filename);
      if (!fs.existsSync(filePath) || !fs.statSync(filePath).isFile()) {
        return sendJson(res, 404, { error: `Không tìm thấy gói ${entry.filename}.` });
      }
      const st = fs.statSync(filePath);
      if (urlObj.searchParams.get('meta') === '1') {
        return sendJson(res, 200, {
          ok: true,
          kind,
          filename: entry.filename,
          size: st.size,
          mime: entry.mime
        }, req);
      }

      const offset = Math.max(0, parseInt(urlObj.searchParams.get('offset') || '0', 10) || 0);
      const length = Math.min(
        4 * 1024 * 1024,
        Math.max(65536, parseInt(urlObj.searchParams.get('length') || '2097152', 10) || 2097152)
      );
      if (offset >= st.size) {
        res.writeHead(204, { 'Cache-Control': 'no-store' });
        return res.end();
      }
      const end = Math.min(st.size - 1, offset + length - 1);
      const chunkSize = end - offset + 1;
      res.writeHead(200, {
        'Content-Type': 'application/octet-stream',
        'Content-Length': chunkSize,
        'X-Total-Size': String(st.size),
        'Cache-Control': 'no-store'
      });
      pipeFileSafely(filePath, { start: offset, end }, res);
      return;
    }

    // Public API: submit quote inquiry
    if (pathname === '/api/inquiries' && req.method === 'POST') {
      const body = await parseBody(req);
      if (!body.name || !body.contact || !body.message) {
        return sendJson(res, 400, { error: 'Vui lòng điền đầy đủ họ tên, thông tin liên hệ và nội dung yêu cầu.' });
      }
      const db = readDb();
      const inquiry = {
        id: 'inq-' + Date.now(),
        name: String(body.name).trim(),
        contact: String(body.contact).trim(),
        service: String(body.service || 'Tư vấn chung').trim(),
        budget: String(body.budget || 'Chưa xác định').trim(),
        message: String(body.message).trim(),
        note: '',
        status: 'Mới',
        createdAt: new Date().toISOString()
      };
      db.inquiries.unshift(inquiry);
      writeDb(db);
      return sendJson(res, 201, { inquiry });
    }

    // Super-Admin auth check (POST primary + GET fallback for strict proxy/sandbox environments)
    if (pathname === '/api/admin/login' && (req.method === 'POST' || req.method === 'GET')) {
      const body = req.method === 'POST' ? await parseBody(req) : {};
      const db = readDb();
      const candidate = String(
        body.passcode || urlObj.searchParams.get('owner_key') || req.headers['x-admin-passcode'] || ''
      ).trim();
      if (candidate && (candidate === getActivePasscode(db) || (process.env.ADMIN_PASSCODE && candidate === process.env.ADMIN_PASSCODE))) {
        return sendJson(res, 200, {
          ok: true,
          role: 'OWNER_ROOT',
          permissions: ['ALL', 'LIVE_EDIT', 'BULK_CONTROL', 'BRANDING', 'SECURITY_ROOT']
        });
      }
      return sendJson(res, 401, { error: 'Mã quản trị Chủ sở hữu không đúng.' });
    }

    // Super-Admin API: update Owner Root passcode & security settings
    if (pathname === '/api/admin/security' && req.method === 'PUT') {
      const db = readDb();
      if (!isAdminAuthorized(req, db, urlObj)) return sendJson(res, 401, { error: 'Chưa xác thực quyền Chủ sở hữu.' });
      const body = await parseBody(req);
      const nextPass = String(body.newPasscode || '').trim();
      if (nextPass.length < 4) {
        return sendJson(res, 400, { error: 'Mật khẩu Chủ sở hữu mới cần tối thiểu 4 ký tự.' });
      }
      db.admin = {
        ...(db.admin || {}),
        role: 'OWNER_ROOT',
        passcode: nextPass,
        updatedAt: new Date().toISOString()
      };
      writeDb(db);
      return sendJson(res, 200, { ok: true, role: 'OWNER_ROOT' });
    }

    // Admin API: list inquiries
    if (pathname === '/api/admin/inquiries' && req.method === 'GET') {
      const db = readDb();
      if (!isAdminAuthorized(req, db, urlObj)) return sendJson(res, 401, { error: 'Chưa xác thực quản trị.' });
      return sendJson(res, 200, {
        inquiries: db.inquiries || [],
        role: 'OWNER_ROOT'
      });
    }

    // Admin API: clear all inquiries
    if (pathname === '/api/admin/inquiries' && req.method === 'DELETE') {
      const db = readDb();
      if (!isAdminAuthorized(req, db)) return sendJson(res, 401, { error: 'Chưa xác thực quản trị.' });
      const removed = (db.inquiries || []).length;
      db.inquiries = [];
      writeDb(db);
      return sendJson(res, 200, { ok: true, removed });
    }

    // Admin API: update inquiry status / owner note
    if (pathname.startsWith('/api/admin/inquiries/') && req.method === 'PATCH') {
      const db = readDb();
      if (!isAdminAuthorized(req, db)) return sendJson(res, 401, { error: 'Chưa xác thực quản trị.' });
      const id = pathname.split('/').pop();
      const body = await parseBody(req);
      const item = (db.inquiries || []).find((i) => i.id === id);
      if (!item) return sendJson(res, 404, { error: 'Không tìm thấy yêu cầu.' });
      if (body.status !== undefined) item.status = String(body.status);
      if (body.note !== undefined) item.note = String(body.note);
      writeDb(db);
      return sendJson(res, 200, { inquiry: item });
    }

    // Admin API: delete single inquiry
    if (pathname.startsWith('/api/admin/inquiries/') && req.method === 'DELETE') {
      const db = readDb();
      if (!isAdminAuthorized(req, db)) return sendJson(res, 401, { error: 'Chưa xác thực quản trị.' });
      const id = pathname.split('/').pop();
      const before = (db.inquiries || []).length;
      db.inquiries = (db.inquiries || []).filter((i) => i.id !== id);
      if (db.inquiries.length === before) return sendJson(res, 404, { error: 'Không tìm thấy yêu cầu.' });
      writeDb(db);
      return sendJson(res, 200, { ok: true });
    }

    // Super-Admin API: bulk & quick project commands (pin, move, reorder, hide/unhide, duplicate, clear_samples)
    if (pathname === '/api/admin/projects-bulk' && req.method === 'POST') {
      const db = readDb();
      if (!isAdminAuthorized(req, db)) return sendJson(res, 401, { error: 'Chưa xác thực quyền Chủ sở hữu.' });
      const body = await parseBody(req);
      const action = String(body.action || '').trim();

      if (action === 'pin_top') {
        const idx = db.projects.findIndex((p) => p.id === body.id);
        if (idx === -1) return sendJson(res, 404, { error: 'Không tìm thấy sản phẩm.' });
        const [target] = db.projects.splice(idx, 1);
        const nextPinned = body.pinned !== undefined ? Boolean(body.pinned) : true;
        target.pinned = nextPinned;
        if (nextPinned) {
          db.projects.unshift(target);
        } else {
          const firstUnpinned = db.projects.findIndex((p) => !p.pinned);
          if (firstUnpinned === -1) db.projects.push(target);
          else db.projects.splice(firstUnpinned, 0, target);
        }
        writeDb(db);
        return sendJson(res, 200, { ok: true, project: target, total: db.projects.length });
      }

      if (action === 'move') {
        const delta = Number(body.delta) < 0 ? -1 : 1;
        const scope = body.scope || 'all';
        const curIdx = db.projects.findIndex((p) => p.id === body.id);
        if (curIdx === -1) return sendJson(res, 404, { error: 'Không tìm thấy sản phẩm.' });
        const curProj = db.projects[curIdx];
        let swapIdx = -1;
        if (scope === 'same_type') {
          const isVid = curProj.mediaType === 'video';
          for (let i = curIdx + delta; i >= 0 && i < db.projects.length; i += delta) {
            if ((db.projects[i].mediaType === 'video') === isVid) {
              swapIdx = i;
              break;
            }
          }
        } else {
          const candidate = curIdx + delta;
          if (candidate >= 0 && candidate < db.projects.length) swapIdx = candidate;
        }
        if (swapIdx !== -1) {
          const tmp = db.projects[curIdx];
          db.projects[curIdx] = db.projects[swapIdx];
          db.projects[swapIdx] = tmp;
          writeDb(db);
        }
        return sendJson(res, 200, { ok: true, swapped: swapIdx !== -1 });
      }

      if (action === 'reorder' && Array.isArray(body.orderedIds)) {
        const byId = new Map(db.projects.map((p) => [p.id, p]));
        const nextList = [];
        for (const id of body.orderedIds) {
          if (byId.has(id)) {
            nextList.push(byId.get(id));
            byId.delete(id);
          }
        }
        for (const rest of byId.values()) nextList.push(rest);
        db.projects = nextList;
        writeDb(db);
        return sendJson(res, 200, { ok: true, total: db.projects.length });
      }

      if (action === 'toggle_hidden') {
        const item = db.projects.find((p) => p.id === body.id);
        if (!item) return sendJson(res, 404, { error: 'Không tìm thấy sản phẩm.' });
        item.hidden = body.hidden !== undefined ? Boolean(body.hidden) : !item.hidden;
        writeDb(db);
        return sendJson(res, 200, { ok: true, project: item });
      }

      if (action === 'duplicate') {
        const idx = db.projects.findIndex((p) => p.id === body.id);
        if (idx === -1) return sendJson(res, 404, { error: 'Không tìm thấy sản phẩm.' });
        const src = db.projects[idx];
        const copy = {
          ...JSON.parse(JSON.stringify(src)),
          id: 'prj-' + Date.now(),
          title: `${src.title} (Bản sao)`,
          pinned: false
        };
        db.projects.splice(idx + 1, 0, copy);
        writeDb(db);
        return sendJson(res, 201, { ok: true, project: copy, total: db.projects.length });
      }

      if (action === 'clear_samples') {
        const before = db.projects.length;
        db.projects = db.projects.filter((p) => !isBuiltinSampleId(p.id));
        const removed = before - db.projects.length;
        writeDb(db);
        return sendJson(res, 200, { ok: true, removed, total: db.projects.length });
      }

      if (action === 'unhide_all') {
        let count = 0;
        db.projects.forEach((p) => {
          if (p.hidden) { p.hidden = false; count++; }
        });
        writeDb(db);
        return sendJson(res, 200, { ok: true, count });
      }

      if (action === 'delete_many' && Array.isArray(body.ids)) {
        const rmSet = new Set(body.ids.map(String));
        const before = db.projects.length;
        db.projects = db.projects.filter((p) => !rmSet.has(p.id));
        writeDb(db);
        return sendJson(res, 200, { ok: true, removed: before - db.projects.length, total: db.projects.length });
      }

      return sendJson(res, 400, { error: 'Lệnh quản trị hàng loạt không hợp lệ.' });
    }

    // Admin API: create project
    if (pathname === '/api/admin/projects' && req.method === 'POST') {
      const db = readDb();
      if (!isAdminAuthorized(req, db)) return sendJson(res, 401, { error: 'Chưa xác thực quản trị.' });
      const body = await parseBody(req);
      if (!body.title || !body.mediaType) {
        return sendJson(res, 400, { error: 'Thiếu tiêu đề hoặc loại sản phẩm.' });
      }
      const isVideoType = body.mediaType !== 'photo';
      const cleanVideos = sanitizeVideos(body.videos);
      const cleanGallery = Array.isArray(body.gallery)
        ? body.gallery.map((u) => String(u || '').trim()).filter(Boolean)
        : [];
      const chosenThumb = String(
        body.thumbnail ||
        cleanVideos[0]?.poster ||
        cleanGallery[0] ||
        (isVideoType ? '/assets/resort-film.jpg' : '/assets/skincare-photo.jpg')
      ).trim();
      const finalGallery = cleanGallery.length ? cleanGallery : (isVideoType ? [] : [chosenThumb]);
      const project = {
        id: 'prj-' + Date.now(),
        title: String(body.title).trim(),
        mediaType: isVideoType ? 'video' : 'photo',
        category: String(body.category || (isVideoType ? 'Phim quảng cáo' : 'Ảnh sản phẩm')).trim(),
        client: String(body.client || 'Khách hàng cá nhân').trim(),
        location: String(body.location || 'Toàn quốc').trim(),
        crew: String(body.crew || '').trim(),
        year: String(body.year || new Date().getFullYear()).trim(),
        duration: String(body.duration || '').trim(),
        role: String(body.role || 'Sản xuất trọn gói').trim(),
        thumbnail: chosenThumb,
        mediaUrl: String(body.mediaUrl || '').trim(),
        videos: cleanVideos,
        gallery: finalGallery,
        featured: Boolean(body.featured),
        pinned: Boolean(body.pinned),
        hidden: Boolean(body.hidden),
        summary: String(body.summary || '').trim()
      };
      if (project.pinned) {
        db.projects.unshift(project);
      } else {
        const firstUnpinned = db.projects.findIndex((p) => !p.pinned);
        if (firstUnpinned === -1) db.projects.push(project);
        else db.projects.splice(firstUnpinned, 0, project);
      }
      writeDb(db);
      return sendJson(res, 201, { project });
    }

    // Admin API: update project
    if (pathname.startsWith('/api/admin/projects/') && req.method === 'PUT') {
      const db = readDb();
      if (!isAdminAuthorized(req, db)) return sendJson(res, 401, { error: 'Chưa xác thực quản trị.' });
      const id = pathname.split('/').pop();
      const body = await parseBody(req);
      const idx = db.projects.findIndex((p) => p.id === id);
      if (idx === -1) return sendJson(res, 404, { error: 'Không tìm thấy sản phẩm.' });
      const wasPinned = Boolean(db.projects[idx].pinned);
      const nextMediaType = body.mediaType === 'photo' ? 'photo' : (body.mediaType === 'video' ? 'video' : db.projects[idx].mediaType);
      const nextVideos = body.videos !== undefined ? sanitizeVideos(body.videos) : sanitizeVideos(db.projects[idx].videos);
      const nextGallery = Array.isArray(body.gallery)
        ? body.gallery.map((u) => String(u || '').trim()).filter(Boolean)
        : (db.projects[idx].gallery || []);
      const nextThumb = body.thumbnail !== undefined && String(body.thumbnail).trim()
        ? String(body.thumbnail).trim()
        : (nextVideos[0]?.poster || nextGallery[0] || db.projects[idx].thumbnail);
      const nextPinned = body.pinned !== undefined ? Boolean(body.pinned) : wasPinned;
      const updated = {
        ...db.projects[idx],
        title: body.title !== undefined ? String(body.title).trim() : db.projects[idx].title,
        mediaType: nextMediaType,
        category: body.category !== undefined ? String(body.category).trim() : db.projects[idx].category,
        client: body.client !== undefined ? String(body.client).trim() : db.projects[idx].client,
        location: body.location !== undefined ? String(body.location).trim() : (db.projects[idx].location || 'Toàn quốc'),
        crew: body.crew !== undefined ? String(body.crew).trim() : (db.projects[idx].crew || ''),
        year: body.year !== undefined ? String(body.year).trim() : db.projects[idx].year,
        duration: body.duration !== undefined ? String(body.duration).trim() : db.projects[idx].duration,
        role: body.role !== undefined ? String(body.role).trim() : db.projects[idx].role,
        thumbnail: nextThumb,
        mediaUrl: body.mediaUrl !== undefined ? String(body.mediaUrl).trim() : db.projects[idx].mediaUrl,
        videos: nextVideos,
        gallery: nextGallery.length ? nextGallery : (nextMediaType === 'photo' ? [nextThumb] : []),
        featured: body.featured !== undefined ? Boolean(body.featured) : db.projects[idx].featured,
        pinned: nextPinned,
        hidden: body.hidden !== undefined ? Boolean(body.hidden) : Boolean(db.projects[idx].hidden),
        summary: body.summary !== undefined ? String(body.summary).trim() : db.projects[idx].summary
      };
      if (!wasPinned && nextPinned) {
        db.projects.splice(idx, 1);
        db.projects.unshift(updated);
      } else {
        db.projects[idx] = updated;
      }
      writeDb(db);
      return sendJson(res, 200, { project: updated });
    }

    // Admin API: delete project
    if (pathname.startsWith('/api/admin/projects/') && req.method === 'DELETE') {
      const db = readDb();
      if (!isAdminAuthorized(req, db)) return sendJson(res, 401, { error: 'Chưa xác thực quản trị.' });
      const id = pathname.split('/').pop();
      const before = db.projects.length;
      db.projects = db.projects.filter((p) => p.id !== id);
      if (db.projects.length === before) return sendJson(res, 404, { error: 'Không tìm thấy sản phẩm.' });
      writeDb(db);
      return sendJson(res, 200, { ok: true });
    }

    // Admin API: update studio settings
    if (pathname === '/api/admin/studio' && req.method === 'PUT') {
      const db = readDb();
      if (!isAdminAuthorized(req, db)) return sendJson(res, 401, { error: 'Chưa xác thực quản trị.' });
      const body = await parseBody(req);
      db.studio = { ...db.studio, ...body };
      writeDb(db);
      return sendJson(res, 200, { studio: db.studio });
    }

    // Admin API: upload single image (base64 data URI)
    if (pathname === '/api/admin/upload' && req.method === 'POST') {
      if (!isAdminAuthorized(req)) return sendJson(res, 401, { error: 'Chưa xác thực quản trị.' });
      const body = await parseBody(req);
      const match = String(body.dataUrl || '').match(/^data:image\/(png|jpeg|jpg|webp);base64,(.+)$/);
      if (!match) {
        return sendJson(res, 400, { error: 'Chỉ hỗ trợ tải lên ảnh định dạng JPG, PNG hoặc WebP.' });
      }
      const ext = match[1] === 'jpeg' ? 'jpg' : match[1];
      const filename = `upload-${Date.now()}-${Math.random().toString(36).slice(2, 7)}.${ext}`;
      const filepath = path.join(UPLOADS_DIR, filename);
      fs.writeFileSync(filepath, Buffer.from(match[2], 'base64'));
      return sendJson(res, 201, { url: `/uploads/${filename}` });
    }

    // Admin API: stream binary video upload (tối đa 500MB mỗi video)
    if (pathname === '/api/admin/upload-video' && req.method === 'POST') {
      if (!isAdminAuthorized(req)) return sendJson(res, 401, { error: 'Chưa xác thực quản trị.' });
      const rawExt = String(req.headers['x-file-ext'] || 'mp4').toLowerCase().replace(/[^a-z0-9]/g, '');
      const allowedExt = ['mp4', 'webm', 'mov', 'm4v'];
      const ext = allowedExt.includes(rawExt) ? rawExt : 'mp4';
      const maxVideoBytes = 500 * 1024 * 1024;
      const declaredLength = Number(req.headers['content-length'] || 0);
      if (declaredLength > maxVideoBytes) {
        return sendJson(res, 413, { error: 'Tệp video vượt quá giới hạn 500MB.' });
      }

      const filename = `video-${Date.now()}-${Math.random().toString(36).slice(2, 7)}.${ext}`;
      const filepath = path.join(UPLOADS_DIR, filename);

      await new Promise((resolve) => {
        let received = 0;
        let aborted = false;
        const writeStream = fs.createWriteStream(filepath);

        const cleanupAborted = (status, msg) => {
          if (aborted) return;
          aborted = true;
          writeStream.destroy();
          fs.unlink(filepath, () => {});
          if (!res.headersSent) sendJson(res, status, { error: msg });
          resolve();
        };

        req.on('data', (chunk) => {
          if (aborted) return;
          received += chunk.length;
          if (received > maxVideoBytes) {
            req.destroy();
            cleanupAborted(413, 'Tệp video vượt quá giới hạn 500MB.');
            return;
          }
          if (!writeStream.write(chunk)) {
            req.pause();
            writeStream.once('drain', () => req.resume());
          }
        });

        req.on('end', () => {
          if (aborted) return;
          writeStream.end(() => {
            if (!received) {
              fs.unlink(filepath, () => {});
              sendJson(res, 400, { error: 'Tệp video trống hoặc chưa có dữ liệu.' });
            } else {
              sendJson(res, 201, { url: `/uploads/${filename}`, size: received });
            }
            resolve();
          });
        });

        req.on('error', () => cleanupAborted(500, 'Kết nối tải video bị gián đoạn.'));
        writeStream.on('error', () => cleanupAborted(500, 'Không thể ghi tệp video lên máy chủ.'));
      });
      return;
    }

    // Admin API: batch upload multiple images (không giới hạn số lượng ảnh)
    if (pathname === '/api/admin/upload-batch' && req.method === 'POST') {
      if (!isAdminAuthorized(req)) return sendJson(res, 401, { error: 'Chưa xác thực quản trị.' });
      const body = await parseBody(req);
      if (!Array.isArray(body.dataUrls) || !body.dataUrls.length) {
        return sendJson(res, 400, { error: 'Chưa có ảnh nào được chọn để tải lên.' });
      }
      const urls = [];
      for (const item of body.dataUrls) {
        const match = String(item || '').match(/^data:image\/(png|jpeg|jpg|webp);base64,(.+)$/);
        if (!match) continue;
        const ext = match[1] === 'jpeg' ? 'jpg' : match[1];
        const filename = `upload-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
        const filepath = path.join(UPLOADS_DIR, filename);
        fs.writeFileSync(filepath, Buffer.from(match[2], 'base64'));
        urls.push(`/uploads/${filename}`);
      }
      if (!urls.length) {
        return sendJson(res, 400, { error: 'Không có tệp ảnh hợp lệ (JPG, PNG, WebP).' });
      }
      return sendJson(res, 201, { urls });
    }

    // Admin API: import backup JSON projects / full system snapshot (hỗ trợ merge & overwrite, lưu ảnh base64 sang /uploads/)
    if (pathname === '/api/admin/import' && req.method === 'POST') {
      const db = readDb();
      if (!isAdminAuthorized(req, db)) return sendJson(res, 401, { error: 'Chưa xác thực quản trị.' });
      const body = await parseBody(req, 150 * 1024 * 1024);
      const mode = body && body.mode === 'overwrite' ? 'overwrite' : 'merge';
      const rawList = Array.isArray(body) ? body : (Array.isArray(body.projects) ? body.projects : []);
      const hasStudio = body && !Array.isArray(body) && body.studio && typeof body.studio === 'object';
      const hasInquiries = body && !Array.isArray(body) && Array.isArray(body.inquiries);

      if (!rawList.length && !hasStudio && !hasInquiries) {
        return sendJson(res, 400, { error: 'Tệp sao lưu chưa có dữ liệu dự án hoặc cấu hình hợp lệ.' });
      }

      const persistedMap = new Map();
      const persistImageIfDataUrl = (val) => {
        const s = String(val || '').trim();
        if (persistedMap.has(s)) return persistedMap.get(s);
        const match = s.match(/^data:image\/(png|jpeg|jpg|webp);base64,(.+)$/);
        if (!match) return s;
        const ext = match[1] === 'jpeg' ? 'jpg' : match[1];
        const filename = `import-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
        fs.writeFileSync(path.join(UPLOADS_DIR, filename), Buffer.from(match[2], 'base64'));
        const outUrl = `/uploads/${filename}`;
        persistedMap.set(s, outUrl);
        return outUrl;
      };

      const existingIds = mode === 'overwrite' ? new Set() : new Set(db.projects.map((p) => p.id));
      const existingTitleKeys = mode === 'overwrite'
        ? new Set()
        : new Set(db.projects.map((p) => `${String(p.title || '').trim().toLowerCase()}|${p.mediaType === 'video' ? 'video' : 'photo'}`));
      const imported = [];

      for (let i = 0; i < rawList.length; i++) {
        const item = rawList[i];
        if (!item || typeof item !== 'object' || typeof item.title !== 'string' || !item.title.trim()) continue;
        const rawGal = Array.isArray(item.gallery) ? item.gallery
          : (Array.isArray(item.photos) ? item.photos
          : (Array.isArray(item.images) ? item.images : []));
        const gallery = rawGal.map(persistImageIfDataUrl).filter(Boolean);
        const videos = sanitizeVideos(item.videos).map((v) => ({
          ...v,
          poster: persistImageIfDataUrl(v.poster)
        }));
        const rawType = String(item.mediaType || item.type || '').trim().toLowerCase();
        const mediaUrl = String(item.mediaUrl ?? item.driveUrl ?? item.originalUrl ?? item.sourceUrl ?? '').trim();
        let mediaType = rawType === 'video' ? 'video' : 'photo';
        if (rawType !== 'video' && rawType !== 'photo' && rawType !== 'album' && videos.length > 0) {
          mediaType = 'video';
        }
        const rawThumb = String(item.thumbnail || item.cover || item.image || videos[0]?.poster || gallery[0] || (mediaType === 'video' ? '/assets/resort-film.jpg' : '/assets/skincare-photo.jpg')).trim();
        const thumbnail = persistImageIfDataUrl(rawThumb);
        const id = String(item.id || `imp-${Date.now()}-${i}`).trim();
        const title = item.title.trim();
        const titleKey = `${title.toLowerCase()}|${mediaType}`;
        if (existingIds.has(id) || existingTitleKeys.has(titleKey)) continue;
        existingIds.add(id);
        existingTitleKeys.add(titleKey);
        imported.push({
          id,
          title,
          mediaType,
          category: String(item.category || (mediaType === 'video' ? 'Quay phim sự kiện' : 'Chụp ảnh sự kiện')).trim(),
          client: String(item.client || 'Khách hàng').trim(),
          location: String(item.location || 'Toàn quốc').trim(),
          crew: String(item.crew || '').trim(),
          year: String(item.year || '2026').trim(),
          duration: String(item.duration || (mediaType === 'photo' && gallery.length ? `Trọn bộ ${gallery.length} ảnh` : '')).trim(),
          role: String(item.role || 'Sản xuất trọn gói').trim(),
          thumbnail,
          mediaUrl,
          videos,
          gallery: gallery.length ? gallery : (mediaType === 'photo' ? [thumbnail] : []),
          featured: Boolean(item.featured),
          pinned: Boolean(item.pinned),
          hidden: Boolean(item.hidden),
          summary: String(item.summary || item.description || '').trim()
        });
      }

      if (mode === 'overwrite' && imported.length) {
        db.projects = imported;
      } else if (imported.length) {
        db.projects = [...imported, ...db.projects];
      }
      if (hasStudio && (mode === 'overwrite' || body.restoreStudio)) {
        const nextStudio = { ...db.studio, ...body.studio };
        if (nextStudio.logoUrl) nextStudio.logoUrl = persistImageIfDataUrl(nextStudio.logoUrl);
        if (nextStudio.heroCoverUrl) nextStudio.heroCoverUrl = persistImageIfDataUrl(nextStudio.heroCoverUrl);
        db.studio = nextStudio;
      }
      if (hasInquiries && mode === 'overwrite') {
        db.inquiries = body.inquiries;
      }
      writeDb(db);
      return sendJson(res, 200, { ok: true, mode, importedCount: imported.length, total: db.projects.length });
    }

    // Static files (hỗ trợ HTTP Range 206 Partial Content để tua phát video mượt & ổ đĩa bền vững /uploads/)
    let decodedPathname = pathname;
    try {
      decodedPathname = decodeURIComponent(pathname);
    } catch {
      res.writeHead(400);
      return res.end('Bad Request');
    }

    let resolvedFile = null;
    if (decodedPathname.startsWith('/uploads/')) {
      const relUpload = decodedPathname.slice('/uploads/'.length);
      if (!relUpload || relUpload.includes('..') || relUpload.includes('\0')) {
        res.writeHead(403);
        return res.end('Forbidden');
      }
      const normUploads = path.resolve(UPLOADS_DIR);
      const primaryCand = path.resolve(normUploads, relUpload);
      if (!primaryCand.startsWith(normUploads + path.sep)) {
        res.writeHead(403);
        return res.end('Forbidden');
      }
      if (fs.existsSync(primaryCand) && fs.statSync(primaryCand).isFile()) {
        resolvedFile = primaryCand;
      } else {
        const normBundled = path.resolve(BUNDLED_UPLOADS_DIR);
        const fallbackCand = path.resolve(normBundled, relUpload);
        if (
          fallbackCand.startsWith(normBundled + path.sep) &&
          fs.existsSync(fallbackCand) &&
          fs.statSync(fallbackCand).isFile()
        ) {
          resolvedFile = fallbackCand;
        }
      }
      if (!resolvedFile) {
        res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
        return res.end('Not Found');
      }
    } else {
      const normalizedPublic = path.resolve(PUBLIC_DIR);
      const targetRel = decodedPathname === '/'
        ? 'index.html'
        : (decodedPathname === '/tai-ve' ? 'tai-ve.html' : decodedPathname);
      const candidatePath = path.resolve(path.join(normalizedPublic, targetRel));
      if (candidatePath !== normalizedPublic && !candidatePath.startsWith(normalizedPublic + path.sep)) {
        res.writeHead(403);
        return res.end('Forbidden');
      }
      if (fs.existsSync(candidatePath) && fs.statSync(candidatePath).isFile()) {
        resolvedFile = candidatePath;
      }
    }

    if (resolvedFile) {
      const stat = fs.statSync(resolvedFile);
      const ext = path.extname(resolvedFile).toLowerCase();
      const contentType = MIME_TYPES[ext] || 'application/octet-stream';
      const range = req.headers.range;
      const etag = `W/"${stat.size}-${Math.floor(stat.mtimeMs)}"`;

      const isTextAsset = ['.html', '.css', '.js', '.svg', '.json'].includes(ext);
      const isImmutableUpload = decodedPathname.startsWith('/uploads/') || decodedPathname.startsWith('/fonts/');
      const cacheControl = ['.html', '.css', '.js'].includes(ext)
        ? 'no-cache'
        : (isImmutableUpload ? 'public, max-age=604800, immutable' : 'public, max-age=86400');

      if (!range && req.headers['if-none-match'] === etag) {
        res.writeHead(304, {
          'ETag': etag,
          'Cache-Control': cacheControl
        });
        return res.end();
      }

      if (range && stat.size > 0) {
        const parts = range.replace(/bytes=/, '').split('-');
        const start = parseInt(parts[0], 10);
        const end = parts[1] ? Math.min(parseInt(parts[1], 10), stat.size - 1) : stat.size - 1;
        if (Number.isNaN(start) || start >= stat.size || start < 0 || end < start) {
          res.writeHead(416, { 'Content-Range': `bytes */${stat.size}` });
          return res.end();
        }
        const chunkSize = end - start + 1;
        res.writeHead(206, {
          'Content-Range': `bytes ${start}-${end}/${stat.size}`,
          'Accept-Ranges': 'bytes',
          'Content-Length': chunkSize,
          'Content-Type': contentType,
          'ETag': etag,
          'Cache-Control': cacheControl
        });
        if (req.method === 'HEAD') return res.end();
        pipeFileSafely(resolvedFile, { start, end }, res);
        return;
      }

      const acceptEnc = String(req.headers['accept-encoding'] || '');
      if (isTextAsset && stat.size > 1024 && /\bgzip\b/i.test(acceptEnc)) {
        res.writeHead(200, {
          'Content-Type': contentType,
          'Content-Encoding': 'gzip',
          'Vary': 'Accept-Encoding',
          'ETag': etag,
          'Cache-Control': cacheControl
        });
        if (req.method === 'HEAD') return res.end();
        pipeFileSafely(resolvedFile, null, res, zlib.createGzip({ level: 6 }));
        return;
      }

      res.writeHead(200, {
        'Content-Type': contentType,
        'Content-Length': stat.size,
        'Accept-Ranges': 'bytes',
        'ETag': etag,
        'Cache-Control': cacheControl
      });
      if (req.method === 'HEAD') return res.end();
      pipeFileSafely(resolvedFile, null, res);
      return;
    }

    // Trả 404 chuẩn cho API / tài nguyên tĩnh bị thiếu thay vì trả nhầm index.html
    const reqExt = path.extname(decodedPathname).toLowerCase();
    const assetExts = ['.jpg', '.jpeg', '.png', '.webp', '.gif', '.svg', '.mp4', '.webm', '.mov', '.woff2', '.css', '.js', '.json', '.ico', '.zip'];
    if (
      decodedPathname.startsWith('/api/') ||
      decodedPathname.startsWith('/assets/') ||
      decodedPathname.startsWith('/fonts/') ||
      assetExts.includes(reqExt)
    ) {
      if (decodedPathname.startsWith('/api/')) {
        return sendJson(res, 404, { error: 'Không tìm thấy đường dẫn API.' });
      }
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      return res.end('Not Found');
    }

    // Fallback SPA về index.html
    const indexPath = path.join(PUBLIC_DIR, 'index.html');
    res.writeHead(200, {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'no-cache'
    });
    if (req.method === 'HEAD') return res.end();
    pipeFileSafely(indexPath, null, res);
  } catch (err) {
    sendJson(res, 500, { error: err.message || 'Lỗi máy chủ nội bộ.' });
  }
});

server.listen(PORT, HOST, () => {
  console.log(`Media Portfolio đang chạy tại http://${HOST}:${PORT} (${IS_EXTERNAL_STORAGE ? 'Ổ đĩa bền vững: ' + DATA_DIR : 'Lưu trữ cục bộ'})`);
});

const shutdownGracefully = (sig) => {
  console.log(`Nhận tín hiệu ${sig}, đang đóng máy chủ an toàn...`);
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(0), 5000).unref();
};
process.on('SIGTERM', () => shutdownGracefully('SIGTERM'));
process.on('SIGINT', () => shutdownGracefully('SIGINT'));
process.on('uncaughtException', (err) => {
  console.error('[UncaughtException]', err && err.message ? err.message : err);
});
process.on('unhandledRejection', (reason) => {
  console.error('[UnhandledRejection]', reason);
});
