import express from 'express';
import multer from 'multer';
import { DatabaseSync } from 'node:sqlite';
import { createHash, pbkdf2Sync, randomBytes, randomUUID, timingSafeEqual } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, renameSync, unlinkSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const DATA = path.resolve(process.env.ZOO_DATA_DIR || path.join(ROOT, 'data'));
const TEMP = path.join(DATA, 'tmp');
const UPLOADS = path.join(DATA, 'uploads');
mkdirSync(TEMP, { recursive: true });
mkdirSync(UPLOADS, { recursive: true });
const db = new DatabaseSync(path.join(DATA, 'zoo-team.sqlite'));
db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA foreign_keys = ON;
  CREATE TABLE IF NOT EXISTS users (id TEXT PRIMARY KEY COLLATE NOCASE, salt TEXT NOT NULL, hash TEXT NOT NULL, role TEXT NOT NULL DEFAULT 'user', created_at TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS sessions (token_hash TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, expires_at TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS workspace (id INTEGER PRIMARY KEY CHECK(id=1), data TEXT NOT NULL, revision INTEGER NOT NULL DEFAULT 0);
  CREATE TABLE IF NOT EXISTS settings (id INTEGER PRIMARY KEY CHECK(id=1), departments TEXT NOT NULL, fields TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS files (key TEXT PRIMARY KEY, content_type TEXT NOT NULL, file_name TEXT NOT NULL, data BLOB NOT NULL, created_at TEXT NOT NULL, storage_path TEXT);
  CREATE TABLE IF NOT EXISTS software (id INTEGER PRIMARY KEY CHECK(id=1), file_key TEXT NOT NULL, file_name TEXT NOT NULL, content_type TEXT NOT NULL, size INTEGER NOT NULL);
`);
if (!db.prepare('PRAGMA table_info(files)').all().some(column => column.name === 'storage_path')) {
  db.exec('ALTER TABLE files ADD COLUMN storage_path TEXT');
}
const emptyState = { people: [], projects: [], assignments: [], devices: [] };
const defaultSettings = {
  departments: ['工程部', '设计部1'],
  projectNoteFields: [
    { key: 'componentViews', label: '零件图视图', type: 'select', options: ['仅三视图', '仅轴测图', '全部视图'], defaultValue: '' },
    { key: 'partNumberStart', label: '零件编号起始值', type: 'text', options: [], defaultValue: '' },
    { key: 'standardPartStart', label: '标准件编号起始值', type: 'text', options: [], defaultValue: '' },
    { key: 'purchasedPartStart', label: '外购件编号起始值', type: 'text', options: [], defaultValue: '' },
    { key: 'specialRequirements', label: '特殊要求', type: 'textarea', options: [], defaultValue: '' },
  ],
};
const settingRow = db.prepare('SELECT id FROM settings WHERE id=1').get();
if (!settingRow) db.prepare('INSERT INTO settings(id,departments,fields) VALUES(1,?,?)').run(JSON.stringify(defaultSettings.departments), JSON.stringify(defaultSettings.projectNoteFields));
const userCount = db.prepare('SELECT COUNT(*) AS count FROM users').get().count;
if (!userCount) {
  const salt = randomBytes(16).toString('hex');
  const hash = pbkdf2Sync('admin', salt, 100000, 32, 'sha256').toString('hex');
  db.prepare('INSERT INTO users(id,salt,hash,role,created_at) VALUES(?,?,?,?,?)').run('admin', salt, hash, 'admin', new Date().toISOString());
}
if (!db.prepare('SELECT id FROM workspace WHERE id=1').get()) {
  db.prepare('INSERT INTO workspace(id,data,revision) VALUES(1,?,0)').run(JSON.stringify(emptyState));
}

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '60mb' }));
const upload = multer({ dest: TEMP, limits: { fileSize: 500 * 1024 * 1024 } });
const hashToken = token => createHash('sha256').update(token).digest('hex');
function settings() {
  const row = db.prepare('SELECT departments,fields FROM settings WHERE id=1').get();
  return { departments: JSON.parse(row.departments), projectNoteFields: JSON.parse(row.fields) };
}
function workspace() {
  const row = db.prepare('SELECT data,revision FROM workspace WHERE id=1').get();
  return { state: JSON.parse(row.data), revision: row.revision };
}
function currentUser(req) {
  const bearer = (req.get('authorization') || '').match(/^Bearer ([a-f0-9]{64})$/i)?.[1] || '';
  const cookie = (req.get('cookie') || '').split(';').map(item => item.trim()).find(item => item.startsWith('team_ops_auth='))?.slice('team_ops_auth='.length) || '';
  const token = bearer || cookie;
  if (!/^[a-f0-9]{64}$/i.test(token)) return null;
  const row = db.prepare('SELECT users.id,users.role,users.created_at AS createdAt FROM sessions JOIN users ON users.id=sessions.user_id WHERE sessions.token_hash=? AND sessions.expires_at>?').get(hashToken(token), new Date().toISOString());
  return row ? { ...row, token } : null;
}
function requireUser(req, res, next) {
  const user = currentUser(req);
  if (!user) return res.status(401).json({ error: '请先登录动物园管理系统账户。' });
  req.user = user;
  next();
}
function requireAdmin(req, res, next) {
  if (!['admin', 'head'].includes(req.user.role)) return res.status(403).json({ error: '需要管理员或头儿权限。' });
  next();
}
function requireAdminOnly(req, res, next) {
  if (req.user.role !== 'admin') return res.status(403).json({ error: '只有管理员可以管理账户和人员。' });
  next();
}
function saveWorkspace(state) {
  const current = workspace();
  db.prepare('UPDATE workspace SET data=?,revision=revision+1 WHERE id=1').run(JSON.stringify(state));
  return current.revision + 1;
}
function ensureLinkedPerson(accountId, role) {
  const { state } = workspace();
  let person = state.people.find(item => item.accountId === accountId || String(item.employeeId || '').toLowerCase() === accountId.toLowerCase());
  if (!person) {
    person = { id: `person_${randomBytes(8).toString('hex')}`, employeeId: accountId, name: accountId, email: '', role: role === 'admin' ? 'Administrator' : '设计师', department: settings().departments[0] || '', capacity: 100, avatarKey: '', accountId, accountRole: role };
    state.people.push(person);
    saveWorkspace(state);
  } else {
    const changed = person.accountId !== accountId || person.accountRole !== role;
    person.accountId = accountId;
    person.accountRole = role;
    if (changed) saveWorkspace(state);
  }
  return person;
}
const filePrefixes = new Set(['avatars', 'device-screenshots', 'project-note-images', 'project-requirements', 'software']);
function fileKeyParts(key) {
  const match = String(key || '').match(/^([a-z-]+)\/([0-9a-f-]{36})$/i);
  return match && filePrefixes.has(match[1]) ? { prefix: match[1], id: match[2] } : null;
}
function uploadPath(key, fileName) {
  const parts = fileKeyParts(key);
  if (!parts) return null;
  const safeName = path.basename(String(fileName || 'upload.bin'))
    .replace(/[\r\n\0<>:"/\\|?*\x00-\x1f]/g, '_').trim().slice(0, 160) || 'upload.bin';
  const absolute = path.join(UPLOADS, parts.prefix, `${parts.id}-${safeName}`);
  return { absolute, relative: path.relative(DATA, absolute) };
}
function storedUploadPath(relative) {
  if (!relative) return null;
  const absolute = path.resolve(DATA, relative);
  return absolute.startsWith(`${UPLOADS}${path.sep}`) ? absolute : null;
}
function migrateLegacyFileBlobs() {
  const rows = db.prepare("SELECT key,file_name FROM files WHERE storage_path IS NULL OR storage_path='' ").all();
  let migrated = 0;
  const getData = db.prepare('SELECT data FROM files WHERE key=?');
  const update = db.prepare('UPDATE files SET storage_path=?,data=? WHERE key=?');
  for (const row of rows) {
    const bytes = Buffer.from(getData.get(row.key)?.data || []);
    if (!bytes.length) continue;
    const target = uploadPath(row.key, row.file_name);
    if (!target) continue;
    mkdirSync(path.dirname(target.absolute), { recursive: true });
    writeFileSync(target.absolute, bytes);
    update.run(target.relative, Buffer.alloc(0), row.key);
    migrated++;
  }
  if (migrated) {
    db.exec('VACUUM');
    console.log(`Moved ${migrated} legacy upload(s) from SQLite into ${UPLOADS}.`);
  }
}
function removeFileRecord(key) {
  const file = db.prepare('SELECT storage_path AS storagePath FROM files WHERE key=?').get(key);
  db.prepare('DELETE FROM files WHERE key=?').run(key);
  const absolute = storedUploadPath(file?.storagePath);
  if (absolute && existsSync(absolute)) unlinkSync(absolute);
}
migrateLegacyFileBlobs();
function sendFileByKey(req, res, prefix) {
  const key = String(req.query.key || '');
  if (!key.startsWith(`${prefix}/`)) return res.status(400).json({ error: '文件标识无效。' });
  const row = db.prepare('SELECT content_type AS contentType,file_name AS fileName,data,storage_path AS storagePath FROM files WHERE key=?').get(key);
  if (!row) return res.status(404).json({ error: '未找到文件。' });
  const absolute = storedUploadPath(row.storagePath);
  const bytes = absolute ? (existsSync(absolute) ? readFileSync(absolute) : null) : row.data;
  if (!bytes?.length) return res.status(404).json({ error: '未找到文件。' });
  res.set('Content-Type', row.contentType || 'application/octet-stream');
  res.set('Content-Disposition', `inline; filename*=UTF-8''${encodeURIComponent(row.fileName)}`);
  res.set('Cache-Control', 'private, max-age=3600');
  return res.send(bytes);
}
function uploadFile(req, res, prefix) {
  if (!req.file) return res.status(400).json({ error: '请选择文件。' });
  const key = `${prefix}/${randomUUID()}`;
  const contentType = req.file.mimetype || 'application/octet-stream';
  const name = req.file.originalname || 'upload.bin';
  const target = uploadPath(key, name);
  if (!target) { try { unlinkSync(req.file.path); } catch {} return res.status(400).json({ error: '文件标识无效。' }); }
  try {
    mkdirSync(path.dirname(target.absolute), { recursive: true });
    renameSync(req.file.path, target.absolute);
    db.prepare('INSERT INTO files(key,content_type,file_name,data,created_at,storage_path) VALUES(?,?,?,?,?,?)').run(key, contentType, name, Buffer.alloc(0), new Date().toISOString(), target.relative);
    return res.json({ key, fileName: name, contentType, size: req.file.size });
  } catch (error) {
    try { unlinkSync(target.absolute); } catch {}
    try { unlinkSync(req.file.path); } catch {}
    throw error;
  }
}
function deleteFile(req, res, prefix) {
  const key = String(req.query.key || '');
  if (!key.startsWith(`${prefix}/`)) return res.status(400).json({ error: '文件标识无效。' });
  removeFileRecord(key);
  return res.json({ ok: true });
}

app.get('/api/session', (req, res) => {
  const user = currentUser(req);
  res.set('Cache-Control', 'no-store').json({ authenticated: Boolean(user), id: user?.id || '', role: user?.role || 'user' });
});
app.post('/api/login', (req, res) => {
  const id = String(req.body?.id || '').trim(), password = String(req.body?.password || '');
  const user = db.prepare('SELECT id,salt,hash,role FROM users WHERE id=? COLLATE NOCASE').get(id);
  const candidate = user ? pbkdf2Sync(password, user.salt, 100000, 32, 'sha256') : Buffer.alloc(32);
  const valid = Boolean(user && timingSafeEqual(candidate, Buffer.from(user.hash, 'hex')));
  if (!valid) return res.status(401).json({ error: '账号ID或密码错误。' });
  const token = randomBytes(32).toString('hex');
  db.prepare('INSERT INTO sessions(token_hash,user_id,expires_at) VALUES(?,?,?)').run(hashToken(token), user.id, new Date(Date.now() + 12 * 60 * 60 * 1000).toISOString());
  res.set('Set-Cookie', `team_ops_auth=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=43200`);
  return res.json({ authenticated: true, id: user.id, role: user.role, token });
});
app.post('/api/logout', (req, res) => {
  const user = currentUser(req);
  if (user) db.prepare('DELETE FROM sessions WHERE token_hash=?').run(hashToken(user.token));
  res.set('Set-Cookie', 'team_ops_auth=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0');
  res.json({ authenticated: false });
});
app.post('/api/register', (req, res) => {
  const id = String(req.body?.id || '').trim(), password = String(req.body?.password || '');
  if (!/^[A-Za-z0-9._-]{2,64}$/.test(id) || password.length < 6 || password.length > 256) return res.status(400).json({ error: '账号ID格式无效，密码至少需要6位。' });
  try {
    const salt = randomBytes(16).toString('hex'), hash = pbkdf2Sync(password, salt, 100000, 32, 'sha256').toString('hex');
    db.prepare('INSERT INTO users(id,salt,hash,role,created_at) VALUES(?,?,?,?,?)').run(id, salt, hash, 'user', new Date().toISOString());
    ensureLinkedPerson(id, 'user');
    const token = randomBytes(32).toString('hex');
    db.prepare('INSERT INTO sessions(token_hash,user_id,expires_at) VALUES(?,?,?)').run(hashToken(token), id, new Date(Date.now() + 12 * 60 * 60 * 1000).toISOString());
    res.set('Set-Cookie', `team_ops_auth=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=43200`);
    res.status(201).json({ ok: true, id, role: 'user', token });
  } catch { res.status(409).json({ error: '该账号ID已被使用。' }); }
});
app.get('/api/workspace', requireUser, (req, res) => res.set('Cache-Control', 'no-store').json({ ...workspace(), settings: settings(), localOnly: true }));
app.put('/api/workspace', requireUser, (req, res) => {
  const input = req.body?.state, revision = Number(req.body?.revision);
  if (!input || !['people','projects','assignments','devices'].every(key => Array.isArray(input[key])) || !Number.isInteger(revision)) return res.status(400).json({ error: '工作区数据或版本无效。' });
  if (JSON.stringify(input).length > 50_000_000) return res.status(413).json({ error: '工作区数据过大。' });
  const current = workspace();
  if (current.revision !== revision) return res.status(409).json({ error: '工作区刚刚发生变化，请重新载入。' });
  return res.json({ revision: saveWorkspace(input) });
});
app.get('/api/admin/settings', requireUser, requireAdmin, (req, res) => res.json({ settings: settings() }));
app.put('/api/admin/settings', requireUser, requireAdmin, (req, res) => {
  const departments = [...new Set((Array.isArray(req.body?.departments) ? req.body.departments : []).map(value => String(value).trim()).filter(Boolean))];
  const fields = (Array.isArray(req.body?.projectNoteFields) ? req.body.projectNoteFields : []).map(field => ({
    key: String(field?.key || ''), label: String(field?.label || '').trim(), type: ['text','textarea','number','date','select','image'].includes(String(field?.type)) ? String(field.type) : 'text',
    defaultValue: String(field?.defaultValue || '').slice(0,1000), options: Array.isArray(field?.options) ? field.options.map(value => String(value).trim()).filter(Boolean).slice(0,30) : [],
  }));
  if (!departments.length || fields.some(field => !/^[A-Za-z][A-Za-z0-9_]{0,63}$/.test(field.key) || !field.label) || new Set(fields.map(field => field.key)).size !== fields.length) return res.status(400).json({ error: '部门或项目日志输入项设置无效。' });
  const old = settings(), state = workspace().state;
  for (const department of old.departments.filter(value => !departments.includes(value))) {
    const count = state.people.filter(person => String(person.department || '') === department).length;
    if (count) return res.status(409).json({ error: `无法删除部门“${department}”：仍有${count}名人员属于该部门。` });
  }
  const nextKeys = new Set(fields.map(field => field.key));
  for (const field of old.projectNoteFields.filter(value => !nextKeys.has(value.key))) {
    const count = state.projects.filter(project => String(project.projectNotes?.[field.key] || '').trim()).length;
    if (count) return res.status(409).json({ error: `无法删除输入项“${field.label}”：仍有${count}个项目保存了该项内容。` });
  }
  db.prepare('UPDATE settings SET departments=?,fields=? WHERE id=1').run(JSON.stringify(departments), JSON.stringify(fields));
  return res.json({ settings: { departments, projectNoteFields: fields } });
});
app.get('/api/admin/users', requireUser, requireAdminOnly, (req, res) => {
  const users = db.prepare('SELECT id,role,created_at AS createdAt FROM users ORDER BY id COLLATE NOCASE').all();
  for (const user of users) ensureLinkedPerson(user.id, user.role);
  res.json({ users });
});
app.post('/api/admin/users', requireUser, requireAdminOnly, (req, res) => {
  const id = String(req.body?.id || '').trim(), password = String(req.body?.password || ''), role = ['admin','head'].includes(String(req.body?.role)) ? String(req.body.role) : 'user';
  if (!/^[A-Za-z0-9._-]{2,64}$/.test(id) || password.length < 6 || password.length > 256) return res.status(400).json({ error: '请输入有效账号ID，密码至少6位。' });
  try {
    const salt = randomBytes(16).toString('hex'), hash = pbkdf2Sync(password, salt, 100000, 32, 'sha256').toString('hex');
    db.prepare('INSERT INTO users(id,salt,hash,role,created_at) VALUES(?,?,?,?,?)').run(id, salt, hash, role, new Date().toISOString());
    ensureLinkedPerson(id, role); res.status(201).json({ ok: true });
  } catch { res.status(409).json({ error: '该账号ID已存在。' }); }
});
app.put('/api/admin/users/:id/role', requireUser, requireAdminOnly, (req, res) => {
  const role = ['admin','head'].includes(String(req.body?.role)) ? String(req.body.role) : 'user';
  const result = db.prepare('UPDATE users SET role=? WHERE id=? COLLATE NOCASE').run(role, req.params.id);
  if (!result.changes) return res.status(404).json({ error: '未找到该账号。' });
  ensureLinkedPerson(req.params.id, role); res.json({ ok: true });
});
app.put('/api/admin/users/:id/password', requireUser, requireAdminOnly, (req, res) => {
  const password = String(req.body?.password || '');
  if (password.length < 6 || password.length > 256) return res.status(400).json({ error: '密码至少需要6位。' });
  const salt = randomBytes(16).toString('hex'), hash = pbkdf2Sync(password, salt, 100000, 32, 'sha256').toString('hex');
  const result = db.prepare('UPDATE users SET salt=?,hash=? WHERE id=? COLLATE NOCASE').run(salt, hash, req.params.id);
  if (!result.changes) return res.status(404).json({ error: '未找到该账号。' });
  db.prepare('DELETE FROM sessions WHERE user_id=? COLLATE NOCASE').run(req.params.id); res.json({ ok: true });
});
app.put('/api/admin/users/:id/id', requireUser, requireAdminOnly, (req, res) => {
  const oldId = req.params.id, newId = String(req.body?.id || '').trim();
  if (!/^[A-Za-z0-9._-]{2,64}$/.test(newId)) return res.status(400).json({ error: '账号ID须为2至64位字母、数字、点、下划线或连字符。' });
  const user = db.prepare('SELECT id FROM users WHERE id=? COLLATE NOCASE').get(oldId);
  if (!user) return res.status(404).json({ error: '未找到该账号。' });
  if (oldId.toLowerCase() === newId.toLowerCase()) return res.json({ ok: true, id: oldId });
  if (db.prepare('SELECT id FROM users WHERE id=? COLLATE NOCASE').get(newId) && oldId.toLowerCase() !== newId.toLowerCase()) return res.status(409).json({ error: '该账号ID已被使用。' });
  const state = workspace().state, person = state.people.find(item => item.accountId === oldId) || state.people.find(item => String(item.employeeId || '').toLowerCase() === oldId.toLowerCase());
  if (person) { const previous = String(person.employeeId || ''); person.accountId = newId; person.employeeId = newId; if (person.name === previous || person.name === oldId) person.name = newId; }
  db.prepare('UPDATE users SET id=? WHERE id=? COLLATE NOCASE').run(newId, oldId);
  db.prepare('UPDATE sessions SET user_id=? WHERE user_id=? COLLATE NOCASE').run(newId, oldId);
  if (person) saveWorkspace(state);
  res.json({ ok: true, id: newId });
});
app.delete('/api/admin/users/:id', requireUser, requireAdminOnly, (req, res) => {
  if (req.params.id.toLowerCase() === req.user.id.toLowerCase()) return res.status(400).json({ error: '不能删除当前登录的账户。' });
  const target = db.prepare('SELECT id,role FROM users WHERE id=? COLLATE NOCASE').get(req.params.id);
  if (!target) return res.status(404).json({ error: '未找到该账号。' });
  if (target.role === 'admin' && db.prepare("SELECT COUNT(*) AS count FROM users WHERE role='admin'").get().count <= 1) return res.status(400).json({ error: '至少保留一个管理员账户。' });
  const state = workspace().state;
  const person = state.people.find(item => item.accountId === target.id);
  if (person) { state.people = state.people.filter(item => item !== person); state.assignments = state.assignments.filter(item => item.person !== person.id); }
  db.prepare('DELETE FROM users WHERE id=? COLLATE NOCASE').run(target.id);
  if (person) saveWorkspace(state);
  res.json({ ok: true });
});

app.post('/api/avatar', requireUser, upload.single('file'), (req, res) => uploadFile(req, res, 'avatars'));
app.get('/api/avatar', (req, res) => sendFileByKey(req, res, 'avatars'));
app.delete('/api/avatar', requireUser, (req, res) => deleteFile(req, res, 'avatars'));
app.post('/api/device-image', requireUser, upload.single('file'), (req, res) => uploadFile(req, res, 'device-screenshots'));
app.get('/api/device-image', (req, res) => sendFileByKey(req, res, 'device-screenshots'));
app.delete('/api/device-image', requireUser, (req, res) => deleteFile(req, res, 'device-screenshots'));
app.post('/api/project-note-images', requireUser, upload.single('file'), (req, res) => uploadFile(req, res, 'project-note-images'));
app.get('/api/project-note-images', (req, res) => sendFileByKey(req, res, 'project-note-images'));
app.delete('/api/project-note-images', requireUser, (req, res) => deleteFile(req, res, 'project-note-images'));
app.post('/api/project-requirements', requireUser, upload.single('file'), (req, res) => uploadFile(req, res, 'project-requirements'));
app.get('/api/project-requirements', (req, res) => sendFileByKey(req, res, 'project-requirements'));
app.delete('/api/project-requirements', requireUser, (req, res) => deleteFile(req, res, 'project-requirements'));
app.get('/api/software', requireUser, (req, res, next) => {
  const item = db.prepare('SELECT file_key AS key,file_name AS fileName,content_type AS contentType,size FROM software WHERE id=1').get();
  if (req.query.download === '1') { if (!item) return res.status(404).send('Not found'); req.query.key = item.key; return sendFileByKey(req, res, 'software'); }
  return res.json(item ? { available: true, fileName: item.fileName, size: item.size } : { available: false });
});
app.post('/api/software', requireUser, requireAdminOnly, upload.single('file'), (req, res) => {
  if (!req.file) return res.status(400).json({ error: '请选择软件安装包。' });
  const key = `software/${randomUUID()}`, contentType = req.file.mimetype || 'application/octet-stream', name = req.file.originalname || 'software.bin';
  const target = uploadPath(key, name), prior = db.prepare('SELECT file_key AS key FROM software WHERE id=1').get();
  try {
    mkdirSync(path.dirname(target.absolute), { recursive: true });
    renameSync(req.file.path, target.absolute);
    db.exec('BEGIN');
    try {
      db.prepare('INSERT INTO files(key,content_type,file_name,data,created_at,storage_path) VALUES(?,?,?,?,?,?)').run(key, contentType, name, Buffer.alloc(0), new Date().toISOString(), target.relative);
      db.prepare('INSERT OR REPLACE INTO software(id,file_key,file_name,content_type,size) VALUES(1,?,?,?,?)').run(key, name, contentType, req.file.size);
      db.exec('COMMIT');
    } catch (error) {
      db.exec('ROLLBACK');
      throw error;
    }
    if (prior?.key) removeFileRecord(prior.key);
    res.json({ ok: true });
  } catch (error) {
    try { unlinkSync(target.absolute); } catch {}
    try { unlinkSync(req.file.path); } catch {}
    throw error;
  }
});
app.delete('/api/software', requireUser, requireAdminOnly, (req, res) => { const item=db.prepare('SELECT file_key AS key FROM software WHERE id=1').get(); if(item?.key)removeFileRecord(item.key); db.prepare('DELETE FROM software WHERE id=1').run(); res.json({ ok: true }); });

app.use(express.static(path.join(ROOT, 'public')));
app.use(express.static(path.join(ROOT, 'client', 'dist')));
app.get('/{*splat}', (req, res) => res.sendFile(path.join(ROOT, 'client', 'dist', 'index.html')));
app.use((error, req, res, next) => {
  console.error(error);
  if (res.headersSent) return next(error);
  if (error instanceof multer.MulterError && error.code === 'LIMIT_FILE_SIZE') return res.status(413).json({ error: '文件超过允许大小。' });
  res.status(500).json({ error: '本地服务发生错误，请查看服务窗口。' });
});

const port = Number(process.env.PORT || 8787);
app.listen(port, '0.0.0.0', () => console.log(`ZOO TEAM! Local MERN/SQLite edition ready on port ${port} (LAN connections enabled)`));
