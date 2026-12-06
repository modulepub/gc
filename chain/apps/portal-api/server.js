import express from 'express';
import cors from 'cors';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.join(__dirname, 'data');
const JWT_SECRET = process.env.PORTAL_JWT_SECRET || 'gcc-dev-portal-secret-change-me';

const app = express();
app.use(cors());
app.use(express.json({ limit: '512kb' }));

function readJson(name, fallback) {
  const p = path.join(DATA_DIR, name);
  if (!fs.existsSync(p)) return fallback;
  return JSON.parse(fs.readFileSync(p, 'utf8'));
}

function writeJson(name, data) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.writeFileSync(path.join(DATA_DIR, name), JSON.stringify(data, null, 2));
}

function ensureSeed() {
  const users = readJson('proxy-users.json', null);
  if (!users) {
    const hash = bcrypt.hashSync('proxy123', 8);
    writeJson('proxy-users.json', [
      {
        id: 'proxy-co-1',
        companyName: '示例社区代理有限公司',
        loginName: 'proxy',
        passwordHash: hash,
        onChainProxyHint: '部署后见 deployments/addresses-latest.json roles.proxy'
      }
    ]);
  }
  if (!readJson('articles.json', null)) {
    writeJson('articles.json', []);
  }
}

ensureSeed();

function authMiddleware(req, res, next) {
  const h = req.headers.authorization;
  if (!h?.startsWith('Bearer ')) {
    return res.status(401).json({ error: '未登录' });
  }
  try {
    req.proxyUser = jwt.verify(h.slice(7), JWT_SECRET);
    next();
  } catch {
    return res.status(401).json({ error: '令牌无效' });
  }
}

app.get('/health', (_req, res) => res.json({ ok: true }));

app.post('/auth/login', (req, res) => {
  const { loginName, password } = req.body || {};
  const users = readJson('proxy-users.json', []);
  const u = users.find((x) => x.loginName === loginName);
  if (!u || !bcrypt.compareSync(password || '', u.passwordHash)) {
    return res.status(401).json({ error: '账号或密码错误' });
  }
  const token = jwt.sign(
    { sub: u.id, companyName: u.companyName, loginName: u.loginName },
    JWT_SECRET,
    { expiresIn: '7d' }
  );
  res.json({
    token,
    company: { id: u.id, companyName: u.companyName, onChainProxyHint: u.onChainProxyHint }
  });
});

app.get('/auth/me', authMiddleware, (req, res) => {
  res.json({ companyName: req.proxyUser.companyName, loginName: req.proxyUser.loginName });
});

app.get('/articles', (_req, res) => {
  const list = readJson('articles.json', []);
  const sorted = [...list].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  res.json(sorted.map(({ id, title, summary, companyName, createdAt }) => ({
    id,
    title,
    summary,
    companyName,
    createdAt
  })));
});

app.get('/articles/:id', (req, res) => {
  const list = readJson('articles.json', []);
  const a = list.find((x) => x.id === req.params.id);
  if (!a) return res.status(404).json({ error: '不存在' });
  res.json(a);
});

app.post('/articles', authMiddleware, (req, res) => {
  const { title, summary, body } = req.body || {};
  if (!title?.trim() || !body?.trim()) {
    return res.status(400).json({ error: '标题与正文必填' });
  }
  const list = readJson('articles.json', []);
  const item = {
    id: `art-${Date.now()}`,
    title: title.trim(),
    summary: (summary || body.slice(0, 120)).trim(),
    body: body.trim(),
    companyId: req.proxyUser.sub,
    companyName: req.proxyUser.companyName,
    authorLogin: req.proxyUser.loginName,
    createdAt: new Date().toISOString()
  };
  list.push(item);
  writeJson('articles.json', list);
  res.status(201).json(item);
});

app.patch('/articles/:id', authMiddleware, (req, res) => {
  const list = readJson('articles.json', []);
  const idx = list.findIndex((x) => x.id === req.params.id);
  if (idx < 0) return res.status(404).json({ error: '不存在' });
  if (list[idx].companyId !== req.proxyUser.sub) {
    return res.status(403).json({ error: '只能编辑本公司文章' });
  }
  const { title, summary, body } = req.body || {};
  if (title) list[idx].title = title.trim();
  if (summary) list[idx].summary = summary.trim();
  if (body) list[idx].body = body.trim();
  writeJson('articles.json', list);
  res.json(list[idx]);
});

app.delete('/articles/:id', authMiddleware, (req, res) => {
  const list = readJson('articles.json', []);
  const idx = list.findIndex((x) => x.id === req.params.id);
  if (idx < 0) return res.status(404).json({ error: '不存在' });
  if (list[idx].companyId !== req.proxyUser.sub) {
    return res.status(403).json({ error: '只能删除本公司文章' });
  }
  list.splice(idx, 1);
  writeJson('articles.json', list);
  res.json({ ok: true });
});

const port = Number(process.env.PORTAL_PORT || 8787);
app.listen(port, () => {
  console.log(`GCC portal API http://127.0.0.1:${port}`);
});
