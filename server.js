import express from 'express';
import multer from 'multer';
import { WebSocketServer, WebSocket } from 'ws';
import { DatabaseSync } from 'node:sqlite';
import { createHash, pbkdf2Sync, randomBytes, randomUUID, timingSafeEqual } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, renameSync, unlinkSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { createServer as createHttpsServer } from 'node:https';
import { clearChatPresence, registerDirectChat, trackChatPresence } from './direct-chat.js';
import { createMeetingSignaling, meetingRoomPattern, meetingSocketPath } from './meeting-signaling.js';
import { createVoiceSignaling, presenceSocketPath, voiceSocketPath } from './voice-signaling.js';
import { fileURLToPath } from 'node:url';
import { isDeepStrictEqual } from 'node:util';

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
  CREATE TABLE IF NOT EXISTS users (id TEXT PRIMARY KEY COLLATE NOCASE, salt TEXT NOT NULL, hash TEXT NOT NULL, role TEXT NOT NULL DEFAULT 'user', created_at TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active','disabled')));
  CREATE TABLE IF NOT EXISTS sessions (token_hash TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, expires_at TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS workspace (id INTEGER PRIMARY KEY CHECK(id=1), data TEXT NOT NULL, revision INTEGER NOT NULL DEFAULT 0);
  CREATE TABLE IF NOT EXISTS settings (id INTEGER PRIMARY KEY CHECK(id=1), departments TEXT NOT NULL, fields TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS files (key TEXT PRIMARY KEY, content_type TEXT NOT NULL, file_name TEXT NOT NULL, data BLOB NOT NULL, created_at TEXT NOT NULL, storage_path TEXT);
  CREATE TABLE IF NOT EXISTS software (id INTEGER PRIMARY KEY CHECK(id=1), file_key TEXT NOT NULL, file_name TEXT NOT NULL, content_type TEXT NOT NULL, size INTEGER NOT NULL);
`);
if (!db.prepare('PRAGMA table_info(users)').all().some(column => column.name === 'status')) {
  db.exec("ALTER TABLE users ADD COLUMN status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active','disabled'))");
}
db.exec(`
  CREATE TRIGGER IF NOT EXISTS revoke_disabled_user_sessions
  AFTER UPDATE OF status ON users WHEN NEW.status='disabled'
  BEGIN
    DELETE FROM sessions WHERE user_id=NEW.id;
  END;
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
  const bearer = (req.headers.authorization || '').match(/^Bearer ([a-f0-9]{64})$/i)?.[1] || '';
  const cookie = (req.headers.cookie || '').split(';').map(item => item.trim()).find(item => item.startsWith('team_ops_auth='))?.slice('team_ops_auth='.length) || '';
  const now = new Date().toISOString();
  for (const token of new Set([cookie, bearer])) {
    if (!/^[a-f0-9]{64}$/i.test(token)) continue;
    const row = db.prepare("SELECT users.id,users.role,users.created_at AS createdAt FROM sessions JOIN users ON users.id=sessions.user_id WHERE sessions.token_hash=? AND sessions.expires_at>? AND users.status='active'").get(hashToken(token), now);
    if (row) return { ...row, token };
  }
  return null;
}
function requireUser(req, res, next) {
  const user = currentUser(req);
  if (!user) return res.status(401).json({ error: '请先登录动物园管理系统账户。' });
  req.user = user;
  next();
}
function requireWorkspaceEditor(req, res, next) {
  if (req.user.role === 'head') return res.status(403).json({ error: '队长只能查看本团队的工作区。' });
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
  if (req.user.role === 'head' && prefix !== 'software' && !teamLeaderCanReadFile(req.user.id, prefix, key)) {
    return res.status(404).json({ error: '未找到文件。' });
  }
  return sendStoredFile(res, key);
}
function sendStoredFile(res, key) {
  const row = db.prepare('SELECT content_type AS contentType,file_name AS fileName,data,storage_path AS storagePath FROM files WHERE key=?').get(key);
  if (!row) return res.status(404).json({ error: '未找到文件。' });
  const absolute = storedUploadPath(row.storagePath);
  const bytes = absolute ? (existsSync(absolute) ? readFileSync(absolute) : null) : row.data;
  if (!bytes?.length) return res.status(404).json({ error: '未找到文件。' });
  res.set('Content-Type', row.contentType || 'application/octet-stream');
  res.set('Content-Disposition', `inline; filename*=UTF-8''${encodeURIComponent(row.fileName)}`);
  res.set('Cache-Control', 'private, no-store');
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
  const user = db.prepare('SELECT id,salt,hash,role,status FROM users WHERE id=? COLLATE NOCASE').get(id);
  const candidate = user ? pbkdf2Sync(password, user.salt, 100000, 32, 'sha256') : Buffer.alloc(32);
  const valid = Boolean(user && timingSafeEqual(candidate, Buffer.from(user.hash, 'hex')));
  if (!valid) return res.status(401).json({ error: '账号ID或密码错误。' });
  if (user.status !== 'active') return res.status(403).json({ error: '账号尚未激活，请联系管理员。' });
  const token = randomBytes(32).toString('hex');
  db.prepare('INSERT INTO sessions(token_hash,user_id,expires_at) VALUES(?,?,?)').run(hashToken(token), user.id, new Date(Date.now() + 12 * 60 * 60 * 1000).toISOString());
  res.set('Set-Cookie', `team_ops_auth=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=43200`);
  return res.json({ authenticated: true, id: user.id, role: user.role, token });
});
app.post('/api/logout', (req, res) => {
  const user = currentUser(req);
  if (user) {
    db.prepare('DELETE FROM sessions WHERE token_hash=?').run(hashToken(user.token));
    clearChatPresence(user.token);
  }
  res.set('Set-Cookie', 'team_ops_auth=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0');
  res.json({ authenticated: false });
});
app.post('/api/register', (req, res) => {
  const id = String(req.body?.id || '').trim(), password = String(req.body?.password || '');
  if (!/^[A-Za-z0-9._-]{2,64}$/.test(id) || password.length < 6 || password.length > 256) return res.status(400).json({ error: '账号ID格式无效，密码至少需要6位。' });
  try {
    const salt = randomBytes(16).toString('hex'), hash = pbkdf2Sync(password, salt, 100000, 32, 'sha256').toString('hex');
    db.prepare('INSERT INTO users(id,salt,hash,role,created_at,status) VALUES(?,?,?,?,?,?)').run(id, salt, hash, 'user', new Date().toISOString(), 'disabled');
    ensureLinkedPerson(id, 'user');
    res.status(201).json({ ok: true, id, role: 'user', status: 'disabled' });
  } catch { res.status(409).json({ error: '该账号ID已被使用。' }); }
});
function teamLeaderWorkspace(state, accountId) {
  const account = accountId.toLowerCase();
  const person = state.people.find(item => String(item.accountId || '').trim().toLowerCase() === account)
    || state.people.find(item => !item.accountId && String(item.employeeId || '').trim().toLowerCase() === account);
  const department = String(person?.department || '').trim();
  const ownsRecord = item => String(item.createdByAccountId || '').toLowerCase() === account;

  const peopleById = new Map(state.people.map(item => [item.id, item]));
  const people = department ? state.people.filter(item => String(item.department || '').trim() === department) : (person ? [person] : []);
  const personIds = new Set(people.map(item => item.id));
  const devices = state.devices.filter(device => {
    const owner = String(device.createdByDepartment || device.ownerDepartment || '').trim();
    if (owner) return owner === department;
    if (ownsRecord(device)) return true;
    if (!department) return false;
    const assigned = (Array.isArray(device.units) ? device.units : []).flatMap(unit => {
      const ids = Array.isArray(unit.designers) ? unit.designers : (Array.isArray(unit.designerIds) ? unit.designerIds : (unit.designer ? [unit.designer] : []));
      return ids.length || device.assignmentMode !== 'device' ? ids : (device.designers || []);
    });
    const firstDepartment = [...assigned, ...(device.designers || [])]
      .map(id => String(peopleById.get(id)?.department || '').trim()).find(Boolean);
    return firstDepartment === department;
  });
  const assignments = department ? state.assignments.filter(item => personIds.has(item.person)) : [];
  const projectIds = new Set([...devices.map(device => device.project), ...assignments.map(item => item.project || item.projectId)]);
  const projects = state.projects.filter(project => projectIds.has(project.id) ||
    (project.createdByDepartment ? project.createdByDepartment === department : ownsRecord(project)) ||
    (department && (personIds.has(project.lead) || (project.team || []).some(id => personIds.has(id)))))
    .map(project => ({ ...project, lead: personIds.has(project.lead) ? project.lead : '', team: (project.team || []).filter(id => personIds.has(id)) }));
  return { department, state: { people, projects, assignments, devices } };
}

function deviceAccountPerson(state, userId) {
  const accountId = userId.toLowerCase();
  return state.people.find(item => String(item.accountId || '').trim().toLowerCase() === accountId)
    || state.people.find(item => !item.accountId && String(item.employeeId || '').trim().toLowerCase() === accountId);
}

const administrativeDepartment = '管理部';
const assignableDepartments = () => settings().departments.filter(department => department !== administrativeDepartment);

function deviceMemberDepartment(state, userId) {
  const accountId = userId.toLowerCase();
  const person = state.people.find(item => String(item.accountId || '').trim().toLowerCase() === accountId)
    || state.people.find(item => [item.employeeId, item.name, item.id].some(value => String(value || '').trim().toLowerCase() === accountId));
  return String(person?.department || '').trim();
}

function teamLeaderCanReadFile(accountId, prefix, key) {
  const { department, state } = teamLeaderWorkspace(workspace().state, accountId);
  if (prefix === 'avatars') return state.people.some(person => person.avatarKey === key);
  if (!department) return false;
  if (prefix === 'device-screenshots') return state.devices.some(device => device.screenshotKey === key);
  if (prefix === 'project-requirements') return state.projects.some(project => (project.technicalRequirements || []).some(item => item.fileKey === key));
  return prefix === 'project-note-images' && settings().projectNoteFields.some(field => (field.options || []).some(option => {
    const separator = option.indexOf('|');
    return separator !== -1 && option.slice(separator + 1).trim() === key;
  }));
}

app.get('/api/workspace', requireUser, (req, res) => {
  const current = workspace(), configuration = settings();
  if (req.user.role === 'head') {
    const scoped = teamLeaderWorkspace(current.state, req.user.id);
    return res.set('Cache-Control', 'no-store').json({
      state: scoped.state, revision: current.revision,
      settings: { ...configuration, departments: scoped.department ? [scoped.department] : [] },
      localOnly: true
    });
  }
  return res.set('Cache-Control', 'no-store').json({ ...current, settings: configuration, localOnly: true });
});
function workspaceDeletionError(state, deletedProjects, deletedDevices) {
  if (state.projects.some(project => deletedProjects.has(project.id) && (
    state.devices.some(device => device.project === project.id) ||
    state.assignments.some(item => (item.project || item.projectId) === project.id) ||
    Object.values(project.projectNotes || {}).some(value => String(value ?? '').trim()) ||
    (project.technicalRequirements || []).some(item => String(item?.fileKey || item?.fileName || item?.explanation || '').trim())
  ))) return '项目仍有关联的设备、任务分配、项目日志或技术要求，请先处理这些数据。';
  if (state.assignments.some(item => deletedDevices.has(item.device || item.deviceId))) {
    return '设备仍有关联的任务分配，请先移除这些关联数据。';
  }
  return '';
}

function saveTeamLeaderEdits(req, res, current) {
  const changes = req.body?.changes;
  const deletions = req.body?.deletions ?? { projects: [], devices: [] };
  if (!changes || !Array.isArray(changes.projects) || !Array.isArray(changes.devices) ||
      !Array.isArray(deletions.projects) || !Array.isArray(deletions.devices) ||
      [changes, deletions].some(group => Object.keys(group).some(key => key !== 'projects' && key !== 'devices'))) {
    return res.status(400).json({ error: '请提交需要编辑或删除的项目或设备。' });
  }
  const { department, state: scoped } = teamLeaderWorkspace(current.state, req.user.id);
  const next = { ...current.state };
  const visibleProjectIds = new Set(scoped.projects.map(project => project.id));
  const deleted = {};
  for (const collection of ['projects', 'devices']) {
    const visibleIds = new Set(scoped[collection].map(item => item.id));
    const edits = changes[collection];
    const editsById = new Map(edits.map(item => [item?.id, item]));
    const removedIds = deleted[collection] = new Set(deletions[collection]);
    const existingIds = new Set(current.state[collection].map(item => item.id));
    const created = edits.filter(item => !existingIds.has(item?.id));
    if (created.length && department === administrativeDepartment) {
      return res.status(403).json({ error: '管理部不承接项目和设备。' });
    }
    if (editsById.size !== edits.length ||
        [...editsById.keys()].some(id => typeof id !== 'string' || !id.trim() ||
          (existingIds.has(id) && !visibleIds.has(id)) || removedIds.has(id)) ||
        [...removedIds].some(id => !visibleIds.has(id))) {
      return res.status(403).json({ error: '队长只能编辑或删除本团队可见的现有项目和设备。' });
    }
    if (collection === 'devices' && edits.some(device => {
      const previous = scoped.devices.find(item => item.id === device.id);
      if (!previous) return !visibleProjectIds.has(device.project) || deleted.projects.has(device.project);
      const owner = String(device.createdByDepartment || device.ownerDepartment || '').trim();
      const previousOwner = String(previous.createdByDepartment || previous.ownerDepartment || '').trim();
      return ((owner || previousOwner) && owner !== department) ||
        (device.project !== previous.project && !scoped.projects.some(project => project.id === device.project));
    })) {
      return res.status(403).json({ error: '设备必须保留在本团队及其可见项目中。' });
    }
    next[collection] = current.state[collection].filter(item => !removedIds.has(item.id)).map(item => {
      const edit = editsById.get(item.id);
      if (!edit) return item;
      if (collection === 'projects') return { ...edit, lead: item.lead, team: item.team,
        createdByAccountId: item.createdByAccountId, createdByDepartment: item.createdByDepartment };
      return { ...edit, createdByDepartment: department, createdByAccountId: item.createdByAccountId };
    });
    for (const item of created) {
      const field = collection === 'projects' ? 'code' : 'deviceNumber';
      const number = String(item[field] || '').trim().toLowerCase();
      if (!number) return res.status(400).json({ error: '项目编号或设备编号不能为空。' });
      if (next[collection].some(existing => (collection === 'projects' || existing.project === item.project) &&
          String(existing[field] || '').trim().toLowerCase() === number)) {
        return res.status(409).json({ error: collection === 'projects' ? '该项目编号已被使用。' : '该项目已使用此设备编号。' });
      }
      const ownership = { createdByDepartment: department, createdByAccountId: req.user.id };
      if (collection === 'projects') {
        visibleProjectIds.add(item.id);
        next.projects.unshift({ ...item, ...ownership, lead: '', team: [] });
      } else {
        next.devices.unshift({ ...item, ...ownership, ownerDepartment: undefined });
      }
    }
  }
  const deletionError = workspaceDeletionError(current.state, deleted.projects, deleted.devices);
  if (deletionError) return res.status(409).json({ error: deletionError });
  const revision = saveWorkspace(next);
  const attachmentKeys = state => new Set([
    ...state.devices.map(device => device.screenshotKey).filter(key => fileKeyParts(key)?.prefix === 'device-screenshots'),
    ...state.projects.flatMap(project => (project.technicalRequirements || []).map(item => item.fileKey))
      .filter(key => fileKeyParts(key)?.prefix === 'project-requirements')
  ]);
  const retainedKeys = attachmentKeys(next);
  for (const key of attachmentKeys(current.state)) {
    if (retainedKeys.has(key)) continue;
    try { removeFileRecord(key); } catch (error) { console.error(error); }
  }
  return res.json({ revision });
}

app.patch('/api/workspace/devices/:id', requireUser, (req, res) => {
  const { before, after, batch } = req.body || {};
  const id = req.params.id;
  const validUnits = units => Array.isArray(units) &&
    units.every(unit => typeof unit?.id === 'string' && unit.id) &&
    new Set(units.map(unit => unit.id)).size === units.length;
  if (before?.id !== id || after?.id !== id || !validUnits(before.units) || !validUnits(after.units)) {
    return res.status(400).json({ error: '设备或单元数据无效。' });
  }
  if (batch && (typeof batch.id !== 'string' || !batch.id || !Array.isArray(batch.units) ||
      !batch.units.length || typeof batch.receivedAt !== 'string' || !Number.isFinite(Date.parse(batch.receivedAt)))) {
    return res.status(400).json({ error: '单元更新记录无效。' });
  }
  const current = workspace();
  const device = current.state.devices.find(item => item.id === id);
  if (!device) return res.status(404).json({ error: '设备已被删除，请刷新工作区。' });
  if (req.user.role === 'head' && !teamLeaderWorkspace(current.state, req.user.id).state.devices.some(item => item.id === id)) {
    return res.status(403).json({ error: '队长只能编辑本团队的设备。' });
  }
  if (!batch) {
    const lock = deviceEditLocks.get(id);
    if (!lock || lock.token !== req.body.editToken || lock.session !== req.user.token ||
        lock.socket.readyState !== WebSocket.OPEN) {
      return res.status(409).json({ code: 'DEVICE_EDIT_LOCK_LOST', error: '设备编辑锁已失效，请重新打开设备。' });
    }
  }
  if (batch && (device.updates || []).some(update => update.id === batch.id)) {
    return res.json({ revision: current.revision });
  }
  const next = { ...device };
  for (const key of ['project', 'deviceNumber', 'deviceName', 'quantity', 'assignmentMode', 'designers', 'screenshotKey', 'receivedAt', 'returnedAt', 'createdByDepartment']) {
    if (batch && (key === 'receivedAt' || key === 'returnedAt')) continue;
    if (isDeepStrictEqual(before[key], after[key])) continue;
    if (!isDeepStrictEqual(device[key], before[key]) && !isDeepStrictEqual(device[key], after[key])) {
      return res.status(409).json({ error: '设备信息已被其他用户修改。请重新打开设备后再编辑。' });
    }
    next[key] = after[key];
  }
  const original = new Map(before.units.map(unit => [unit.id, unit]));
  const proposed = new Map(after.units.map(unit => [unit.id, unit]));
  const latest = new Map((device.units || []).map(unit => [unit.id, unit]));
  for (const unitId of new Set([...original.keys(), ...proposed.keys()])) {
    const previous = original.get(unitId), edited = proposed.get(unitId), saved = latest.get(unitId);
    if (isDeepStrictEqual(previous, edited)) continue;
    if (!isDeepStrictEqual(saved, previous) && !isDeepStrictEqual(saved, edited)) {
      return res.status(409).json({ error: `单元“${previous?.unitNumber || edited?.unitNumber || unitId}”已被其他用户修改。请重新打开设备后再编辑。` });
    }
    if (edited) latest.set(unitId, edited);
    else latest.delete(unitId);
  }
  const commonOrder = units => units.map(unit => unit.id).filter(unitId => original.has(unitId) && proposed.has(unitId));
  const oldOrder = commonOrder(before.units), newOrder = commonOrder(after.units);
  let units = [...latest.values()];
  if (!isDeepStrictEqual(oldOrder, newOrder)) {
    const currentOrder = commonOrder(device.units || []);
    const oldSurvivors = oldOrder.filter(unitId => latest.has(unitId));
    const newSurvivors = newOrder.filter(unitId => latest.has(unitId));
    if (!isDeepStrictEqual(currentOrder, oldSurvivors) && !isDeepStrictEqual(currentOrder, newSurvivors)) {
      return res.status(409).json({ error: '单元顺序已被其他用户修改。请重新打开设备后再编辑。' });
    }
    let index = 0;
    units = units.map(unit => original.has(unit.id) && proposed.has(unit.id) ? latest.get(newSurvivors[index++]) : unit);
  }
  // Place this edit's new units relative to their next surviving neighbor.
  for (const [index, unit] of after.units.entries()) {
    if (original.has(unit.id)) continue;
    const neighbor = after.units.slice(index + 1).find(item => original.has(item.id) && latest.has(item.id));
    if (!neighbor) continue;
    units = units.filter(item => item.id !== unit.id);
    units.splice(units.findIndex(item => item.id === neighbor.id), 0, latest.get(unit.id));
  }
  const numbers = units.map(unit => String(unit.unitNumber || '').trim().toLowerCase()).filter(Boolean);
  if (units.length > 500 || new Set(numbers).size !== numbers.length) {
    return res.status(409).json({ error: '合并后存在重复单元编号或超过 500 个单元，请刷新后重试。' });
  }
  next.units = units;
  next.sheets = units.reduce((total, unit) => total + (Number(unit.sheets) || 0), 0);
  if (batch) {
    if ((device.updates || []).length >= 1000) return res.status(409).json({ error: '该设备的更新记录已达到 1,000 条。' });
    if (device.returnedAt && device.returnedAt !== before.returnedAt) {
      return res.status(409).json({ error: '设备已由其他用户提交。请重新打开设备后再记录更新。' });
    }
    next.receivedAt = device.receivedAt !== before.receivedAt && Date.parse(device.receivedAt) > Date.parse(batch.receivedAt)
      ? device.receivedAt : batch.receivedAt;
    next.returnedAt = null;
    next.updates = [...(device.updates || []), batch];
  }
  if (next.project !== device.project && !current.state.projects.some(project => project.id === next.project)) {
    return res.status(400).json({ error: '目标项目不存在。' });
  }
  if ((next.project !== device.project || next.deviceNumber !== device.deviceNumber) &&
      current.state.devices.some(item => item.id !== id && item.project === next.project &&
        String(item.deviceNumber).trim().toLowerCase() === String(next.deviceNumber).trim().toLowerCase())) {
    return res.status(409).json({ error: '该项目已使用此设备编号。' });
  }
  if (req.user.role === 'head') {
    req.body = { changes: { projects: [], devices: [next] } };
    return saveTeamLeaderEdits(req, res, current);
  }
  const owner = item => String(item.createdByDepartment || item.ownerDepartment || '').trim();
  if (owner(next) !== owner(device) && (owner(next) === administrativeDepartment || (req.user.role === 'admin'
    ? !assignableDepartments().includes(owner(next))
    : Boolean(owner(device)) || owner(next) !== deviceMemberDepartment(current.state, req.user.id)))) {
    return res.status(403).json({ error: '无权更改设备所属团队。' });
  }
  const devices = current.state.devices.map(item => item.id === id ? next : item);
  return res.json({ revision: saveWorkspace({ ...current.state, devices }) });
});

app.put('/api/workspace', requireUser, (req, res) => {
  const input = req.body?.state, revision = Number(req.body?.revision);
  if (req.user.role === 'head') {
    if (!Number.isInteger(revision)) return res.status(400).json({ error: '工作区版本无效。' });
    if (JSON.stringify(req.body).length > 50_000_000) return res.status(413).json({ error: '工作区数据过大。' });
    const current = workspace();
    if (current.revision !== revision) return res.status(409).json({ error: '工作区刚刚发生变化，请重新载入。' });
    return saveTeamLeaderEdits(req, res, current);
  }
  if (!input || !['people','projects','assignments','devices'].every(key => Array.isArray(input[key])) || !Number.isInteger(revision)) return res.status(400).json({ error: '工作区数据或版本无效。' });
  if (JSON.stringify(input).length > 50_000_000) return res.status(413).json({ error: '工作区数据过大。' });
  const current = workspace();
  if (current.revision !== revision) return res.status(409).json({ error: '工作区刚刚发生变化，请重新载入。' });
  const existingDevices = new Map(current.state.devices.map(device => [device.id, device]));
  const isAdmin = req.user.role === 'admin';
  const existingProjects = new Map(current.state.projects.map(project => [project.id, project]));
  for (const project of input.projects) {
    if (!project || typeof project.id !== 'string' || !project.id.trim()) {
      return res.status(400).json({ error: '项目标识无效。' });
    }
    const previous = existingProjects.get(project.id);
    if (!isAdmin && !previous) return res.status(403).json({ error: '只有管理员和队长可以创建项目。' });
    project.createdByAccountId = previous?.createdByAccountId;
    project.createdByDepartment = previous?.createdByDepartment;
  }
  const removedIds = collection => {
    const retained = new Set(input[collection].map(item => item?.id));
    return new Set(current.state[collection].filter(item => !retained.has(item.id)).map(item => item.id));
  };
  const deletedProjects = removedIds('projects'), deletedDevices = removedIds('devices');
  if (!isAdmin && (deletedProjects.size || deletedDevices.size)) {
    return res.status(403).json({ error: '只有队长和管理员可以删除项目和设备。' });
  }
  const deletionError = workspaceDeletionError(current.state, deletedProjects, deletedDevices);
  if (deletionError) return res.status(409).json({ error: deletionError });
  const memberDepartment = deviceMemberDepartment(current.state, req.user.id);
  const departments = isAdmin ? assignableDepartments() : [];
  for (const device of input.devices) {
    if (!device || typeof device.id !== 'string' || !device.id.trim()) {
      return res.status(400).json({ error: '设备标识无效。' });
    }
    const previous = existingDevices.get(device.id);
    const department = String(device.createdByDepartment || device.ownerDepartment || '').trim();
    device.createdByAccountId = previous ? previous.createdByAccountId : req.user.id;
    const previousDepartment = String(previous?.createdByDepartment || previous?.ownerDepartment || '').trim();
    if (department === administrativeDepartment && previousDepartment !== department) {
      return res.status(400).json({ error: '管理部不承接设备，请选择其他团队。' });
    }
    if (previous) {
      if (department !== previousDepartment) {
        if (isAdmin && !departments.includes(department)) {
          return res.status(400).json({ error: '请选择所属团队' });
        }
        if (!isAdmin && previousDepartment) {
          return res.status(403).json({ error: '只有管理员可以修改现有设备的所属团队。' });
        }
      }
      continue;
    }
    if (!input.projects.some(project => project.id === device.project)) {
      return res.status(400).json({ error: '目标项目不存在。' });
    }
    if (isAdmin && !departments.includes(department)) {
      return res.status(400).json({ error: '请选择所属团队' });
    }
    if (!isAdmin && department !== memberDepartment) {
      return res.status(403).json({ error: '新设备只能归到你所在的团队。' });
    }
  }
  return res.json({ revision: saveWorkspace(input) });
});
app.post('/api/workspace/device-import', requireUser, requireAdminOnly, (req, res) => {
  const { project, team, devices } = req.body || {};
  if (typeof project !== 'string' || typeof team !== 'string' || !team ||
      !Array.isArray(devices) || !devices.length) {
    return res.status(400).json({ error: '请提供设备数据并选择目标项目和团队。' });
  }
  const { state, revision } = workspace();
  if (!state.projects.some(item => item.id === project)) return res.status(400).json({ error: '目标项目不存在。' });
  if (!assignableDepartments().includes(team)) return res.status(400).json({ error: '请选择有效的业务团队。' });

  const numbers = new Set(state.devices.filter(device => device.project === project)
    .map(device => String(device.deviceNumber || '').trim().toLowerCase()));
  const imported = [];
  const images = [];
  let unitCount = 0;
  const validDate = value => value === null || (typeof value === 'string' &&
    /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(value) && Number.isFinite(Date.parse(value)));
  for (const source of devices) {
    const deviceNumber = typeof source?.deviceNumber === 'string' ? source.deviceNumber.trim() : '';
    if (!deviceNumber || deviceNumber.length > 64 || !Array.isArray(source.units) ||
        !validDate(source.receivedAt) || !validDate(source.returnedAt)) {
      return res.status(400).json({ error: '设备编号、日期或单元数据无效。' });
    }
    const numberKey = deviceNumber.toLowerCase();
    if (numbers.has(numberKey)) return res.status(409).json({ error: `设备编号“${deviceNumber}”重复，请检查目标项目和表格。` });
    numbers.add(numberKey);
    const units = [];
    const unitNumbers = new Set();
    let sheets = 0;
    for (const sourceUnit of source.units) {
      const unitNumber = typeof sourceUnit?.unitNumber === 'string' ? sourceUnit.unitNumber.trim() : '';
      const key = unitNumber.toLowerCase();
      if (!unitNumber || unitNumbers.has(key) || !Number.isSafeInteger(sourceUnit.sheets) || sourceUnit.sheets < 0) {
        return res.status(400).json({ error: `设备“${deviceNumber}”的单元编号重复或单元数据无效。` });
      }
      unitNumbers.add(key);
      sheets += sourceUnit.sheets;
      units.push({ id: randomUUID(), unitNumber, sheets: sourceUnit.sheets, designers: [], designer: '', submitted: Boolean(source.returnedAt) });
    }
    if (!Number.isSafeInteger(sheets)) return res.status(400).json({ error: `设备“${deviceNumber}”的图纸总数过大。` });
    let screenshotKey = '';
    if (source.screenshot !== undefined) {
      const match = typeof source.screenshot === 'string' &&
        /^data:image\/(png|jpeg);base64,([A-Za-z0-9+/]+={0,2})$/.exec(source.screenshot);
      const bytes = match && Buffer.from(match[2], 'base64');
      const signature = match?.[1] === 'png' ? '89504e470d0a1a0a' : 'ffd8ff';
      if (!bytes || bytes.length > 5 * 1024 * 1024 || !bytes.toString('hex', 0, signature.length / 2).startsWith(signature)) {
        return res.status(400).json({ error: `设备“${deviceNumber}”的截图无效或超过 5 MB。` });
      }
      screenshotKey = `device-screenshots/${randomUUID()}`;
      images.push({ key: screenshotKey, type: `image/${match[1]}`, name: `screenshot.${match[1]}`, bytes });
    }
    unitCount += units.length;
    imported.push({
      id: randomUUID(), project, deviceNumber, deviceName: deviceNumber, quantity: '1',
      assignmentMode: 'unit', designers: [], createdByDepartment: team, units, sheets,
      screenshotKey, receivedAt: source.receivedAt, returnedAt: source.returnedAt, updates: []
    });
  }
  const nextState = { ...state, devices: [...imported, ...state.devices] };
  if (JSON.stringify(nextState).length > 50_000_000) return res.status(413).json({ error: '工作区数据过大。' });

  const written = [];
  db.exec('BEGIN IMMEDIATE');
  try {
    if (db.prepare('SELECT revision FROM workspace WHERE id=1').get().revision !== revision) {
      db.exec('ROLLBACK');
      return res.status(409).json({ error: '工作区刚刚发生变化，请重新导入。' });
    }
    const insert = db.prepare('INSERT INTO files(key,content_type,file_name,data,created_at,storage_path) VALUES(?,?,?,?,?,?)');
    for (const image of images) {
      const target = uploadPath(image.key, image.name);
      mkdirSync(path.dirname(target.absolute), { recursive: true });
      written.push(target.absolute);
      writeFileSync(target.absolute, image.bytes);
      insert.run(image.key, image.type, image.name, Buffer.alloc(0), new Date().toISOString(), target.relative);
    }
    saveWorkspace(nextState);
    db.exec('COMMIT');
  } catch (error) {
    db.exec('ROLLBACK');
    for (const file of written) {
      if (existsSync(file)) unlinkSync(file);
    }
    throw error;
  }
  return res.json({ devices: imported.length, units: unitCount });
});
app.get('/api/admin/settings', requireUser, requireAdminOnly, (req, res) => res.json({ settings: settings() }));
app.put('/api/admin/settings', requireUser, requireAdminOnly, (req, res) => {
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
  const users = db.prepare('SELECT id,role,status,created_at AS createdAt FROM users ORDER BY id COLLATE NOCASE').all();
  for (const user of users) ensureLinkedPerson(user.id, user.role);
  res.json({ users });
});
app.post('/api/admin/users', requireUser, requireAdminOnly, (req, res) => {
  const id = String(req.body?.id || '').trim(), password = String(req.body?.password || ''), role = ['admin','head'].includes(String(req.body?.role)) ? String(req.body.role) : 'user';
  if (!/^[A-Za-z0-9._-]{2,64}$/.test(id) || password.length < 6 || password.length > 256) return res.status(400).json({ error: '请输入有效账号ID，密码至少6位。' });
  try {
    const salt = randomBytes(16).toString('hex'), hash = pbkdf2Sync(password, salt, 100000, 32, 'sha256').toString('hex');
    db.prepare('INSERT INTO users(id,salt,hash,role,created_at,status) VALUES(?,?,?,?,?,?)').run(id, salt, hash, role, new Date().toISOString(), 'active');
    ensureLinkedPerson(id, role); res.status(201).json({ ok: true });
  } catch { res.status(409).json({ error: '该账号ID已存在。' }); }
});
app.put('/api/admin/users/:id/status', requireUser, requireAdminOnly, (req, res) => {
  const { status } = req.body || {};
  if (status !== 'active' && status !== 'disabled') return res.status(400).json({ error: '账户状态无效。' });
  if (status === 'disabled' && req.params.id.toLowerCase() === req.user.id.toLowerCase()) {
    return res.status(400).json({ error: '不能禁止当前登录的账户。' });
  }
  const result = db.prepare('UPDATE users SET status=? WHERE id=? COLLATE NOCASE').run(status, req.params.id);
  if (!result.changes) return res.status(404).json({ error: '未找到该账号。' });
  res.json({ status });
});
app.put('/api/admin/users/:id/role', requireUser, requireAdminOnly, (req, res) => {
  const role = ['admin','head'].includes(String(req.body?.role)) ? String(req.body.role) : 'user';
  if (role !== 'admin' && req.params.id.toLowerCase() === req.user.id.toLowerCase()
      && db.prepare("SELECT COUNT(*) AS count FROM users WHERE role='admin' AND status='active'").get().count <= 1) {
    return res.status(400).json({ error: '至少保留一个已激活的管理员账户。' });
  }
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
  for (const item of [...state.projects, ...state.devices]) {
    if (String(item.createdByAccountId || '').toLowerCase() === oldId.toLowerCase()) item.createdByAccountId = newId;
  }
  db.exec('BEGIN IMMEDIATE');
  try {
    db.exec('PRAGMA defer_foreign_keys=ON');
    db.prepare('UPDATE users SET id=? WHERE id=? COLLATE NOCASE').run(newId, oldId);
    db.prepare('UPDATE sessions SET user_id=? WHERE user_id=? COLLATE NOCASE').run(newId, oldId);
    saveWorkspace(state);
    chatAccounts.renameAccount(user.id, newId);
    db.exec('COMMIT');
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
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
  chatAccounts.deleteAccount(target.id);
  db.prepare('DELETE FROM users WHERE id=? COLLATE NOCASE').run(target.id);
  if (person) saveWorkspace(state);
  res.json({ ok: true });
});

app.post('/api/avatar', requireUser, requireWorkspaceEditor, upload.single('file'), (req, res) => uploadFile(req, res, 'avatars'));
app.get('/api/avatar', requireUser, (req, res) => sendFileByKey(req, res, 'avatars'));
app.delete('/api/avatar', requireUser, requireWorkspaceEditor, (req, res) => deleteFile(req, res, 'avatars'));
app.post('/api/device-image', requireUser, upload.single('file'), (req, res) => uploadFile(req, res, 'device-screenshots'));
app.get('/api/device-image', requireUser, (req, res) => sendFileByKey(req, res, 'device-screenshots'));
app.delete('/api/device-image', requireUser, requireWorkspaceEditor, (req, res) => deleteFile(req, res, 'device-screenshots'));
app.post('/api/project-note-images', requireUser, requireWorkspaceEditor, upload.single('file'), (req, res) => uploadFile(req, res, 'project-note-images'));
app.get('/api/project-note-images', requireUser, (req, res) => sendFileByKey(req, res, 'project-note-images'));
app.delete('/api/project-note-images', requireUser, requireWorkspaceEditor, (req, res) => deleteFile(req, res, 'project-note-images'));
app.post('/api/project-requirements', requireUser, upload.single('file'), (req, res) => uploadFile(req, res, 'project-requirements'));
app.get('/api/project-requirements', requireUser, (req, res) => sendFileByKey(req, res, 'project-requirements'));
app.delete('/api/project-requirements', requireUser, requireWorkspaceEditor, (req, res) => deleteFile(req, res, 'project-requirements'));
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

const chatDirectoryRevision = db.prepare('SELECT revision FROM workspace WHERE id=1');
let chatDirectory;
function chatDirectoryPeople() {
  const { revision } = chatDirectoryRevision.get();
  if (chatDirectory?.revision !== revision) chatDirectory = { revision, people: workspace().state.people };
  return chatDirectory.people;
}
const chatAccounts = registerDirectChat(app, db, DATA, requireUser, chatDirectoryPeople,
  (people, accountId) => deviceAccountPerson({ people }, accountId), sendStoredFile);

app.get('/api/meetings', requireUser, (req, res) => {
  res.set('Cache-Control', 'no-store').json({
    users: chatAccounts.meetingInviteUsers(req.user.id),
    invitations: chatAccounts.meetingInvitations(req.user.id)
  });
});

app.post('/api/meetings', requireUser, (req, res) => {
  const origin = req.get('origin');
  if (origin && origin !== req.protocol + '://' + req.get('host')) return res.sendStatus(403);
  const room = chatAccounts.createMeeting(req.user.id, req.body?.users);
  if (!room) return res.status(400).json({ error: '部分受邀用户已不可用，请重新选择。' });
  res.status(201).json({ room });
});

app.get('/api/meeting-config', requireUser, (req, res) => {
  res.set('Cache-Control', 'no-store').json({ iceServers: meetingIceServers });
});

app.get('/', (req, res) => res.redirect('/login.html'));
app.get('/meeting.html', (req, res) => {
  res.set('Cache-Control', 'no-store').sendFile(path.join(ROOT, 'public', 'meeting.html'));
});
app.get('/chat.html', (req, res) => {
  const params = new URLSearchParams({ view: 'chat' });
  for (const key of ['contact', 'group']) {
    if (typeof req.query[key] === 'string') params.set(key, req.query[key]);
  }
  res.set('Cache-Control', 'no-store').redirect('/workspace.html?' + params);
});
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
const tlsCert = process.env.ZOO_TLS_CERT;
const tlsKey = process.env.ZOO_TLS_KEY;
if (Boolean(tlsCert) !== Boolean(tlsKey)) throw new Error('Set both ZOO_TLS_CERT and ZOO_TLS_KEY.');
const meetingIceServers = JSON.parse(process.env.ZOO_MEETING_ICE_SERVERS || '[]');
if (!Array.isArray(meetingIceServers)) throw new Error('ZOO_MEETING_ICE_SERVERS must be a JSON array.');
const onListen = () => console.log(`ZOO TEAM! ready on ${tlsCert ? 'HTTPS' : 'HTTP'} port ${port} (LAN connections enabled)`);
const server = tlsCert
  ? createHttpsServer({ cert: readFileSync(tlsCert), key: readFileSync(tlsKey) }, app).listen(port, '0.0.0.0', onListen)
  : app.listen(port, '0.0.0.0', onListen);
server.requestTimeout = 60 * 60_000;
const meetingSockets = createMeetingSignaling(currentUser, chatAccounts);
const voiceSockets = createVoiceSignaling(currentUser);

const deviceEditLocks = new Map();
const deviceEditSockets = new WebSocketServer({ noServer: true, maxPayload: 4096 });
const visibleDevices = (state, user) => user.role === 'head'
  ? teamLeaderWorkspace(state, user.id).state.devices : state.devices;
const sendEditMessage = (socket, message) => {
  if (socket.readyState === WebSocket.OPEN) socket.send(JSON.stringify(message));
};
function sendEditSnapshot(socket, state, user) {
  sendEditMessage(socket, { type: 'snapshot', locks: visibleDevices(state, user).flatMap(device => {
    const lock = deviceEditLocks.get(device.id);
    return lock ? [{ id: device.id, owner: lock.owner }] : [];
  }) });
}
function broadcastEditLock(id, state, owner = null) {
  for (const socket of deviceEditSockets.clients) {
    const user = currentUser(socket.request);
    if (user && visibleDevices(state, user).some(device => device.id === id)) {
      sendEditMessage(socket, { type: 'status', id, owner });
    }
  }
}
function releaseDeviceEdit(socket) {
  const id = socket.deviceId;
  socket.deviceId = null;
  if (deviceEditLocks.get(id)?.socket !== socket) return;
  deviceEditLocks.delete(id);
  sendEditMessage(socket, { type: 'released', id });
  broadcastEditLock(id, workspace().state);
}

server.on('upgrade', (request, socket, head) => {
  const [pathname] = request.url.split('?');
  const chatSocket = request.url === voiceSocketPath || request.url === presenceSocketPath;
  if (request.url !== '/api/device-edit-locks' && pathname !== meetingSocketPath && !chatSocket) {
    return socket.destroy();
  }
  let origin;
  try { origin = new URL(request.headers.origin); } catch { return socket.destroy(); }
  if (!['http:', 'https:'].includes(origin.protocol) || origin.host !== request.headers.host) return socket.destroy();
  const user = currentUser(request);
  if (!user) return socket.destroy();
  if (chatSocket) {
    return voiceSockets.handleUpgrade(request, socket, head, connection => {
      trackChatPresence(user, connection);
      voiceSockets.emit('connection', connection, request, user, request.url === voiceSocketPath);
    });
  }
  if (pathname === meetingSocketPath) {
    const roomId = new URLSearchParams(request.url.slice(pathname.length)).get('room');
    if (!meetingRoomPattern.test(roomId || '')) return socket.destroy();
    return meetingSockets.handleUpgrade(request, socket, head, connection => {
      meetingSockets.emit('connection', connection, request, roomId, user);
    });
  }
  deviceEditSockets.handleUpgrade(request, socket, head, connection => {
    deviceEditSockets.emit('connection', connection, request);
  });
});

deviceEditSockets.on('connection', (socket, request) => {
  socket.request = request;
  socket.alive = true;
  socket.on('error', () => socket.terminate());
  socket.on('close', () => releaseDeviceEdit(socket));
  socket.on('pong', () => { socket.alive = true; });
  sendEditSnapshot(socket, workspace().state, currentUser(request));
  socket.on('message', data => {
    let message;
    try { message = JSON.parse(data.toString()); } catch { return; }
    if (!message || typeof message.id !== 'string') return;
    const { id, type, token } = message;
    if (type === 'release') {
      if (socket.deviceId === id && deviceEditLocks.get(id)?.token === token) releaseDeviceEdit(socket);
      return;
    }
    if (type !== 'acquire') return;
    const user = currentUser(request);
    if (!user) return socket.close(1008);
    const { state } = workspace();
    const device = state.devices.find(item => item.id === id);
    const deny = (reason, owner) => sendEditMessage(socket, { type: 'denied', id, reason, owner });
    if (!device) return deny('missing');
    if (user.role === 'head' && !visibleDevices(state, user).some(item => item.id === id)) return deny('forbidden');
    const existingLock = deviceEditLocks.get(id);
    if (existingLock && existingLock.socket !== socket) return deny('locked', existingLock.owner);
    if (socket.deviceId) return deny('connection_busy');
    const person = deviceAccountPerson(state, user.id);
    const owner = { accountId: user.id, name: String(person?.name || '').trim() };
    const lock = { socket, owner, session: user.token, token: randomUUID() };
    socket.deviceId = id;
    deviceEditLocks.set(id, lock);
    sendEditMessage(socket, { type: 'granted', id, token: lock.token, device, owner });
    broadcastEditLock(id, state, lock.owner);
  });
});

const deviceEditHeartbeat = setInterval(() => {
  if (!deviceEditSockets.clients.size) return;
  const { state } = workspace();
  for (const socket of deviceEditSockets.clients) {
    const user = currentUser(socket.request);
    if (!socket.alive || !user) {
      releaseDeviceEdit(socket);
      socket.terminate();
      continue;
    }
    socket.alive = false;
    socket.ping();
    sendEditSnapshot(socket, state, user);
  }
}, 15000);
deviceEditHeartbeat.unref();
