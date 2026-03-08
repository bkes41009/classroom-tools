import cors from 'cors';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import multer from 'multer';
import { createClient } from '@supabase/supabase-js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const uploadsDir = path.join(__dirname, 'uploads');

if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

const app = express();
const port = Number(process.env.AVATAR_SERVER_PORT || 8787);
const supabaseUrl = process.env.SUPABASE_URL;
const supabaseServiceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const appStateTable = process.env.SUPABASE_STATE_TABLE || 'app_state';

const supabase = supabaseUrl && supabaseServiceRoleKey
  ? createClient(supabaseUrl, supabaseServiceRoleKey, {
      auth: { persistSession: false }
    })
  : null;

app.use(cors());
app.use(express.json({ limit: '8mb' }));
app.use('/uploads', express.static(uploadsDir));

const DEFAULT_SCOPE = 'default';

const getScope = (req) => {
  const input = (req.query.scope || req.body?.scope || DEFAULT_SCOPE).toString();
  return input.trim() || DEFAULT_SCOPE;
};

const ensureSupabase = (res) => {
  if (supabase) return true;
  res.status(503).json({
    error: 'Supabase 未設定。請設定 SUPABASE_URL 與 SUPABASE_SERVICE_ROLE_KEY。'
  });
  return false;
};

const storage = multer.diskStorage({
  destination: (_, __, cb) => cb(null, uploadsDir),
  filename: (_, file, cb) => {
    const safeExt = path.extname(file.originalname || '').toLowerCase() || '.png';
    const uniqueName = `${Date.now()}-${Math.random().toString(36).slice(2, 10)}${safeExt}`;
    cb(null, uniqueName);
  }
});

const upload = multer({
  storage,
  limits: { fileSize: 2 * 1024 * 1024 },
  fileFilter: (_, file, cb) => {
    if (!file.mimetype.startsWith('image/')) {
      cb(new Error('只允許上傳圖片檔案'));
      return;
    }
    cb(null, true);
  }
});

app.get('/api/health', (_, res) => {
  res.json({ ok: true, supabase: Boolean(supabase) });
});

app.get('/api/state/:key', async (req, res) => {
  if (!ensureSupabase(res)) return;

  const stateKey = String(req.params.key || '').trim();
  if (!stateKey) {
    res.status(400).json({ error: '缺少 state key' });
    return;
  }

  const scope = getScope(req);
  const { data, error } = await supabase
    .from(appStateTable)
    .select('payload, updated_at')
    .eq('scope', scope)
    .eq('state_key', stateKey)
    .maybeSingle();

  if (error) {
    res.status(500).json({ error: error.message || '讀取失敗' });
    return;
  }

  if (!data) {
    res.status(404).json({ error: '找不到資料' });
    return;
  }

  res.json({ ok: true, key: stateKey, scope, payload: data.payload, updatedAt: data.updated_at });
});

app.get('/api/state-batch', async (req, res) => {
  if (!ensureSupabase(res)) return;

  const raw = String(req.query.keys || '').trim();
  const keys = raw
    .split(',')
    .map((k) => k.trim())
    .filter(Boolean);

  if (keys.length === 0) {
    res.status(400).json({ error: '請提供 keys 查詢參數' });
    return;
  }

  const scope = getScope(req);
  const { data, error } = await supabase
    .from(appStateTable)
    .select('state_key, payload, updated_at')
    .eq('scope', scope)
    .in('state_key', keys);

  if (error) {
    res.status(500).json({ error: error.message || '批次讀取失敗' });
    return;
  }

  const map = {};
  for (const row of data || []) {
    map[row.state_key] = { payload: row.payload, updatedAt: row.updated_at };
  }

  res.json({ ok: true, scope, items: map });
});

app.put('/api/state/:key', async (req, res) => {
  if (!ensureSupabase(res)) return;

  const stateKey = String(req.params.key || '').trim();
  if (!stateKey) {
    res.status(400).json({ error: '缺少 state key' });
    return;
  }

  const scope = getScope(req);
  const { payload } = req.body || {};

  const { error } = await supabase
    .from(appStateTable)
    .upsert({
      scope,
      state_key: stateKey,
      payload,
      updated_at: new Date().toISOString()
    }, { onConflict: 'scope,state_key' });

  if (error) {
    res.status(500).json({ error: error.message || '寫入失敗' });
    return;
  }

  res.json({ ok: true, key: stateKey, scope });
});

app.post('/api/state-batch', async (req, res) => {
  if (!ensureSupabase(res)) return;

  const scope = getScope(req);
  const items = req.body?.items;

  if (!items || typeof items !== 'object' || Array.isArray(items)) {
    res.status(400).json({ error: 'items 格式錯誤，需為 key-value 物件' });
    return;
  }

  const now = new Date().toISOString();
  const rows = Object.entries(items).map(([key, payload]) => ({
    scope,
    state_key: key,
    payload,
    updated_at: now
  }));

  if (rows.length === 0) {
    res.status(400).json({ error: 'items 不可為空' });
    return;
  }

  const { error } = await supabase
    .from(appStateTable)
    .upsert(rows, { onConflict: 'scope,state_key' });

  if (error) {
    res.status(500).json({ error: error.message || '批次寫入失敗' });
    return;
  }

  res.json({ ok: true, scope, count: rows.length });
});

app.post('/api/avatars', upload.single('avatar'), (req, res) => {
  if (!req.file) {
    res.status(400).json({ error: '未收到檔案' });
    return;
  }

  const relativeUrl = `/uploads/${req.file.filename}`;
  res.json({
    ok: true,
    url: relativeUrl
  });
});

app.use((err, _, res, __) => {
  if (err instanceof multer.MulterError && err.code === 'LIMIT_FILE_SIZE') {
    res.status(400).json({ error: '圖片大小請限制在 2MB 以內' });
    return;
  }

  res.status(400).json({ error: err.message || '上傳失敗' });
});

app.listen(port, () => {
  console.log(`Backend server running on http://localhost:${port}`);
  if (!supabase) {
    console.warn('Supabase not configured. Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY to enable cloud persistence APIs.');
  }
});
