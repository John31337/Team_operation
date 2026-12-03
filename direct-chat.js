import multer from 'multer';
import yazl from 'yazl';
import { DatabaseSync } from 'node:sqlite';
import { randomUUID } from 'node:crypto';
import { createReadStream, createWriteStream, mkdirSync, writeFileSync, existsSync, renameSync, constants } from 'node:fs';
import { access, lstat, mkdir, open, opendir, realpath, rename, stat, unlink } from 'node:fs/promises';
import path from 'node:path';
import { finished, pipeline } from 'node:stream/promises';

const presenceConnections = new Map();
const uploadLimit = 2 * 1024 ** 3;
const folderEntryLimit = 10_000;
const largeAttachment = 100 * 1024 ** 2;
const expiredAttachment = `local_path IS NULL AND file_size >= ${largeAttachment}
  AND created_at <= strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-7 days')`;

export function trackChatPresence(user, socket) {
  presenceConnections.set(socket, { id: user.id, token: user.token });
  socket.once('close', () => presenceConnections.delete(socket));
}

export function clearChatPresence(token) {
  for (const [socket, connection] of presenceConnections) {
    if (connection.token !== token) continue;
    presenceConnections.delete(socket);
    socket.close(4003, 'Session expired');
  }
}

const imageExtensions = new Map([
  ['.png', 'image/png'], ['.jpg', 'image/jpeg'], ['.jpeg', 'image/jpeg'],
  ['.gif', 'image/gif'], ['.webp', 'image/webp'], ['.avif', 'image/avif'], ['.bmp', 'image/bmp']
]);
const previewTypes = new Set(imageExtensions.values());
function imageType(name, mime) {
  if (previewTypes.has(mime)) return mime;
  return imageExtensions.get(path.extname(name || '').toLowerCase());
}
function localAdmin(req) {
  const loopback = ['127.0.0.1', '::1', '::ffff:127.0.0.1'];
  return req.user.role === 'admin' && loopback.includes(req.socket.remoteAddress) &&
    !req.get('forwarded') && !req.get('x-forwarded-for') &&
    ['localhost', '127.0.0.1', '::1', '[::1]'].includes(req.hostname);
}

function localFilePath(value) {
  if (typeof value !== 'string') return null;
  const filename = value.trim().replace(/^"([^"]+)"$/, '$1');
  if (!filename || filename.includes('\0') || !path.isAbsolute(filename)) return null;
  // Limit Windows input to ordinary drive paths and exclude device paths and alternate streams.
  if (process.platform === 'win32' && (!/^[a-z]:[\\/]/i.test(filename) || filename.slice(2).includes(':'))) return null;
  return path.normalize(filename);
}

function samePath(a, b) {
  return process.platform === 'win32' ? a.toLowerCase() === b.toLowerCase() : a === b;
}

async function serverShareProtection(dataDir) {
  const dataRoot = await realpath(dataDir);
  const filenames = ['zoo-team.sqlite', 'zoo-chat.sqlite'].flatMap(name =>
    ['', '-wal', '-shm', '-journal'].map(suffix => path.join(dataRoot, name + suffix)));
  if (process.env.ZOO_TLS_KEY) {
    const key = path.resolve(process.env.ZOO_TLS_KEY);
    filenames.push(await realpath(key).catch(() => key));
  }
  const files = await Promise.all(filenames.map(filename => stat(filename).catch(() => null)));
  return (filename, info) => filenames.some(entry => samePath(entry, filename)) ||
    files.some(entry => entry && info.ino && info.dev === entry.dev && info.ino === entry.ino);
}

async function resolveServerShare(filename, dataDir) {
  try {
    const file = await realpath(filename);
    if (!localFilePath(file) || !path.basename(file)) return null;
    const info = await stat(file);
    if (!info.isFile() && !info.isDirectory()) return null;
    const isProtected = await serverShareProtection(dataDir);
    if (isProtected(file, info)) return null;
    await access(file, info.isDirectory() ? constants.R_OK | constants.X_OK : constants.R_OK);
    return { path: file, info, isProtected };
  } catch {
    return null;
  }
}

async function* folderEntries(filename, name, isProtected, signal) {
  signal.throwIfAborted();
  const info = await lstat(filename);
  if ((!info.isDirectory() && !info.isFile()) ||
      !samePath(await realpath(filename), filename) || isProtected(filename, info)) return;
  if (/[\\:]/.test(path.posix.basename(name))) throw new Error('Unsupported ZIP entry name');
  yield { filename, name, info };
  if (!info.isDirectory()) return;
  const directory = await opendir(filename);
  for await (const entry of directory) {
    yield* folderEntries(path.join(filename, entry.name), name + '/' + entry.name, isProtected, signal);
  }
}

async function openZipEntry(filename, isProtected, signal) {
  signal.throwIfAborted();
  if (!samePath(await realpath(filename), filename)) throw new Error('Shared file path changed');
  const handle = await open(filename, constants.O_RDONLY | (constants.O_NOFOLLOW || 0) | (constants.O_NONBLOCK || 0));
  try {
    const info = await handle.stat();
    if (!info.isFile() || isProtected(filename, info) || !samePath(await realpath(filename), filename)) {
      throw new Error('Shared file path changed');
    }
    signal.throwIfAborted();
    return handle.createReadStream({ signal });
  } catch (error) {
    await handle.close();
    throw error;
  }
}

async function downloadServerFolder(req, res, source, name) {
  const controller = new AbortController();
  const abort = () => controller.abort();
  res.once('close', abort);
  try {
    const entries = [];
    const folderName = name.slice(0, -4);
    for await (const entry of folderEntries(source.path, folderName, source.isProtected, controller.signal)) {
      entries.push(entry);
    }
    if (!entries.length || !entries[0].info.isDirectory()) return res.sendStatus(404);
    res.set({ 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'no-store' })
      .attachment(name).type('application/zip');
    if (req.method === 'HEAD') return res.end();
    const zip = new yazl.ZipFile();
    zip.on('error', error => zip.outputStream.destroy(error));
    const sending = pipeline(zip.outputStream, res);
    try {
      for (const entry of entries) {
        if (entry.info.isDirectory()) zip.addEmptyDirectory(entry.name);
        else zip.addReadStreamLazy(entry.name, callback => {
          openZipEntry(entry.filename, source.isProtected, controller.signal).then(stream => {
            stream.on('error', error => zip.outputStream.destroy(error));
            callback(null, stream);
          }, callback);
        });
      }
      zip.end();
    } catch (error) {
      zip.outputStream.destroy(error);
    }
    await sending;
  } catch (error) {
    if (res.destroyed) return;
    throw error;
  } finally {
    controller.abort();
    res.off('close', abort);
  }
}

function receiveAttachment(staging) {
  const disk = multer.diskStorage({
    destination: staging,
    flush: true,
    filename: (_req, _file, callback) => callback(null, randomUUID())
  });
  const uploadBytes = new WeakMap();
  const parse = multer({
    storage: {
      _handleFile(req, file, callback) {
        file.stream.on('data', chunk => {
          const bytes = (uploadBytes.get(req) || 0) + chunk.length;
          uploadBytes.set(req, bytes);
          if (bytes > uploadLimit) file.stream.destroy(new multer.MulterError('LIMIT_FILE_SIZE'));
        });
        disk._handleFile(req, file, (error, info) => {
          if (error && file.path) return unlink(file.path).catch(() => {}).then(() => callback(error));
          callback(error, info);
        });
      },
      _removeFile: disk._removeFile.bind(disk)
    },
    limits: { fileSize: uploadLimit, files: folderEntryLimit, fields: 3, fieldSize: 8 * 1024 ** 2 }
  }).fields([{ name: 'file', maxCount: 1 }, { name: 'folderFile', maxCount: folderEntryLimit }]);
  return (req, res, next) => parse(req, res, error => {
    if (!error) return next();
    if (error.code === 'LIMIT_FILE_SIZE') return res.status(413).json({ error: '单次上传最多 2 GB。' });
    if (error instanceof multer.MulterError) return res.status(400).json({ error: '上传内容或文件数量超出限制。' });
    next(error);
  });
}

function folderManifest(value, count) {
  if (typeof value !== 'string') return null;
  let folder;
  try {
    folder = JSON.parse(value);
  } catch {
    return null;
  }
  const safePart = part => part.length > 0 && part.length <= 255 &&
    !/[<>:"\\|?*\u0000-\u001f]/.test(part) && !/[. ]$/.test(part) &&
    !/^(?:con|prn|aux|nul|com[1-9¹²³]|lpt[1-9¹²³])(?:\.|$)/i.test(part);
  const { name, paths, directories } = folder || {};
  if (typeof name !== 'string' || name.includes('/') || !safePart(name) ||
      !Array.isArray(paths) || paths.length !== count || !Array.isArray(directories) ||
      paths.length + directories.length > folderEntryLimit) return null;

  const entries = new Map();
  for (const [names, isDirectory] of [[directories, true], [paths, false]]) {
    for (const entry of names) {
      if (typeof entry !== 'string' || entry.length > 1024) return null;
      const parts = entry.split('/');
      if (!parts.every(safePart)) return null;
      const key = entry.toLowerCase();
      if (entries.has(key)) return null;
      entries.set(key, isDirectory);
    }
  }
  for (const entry of entries.keys()) {
    let parent = path.posix.dirname(entry);
    while (parent !== '.') {
      if (entries.get(parent) === false) return null;
      parent = path.posix.dirname(parent);
    }
  }
  return folder;
}

async function archiveUploadedFolder(folder, files, destination, controller) {
  const { signal } = controller;
  signal.throwIfAborted();
  const zip = new yazl.ZipFile();
  let input;
  zip.on('error', error => zip.outputStream.destroy(error));
  const writing = pipeline(zip.outputStream, createWriteStream(destination, { flags: 'wx' }), { signal });
  try {
    zip.addEmptyDirectory(folder.name);
    for (const directory of folder.directories) zip.addEmptyDirectory(folder.name + '/' + directory);
    for (const [index, file] of files.entries()) {
      zip.addReadStreamLazy(folder.name + '/' + folder.paths[index], { compress: false, size: file.size }, callback => {
        if (signal.aborted) return callback(signal.reason);
        input = createReadStream(file.path, { signal });
        input.on('error', error => zip.outputStream.destroy(error));
        callback(null, input);
      });
    }
    zip.end();
  } catch (error) {
    zip.outputStream.destroy(error);
  }
  try {
    await writing;
  } catch (error) {
    controller.abort();
    if (input) await finished(input, { cleanup: true }).catch(() => {});
    throw error;
  }
}

function calendarAttachmentKey(createdAt, filename) {
  const localDate = new Date(createdAt);
  const year = localDate.getFullYear();
  const month = localDate.getMonth();
  const firstDay = new Date(year, month, 1).getDay();
  const daysBeforeMonth = (firstDay + 6) % 7;
  const week = Math.floor((localDate.getDate() - 1 + daysBeforeMonth) / 7) + 1;
  const twoDigits = number => String(number).padStart(2, '0');
  return `${year}-${twoDigits(month + 1)}/week-${twoDigits(week)}/${filename}`;
}

function organizeSavedAttachments(db, uploads) {
  const flatFiles = db.prepare(`SELECT id,created_at AS createdAt,file_key AS key
    FROM chat_messages WHERE file_key IS NOT NULL AND instr(file_key,'/')=0`).all();
  const update = db.prepare('UPDATE chat_messages SET file_key=? WHERE id=? AND file_key=?');
  for (const entry of flatFiles) {
    const key = calendarAttachmentKey(entry.createdAt, entry.key);
    const oldPath = path.join(uploads, entry.key);
    const newPath = path.join(uploads, key);
    if (existsSync(oldPath)) {
      mkdirSync(path.dirname(newPath), { recursive: true });
      renameSync(oldPath, newPath);
    } else if (!existsSync(newPath)) {
      continue;
    }
    // A prior startup may have moved the file before this metadata update.
    update.run(key, entry.id, entry.key);
  }
}

function scheduleAttachmentCleanup(db, uploads) {
  const expired = db.prepare(`SELECT id,file_key AS key FROM chat_messages
    WHERE file_key IS NOT NULL AND ${expiredAttachment}`);
  const clear = db.prepare('UPDATE chat_messages SET file_key=NULL WHERE id=? AND file_key=?');
  let running = false;
  async function clean() {
    if (running) return;
    running = true;
    try {
      for (const { id, key } of expired.all()) {
        try {
          await unlink(path.join(uploads, key));
        } catch (error) {
          if (error.code !== 'ENOENT') {
            console.error('Chat attachment cleanup failed for message', id, error.code);
            continue;
          }
        }
        clear.run(id, key);
      }
    } catch (error) {
      console.error('Chat attachment cleanup failed', error);
    } finally {
      running = false;
    }
  }
  void clean();
  setInterval(clean, 15 * 60_000).unref();
}

const messageFields = `id, sender, recipient, body AS text, created_at AS createdAt,
  file_name AS fileName, file_type AS fileType, local_path IS NOT NULL AS serverFile, recalled,
  COALESCE(${expiredAttachment}, 0) AS attachmentExpired,
  (SELECT json_object('id', original.id, 'sender', original.sender,
    'text', substr(original.body, 1, 160), 'fileName', original.file_name, 'recalled', original.recalled)
    FROM chat_messages original WHERE original.id = chat_messages.reply_to) AS quote`;

function conversationScope({ group, recipient }, sender) {
  return group
    ? { where: 'group_id=?', args: [group] }
    : { where: '((sender=? AND recipient=?) OR (sender=? AND recipient=?))', args: [sender, recipient, recipient, sender] };
}

function transaction(db, operation) {
  db.exec('BEGIN IMMEDIATE');
  try {
    const result = operation();
    db.exec('COMMIT');
    return result;
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}

function migrateDirectMessages(workspaceDb, db, uploads) {
  if (!workspaceDb.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='direct_chat_messages'").get()) return;
  transaction(db, () => {
    if (db.prepare("SELECT 1 FROM chat_migrations WHERE name='workspace-private-messages'").get()) return;
    const insert = db.prepare(`INSERT INTO chat_messages
      (id,sender,recipient,body,created_at,read_at,file_name,file_type,file_key,file_size)
      VALUES (?,?,?,?,?,?,?,?,?,?)`);
    for (const row of workspaceDb.prepare('SELECT * FROM direct_chat_messages ORDER BY id').iterate()) {
      const key = row.file_data ? calendarAttachmentKey(row.created_at, 'legacy-' + row.id) : null;
      if (key) {
        const absolute = path.join(uploads, key);
        mkdirSync(path.dirname(absolute), { recursive: true });
        writeFileSync(absolute, row.file_data);
      }
      insert.run(row.id, row.sender, row.recipient, row.body, row.created_at, row.read_at,
        row.file_name, row.file_type, key, row.file_data?.byteLength ?? null);
    }
    db.prepare("INSERT INTO chat_migrations(name) VALUES('workspace-private-messages')").run();
  });
  workspaceDb.exec('DROP TABLE direct_chat_messages');
}

export function registerDirectChat(app, workspaceDb, dataDir, requireUser, getPeople, accountPerson, sendAvatar) {
  const uploads = path.join(dataDir, 'chat-attachments');
  const staging = path.join(uploads, '.incoming');
  const attachment = receiveAttachment(staging);
  const db = new DatabaseSync(path.join(dataDir, 'zoo-chat.sqlite'));
  db.exec(`
    PRAGMA journal_mode=WAL;
    PRAGMA foreign_keys=ON;
    CREATE TABLE IF NOT EXISTS chat_migrations (name TEXT PRIMARY KEY);
    CREATE TABLE IF NOT EXISTS chat_groups (
      id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, owner TEXT NOT NULL COLLATE NOCASE
    );
    CREATE TABLE IF NOT EXISTS chat_members (
      group_id INTEGER NOT NULL REFERENCES chat_groups(id) ON DELETE CASCADE,
      user_id TEXT NOT NULL COLLATE NOCASE, last_read INTEGER NOT NULL DEFAULT 0,
      PRIMARY KEY(group_id,user_id)
    );
    CREATE INDEX IF NOT EXISTS chat_members_user ON chat_members(user_id,group_id);
    CREATE TABLE IF NOT EXISTS chat_group_clears (
      group_id INTEGER PRIMARY KEY REFERENCES chat_groups(id) ON DELETE CASCADE,
      through_id INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS chat_private_clears (
      user_id TEXT NOT NULL COLLATE NOCASE,
      contact_id TEXT NOT NULL COLLATE NOCASE,
      through_id INTEGER NOT NULL,
      PRIMARY KEY(user_id,contact_id)
    );
    CREATE TABLE IF NOT EXISTS meeting_rooms (
      id TEXT PRIMARY KEY, owner TEXT NOT NULL COLLATE NOCASE, created_at TEXT NOT NULL, closed_at TEXT
    );
    CREATE TABLE IF NOT EXISTS meeting_room_members (
      room_id TEXT NOT NULL REFERENCES meeting_rooms(id) ON DELETE CASCADE,
      user_id TEXT NOT NULL COLLATE NOCASE,
      PRIMARY KEY(room_id,user_id)
    );
    CREATE INDEX IF NOT EXISTS meeting_room_members_user ON meeting_room_members(user_id,room_id);
    CREATE TABLE IF NOT EXISTS chat_messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      sender TEXT NOT NULL COLLATE NOCASE,
      recipient TEXT COLLATE NOCASE,
      group_id INTEGER REFERENCES chat_groups(id) ON DELETE CASCADE,
      body TEXT NOT NULL, created_at TEXT NOT NULL, read_at TEXT,
      file_name TEXT, file_type TEXT, file_key TEXT, file_size INTEGER, local_path TEXT,
      reply_to INTEGER REFERENCES chat_messages(id) ON DELETE SET NULL,
      recalled INTEGER NOT NULL DEFAULT 0,
      CHECK ((recipient IS NOT NULL) <> (group_id IS NOT NULL))
    );
    CREATE INDEX IF NOT EXISTS chat_pair ON chat_messages(sender, recipient, id);
    CREATE INDEX IF NOT EXISTS chat_recipient ON chat_messages(recipient, id);
    CREATE INDEX IF NOT EXISTS chat_unread ON chat_messages(recipient, sender, id) WHERE read_at IS NULL;
    CREATE INDEX IF NOT EXISTS chat_group_messages ON chat_messages(group_id, id);
    DROP INDEX IF EXISTS chat_private_activity;
    DROP INDEX IF EXISTS chat_group_activity;
  `);
  if (!db.prepare('PRAGMA table_info(meeting_rooms)').all().some(column => column.name === 'closed_at')) {
    db.exec('ALTER TABLE meeting_rooms ADD COLUMN closed_at TEXT');
  }
  const messageColumns = new Set(db.prepare('PRAGMA table_info(chat_messages)').all().map(column => column.name));
  if (!messageColumns.has('local_path')) {
    db.exec('ALTER TABLE chat_messages ADD COLUMN local_path TEXT');
  }
  if (!messageColumns.has('reply_to')) {
    db.exec('ALTER TABLE chat_messages ADD COLUMN reply_to INTEGER REFERENCES chat_messages(id) ON DELETE SET NULL');
  }
  if (!messageColumns.has('recalled')) {
    db.exec('ALTER TABLE chat_messages ADD COLUMN recalled INTEGER NOT NULL DEFAULT 0');
  }
  db.exec('CREATE INDEX IF NOT EXISTS chat_reply_to ON chat_messages(reply_to) WHERE reply_to IS NOT NULL');
  migrateDirectMessages(workspaceDb, db, uploads);
  organizeSavedAttachments(db, uploads);
  db.exec(`CREATE INDEX IF NOT EXISTS chat_large_uploads ON chat_messages(created_at)
    WHERE file_key IS NOT NULL AND local_path IS NULL AND file_size >= ${largeAttachment}`);
  scheduleAttachmentCleanup(db, uploads);
  const account = workspaceDb.prepare("SELECT id FROM users WHERE id=? AND status='active'");
  app.use('/api/chat', requireUser, (req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
  });

  app.get('/api/chat/avatar', (req, res) => {
    const key = req.query.key;
    if (typeof key !== 'string' || !key.startsWith('avatars/') || !getPeople().some(person => person.avatarKey === key)) {
      return res.sendStatus(404);
    }
    return sendAvatar(res, key);
  });

  const privateClear = db.prepare('SELECT through_id FROM chat_private_clears WHERE user_id=? AND contact_id=?');
  const groupClear = db.prepare('SELECT through_id FROM chat_group_clears WHERE group_id=?');
  const incomingVisible = `m.id > COALESCE((SELECT through_id FROM chat_private_clears
    WHERE user_id=m.recipient AND contact_id=m.sender),0)`;
  const groupVisible = `m.id > COALESCE((SELECT through_id FROM chat_group_clears WHERE group_id=m.group_id),0)`;

  function clearedThrough({ group, recipient }, userId) {
    return (group ? groupClear.get(group) : privateClear.get(userId, recipient))?.through_id || 0;
  }

  app.get('/api/chat/contacts', (req, res) => {
    const me = req.user.id;
    const online = new Set([...presenceConnections.values()].map(connection => connection.id.toLowerCase()));
    const people = getPeople();
    const unread = new Map(db.prepare(`
      SELECT m.sender, COUNT(*) AS count FROM chat_messages m
      WHERE m.recipient=? AND m.read_at IS NULL AND m.recalled=0 AND ${incomingVisible} GROUP BY m.sender
    `).all(me).map(row => [row.sender.toLowerCase(), row.count]));
    const lastMessage = db.prepare(`SELECT id FROM chat_messages
      WHERE sender=? AND recipient=? AND id>? ORDER BY id DESC LIMIT 1`);
    const accounts = workspaceDb.prepare('SELECT id,status FROM users').all();
    const accountIds = new Set(accounts.map(account => account.id.toLowerCase()));
    const avatarKey = person => typeof person?.avatarKey === 'string' && person.avatarKey.startsWith('avatars/')
      ? person.avatarKey : '';
    const self = accountPerson(people, me);
    const profile = { name: String(self?.name || '').trim() || me, avatarKey: avatarKey(self) };
    const contacts = accounts.filter(account => account.id !== me).map(account => {
      const person = accountPerson(people, account.id);
      const cutoff = privateClear.get(me, account.id)?.through_id || 0;
      const status = account.status !== 'active' ? 'disabled' : online.has(account.id.toLowerCase()) ? 'online' : 'offline';
      return {
        key: 'account:' + account.id, id: account.id, name: String(person?.name || '').trim() || account.id,
        status, avatarKey: avatarKey(person), lastActivityId: Math.max(lastMessage.get(me, account.id, cutoff)?.id || 0, lastMessage.get(account.id, me, cutoff)?.id || 0),
        unread: unread.get(account.id.toLowerCase()) || 0
      };
    });
    for (const person of people) {
      const linked = String(person.accountId || person.employeeId || '').trim().toLowerCase();
      const name = String(person.name || '').trim();
      if (name && !accountIds.has(linked)) {
        contacts.push({ key: 'person:' + person.id, id: null, name, status: 'no-account', avatarKey: avatarKey(person), unread: 0 });
      }
    }
    const statusOrder = { online: 0, offline: 1, disabled: 2, 'no-account': 3 };
    contacts.sort((a, b) => b.unread - a.unread || statusOrder[a.status] - statusOrder[b.status]
      || a.name.localeCompare(b.name, 'zh-CN'));
    res.json({ me, profile, contacts, canShareServerFiles: localAdmin(req) });
  });

  function findContact(req, res, next) {
    const contact = account.get(req.params.contact);
    if (!contact || contact.id === req.user.id) return res.status(404).json({ error: '该联系人不可用。' });
    req.conversation = { recipient: contact.id };
    next();
  }

  function findGroup(req, res, next) {
    const group = db.prepare(`SELECT chat_groups.id,name,owner FROM chat_groups
      JOIN chat_members ON chat_members.group_id=chat_groups.id
      WHERE chat_groups.id=? AND chat_members.user_id=?`).get(req.params.group, req.user.id);
    if (!group) return res.status(404).json({ error: '该群聊不可用。' });
    req.conversation = { group: group.id };
    req.chatGroup = group;
    next();
  }

  const canDissolveGroup = user => user.role === 'admin' || user.role === 'head';

  function canClearGroup(user, group) {
    if (!canDissolveGroup(user)) return false;
    if (group.owner.toLowerCase() === user.id.toLowerCase()) return true;
    const people = getPeople();
    const department = id => String(accountPerson(people, id)?.department || '').trim();
    const team = department(user.id);
    return Boolean(team && team === department(group.owner));
  }

  function clearConversation(req, res) {
    const origin = req.get('origin');
    if (origin && origin !== req.protocol + '://' + req.get('host')) return res.sendStatus(403);
    if (req.chatGroup && !canClearGroup(req.user, req.chatGroup)) {
      return res.status(403).json({ error: '只有本团队的管理员和队长可以清理群聊记录。' });
    }
    const { group, recipient } = req.conversation;
    const me = req.user.id;
    const { where, args } = conversationScope(req.conversation, me);
    const cutoff = transaction(db, () => {
      const existing = clearedThrough(req.conversation, me);
      const latest = db.prepare(`SELECT COALESCE(MAX(id),0) AS id FROM chat_messages WHERE ${where}`).get(...args).id;
      const through = Math.max(existing, latest);
      if (through > existing) {
        if (group) {
          db.prepare(`INSERT INTO chat_group_clears VALUES (?,?)
            ON CONFLICT(group_id) DO UPDATE SET through_id=excluded.through_id`).run(group, through);
        } else {
          db.prepare(`INSERT INTO chat_private_clears VALUES (?,?,?)
            ON CONFLICT(user_id,contact_id) DO UPDATE SET through_id=excluded.through_id`).run(me, recipient, through);
        }
      }
      return through;
    });
    res.json({ clearedThrough: cutoff });
  }

  app.delete('/api/chat/groups/:group', findGroup, async (req, res) => {
    if (!canDissolveGroup(req.user)) return res.status(403).json({ error: '只有队长和管理员可以解散群聊。' });
    const group = req.chatGroup.id;
    const files = transaction(db, () => {
      const stored = db.prepare('SELECT file_key AS key FROM chat_messages WHERE group_id=? AND file_key IS NOT NULL').all(group);
      db.prepare('DELETE FROM chat_groups WHERE id=?').run(group);
      return stored;
    });
    await Promise.allSettled(files.map(file => unlink(path.join(uploads, file.key))));
    res.sendStatus(204);
  });

  app.get('/api/chat/groups', (req, res) => {
    const groups = db.prepare(`SELECT g.id,g.name,g.owner,
      (SELECT COUNT(*) FROM chat_members member WHERE member.group_id=g.id) AS members,
      (SELECT id FROM chat_messages m WHERE m.group_id=g.id AND ${groupVisible} ORDER BY id DESC LIMIT 1) AS lastActivityId,
      (SELECT COUNT(*) FROM chat_messages m WHERE m.group_id=g.id AND m.id>mine.last_read
        AND m.sender<>mine.user_id AND m.recalled=0 AND ${groupVisible}) AS unread
      FROM chat_members mine JOIN chat_groups g ON g.id=mine.group_id
      WHERE mine.user_id=? ORDER BY unread DESC,g.id DESC`).all(req.user.id);
    res.json({ groups: groups.map(group => ({ ...group, canDissolve: canDissolveGroup(req.user), canClear: canClearGroup(req.user, group) })) });
  });

  function selectedAccounts(values) {
    if (!Array.isArray(values) || values.length > 99 || values.some(value => typeof value !== 'string')) return null;
    const accounts = values.map(value => account.get(value)?.id);
    return accounts.every(Boolean) ? [...new Set(accounts)] : null;
  }

  app.post('/api/chat/groups', (req, res) => {
    const me = req.user.id;
    const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    const members = selectedAccounts(req.body?.members)?.filter(id => id !== me);
    if (!name || name.length > 60 || !members?.length) {
      return res.status(400).json({ error: '请填写群名称，并至少选择一位已启用账号的成员。' });
    }
    const id = transaction(db, () => {
      const { lastInsertRowid: id } = db.prepare('INSERT INTO chat_groups(name,owner) VALUES (?,?)').run(name, me);
      const insert = db.prepare('INSERT INTO chat_members(group_id,user_id) VALUES (?,?)');
      for (const member of [me, ...members]) insert.run(id, member);
      return id;
    });
    res.status(201).json({ id, name, owner: me, members: members.length + 1, unread: 0, canDissolve: canDissolveGroup(req.user), canClear: canDissolveGroup(req.user) });
  });

  app.get('/api/chat/groups/:group/members', findGroup, (req, res) => {
    const members = db.prepare('SELECT user_id AS id FROM chat_members WHERE group_id=? ORDER BY user_id')
      .all(req.chatGroup.id).map(member => member.id);
    res.json({ members });
  });

  app.post('/api/chat/groups/:group/members', findGroup, (req, res) => {
    if (req.chatGroup.owner !== req.user.id) return res.sendStatus(403);
    const members = selectedAccounts(req.body?.members);
    if (!members?.length) return res.status(400).json({ error: '请选择要添加的成员。' });
    transaction(db, () => {
      const insert = db.prepare(`INSERT OR IGNORE INTO chat_members(group_id,user_id,last_read)
        VALUES (?,?,COALESCE((SELECT MAX(id) FROM chat_messages WHERE group_id=?),0))`);
      for (const member of members) insert.run(req.chatGroup.id, member, req.chatGroup.id);
    });
    res.sendStatus(204);
  });

  function conversationMessages(req, res) {
    const after = Number(req.query.after || 0);
    const before = Number(req.query.before || 0);
    const first = Number(req.query.first || 0);
    if (![after, before, first].every(value => Number.isSafeInteger(value) && value >= 0) ||
        (after && before) || first > after) {
      return res.status(400).json({ error: '消息分页参数无效。' });
    }
    const { where, args } = conversationScope(req.conversation, req.user.id);
    const cutoff = clearedThrough(req.conversation, req.user.id);
    const order = after ? '> ? ORDER BY id ASC' : '< ? ORDER BY id DESC';
    const rows = db.prepare(`SELECT ${messageFields} FROM chat_messages WHERE ${where}
      AND id>? AND id ${order} LIMIT 51`).all(...args, cutoff, after || before || Number.MAX_SAFE_INTEGER);
    const hasMore = rows.length > 50;
    if (hasMore) rows.pop();
    if (!after) rows.reverse();
    const visibleFirst = Math.max(first, cutoff + 1);
    const recalled = first ? db.prepare(`
      SELECT id FROM chat_messages WHERE ${where} AND id BETWEEN ? AND ? AND recalled=1
      UNION
      SELECT id FROM chat_messages WHERE recalled=1 AND id>? AND id IN (
        SELECT reply_to FROM chat_messages WHERE ${where} AND id BETWEEN ? AND ? AND reply_to IS NOT NULL
      )`).all(...args, visibleFirst, after, cutoff, ...args, visibleFirst, after).map(row => row.id) : [];
    const expired = first ? db.prepare(`SELECT id FROM chat_messages
      WHERE ${where} AND id BETWEEN ? AND ? AND ${expiredAttachment}`)
      .all(...args, visibleFirst, after).map(row => row.id) : [];
    res.json({ messages: rows.map(row => {
      const quote = row.quote && JSON.parse(row.quote);
      return { ...row, quote: quote?.id > cutoff ? quote : null };
    }), hasMore, recalled, expired, clearedThrough: cutoff });
  }

  function quotedMessage(req) {
    const value = req.body?.replyTo;
    if (value === undefined) return null;
    if (typeof value !== 'number' && (typeof value !== 'string' || !/^\d+$/.test(value))) return undefined;
    const id = Number(value);
    if (!Number.isSafeInteger(id) || id < 1) return undefined;
    const { where, args } = conversationScope(req.conversation, req.user.id);
    return db.prepare(`SELECT id FROM chat_messages WHERE id=? AND id>? AND ${where} AND recalled=0`).get(id, clearedThrough(req.conversation, req.user.id), ...args)?.id;
  }

  async function recallMessage(req, res) {
    const origin = req.get('origin');
    if (origin && origin !== req.protocol + '://' + req.get('host')) return res.sendStatus(403);
    const id = Number(req.params.message);
    if (!Number.isSafeInteger(id) || id < 1) return res.sendStatus(404);
    const sender = req.user.id;
    const { where, args } = conversationScope(req.conversation, sender);
    const message = transaction(db, () => {
      const row = db.prepare(`SELECT file_key AS key, recalled FROM chat_messages
        WHERE id=? AND id>? AND sender=? AND ${where}`).get(id, clearedThrough(req.conversation, sender), sender, ...args);
      if (row && !row.recalled) {
        db.prepare(`UPDATE chat_messages SET recalled=1, body='', reply_to=NULL,
          file_name=NULL, file_type=NULL, file_key=NULL, file_size=NULL, local_path=NULL WHERE id=?`).run(id);
      }
      return row;
    });
    if (!message) return res.status(404).json({ error: '只能撤回自己在当前会话中发送的消息。' });
    if (message.key) await unlink(path.join(uploads, message.key)).catch(() => {});
    res.sendStatus(204);
  }

  async function sendMessage(req, res) {
    const text = typeof req.body?.text === 'string' ? req.body.text.trim() : '';
    const file = req.files?.file?.[0];
    const folderFiles = req.files?.folderFile || [];
    const stagedPaths = new Set([file, ...folderFiles].filter(Boolean).map(upload => upload.path));
    const controller = new AbortController();
    const abort = () => controller.abort();
    res.once('close', abort);
    let id;
    try {
      const folder = req.body?.folder === undefined ? null : folderManifest(req.body.folder, folderFiles.length);
      if ((req.body?.folder !== undefined && (!folder || file)) || (folderFiles.length && !folder)) {
        return res.status(400).json({ error: '文件夹名称、路径或文件数量无效。' });
      }
      if (text.length > 2000 || (!text && !file && !folder) || (file && file.originalname.length > 1024)) {
        return res.status(400).json({ error: '请输入消息或选择附件。单条消息最多 2000 字。' });
      }
      const size = folder ? folderFiles.reduce((total, upload) => total + upload.size, 0) : file?.size;
      if (size > uploadLimit) return res.status(413).json({ error: '单次上传最多 2 GB。' });
      const createdAt = new Date().toISOString();
      const name = folder ? folder.name + '.zip' : file ? Buffer.from(file.originalname, 'latin1').toString('utf8') : null;
      const type = folder ? 'application/zip' : file ? imageType(name, file.mimetype) || 'application/octet-stream' : null;
      const key = file || folder ? calendarAttachmentKey(createdAt, file?.filename || randomUUID()) : null;
      let savedPath;
      if (key) {
        savedPath = path.join(uploads, key);
        await mkdir(path.dirname(savedPath), { recursive: true });
        if (folder) {
          stagedPaths.add(savedPath);
          await archiveUploadedFolder(folder, folderFiles, savedPath, controller);
        } else {
          await rename(file.path, savedPath);
          stagedPaths.delete(file.path);
          stagedPaths.add(savedPath);
        }
      }
      if (res.destroyed) return;
      const { group, recipient } = req.conversation;
      const sender = account.get(req.user.id)?.id;
      const canSend = group
        ? db.prepare('SELECT 1 FROM chat_members WHERE group_id=? AND user_id=?').get(group, sender || '')
        : account.get(recipient);
      if (!sender || !canSend) return res.status(404).json({ error: '该会话已不可用。' });
      const replyTo = quotedMessage(req);
      if (replyTo === undefined) return res.status(400).json({ error: '引用的消息在当前会话中不可用。' });

      const result = db.prepare(`
        INSERT INTO chat_messages(sender,recipient,group_id,body,created_at,file_name,file_type,file_key,file_size,reply_to)
        VALUES (?,?,?,?,?,?,?,?,?,?)`).run(sender, recipient ?? null, group ?? null, text, createdAt,
        name, type, key, size ?? null, replyTo);
      id = result.lastInsertRowid;
      stagedPaths.delete(savedPath);
    } catch (error) {
      if (!res.destroyed) throw error;
      return;
    } finally {
      res.off('close', abort);
      await Promise.allSettled([...stagedPaths].map(filename => unlink(filename)));
    }
    res.status(201).json({ id });
  }

  async function shareServerFile(req, res) {
    if (!localAdmin(req)) return res.status(403).json({ error: '请在服务器本机以管理员账号操作。' });
    const origin = req.get('origin');
    if (!req.is('application/json') || (origin && origin !== req.protocol + '://' + req.get('host'))) {
      return res.sendStatus(403);
    }
    const filename = localFilePath(req.body?.path);
    const text = typeof req.body?.text === 'string' ? req.body.text.trim() : '';
    if (!filename || text.length > 2000) return res.status(400).json({ error: '请输入服务器上文件或文件夹的完整路径。' });
    const file = await resolveServerShare(filename, dataDir);
    if (!file) return res.status(404).json({ error: '找不到可共享的文件或文件夹，请检查路径和服务器读取权限。' });
    const { group, recipient } = req.conversation;
    const sender = workspaceDb.prepare("SELECT id FROM users WHERE id=? AND role='admin' AND status='active'").get(req.user.id)?.id;
    const allowed = group
      ? db.prepare('SELECT 1 FROM chat_members WHERE group_id=? AND user_id=?').get(group, sender || '')
      : account.get(recipient);
    if (!sender || !allowed) return res.status(404).json({ error: '该会话已不可用。' });
    const replyTo = quotedMessage(req);
    if (replyTo === undefined) return res.status(400).json({ error: '引用的消息在当前会话中不可用。' });
    const folder = file.info.isDirectory();
    const name = path.basename(filename);
    const result = db.prepare(`
      INSERT INTO chat_messages(sender,recipient,group_id,body,created_at,file_name,file_type,file_size,local_path,reply_to)
      VALUES (?,?,?,?,?,?,?,?,?,?)`).run(sender, recipient ?? null, group ?? null, text, new Date().toISOString(),
      folder ? name + '.zip' : name, folder ? 'application/zip' : imageType(name) || 'application/octet-stream',
      folder ? 0 : file.info.size, file.path, replyTo);
    res.status(201).json({ id: result.lastInsertRowid });
  }

  function markRead(req, res) {
    const through = req.body?.through;
    if (!Number.isSafeInteger(through) || through < 1) return res.sendStatus(400);
    const { group, recipient } = req.conversation;
    if (group) {
      db.prepare(`UPDATE chat_members SET last_read=MAX(last_read, COALESCE((
        SELECT MAX(id) FROM chat_messages WHERE group_id=? AND id<=?),0))
        WHERE group_id=? AND user_id=?`).run(group, through, group, req.user.id);
    } else {
      db.prepare(`UPDATE chat_messages SET read_at=? WHERE sender=? AND recipient=? AND id<=? AND read_at IS NULL`)
        .run(new Date().toISOString(), recipient, req.user.id, through);
    }
    res.sendStatus(204);
  }

  for (const [route, findConversation] of [
    ['/api/chat/conversations/:contact', findContact], ['/api/chat/groups/:group/messages', findGroup]
  ]) {
    app.get(route, findConversation, conversationMessages);
    app.post(route, findConversation, attachment, sendMessage);
    app.post(route + '/clear', findConversation, clearConversation);
    app.post(route + '/read', findConversation, markRead);
    app.post(route + '/server-file', findConversation, shareServerFile);
    app.post(route + '/:message/recall', findConversation, recallMessage);
  }

  app.get('/api/chat/unread', (req, res) => {
    const me = req.user.id;
    const privateCounts = db.prepare(`SELECT sender,COUNT(*) AS unread
      FROM chat_messages m WHERE recipient=? AND read_at IS NULL AND recalled=0 AND ${incomingVisible} GROUP BY sender`).all(me);
    const privateUnread = privateCounts.reduce((total, row) => total + (account.get(row.sender) ? row.unread : 0), 0);
    const groupUnread = db.prepare(`SELECT COUNT(*) AS unread FROM chat_members mine
      JOIN chat_messages m ON m.group_id=mine.group_id AND m.id>mine.last_read
      WHERE mine.user_id=? AND m.sender<>mine.user_id AND m.recalled=0 AND ${groupVisible}`).get(me).unread;
    res.json({ unread: privateUnread + groupUnread });
  });

  app.get('/api/chat/notifications', (req, res) => {
    const since = Number(req.query.since || 0);
    if (!Number.isSafeInteger(since) || since < 0) return res.sendStatus(400);
    const me = req.user.id;
    const initial = req.query.initial === '1';
    const messages = db.prepare(`
      SELECT m.id,m.sender,NULL AS groupId,NULL AS groupName,m.body AS text,m.file_name AS fileName
      FROM chat_messages m WHERE m.recipient=? AND m.id>? AND m.recalled=0 AND ${incomingVisible} AND (?=0 OR m.read_at IS NULL)
      UNION ALL
      SELECT m.id,m.sender,m.group_id,g.name,m.body,m.file_name
      FROM chat_members mine JOIN chat_groups g ON g.id=mine.group_id
      JOIN chat_messages m ON m.group_id=mine.group_id
      WHERE mine.user_id=? AND m.id>? AND m.sender<>? AND m.recalled=0 AND ${groupVisible} AND (?=0 OR m.id>mine.last_read)
      ORDER BY id DESC LIMIT 20`).all(me, since, Number(initial), me, since, me, Number(initial));
    res.json({ me, messages: messages.reverse() });
  });

  app.get('/api/chat/attachments/:id', async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isSafeInteger(id) || id < 1) return res.sendStatus(404);
    const me = req.user.id;
    const attachmentAccess = db.prepare(`SELECT file_name AS name,file_type AS type,file_key AS key,local_path AS localPath
      FROM chat_messages m WHERE id=? AND (file_key IS NOT NULL OR local_path IS NOT NULL)
      AND NOT COALESCE(${expiredAttachment}, 0) AND (
        (group_id IS NULL AND (sender=? OR recipient=?) AND m.id > COALESCE((
          SELECT through_id FROM chat_private_clears WHERE user_id=?
          AND contact_id=CASE WHEN m.sender=? THEN m.recipient ELSE m.sender END
        ),0)) OR (group_id IN (SELECT group_id FROM chat_members WHERE user_id=?) AND ${groupVisible})
      )`);
    const accessArgs = [id, me, me, me, me, me];
    const file = attachmentAccess.get(...accessArgs);
    if (!file) return res.sendStatus(404);
    let absolute;
    if (file.localPath) {
      const source = await resolveServerShare(file.localPath, dataDir);
      if (!attachmentAccess.get(...accessArgs)) return res.sendStatus(404);
      if (!source || !samePath(source.path, file.localPath) ||
          source.info.isDirectory() !== (file.type === 'application/zip')) {
        return res.status(404).json({ error: '服务器上的文件或文件夹已移动或无法读取。' });
      }
      if (source.info.isDirectory()) return downloadServerFolder(req, res, source, file.name);
      absolute = source.path;
    } else {
      absolute = path.join(uploads, file.key);
      if (!existsSync(absolute)) return res.sendStatus(404);
    }
    res.set('X-Content-Type-Options', 'nosniff');
    const preview = req.query.preview === '1' && imageType(file.name, file.type);
    if (preview) res.type(preview);
    else res.attachment(file.name).type('application/octet-stream');
    res.sendFile(absolute, { cacheControl: false });
  });

  const activeInviteAccounts = workspaceDb.prepare("SELECT id FROM users WHERE status='active' ORDER BY id");

  function meetingInviteAccounts(sender) {
    const people = getPeople();
    return activeInviteAccounts.all().filter(({ id }) => id.toLowerCase() !== sender.toLowerCase()).map(({ id }) => {
      const person = accountPerson(people, id);
      return { id, name: String(person?.name || '').trim() || id };
    });
  }

  const registeredMeeting = db.prepare('SELECT owner, closed_at AS closedAt FROM meeting_rooms WHERE id=?');
  const meetingMember = db.prepare('SELECT 1 FROM meeting_room_members WHERE room_id=? AND user_id=?');
  const insertMeetingChat = db.prepare('INSERT INTO chat_messages(sender,recipient,body,created_at) VALUES (?,?,?,?)');

  function writeMeetingInvites(sender, room, recipients, createdAt) {
    const body = '视频会议邀请\n/workspace.html?view=meeting&room=' + room;
    for (const { id } of recipients) insertMeetingChat.run(sender, id, body, createdAt);
  }

  return {
    meetingInviteUsers(sender) {
      return meetingInviteAccounts(sender).map(({ id, name }) => ({ id, name }));
    },
    createMeeting(sender, selected) {
      if (!Array.isArray(selected) || selected.some(id => typeof id !== 'string')) return null;
      const requested = new Set(selected);
      const recipients = meetingInviteAccounts(sender).filter(entry => requested.has(entry.id));
      if (recipients.length !== requested.size) return null;
      const room = randomUUID();
      const createdAt = new Date().toISOString();
      transaction(db, () => {
        db.prepare('INSERT INTO meeting_rooms(id,owner,created_at) VALUES (?,?,?)').run(room, sender, createdAt);
        const add = db.prepare('INSERT INTO meeting_room_members(room_id,user_id) VALUES (?,?)');
        add.run(room, sender);
        for (const { id } of recipients) add.run(room, id);
        writeMeetingInvites(sender, room, recipients, createdAt);
      });
      return room;
    },
    meetingInvitations(user) {
      return db.prepare(`SELECT room.id,room.owner,room.created_at AS createdAt
        FROM meeting_room_members member JOIN meeting_rooms room ON room.id=member.room_id
        WHERE member.user_id=? AND room.owner<>? AND room.closed_at IS NULL ORDER BY room.created_at DESC,room.id DESC LIMIT 50`).all(user, user);
    },
    meetingRoom(room) {
      return registeredMeeting.get(room);
    },
    canJoinMeeting(room, user) {
      const record = registeredMeeting.get(room);
      return !record || (!record.closedAt && Boolean(meetingMember.get(room, user)));
    },
    endMeeting(room, owner) {
      const now = new Date().toISOString();
      db.prepare(`INSERT INTO meeting_rooms(id,owner,created_at,closed_at) VALUES (?,?,?,?)
        ON CONFLICT(id) DO UPDATE SET closed_at=excluded.closed_at WHERE closed_at IS NULL`)
        .run(room, owner, now, now);
    },
    renameAccount(oldId, newId) {
      transaction(db, () => {
        db.prepare('UPDATE chat_messages SET sender=? WHERE sender=?').run(newId, oldId);
        db.prepare('UPDATE chat_messages SET recipient=? WHERE recipient=?').run(newId, oldId);
        db.prepare('UPDATE chat_groups SET owner=? WHERE owner=?').run(newId, oldId);
        db.prepare('UPDATE chat_members SET user_id=? WHERE user_id=?').run(newId, oldId);
        db.prepare('UPDATE meeting_rooms SET owner=? WHERE owner=?').run(newId, oldId);
        db.prepare('UPDATE meeting_room_members SET user_id=? WHERE user_id=?').run(newId, oldId);
      });
      for (const connection of presenceConnections.values()) if (connection.id === oldId) connection.id = newId;
    },
    deleteAccount(id) {
      const deletedFiles = transaction(db, () => {
        const files = db.prepare(`SELECT file_key AS key FROM chat_messages WHERE group_id IS NULL
          AND (sender=? OR recipient=?) AND file_key IS NOT NULL`).all(id, id);
        const orphanGroups = db.prepare(`SELECT g.id FROM chat_groups g JOIN chat_members m ON m.group_id=g.id
          WHERE m.user_id=? AND NOT EXISTS (SELECT 1 FROM chat_members other WHERE other.group_id=g.id AND other.user_id<>?)`)
          .all(id, id);
        for (const group of orphanGroups) {
          files.push(...db.prepare('SELECT file_key AS key FROM chat_messages WHERE group_id=? AND file_key IS NOT NULL').all(group.id));
          db.prepare('DELETE FROM chat_groups WHERE id=?').run(group.id);
        }
        db.prepare('DELETE FROM chat_messages WHERE group_id IS NULL AND (sender=? OR recipient=?)').run(id, id);
        db.prepare('UPDATE chat_messages SET sender=? WHERE sender=?').run('已删除账号 ' + id, id);
        db.prepare('DELETE FROM chat_members WHERE user_id=?').run(id);
        db.prepare('DELETE FROM meeting_room_members WHERE user_id=?').run(id);
        db.prepare(`UPDATE chat_groups SET owner=(SELECT user_id FROM chat_members WHERE group_id=chat_groups.id ORDER BY user_id LIMIT 1)
          WHERE owner=?`).run(id);
        return files;
      });
      for (const file of deletedFiles) unlink(path.join(uploads, file.key)).catch(() => {});
      for (const [socket, connection] of presenceConnections) {
        if (connection.id !== id) continue;
        presenceConnections.delete(socket);
        socket.close(4003, 'Session expired');
      }
    }
  };
}
