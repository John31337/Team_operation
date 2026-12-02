(() => {
  const panel = document.getElementById('view-chat');
  if (!panel) return;
  const element = id => document.getElementById(id);
  const isOpen = () => !panel.classList.contains('hidden');
  const contactList = element('contacts');
  const newGroup = element('newGroup');
  const addMembers = element('addMembers');
  const dissolveGroup = element('dissolveGroup');
  const clearHistory = element('clearChatHistory');
  const chatCallButtons = document.querySelectorAll('.chat-call-icon');
  const groupDialog = element('groupDialog');
  const groupForm = element('groupForm');
  const groupName = element('groupName');
  const groupMembers = element('groupMembers');
  const groupStatus = element('groupStatus');
  const saveGroup = element('saveGroup');
  const attachmentLabel = element('attachmentLabel');
  const draftFolderIcon = element('draftFolderIcon');
  const draftImagePreview = element('draftImagePreview');
  const serverFileField = element('serverFileField');
  const serverFilePath = element('serverFilePath');
  const removeAttachment = element('removeAttachment');
  const query = new URLSearchParams(location.search);
  let pendingTarget = query.get('view') === 'chat' ? query : null;
  const search = element('searchContacts');
  const title = element('conversationTitle');
  const log = element('messages');
  const messageMenu = element('chatMessageMenu');
  const quoteAction = element('quoteChatMessage');
  const recallAction = element('recallChatMessage');
  const messageActionStatus = element('chatMessageActionStatus');
  const quoteDraft = element('chatQuoteDraft');
  const quotePreview = element('chatQuotePreview');
  const removeQuote = element('removeChatQuote');
  const compose = element('compose');
  const text = element('messageText');
  const file = element('attachment');
  const folderAttachment = element('folderAttachment');
  const send = element('send');
  const historyStatus = element('historyStatus');
  const sendStatus = element('sendStatus');
  const connection = element('connection');
  const dialog = element('imageDialog');
  const fullImage = element('fullImage');
  const uploadLimit = 2 * 1024 ** 3;
  const folderEntryLimit = 10_000;
  let contacts = [];
  let groups = [];
  let groupToEdit;
  let self;
  let myProfile;
  let pendingAttachment;
  let attachmentSelection = 0;
  let readingFolder;
  let pendingQuote;
  let menuMessage;
  let menuSource;
  let draftImageUrl;
  let active;
  let polling = false;

  async function api(path, options) {
    const response = await fetch('/api/chat/' + path, { cache: 'no-store', ...options });
    if (response.status === 401) location.replace(workspaceLoginUrl());
    if (!response.ok) {
      const data = await response.json().catch(() => ({}));
      throw new Error(data.error || '聊天服务暂时不可用，请重试。');
    }
    if (response.status === 204) return null;
    if (!response.headers.get('content-type')?.includes('application/json')) {
      throw new Error('当前服务未加载聊天接口。请重启网站服务后刷新。');
    }
    return response.json();
  }

  const contactStatus = { online: '在线', offline: '离线', disabled: '账号已停用', 'no-account': '未开通账号' };
  const canMessage = contact => contact.status === 'online' || contact.status === 'offline';

  function chatAvatar(name, key, group = false) {
    const avatar = document.createElement('span');
    avatar.className = 'chat-avatar' + (group ? ' chat-avatar-group' : '');
    avatar.setAttribute('aria-hidden', 'true');
    avatar.setAttribute('data-i18n-preserve', '');
    const initials = (name || '?').trim().split(/\s+/)
      .slice(0, 2).map(word => Array.from(word)[0] || '').join('').toUpperCase();
    avatar.textContent = group ? '👥' : initials || '?';
    if (key) {
      const image = document.createElement('img');
      image.alt = '';
      image.loading = 'lazy';
      image.addEventListener('load', () => avatar.classList.add('chat-avatar-loaded'), { once: true });
      image.addEventListener('error', () => image.remove(), { once: true });
      image.src = '/api/chat/avatar?key=' + encodeURIComponent(key);
      avatar.append(image);
    }
    return avatar;
  }

  function renderDirectory() {
    const filter = search.value.trim().toLowerCase();
    const focused = document.activeElement?.dataset.contact;
    const entries = [
      ...contacts.map(contact => ({ contact, name: contact.name, activity: contact.lastActivityId || 0 })),
      ...groups.map(group => ({ group, name: group.name, activity: group.lastActivityId || 0 }))
    ].filter(({ contact, name }) => [name, contact?.id].some(value => value?.toLowerCase().includes(filter)));
    entries.sort((a, b) => b.activity - a.activity || a.name.localeCompare(b.name, 'zh-CN'));
    const rows = entries.map(({ contact, group, name }) => {
      const entry = group || contact;
      const row = document.createElement('li');
      const button = document.createElement('button');
      button.type = 'button';
      button.dataset.contact = group ? 'group:' + group.id : contact.key;
      button.disabled = !group && !canMessage(contact);
      button.setAttribute('aria-current', String(group
        ? group.id === active?.group : Boolean(contact.id && contact.id === active?.contact)));

      const details = document.createElement('span');
      details.className = 'contact-details';
      const label = document.createElement('strong');
      label.textContent = name;
      label.setAttribute('data-i18n-preserve', '');
      const status = document.createElement('small');
      status.className = group ? 'contact-status group-status' : 'contact-status ' + contact.status;
      status.textContent = group ? '群聊 · ' + group.members + ' 人'
        : [contact.id !== contact.name && contact.id, contactStatus[contact.status]].filter(Boolean).join(' · ');
      details.append(label, status);
      button.append(chatAvatar(name, contact?.avatarKey, Boolean(group)), details);
      if (entry.unread) {
        const badge = document.createElement('span');
        badge.className = 'unread';
        badge.textContent = entry.unread;
        badge.setAttribute('aria-label', entry.unread + (group ? ' 条群消息未读' : ' 条未读'));
        button.append(badge);
      }
      button.onclick = () => group ? openConversation(null, group) : openConversation(contact.id);
      row.append(button);
      return row;
    });
    contactList.replaceChildren(...rows);
    if (!rows.length) {
      const empty = document.createElement('li');
      empty.textContent = filter ? '没有匹配的联系人或群聊' : '暂无联系人和群聊。';
      contactList.append(empty);
    }
    if (focused) [...contactList.querySelectorAll('button')].find(button => button.dataset.contact === focused)?.focus();
  }

  async function openGroupDialog(group) {
    groupToEdit = group;
    groupForm.reset();
    groupStatus.textContent = '';
    element('groupDialogTitle').textContent = group ? '添加群成员' : '创建群聊';
    element('groupNameLabel').hidden = Boolean(group);
    groupName.required = !group;
    saveGroup.textContent = group ? '添加成员' : '创建群聊';
    groupMembers.querySelectorAll('label, p').forEach(row => row.remove());
    saveGroup.disabled = true;
    groupDialog.showModal();
    try {
      const [directory, { members: existing }] = await Promise.all([
        api('contacts'), group ? api('groups/' + group.id + '/members') : { members: [] }
      ]);
      if (!groupDialog.open || groupToEdit !== group) return;
      for (const contact of directory.contacts.filter(item => canMessage(item) && !existing.includes(item.id))) {
        const label = document.createElement('label');
        const checkbox = document.createElement('input');
        checkbox.type = 'checkbox';
        checkbox.name = 'members';
        checkbox.value = contact.id;
        label.append(checkbox, ' ' + contact.name + (contact.name === contact.id ? '' : ' · ' + contact.id));
        groupMembers.append(label);
      }
      if (!groupMembers.querySelector('label')) {
        const empty = document.createElement('p');
        empty.textContent = '暂无可添加的联系人。';
        groupMembers.append(empty);
        return;
      }
      saveGroup.disabled = false;
    } catch (error) {
      groupStatus.textContent = error.message;
    }
  }

  newGroup.onclick = () => openGroupDialog();
  addMembers.onclick = () => openGroupDialog(groups.find(group => group.id === active?.group));
  element('cancelGroup').onclick = () => groupDialog.close();
  groupForm.onsubmit = async event => {
    event.preventDefault();
    const members = new FormData(groupForm).getAll('members');
    if (!members.length) {
      groupStatus.textContent = '请至少选择一位成员。';
      return;
    }
    saveGroup.disabled = true;
    const editing = groupToEdit;
    try {
      const result = await api(editing ? 'groups/' + editing.id + '/members' : 'groups', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ members, name: groupName.value.trim() })
      });
      groupDialog.close();
      if (result) {
        groups = [result, ...groups];
        openConversation(null, result);
      }
      poll();
    } catch (error) {
      groupStatus.textContent = error.message;
    } finally {
      saveGroup.disabled = false;
    }
  };

  function isPreviewableImage(name, type) {
    return /^image\/(?:png|jpeg|gif|webp|avif|bmp)$/i.test(type || '')
      || /\.(?:png|jpe?g|gif|webp|avif|bmp)$/i.test(name || '');
  }

  function imagePreview(url, name, label) {
    const preview = document.createElement('button');
    preview.type = 'button';
    preview.className = 'preview';
    preview.setAttribute('aria-label', label + name);
    const image = document.createElement('img');
    image.alt = name;
    image.addEventListener('error', () => { preview.hidden = true; }, { once: true });
    image.src = url;
    preview.append(image);
    preview.onclick = () => {
      fullImage.src = image.src;
      fullImage.alt = image.alt;
      dialog.showModal();
    };
    return preview;
  }

  function setAttachment(selected) {
    attachmentSelection++;
    draftImagePreview.replaceChildren();
    draftImagePreview.hidden = true;
    if (draftImageUrl) URL.revokeObjectURL(draftImageUrl);
    draftImageUrl = undefined;
    pendingAttachment = selected;
    file.value = folderAttachment.value = '';
    attachmentLabel.textContent = selected?.name || '';
    draftFolderIcon.toggleAttribute('hidden', !selected?.files);
    removeAttachment.hidden = !selected;
    if (selected && !selected.files && isPreviewableImage(selected.name, selected.type)) {
      draftImageUrl = URL.createObjectURL(selected);
      draftImagePreview.append(imagePreview(draftImageUrl, selected.name, '预览待发送图片 '));
      draftImagePreview.hidden = false;
    }
  }

  serverFilePath.addEventListener('input', () => {
    if (!serverFilePath.value.trim()) return;
    setAttachment(undefined);
    sendStatus.textContent = '';
  });

  function acceptFiles(files, knownFile = false) {
    const [selected] = files;
    if (!selected) return;
    if (!knownFile && !selected.size && !selected.type) {
      showFolderPickerHint();
      return;
    }
    if (selected.size > uploadLimit) {
      sendStatus.textContent = '单次上传最多 2 GB。';
      return;
    }
    serverFilePath.value = '';
    setAttachment(selected);
    sendStatus.textContent = files.length > 1 ? '每条消息可带一个附件，已添加第一个文件。' : '';
  }

  function acceptFolder(name, files, paths, directories = []) {
    if (files.length + directories.length > folderEntryLimit) {
      sendStatus.textContent = '一个文件夹最多可上传 10000 个文件和子文件夹。';
      return;
    }
    if (files.reduce((total, upload) => total + upload.size, 0) > uploadLimit) {
      sendStatus.textContent = '单次上传最多 2 GB。';
      return;
    }
    serverFilePath.value = '';
    setAttachment({ name, files, paths, directories });
    sendStatus.textContent = '';
  }

  file.onchange = () => {
    const files = [...file.files];
    file.value = '';
    acceptFiles(files, true);
  };
  function acceptFolderFiles(files) {
    const name = files[0]?.webkitRelativePath?.split('/')[0];
    if (!name || !files.every(upload => upload.webkitRelativePath?.startsWith(name + '/'))) return false;
    acceptFolder(name, files, files.map(upload => upload.webkitRelativePath.slice(name.length + 1)));
    return true;
  }

  function showFolderPickerHint() {
    sendStatus.textContent = '浏览器没有提供可读取的文件夹。请点「上传文件夹」选择，或把文件夹拖进聊天输入区。';
  }

  folderAttachment.onchange = () => {
    const files = [...folderAttachment.files];
    folderAttachment.value = '';
    if (!acceptFolderFiles(files) && files.length) showFolderPickerHint();
  };

  async function readFolder(root) {
    const files = [];
    const paths = [];
    const directories = [];
    let bytes = 0;
    async function visit(entry, relative) {
      if (relative && files.length + directories.length >= folderEntryLimit) {
        throw new Error('一个文件夹最多可上传 10000 个文件和子文件夹。');
      }
      if (entry.isFile) {
        const upload = await new Promise((resolve, reject) => entry.file(resolve, reject));
        bytes += upload.size;
        if (bytes > uploadLimit) throw new Error('单次上传最多 2 GB。');
        files.push(upload);
        paths.push(relative);
      } else if (entry.isDirectory) {
        if (relative) directories.push(relative);
        const reader = entry.createReader();
        for (;;) {
          const children = await new Promise((resolve, reject) => reader.readEntries(resolve, reject));
          if (!children.length) break;
          for (const child of children) await visit(child, relative ? relative + '/' + child.name : child.name);
        }
      }
    }
    await visit(root, '');
    return { files, paths, directories };
  }

  function directoryEntry(items) {
    for (const item of items) {
      if (item.kind !== 'file') continue;
      const entry = item.webkitGetAsEntry?.();
      if (entry?.isDirectory) return entry;
    }
  }

  async function attachDirectory(directory) {
    const conversation = active;
    const selection = ++attachmentSelection;
    readingFolder = selection;
    sendStatus.textContent = '正在读取文件夹…';
    const stillSelecting = () => active === conversation && !file.disabled && attachmentSelection === selection;
    try {
      const folder = await readFolder(directory);
      if (stillSelecting()) acceptFolder(directory.name, folder.files, folder.paths, folder.directories);
    } catch (error) {
      if (!stillSelecting()) return;
      if (error instanceof DOMException) showFolderPickerHint();
      else sendStatus.textContent = error.message;
    } finally {
      if (readingFolder === selection) readingFolder = undefined;
    }
  }
  removeAttachment.onclick = () => {
    setAttachment(undefined);
    sendStatus.textContent = '';
  };

  function clipboardServerPath(clipboard) {
    const plain = clipboard.getData('text/plain').trim();
    if (!/[\r\n]/.test(plain) && /^"?(?:[a-z]:[\\/]|\/)/i.test(plain)) return plain;
    const uris = clipboard.getData('text/uri-list').split(/\r?\n/)
      .map(line => line.trim()).filter(line => line && !line.startsWith('#'));
    if (uris.length !== 1 || !/^file:\/\//i.test(uris[0])) return '';
    try {
      const url = new URL(uris[0]);
      if (url.hostname || url.search || url.hash) return '';
      const filename = decodeURIComponent(url.pathname);
      if (/[\r\n\0]/.test(filename)) return '';
      return /^\/[a-z]:\//i.test(filename) ? filename.slice(1) : filename;
    } catch {
      return '';
    }
  }

  compose.addEventListener('paste', event => {
    const clipboard = event.clipboardData;
    if (!clipboard || !active || file.disabled) return;
    const pathField = event.target === serverFilePath;
    if (!serverFileField.hidden && (pathField || event.target === text)) {
      const filename = clipboardServerPath(clipboard);
      if (filename) {
        event.preventDefault();
        serverFilePath.value = filename;
        serverFilePath.dispatchEvent(new Event('input'));
        serverFilePath.focus();
        return;
      }
    }

    const items = Array.from(clipboard.items || []);
    const directory = directoryEntry(items);
    if (directory) {
      event.preventDefault();
      void attachDirectory(directory);
      return;
    }
    const files = Array.from(clipboard.files || []);
    if (!files.length) {
      for (const item of items) {
        if (item.kind !== 'file') continue;
        const selected = item.getAsFile();
        if (selected) files.push(selected);
      }
    }
    if (!files.length) {
      const uri = clipboard.getData('text/uri-list').trim();
      if (uri.startsWith('file:')) {
        event.preventDefault();
        sendStatus.textContent = '浏览器只收到了路径。请用「添加附件」或「上传文件夹」选择本机内容。';
      }
      return;
    }
    event.preventDefault();
    if (acceptFolderFiles(files)) return;
    if (pathField) {
      sendStatus.textContent = '分享服务器原件时，请粘贴完整路径。上传本机文件夹时，请点「上传文件夹」。';
      return;
    }
    acceptFiles(files);
  });
  compose.addEventListener('dragover', event => {
    if (event.dataTransfer?.types.includes('Files')) event.preventDefault();
  });
  compose.addEventListener('drop', event => {
    const directory = directoryEntry(Array.from(event.dataTransfer?.items || []));
    const files = Array.from(event.dataTransfer?.files || []);
    if (!directory && !files.length) return;
    event.preventDefault();
    if (!active || file.disabled) return;
    if (directory) void attachDirectory(directory);
    else if (!acceptFolderFiles(files)) acceptFiles(files);
  });
  text.addEventListener('keydown', event => {
    if (event.key !== 'Enter' || event.isComposing || event.keyCode === 229 ||
        event.shiftKey || event.altKey || event.metaKey) return;
    event.preventDefault();
    if (event.ctrlKey) {
      const { selectionStart, selectionEnd, value, maxLength } = text;
      if (!text.readOnly && value.length - (selectionEnd - selectionStart) < maxLength) {
        text.setRangeText('\n', selectionStart, selectionEnd, 'end');
      }
      return;
    }
    if (!event.repeat) compose.requestSubmit();
  });

  function attachmentSave(url, filename) {
    const controls = document.createElement('div');
    controls.className = 'attachment-save';
    const name = document.createElement('span');
    name.textContent = filename;
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = '保存到';
    button.setAttribute('aria-label', '保存到：' + filename);
    const status = document.createElement('small');
    status.setAttribute('role', 'status');
    controls.append(name, button, status);

    function browserDownload(href) {
      const download = document.createElement('a');
      download.href = href;
      download.download = filename;
      download.click();
    }

    button.onclick = async () => {
      button.disabled = true;
      status.textContent = '';
      const transfer = new AbortController();
      let handle;
      try {
        if (typeof window.showSaveFilePicker === 'function') {
          handle = await window.showSaveFilePicker({ suggestedName: filename });
        }
        status.textContent = '正在下载…';
        const response = await fetch(url, { cache: 'no-store', signal: transfer.signal });
        if (response.status === 401) {
          location.replace(workspaceLoginUrl());
          return;
        }
        if (!response.ok || !response.body) {
          const data = await response.json().catch(() => ({}));
          status.textContent = data.error || '下载失败，请重试。';
          return;
        }
        const length = Number(response.headers.get('Content-Length') ?? NaN);
        const encoding = response.headers.get('Content-Encoding');
        const total = Number.isSafeInteger(length) && length >= 0 && (!encoding || encoding === 'identity') ? length : null;
        // Keep large or unsized downloads out of memory when file streaming is unavailable.
        if (!handle && (total === null || total > 64 * 1024 ** 2)) {
          transfer.abort();
          browserDownload(url);
          status.textContent = '请在浏览器的下载列表查看进度。';
          return;
        }

        let received = 0;
        let updatedAt = -Infinity;
        function report() {
          status.textContent = total === null
            ? `已下载 ${(received / 1024 ** 2).toFixed(1)} MB…`
            : `正在下载 ${total ? Math.min(99, Math.floor(received / total * 100)) : 0}%`;
        }
        report();
        const stream = response.body.pipeThrough(new TransformStream({
          transform(chunk, controller) {
            received += chunk.byteLength;
            const now = performance.now();
            if (now - updatedAt >= 200) {
              report();
              updatedAt = now;
            }
            controller.enqueue(chunk);
          }
        }));

        if (handle) {
          const writable = await handle.createWritable();
          await stream.pipeTo(writable, { signal: transfer.signal });
          status.textContent = '已保存 · 100%';
        } else {
          const blob = await new Response(stream).blob();
          const href = URL.createObjectURL(blob);
          try {
            browserDownload(href);
            status.textContent = '已下载 · 100%';
          } finally {
            setTimeout(() => URL.revokeObjectURL(href), 60_000);
          }
        }
      } catch (error) {
        if (handle || error.name !== 'AbortError') status.textContent = '保存失败，请重试。';
      } finally {
        transfer.abort();
        button.disabled = false;
      }
    };
    return controls;
  }

  function renderQuote(message) {
    const quote = document.createElement('blockquote');
    quote.className = 'chat-quote';
    const author = document.createElement('strong');
    const profile = message.sender === self ? myProfile : contacts.find(contact => contact.id === message.sender);
    author.setAttribute('data-i18n-preserve', '');
    author.textContent = profile?.name || message.sender;
    const content = document.createElement('span');
    content.dataset.quoteId = message.id;
    if (!message.recalled && !active.recalled.has(message.id)) content.setAttribute('data-i18n-preserve', '');
    content.textContent = message.recalled || active.recalled.has(message.id)
      ? '原消息已撤回'
      : [message.text?.slice(0, 160), message.fileName].filter(Boolean).join(' · ');
    quote.append(author, content);
    return quote;
  }

  function setQuote(message) {
    pendingQuote = message;
    quoteDraft.hidden = !message;
    quotePreview.replaceChildren(...(message ? [renderQuote(message)] : []));
  }

  function closeMessageMenu(restoreFocus = false) {
    if (messageMenu.hidden) return;
    messageMenu.hidden = true;
    if (restoreFocus) menuSource?.focus({ preventScroll: true });
    menuMessage = menuSource = undefined;
  }

  function openMessageMenu(event, message, source, keyboard = false) {
    if (!active || send.disabled || message.recalled || active.recalled.has(message.id)) return;
    event.preventDefault();
    menuMessage = message;
    menuSource = source;
    recallAction.hidden = message.sender !== self;
    messageMenu.hidden = false;
    const bounds = source.getBoundingClientRect();
    const x = keyboard ? bounds.left : event.clientX;
    const y = keyboard ? bounds.bottom : event.clientY;
    messageMenu.style.left = Math.max(0, Math.min(x, window.innerWidth - messageMenu.offsetWidth)) + 'px';
    messageMenu.style.top = Math.max(0, Math.min(y, window.innerHeight - messageMenu.offsetHeight)) + 'px';
    quoteAction.focus({ preventScroll: true });
  }

  quoteAction.onclick = () => {
    if (!menuMessage || send.disabled) return;
    setQuote(menuMessage);
    closeMessageMenu();
    text.focus();
  };
  recallAction.onclick = async () => {
    const conversation = active;
    const message = menuMessage;
    if (!conversation || !message || message.sender !== self) return;
    closeMessageMenu(true);
    messageActionStatus.textContent = '';
    try {
      await api(conversation.path + '/' + message.id + '/recall', { method: 'POST' });
      if (active === conversation) applyRecalls(conversation, [message.id]);
      document.dispatchEvent(new Event('zoo-chat-read'));
    } catch (error) {
      if (active === conversation) messageActionStatus.textContent = error.message;
    }
  };
  removeQuote.onclick = () => {
    setQuote(undefined);
    text.focus();
  };
  messageMenu.addEventListener('keydown', event => {
    if (event.key === 'Escape') {
      event.preventDefault();
      closeMessageMenu(true);
    } else if (['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) {
      event.preventDefault();
      if (recallAction.hidden || event.key === 'Home' ||
          (event.key !== 'End' && event.target === recallAction)) quoteAction.focus();
      else recallAction.focus();
    }
  });
  messageMenu.addEventListener('focusout', event => {
    if (!messageMenu.contains(event.relatedTarget)) closeMessageMenu();
  });
  document.addEventListener('pointerdown', event => {
    if (!messageMenu.contains(event.target)) closeMessageMenu();
  });
  window.addEventListener('resize', () => closeMessageMenu());
  log.addEventListener('scroll', () => closeMessageMenu());

  function renderRecall(bubble, mine) {
    const notice = document.createElement('p');
    notice.textContent = mine ? '你撤回了一条消息' : '该消息已撤回';
    bubble.classList.add('message-recalled');
    bubble.removeAttribute('aria-haspopup');
    bubble.removeAttribute('tabindex');
    bubble.replaceChildren(bubble.firstElementChild, notice);
  }

  function applyRecalls(conversation, ids) {
    for (const id of ids) {
      if (conversation.recalled.has(id)) continue;
      conversation.recalled.add(id);
      if (menuMessage?.id === id) closeMessageMenu();
      if (pendingQuote?.id === id) {
        setQuote(undefined);
        messageActionStatus.textContent = '引用的原消息已撤回。';
      }
      const row = log.querySelector('[data-message-id="' + id + '"]');
      if (row) renderRecall(row.querySelector('.message'), row.classList.contains('mine'));
      for (const content of log.querySelectorAll('[data-quote-id="' + id + '"]')) {
        content.removeAttribute('data-i18n-preserve');
        content.textContent = '原消息已撤回';
      }
      if (dialog.open && fullImage.src === location.origin + '/api/chat/attachments/' + id + '?preview=1') {
        dialog.close();
      }
    }
  }

  function showExpiredAttachment(attachment) {
    const notice = document.createElement('small');
    notice.textContent = attachment.dataset.filename + ' · 附件已过期';
    attachment.classList.add('attachment-expired');
    attachment.replaceChildren(notice);
    if (dialog.open && fullImage.src === location.origin + '/api/chat/attachments/' + attachment.dataset.attachmentId + '?preview=1') {
      dialog.close();
    }
  }

  function messageRow(message) {
    const row = document.createElement('article');
    row.dataset.messageId = message.id;
    const mine = message.sender === self;
    row.className = mine ? 'chat-message-row mine' : 'chat-message-row';
    const profile = mine ? myProfile : contacts.find(contact => contact.id === message.sender);
    const author = profile?.name || message.sender;
    row.append(chatAvatar(author, profile?.avatarKey));
    const bubble = document.createElement('div');
    bubble.className = 'message';
    bubble.tabIndex = 0;
    bubble.setAttribute('aria-haspopup', 'menu');
    row.addEventListener('contextmenu', event => openMessageMenu(event, message, bubble));
    bubble.addEventListener('keydown', event => {
      if (event.target === bubble && (event.key === 'ContextMenu' || (event.shiftKey && event.key === 'F10'))) {
        openMessageMenu(event, message, bubble, true);
      }
    });
    row.append(bubble);
    const info = document.createElement('small');
    const authorLabel = document.createElement('span');
    if (!mine) authorLabel.setAttribute('data-i18n-preserve', '');
    authorLabel.textContent = mine ? '我' : author;
    const time = document.createElement('time');
    time.dateTime = message.createdAt;
    time.dataset.chatTimestamp = '';
    info.append(authorLabel, ' · ', time);
    bubble.append(info);
    if (message.recalled || active.recalled.has(message.id)) {
      renderRecall(bubble, mine);
      return row;
    }
    if (message.quote) bubble.append(renderQuote(message.quote));
    if (message.text) {
      const body = document.createElement('p');
      const meetingInvite = /^视频会议邀请\n(\/workspace\.html\?view=meeting&room=[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12})$/.exec(message.text);
      if (meetingInvite) {
        const link = document.createElement('a');
        link.href = meetingInvite[1];
        link.textContent = '加入视频会议';
        body.append('视频会议邀请 ', link);
      } else {
        body.setAttribute('data-i18n-preserve', '');
        body.textContent = message.text;
      }
      bubble.append(body);
    }
    if (message.fileName) {
      const url = '/api/chat/attachments/' + message.id;
      const attachment = document.createElement('div');
      attachment.dataset.attachmentId = message.id;
      attachment.dataset.filename = message.fileName;
      if (message.attachmentExpired) {
        showExpiredAttachment(attachment);
      } else if (isPreviewableImage(message.fileName, message.fileType)) {
        attachment.append(imagePreview(url + '?preview=1', message.fileName, '预览 '));
      } else {
        attachment.append(attachmentSave(url, message.fileName));
      }
      bubble.append(attachment);
    }
    return row;
  }

  function applyHistoryClear(conversation, cutoff) {
    if (!cutoff || cutoff <= (conversation.clearedThrough || 0)) return false;
    conversation.clearedThrough = cutoff;
    conversation.historyVersion = (conversation.historyVersion || 0) + 1;
    conversation.first = conversation.last = conversation.read = 0;
    conversation.hasOlder = false;
    conversation.recalled.clear();
    closeMessageMenu();
    if (pendingQuote?.id <= cutoff) setQuote(undefined);
    if (dialog.open) dialog.close();
    log.replaceChildren();
    return true;
  }

  async function loadMessages(conversation) {
    if (conversation.loading || conversation.clearing) return;
    conversation.loading = true;
    const latest = conversation.refreshLatest || !conversation.last;
    conversation.refreshLatest = false;
    if (latest) {
      conversation.historyVersion = (conversation.historyVersion || 0) + 1;
      conversation.latestLoading = true;
    }
    try {
      const version = conversation.historyVersion;
      const after = latest ? 0 : conversation.last;
      const first = Math.min(conversation.first, pendingQuote?.id ?? conversation.first);
      const result = await api(conversation.path + (after ? '?after=' + after + '&first=' + first : ''));
      if (active !== conversation || conversation.clearing || conversation.historyVersion !== version) return;
      const cleared = applyHistoryClear(conversation, result.clearedThrough);
      if (cleared && after > result.clearedThrough) {
        conversation.refreshLatest = true;
        return;
      }
      if (latest || cleared) {
        closeMessageMenu();
        log.replaceChildren();
        conversation.first = conversation.last = 0;
        conversation.hasOlder = result.hasMore;
      }
      if (result.messages.length) {
        const scroll = latest || log.scrollHeight - log.scrollTop - log.clientHeight < 80;
        log.append(...result.messages.map(messageRow));
        conversation.first ||= result.messages[0].id;
        conversation.last = result.messages.at(-1).id;
        if (scroll || result.messages.at(-1).sender === self) log.scrollTop = log.scrollHeight;
      }
      const recalled = result.messages.flatMap(message => {
        if (message.recalled) return [message.id];
        return message.quote?.recalled ? [message.quote.id] : [];
      });
      applyRecalls(conversation, [...(result.recalled || []), ...recalled]);
      for (const id of result.expired || []) {
        const attachment = log.querySelector('[data-attachment-id="' + id + '"]:not(.attachment-expired)');
        if (attachment) showExpiredAttachment(attachment);
      }
      if (conversation.last && conversation.read !== conversation.last && !document.hidden && isOpen()) {
        await api(conversation.path + '/read', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ through: conversation.last })
        });
        conversation.read = conversation.last;
        document.dispatchEvent(new Event('zoo-chat-read'));
      }
    } finally {
      conversation.loading = false;
      conversation.latestLoading = false;
    }
  }

  function updateGroupControls(group) {
    addMembers.hidden = !group || group.owner !== self;
    dissolveGroup.hidden = !group?.canDissolve;
    clearHistory.hidden = !active?.contact && !group?.canClear;
    clearHistory.disabled = Boolean(active?.clearing);
    const contact = active?.contact;
    const contactName = contacts.find(item => item.id === contact)?.name || contact || '';
    for (const button of chatCallButtons) {
      button.hidden = !contact;
      button.dataset.contact = contact || '';
      button.dataset.name = contactName;
    }
  }

  function closeConversation() {
    closeMessageMenu();
    setQuote(undefined);
    messageActionStatus.textContent = '';
    active = undefined;
    writeTabLocation();
    title.textContent = '选择联系人或群聊';
    compose.hidden = historyStatus.hidden = true;
    setAttachment(undefined);
    log.replaceChildren();
    updateGroupControls();
    renderDirectory();
  }

  clearHistory.onclick = async () => {
    const conversation = active;
    if (!conversation || clearHistory.hidden || conversation.clearing) return;
    const scope = conversation.group ? '群内所有成员' : '你自己';
    if (!confirm(window.t(`清理后，${scope}将看不到当前会话的已有消息。确定清理？`))) return;
    conversation.clearing = true;
    clearHistory.disabled = true;
    try {
      const result = await api(conversation.path + '/clear', { method: 'POST' });
      if (active === conversation) {
        applyHistoryClear(conversation, result.clearedThrough);
        conversation.refreshLatest = true;
        messageActionStatus.textContent = '聊天记录已清理。';
      }
      document.dispatchEvent(new Event('zoo-chat-read'));
    } catch (error) {
      if (active === conversation) messageActionStatus.textContent = error.message;
    } finally {
      conversation.clearing = false;
      if (active === conversation) clearHistory.disabled = false;
      void poll();
    }
  };

  dissolveGroup.onclick = async () => {
    const conversation = active;
    const group = groups.find(item => item.id === conversation?.group);
    if (!group?.canDissolve || !confirm(window.t('确定解散「' + group.name + '」？群成员将无法继续查看群消息和附件。'))) return;
    dissolveGroup.disabled = true;
    try {
      await api('groups/' + group.id, { method: 'DELETE' });
      groups = groups.filter(item => item.id !== group.id);
      if (active === conversation) closeConversation();
      else renderDirectory();
      document.dispatchEvent(new Event('zoo-chat-read'));
      poll();
    } catch (error) {
      connection.textContent = error.message;
    } finally {
      dissolveGroup.disabled = false;
    }
  };

  function focusLatest(conversation) {
    conversation.refreshLatest = true;
    log.scrollTop = log.scrollHeight;
    loadMessages(conversation).catch(error => {
      if (active === conversation) connection.textContent = error.message;
    });
  }

  function renderConversationTitle(contact, group) {
    const name = document.createElement('span');
    name.setAttribute('data-i18n-preserve', '');
    name.textContent = group?.name || contacts.find(item => item.id === contact)?.name || contact;
    title.replaceChildren(name);
    title.dataset.memberCount = group ? String(group.members) : '';
    if (group) title.append('（' + group.members + ' 人）');
  }

  function openConversation(contact, group) {
    const key = group ? 'group:' + group.id : 'contact:' + contact;
    if (active?.key === key) return focusLatest(active);
    closeMessageMenu();
    setQuote(undefined);
    messageActionStatus.textContent = '';
    const route = group ? 'groups/' + group.id + '/messages' : 'conversations/' + encodeURIComponent(contact);
    const conversation = { key, contact, group: group?.id, path: route, first: 0, last: 0, recalled: new Set() };
    active = conversation;
    writeTabLocation();
    updateGroupControls(group);
    renderConversationTitle(contact, group);
    log.replaceChildren();
    compose.reset();
    setAttachment(undefined);
    send.disabled = text.readOnly = file.disabled = folderAttachment.disabled = removeAttachment.disabled = removeQuote.disabled = serverFilePath.disabled = false;
    sendStatus.textContent = '';
    historyStatus.hidden = true;
    compose.hidden = false;
    renderDirectory();
    loadMessages(conversation).catch(error => {
      if (active === conversation) connection.textContent = error.message;
    });
  }

  async function loadOlder() {
    const conversation = active;
    if (!conversation?.hasOlder || conversation.clearing || conversation.olderLoading || conversation.refreshLatest ||
        conversation.latestLoading || !isOpen() || log.scrollTop > 28) return;
    const before = conversation.first;
    const version = conversation.historyVersion;
    conversation.olderLoading = true;
    historyStatus.hidden = false;
    try {
      const result = await api(conversation.path + '?before=' + before);
      if (active !== conversation || conversation.clearing || conversation.historyVersion !== version || conversation.refreshLatest) return;
      if (applyHistoryClear(conversation, result.clearedThrough)) {
        focusLatest(conversation);
        return;
      }
      const height = log.scrollHeight;
      const previousTop = log.scrollTop;
      log.prepend(...result.messages.map(messageRow));
      if (result.messages.length) conversation.first = result.messages[0].id;
      conversation.hasOlder = result.hasMore;
      log.scrollTop = previousTop + log.scrollHeight - height;
    } catch (error) {
      if (active === conversation) connection.textContent = error.message;
    } finally {
      conversation.olderLoading = false;
      if (active === conversation) historyStatus.hidden = true;
    }
  }

  log.addEventListener('scroll', loadOlder, { passive: true });

  compose.onsubmit = async event => {
    event.preventDefault();
    const conversation = active;
    if (!conversation || send.disabled || readingFolder === attachmentSelection) return;
    const selected = pendingAttachment;
    const replyTo = pendingQuote?.id;
    const sourcePath = serverFileField.hidden ? '' : serverFilePath.value.trim();
    const body = text.value.trim();
    if (!body && !selected && !sourcePath) return;
    const data = new FormData();
    data.set('text', body);
    if (selected?.files) {
      const { name, files, paths, directories } = selected;
      data.set('folder', JSON.stringify({ name, paths, directories }));
      for (const upload of files) data.append('folderFile', upload);
    } else if (selected) {
      data.set('file', selected);
    }
    if (replyTo !== undefined) data.set('replyTo', replyTo);
    closeMessageMenu();
    send.disabled = true;
    text.readOnly = true;
    file.disabled = folderAttachment.disabled = removeAttachment.disabled = removeQuote.disabled = serverFilePath.disabled = true;
    sendStatus.textContent = '发送中…';
    try {
      if (sourcePath) {
        await api(conversation.path + '/server-file', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ path: sourcePath, text: body, replyTo })
        });
      } else {
        await api(conversation.path, { method: 'POST', body: data });
      }
    } catch (error) {
      if (active === conversation) sendStatus.textContent = error.message;
      return;
    } finally {
      if (active === conversation) send.disabled = text.readOnly = file.disabled = folderAttachment.disabled = removeAttachment.disabled = removeQuote.disabled = serverFilePath.disabled = false;
    }
    if (active !== conversation) return;
    compose.reset();
    serverFilePath.value = '';
    setAttachment(undefined);
    setQuote(undefined);
    sendStatus.textContent = '已发送';
    poll();
  };

  async function poll() {
    if (polling || document.hidden || !isOpen()) return;
    polling = true;
    try {
      const [result, groupResult] = await Promise.all([api('contacts'), api('groups')]);
      self = result.me;
      myProfile = result.profile;
      serverFileField.hidden = !result.canShareServerFiles;
      if (serverFileField.hidden) serverFilePath.value = '';
      if (JSON.stringify(contacts) !== JSON.stringify(result.contacts) ||
          JSON.stringify(groups) !== JSON.stringify(groupResult.groups) || !contactList.childNodes.length) {
        contacts = result.contacts;
        groups = groupResult.groups;
        renderDirectory();
      }
      if (pendingTarget) {
        const group = groups.find(item => String(item.id) === pendingTarget.get('group'));
        const contact = contacts.find(item => item.id === pendingTarget.get('contact') && canMessage(item));
        pendingTarget = null;
        if (group) openConversation(null, group);
        else if (contact) openConversation(contact.id);
      }
      const group = active?.group && groups.find(item => item.id === active.group);
      if (active && (group || contacts.some(contact => contact.id === active.contact && canMessage(contact)))) {
        if (group && title.dataset.memberCount !== String(group.members)) renderConversationTitle(null, group);
        updateGroupControls(group);
        await loadMessages(active);
      } else if (active) {
        closeConversation();
      }
      connection.textContent = '';
    } catch (error) {
      connection.textContent = error.message;
    } finally {
      polling = false;
    }
  }

  search.oninput = renderDirectory;
  dialog.addEventListener('close', () => fullImage.removeAttribute('src'));
  document.addEventListener('visibilitychange', poll);
  setInterval(poll, 3000);

  function writeTabLocation() {
    const url = new URL(location.href);
    const keys = ['view', 'contact', 'group'];
    if (!isOpen() && url.searchParams.get('view') !== 'chat') return;
    for (const key of keys) url.searchParams.delete(key);
    if (isOpen()) {
      url.searchParams.set('view', 'chat');
      if (pendingTarget?.has('group')) url.searchParams.set('group', pendingTarget.get('group'));
      else if (pendingTarget?.has('contact')) url.searchParams.set('contact', pendingTarget.get('contact'));
      else if (active?.group) url.searchParams.set('group', active.group);
      else if (active?.contact) url.searchParams.set('contact', active.contact);
    }
    if (url.href !== location.href) history.replaceState(null, '', url);
  }

  window.openWorkspaceChat = params => {
    pendingTarget = new URLSearchParams(params);
    go('chat');
    writeTabLocation();
    poll();
  };

  let tabWasOpen = isOpen();
  new MutationObserver(() => {
    writeTabLocation();
    const open = isOpen();
    if (open && !tabWasOpen && active && !pendingTarget) focusLatest(active);
    tabWasOpen = open;
    if (open) poll();
  }).observe(panel, { attributes: true, attributeFilter: ['class'] });

  if (pendingTarget) window.openWorkspaceChat(pendingTarget);
  })();

