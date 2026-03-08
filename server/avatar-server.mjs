import cors from 'cors';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import multer from 'multer';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const uploadsDir = path.join(__dirname, 'uploads');

if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

const app = express();
const port = Number(process.env.AVATAR_SERVER_PORT || 8787);

app.use(cors());
app.use('/uploads', express.static(uploadsDir));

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
  res.json({ ok: true });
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
  console.log(`Avatar server running on http://localhost:${port}`);
});
