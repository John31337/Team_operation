(() => {
  const unitSheetDigits = /^[0-9]*$/;
  const state = () => window.getWorkspaceState();
  const assignablePeople = () => state().people.filter(person => String(person.accountRole || '').toLowerCase() !== 'admin' && !window.isAdministrativeDepartment(person.department));
  const safe = value => window.safeText(value ?? '');
  const projectName = id => window.projectById(id)?.name || 'Unknown project';
  const projectNumber = id => window.projectById(id)?.code || window.projectById(id)?.name || '—';
  const currentDepartment = () => {
    const access = window.getWorkspaceAccess?.() || {}, account = String(access.accountId || '').trim().toLowerCase();
    const person = state().people.find(item => String(item.accountId || '').trim().toLowerCase() === account)
      || state().people.find(item => [item.employeeId, item.name, item.id].some(value => String(value || '').trim().toLowerCase() === account));
    return String(person?.department || '').trim();
  };
  const dateLabel = value => value ? new Date(value).toLocaleString('zh-CN', { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false }) : '—';
  const receivedDateLabel = value => value && Number.isFinite(new Date(value).getTime()) ? new Date(value).toLocaleDateString('zh-CN', { year: 'numeric', month: '2-digit', day: '2-digit' }) : '—';
  const receivedTimeLabel = value => value && Number.isFinite(new Date(value).getTime()) ? new Date(value).toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit', hour12: false }) : '';
  const deviceDurationLabel = device => {
    if (!device.receivedAt) return '—';
    if (!device.returnedAt) return '未返图';
    const start = new Date(device.receivedAt).getTime();
    const end = new Date(device.returnedAt).getTime();
    if (!Number.isFinite(start) || !Number.isFinite(end) || end < start) return '—';
    const hours = Math.round((end - start) / 3600000);
    return `${hours.toLocaleString('zh-CN')}小时`;
  };
  const localInput = value => {
    if (!value) return '';
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return '';
    const local = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
    return local.toISOString().slice(0, 16);
  };
  const toIso = value => value ? new Date(value).toISOString() : '';
  const screenshotSource = key => key ? (key.startsWith('data:') ? key : `/api/device-image?key=${encodeURIComponent(key)}`) : '';
  const removeStoredScreenshot = key => {
    if (key && !key.startsWith('data:')) fetch(`/api/device-image?key=${encodeURIComponent(key)}`, { method: 'DELETE' });
  };

  const editOwners = new Map();
  let editSocket, pendingEdit, activeEdit, reconnectEditTimer;
  let editStatusReady = false;

  function editorName(owner) {
    if (typeof owner === 'string') return owner;
    const { accountId, name } = owner;
    return name && name !== accountId ? `${name}（账号 ${accountId}）` : accountId;
  }

  function syncDeviceEditButtons() {
    document.querySelectorAll('[data-edit-device]').forEach(button => {
      const owner = editOwners.get(button.dataset.editDevice);
      const label = owner ? `正在编辑：${editorName(owner)}` : '';
      const blocked = !editStatusReady || Boolean(owner);
      button.dataset.editLocked = String(blocked);
      button.disabled = blocked;
      button.hidden = Boolean(owner);
      button.title = label || (editStatusReady ? '编辑设备' : '正在同步设备编辑状态');
      button.setAttribute('aria-label', button.title);
      const status = button.nextElementSibling;
      if (status.textContent !== label) status.textContent = label;
      status.hidden = !label;
    });
  }

  function loseDeviceEdit(lock) {
    if (!lock.valid) return;
    lock.valid = false;
    const body = lock.form.querySelector('.modal-body');
    body.inert = true;
    const saveButton = lock.form.querySelector('.modal-actions .btn-primary');
    saveButton.disabled = true;
    saveButton.inert = true;
    const status = document.createElement('p');
    status.className = 'device-edit-status';
    status.setAttribute('data-i18n-preserve', '');
    status.setAttribute('role', 'alert');
    status.textContent = '编辑锁已失效。当前输入仍保留在窗口中，请重新打开设备后再编辑。';
    body.before(status);
    window.showToast(status.textContent);
  }

  function finishPendingEdit() {
    const pending = pendingEdit;
    if (pending) clearTimeout(pending.timer);
    pendingEdit = null;
    return pending;
  }

  function connectDeviceEdits() {
    if (editSocket || !window.isWorkspaceShared()) return;
    clearTimeout(reconnectEditTimer);
    const url = new URL('/api/device-edit-locks', location.href);
    url.protocol = location.protocol === 'https:' ? 'wss:' : 'ws:';
    const socket = editSocket = new WebSocket(url);
    let heartbeatTimer;
    const watchHeartbeat = () => {
      clearTimeout(heartbeatTimer);
      heartbeatTimer = setTimeout(() => {
        editStatusReady = false;
        editOwners.clear();
        syncDeviceEditButtons();
        if (activeEdit?.socket === socket && activeEdit.form.isConnected) loseDeviceEdit(activeEdit);
        socket.close();
      }, 32000);
    };
    watchHeartbeat();
    socket.addEventListener('message', event => {
      watchHeartbeat();
      const message = JSON.parse(event.data);
      if (message.type === 'snapshot' || message.type === 'status' || message.type === 'released') {
        if (message.type === 'snapshot') {
          editStatusReady = true;
          editOwners.clear();
          message.locks.forEach(({ id, owner }) => editOwners.set(id, owner));
        } else if (message.owner) editOwners.set(message.id, message.owner);
        else editOwners.delete(message.id);
        syncDeviceEditButtons();
        return;
      }
      if (!['granted', 'denied'].includes(message.type) || pendingEdit?.id !== message.id) return;
      const pending = finishPendingEdit();
      if (message.type === 'granted') {
        const lock = { id: message.id, token: message.token, socket, valid: true };
        lock.release = () => {
          if (lock.released) return;
          lock.released = true;
          if (socket.readyState === WebSocket.OPEN) {
            socket.send(JSON.stringify({ type: 'release', id: lock.id, token: lock.token }));
          }
          if (activeEdit === lock) activeEdit = null;
        };
        const root = document.getElementById('modalRoot');
        try {
          if (root.firstElementChild !== pending.modal) return lock.release();
          lock.form = deviceForm(message.device, '', lock);
          if (!lock.form) return lock.release();
          activeEdit = lock;
          const observer = new MutationObserver(() => {
            if (lock.form.isConnected) return;
            observer.disconnect();
            lock.release();
          });
          observer.observe(root, { childList: true });
        } catch (error) {
          lock.release();
          window.showToast(error.message || '无法打开设备编辑窗口。');
        }
      } else {
        if (message.owner) {
          editOwners.set(message.id, message.owner);
          syncDeviceEditButtons();
        }
        if (document.getElementById('modalRoot').firstElementChild !== pending.modal) return;
        const errors = {
          missing: '此设备已被删除，请刷新工作区。',
          forbidden: '你已没有此设备的编辑权限，请刷新工作区。',
          connection_busy: '当前连接还有一个设备编辑锁，正在重新连接，请稍后再试。'
        };
        if (message.reason === 'connection_busy') socket.close();
        window.showToast(message.owner ? `此设备正在由 ${editorName(message.owner)} 编辑。`
          : errors[message.reason] || '未能获取设备编辑锁，请重试。');
      }
    });
    socket.addEventListener('close', () => {
      clearTimeout(heartbeatTimer);
      editSocket = null;
      editStatusReady = false;
      editOwners.clear();
      if (activeEdit?.socket === socket && activeEdit.form.isConnected) loseDeviceEdit(activeEdit);
      if (finishPendingEdit()) window.showToast('设备编辑连接已断开，请重试。');
      if (window.isWorkspaceShared()) syncDeviceEditButtons();
      reconnectEditTimer = setTimeout(connectDeviceEdits, 2000);
    });
  }

  function openDeviceEdit(device) {
    if (!device) return;
    if (!window.isWorkspaceShared()) return deviceForm(device);
    if (!editStatusReady || editSocket?.readyState !== WebSocket.OPEN || pendingEdit || activeEdit?.form.isConnected) return;
    const owner = editOwners.get(device.id);
    if (owner) return window.showToast(`此设备正在由 ${editorName(owner)} 编辑。`);
    pendingEdit = {
      id: device.id,
      modal: document.getElementById('modalRoot').firstElementChild,
      timer: setTimeout(() => editSocket?.close(), 8000)
    };
    editSocket.send(JSON.stringify({ type: 'acquire', id: device.id }));
  }

  window.addEventListener('pagehide', () => editSocket?.close());
  window.addEventListener('pageshow', connectDeviceEdits);

  async function saveDeviceEdit(before, after, batch, lock) {
    const response = await fetch(`/api/workspace/devices/${encodeURIComponent(before.id)}`, {
      method: 'PATCH',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ before: { ...before, units: before.units || [] }, after, batch, editToken: lock?.token })
    });
    if (!response.ok) {
      const result = await response.json().catch(() => ({}));
      if (lock && !lock.form.isConnected) return false;
      if (result.code === 'DEVICE_EDIT_LOCK_LOST' && lock) {
        loseDeviceEdit(lock);
        return false;
      }
      if (response.status === 409) {
        try { await loadWorkspace(); } catch (error) { console.error(error); }
      }
      if (!lock || lock.form.isConnected) window.showToast(result.error || '设备保存失败。');
      return false;
    }
    try { await loadWorkspace(); } catch (error) { console.error(error); }
    window.showToast('设备修改已保存。');
    return true;
  }

  async function localScreenshotData(file) {
    try {
      const bitmap = await createImageBitmap(file);
      const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(bitmap.width * scale));
      canvas.height = Math.max(1, Math.round(bitmap.height * scale));
      canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      bitmap.close();
      return canvas.toDataURL('image/jpeg', 0.82);
    } catch {
      return await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = reject;
        reader.readAsDataURL(file);
      });
    }
  }

  function clipboardScreenshotSource(event) {
    const item = [...(event.clipboardData?.items || [])].find(entry => entry.kind === 'file' && entry.type.startsWith('image/'));
    const source = item?.getAsFile();
    if (!source || !['image/jpeg', 'image/png', 'image/webp'].includes(source.type)) return null;
    return source;
  }

  async function resizeClipboardScreenshot(source) {
    const dataUrl = await localScreenshotData(source);
    const blob = await (await fetch(dataUrl)).blob();
    const type = blob.type || source.type;
    const extension = type === 'image/jpeg' ? 'jpg' : type.split('/')[1];
    return new File([blob], `pasted-screenshot-${Date.now()}.${extension}`, { type, lastModified: Date.now() });
  }

  function designerOptions(selected = []) {
    const chosen = Array.isArray(selected) ? selected : (selected ? [selected] : []);
    return assignablePeople().map(person =>
      `<option data-i18n-preserve value="${safe(person.id)}" ${chosen.includes(person.id) ? 'selected' : ''}>${safe(person.employeeId || person.name)}</option>`
    ).join('');
  }

  function unitDesignerText(unit = {}) {
    const selected = Array.isArray(unit.designers) && unit.designers.length ? unit.designers : (Array.isArray(unit.designerIds) && unit.designerIds.length ? unit.designerIds : (unit.designer ? [unit.designer] : []));
    return selected.map(id => assignablePeople().find(person => person.id === id))
      .filter(Boolean)
      .map(person => `${person.employeeId || person.name}`.trim())
      .join('; ');
  }

  function unitRowMarkup(unit = {}, assignmentMode = 'unit') {
    const deviceMode = assignmentMode === 'device';
    return `<tr class="unit-row" data-unit-row>
      <td class="unit-order-cell"><button type="button" class="unit-reorder-handle" data-unit-reorder aria-label="${window.t('Drag to reorder unit')}" title="${window.t('Drag to reorder unit')}"></button></td>
      <td class="unit-grid-cell" data-grid-cell data-grid-col="unitNumber" data-col-index="0">
        <input type="hidden" name="unitId" value="${safe(unit.id || '')}" />
        <input type="hidden" name="unitSubmitted" value="${unit.submitted === true ? 'true' : 'false'}" />
        <div class="sheet-cell"><input class="grid-cell-input" name="unitNumber" data-grid-col="unitNumber" required maxlength="64" value="${safe(unit.unitNumber || '')}" placeholder="Unit number" aria-label="Unit number" /><button type="button" class="fill-handle" data-fill-handle aria-label="Drag to fill selected range" title="Drag to fill selected range"></button></div>
      </td>
      <td class="unit-grid-cell" data-grid-cell data-grid-col="sheets" data-col-index="1"><div class="sheet-cell"><input class="grid-cell-input" name="unitSheets" data-grid-col="sheets" type="text" inputmode="numeric" pattern="[0-9]+" value="${Number(unit.sheets) || ''}" aria-label="Unit drawing sheets" /><button type="button" class="fill-handle" data-fill-handle aria-label="Drag to fill selected range" title="Drag to fill selected range"></button></div></td>
      <td class="unit-grid-cell unit-designer-column ${deviceMode ? 'hidden' : ''}" data-grid-cell data-grid-col="designers" data-col-index="2"><div class="sheet-cell designer-picker"><input class="grid-cell-input" name="unitDesignersText" data-grid-col="designers" list="unitDesignerOptions" value="${safe(unitDesignerText(unit))}" placeholder="Select one or more designers" aria-label="Responsible designers" autocomplete="off" /><button type="button" class="designer-picker-trigger has-action-icon" data-designer-picker-trigger data-grid-col="designers" aria-label="Choose responsible designers" aria-expanded="false" title="Choose responsible designers"><svg class="action-icon" data-svg-icon="users" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="9" cy="8" r="3"/><path d="M3.5 19.5c.4-3 2.4-4.7 5.5-4.7s5.1 1.7 5.5 4.7M16 5.5a3 3 0 0 1 0 5.8M17 14.5c2.1.6 3.2 2.2 3.5 5"/></svg></button><button type="button" class="fill-handle" data-fill-handle aria-label="Drag to fill selected range" title="Drag to fill selected range"></button></div></td>
      <td class="unit-grid-action"><button type="button" class="btn btn-secondary btn-small" data-remove-unit>Remove</button></td>
    </tr>`;
  }

  function unitEditorMarkup(units, assignmentMode = 'unit') {
    const deviceMode = assignmentMode === 'device';
    const designerChoices = assignablePeople().map(person =>
      `<option value="${safe(`${person.employeeId || person.name}`.trim())}"></option>`
    ).join('');
    return `<div class="field full"><div class="unit-editor-heading"><label>Device units</label><div class="unit-editor-actions"><button type="button" class="btn btn-secondary btn-small" id="undoUnitChange" disabled title="Undo the previous unit change (Ctrl+Z)">↶ ${window.t('Undo')}</button><button type="button" class="btn btn-secondary btn-small" id="addUnitRow">＋ Add unit</button></div></div><div id="unitDesignerSummary" class="unit-designer-summary" aria-live="polite"></div>
      <div class="unit-grid-wrap"><table class="unit-grid" id="unitEditorTable"><colgroup><col class="unit-order-column" /><col class="unit-number-column" /><col class="unit-sheets-column" /><col class="unit-designer-column ${deviceMode ? 'hidden' : ''}" /><col class="unit-action-column" /></colgroup><thead><tr><th class="unit-order-heading"></th><th>Unit number</th><th>Sheets</th><th class="unit-designer-column ${deviceMode ? 'hidden' : ''}">Responsible designers</th><th></th></tr></thead><tbody id="unitRows">${units.map(unit => unitRowMarkup(unit, assignmentMode)).join('')}</tbody></table></div>
      <datalist id="unitDesignerOptions">${designerChoices}</datalist>
      <span class="person-email">${window.t('Select one or more designers per unit; their sheets are shared equally. Drag fill copies the complete designer selection.')}</span>
    </div>`;
  }

  function bindUnitEditor(assignmentMode = 'unit') {
    const rows = document.getElementById('unitRows');
    const modalRoot = document.getElementById('modalRoot');
    let selection = null;
    let selectDrag = null;
    let fillDrag = null;
    let reorderDrag = null;
    let activeDesignerInput = null;
    let activeDesignerTrigger = null;
    const undoStack = [];
    let typingSnapshot = null;
    let typingTimer = null;
    const rowItems = () => [...rows.querySelectorAll('[data-unit-row]')];
    const captureUnitState = () => ({
        rows: rowItems().map(row => ({
          id: row.querySelector('[name="unitId"]')?.value || '',
          submitted: row.querySelector('[name="unitSubmitted"]')?.value === 'true',
          unitNumber: row.querySelector('[name="unitNumber"]')?.value || '',
          sheets: row.querySelector('[name="unitSheets"]')?.value ?? '',
          designersText: row.querySelector('[name="unitDesignersText"]')?.value || ''
        })),
        assignmentMode: document.getElementById('assignmentMode')?.value || assignmentMode,
        deviceDesigners: [...(document.getElementById('deviceDesigners')?.selectedOptions || [])].map(option => option.value)
      });
    const stateKey = snapshot => JSON.stringify(snapshot);
    const refreshUndoButton = () => {
      const button = document.getElementById('undoUnitChange');
      if (button) button.disabled = undoStack.length === 0;
    };
    const saveUndoSnapshot = snapshot => {
      if (!snapshot || stateKey(snapshot) === stateKey(captureUnitState())) return;
      undoStack.push(snapshot);
      if (undoStack.length > 50) undoStack.shift();
      refreshUndoButton();
    };
    const undoUnitChange = () => {
      if (typingTimer) { clearTimeout(typingTimer); typingTimer = null; saveUndoSnapshot(typingSnapshot); typingSnapshot = null; }
      const snapshot = undoStack.pop();
      if (!snapshot) return;
      rows.innerHTML = snapshot.rows.map(unit => unitRowMarkup({ id: unit.id, submitted: unit.submitted, unitNumber: '', sheets: 0 }, snapshot.assignmentMode)).join('');
      rowItems().forEach((row, index) => {
        const unit = snapshot.rows[index];
        row.querySelector('[name="unitNumber"]').value = unit.unitNumber;
        row.querySelector('[name="unitSheets"]').value = unit.sheets;
        const designersInput = row.querySelector('[name="unitDesignersText"]');
        if (designersInput) designersInput.value = unit.designersText;
      });
      const mode = document.getElementById('assignmentMode');
      if (mode) mode.value = snapshot.assignmentMode;
      const deviceDesigners = document.getElementById('deviceDesigners');
      if (deviceDesigners) [...deviceDesigners.options].forEach(option => { option.selected = snapshot.deviceDesigners.includes(option.value); });
      selection = null;
      paintSelection();
      document.getElementById('deviceAssigneeField')?.classList.toggle('hidden', snapshot.assignmentMode !== 'device');
      document.querySelectorAll('#unitEditorTable .unit-designer-column').forEach(field => field.classList.toggle('hidden', snapshot.assignmentMode === 'device'));
      updateTotal();
      refreshUndoButton();
    };
    const undoable = action => {
      const before = captureUnitState();
      action();
      saveUndoSnapshot(before);
    };
    const finishTypingUndo = () => {
      if (typingTimer) clearTimeout(typingTimer);
      typingTimer = null;
      saveUndoSnapshot(typingSnapshot);
      typingSnapshot = null;
    };
    modalRoot.onkeydown = event => {
      const target = event.target;
      const isUnitEditorTarget = target.closest?.('#unitEditorTable,#deviceDesigners,#assignmentMode,#addUnitRow,#undoUnitChange,[data-unit-designer-picker-panel]');
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'z' && isUnitEditorTarget && document.getElementById('undoUnitChange')) {
        event.preventDefault();
        undoUnitChange();
      }
    };
    const pickerPanel = document.createElement('div');
    pickerPanel.className = 'designer-picker-panel hidden';
    pickerPanel.setAttribute('role', 'dialog');
    pickerPanel.setAttribute('aria-label', window.t('Choose responsible designers'));
    pickerPanel.setAttribute('data-unit-designer-picker-panel', '');
    modalRoot.appendChild(pickerPanel);
    const closeDesignerPicker = () => {
      pickerPanel.classList.add('hidden');
      activeDesignerTrigger?.setAttribute('aria-expanded', 'false');
      activeDesignerInput = null;
      activeDesignerTrigger = null;
    };
    const openDesignerPicker = trigger => {
      const row = trigger.closest('[data-unit-row]');
      const input = row?.querySelector('[name="unitDesignersText"]');
      if (!input) return;
      if (activeDesignerInput === input && !pickerPanel.classList.contains('hidden')) { closeDesignerPicker(); return; }
      closeDesignerPicker();
      activeDesignerInput = input;
      activeDesignerTrigger = trigger;
      trigger.setAttribute('aria-expanded', 'true');
      const selected = new Set(designerIdsFromCell(input.value, false) || []);
      const people = assignablePeople();
      const peopleMarkup = people.length ? people.map(person => `<label class="designer-picker-option"><input type="checkbox" data-designer-option value="${safe(person.id)}" ${selected.has(person.id) ? 'checked' : ''} /><span>${safe(person.employeeId || person.name)}</span></label>`).join('') : `<p class="designer-picker-empty">${window.t('No team members yet.')}</p>`;
      pickerPanel.innerHTML = `<div class="designer-picker-head"><strong>${window.t('Choose responsible designers')}</strong><button type="button" class="designer-picker-done" data-designer-picker-done>${window.t('Done')}</button></div><div class="designer-picker-options">${peopleMarkup}</div><p class="designer-picker-hint">${window.t('Selected designers share this unit’s sheets equally.')}</p>`;
      const rect = trigger.getBoundingClientRect();
      const width = Math.min(340, Math.max(220, window.innerWidth - 24));
      const left = Math.max(12, Math.min(rect.left, window.innerWidth - width - 12));
      const below = window.innerHeight - rect.bottom - 12;
      const above = rect.top - 12;
      const panelHeight = Math.min(280, Math.max(150, Math.max(below, above) - 8));
      const top = below >= panelHeight || below >= above ? rect.bottom + 4 : Math.max(12, rect.top - panelHeight - 4);
      pickerPanel.style.width = `${width}px`;
      pickerPanel.style.maxHeight = `${panelHeight}px`;
      pickerPanel.style.left = `${left}px`;
      pickerPanel.style.top = `${top}px`;
      pickerPanel.classList.remove('hidden');
    };
    pickerPanel.addEventListener('change', event => {
      if (!event.target.matches('[data-designer-option]') || !activeDesignerInput) return;
      const ids = [...pickerPanel.querySelectorAll('[data-designer-option]:checked')].map(input => input.value);
      undoable(() => {
        activeDesignerInput.value = ids.map(id => assignablePeople().find(person => person.id === id)).filter(Boolean).map(person => `${person.employeeId || person.name}`.trim()).join('; ');
        activeDesignerInput.dispatchEvent(new Event('input', { bubbles: true }));
      });
    });
    pickerPanel.addEventListener('click', event => {
      if (event.target.closest('[data-designer-picker-done]')) closeDesignerPicker();
    });
    modalRoot.addEventListener('click', event => {
      if (!pickerPanel.isConnected || pickerPanel.classList.contains('hidden')) return;
      if (event.target.closest('[data-designer-picker-trigger],[data-unit-designer-picker-panel]')) return;
      closeDesignerPicker();
    });
    const cellAt = (row, col) => rowItems()[row]?.querySelector(`[data-grid-cell][data-col-index="${col}"]`) || null;
    const coordFor = cell => ({ row: rowItems().indexOf(cell.closest('[data-unit-row]')), col: Number(cell.dataset.colIndex) });
    const bounds = (a, b) => ({ top: Math.min(a.row, b.row), bottom: Math.max(a.row, b.row), left: Math.min(a.col, b.col), right: Math.max(a.col, b.col) });
    const clearRangeClasses = () => rows.querySelectorAll('[data-grid-cell]').forEach(cell => cell.classList.remove('range-selected', 'range-active', 'range-corner', 'fill-preview'));
    const paintSelection = (preview = null) => {
      clearRangeClasses();
      if (!selection) return;
      const rect = bounds(selection.anchor, preview || selection.focus);
      for (let row = rect.top; row <= rect.bottom; row++) {
        for (let col = rect.left; col <= rect.right; col++) cellAt(row, col)?.classList.add(preview ? 'fill-preview' : 'range-selected');
      }
      cellAt(selection.focus.row, selection.focus.col)?.classList.add('range-active');
      cellAt(rect.bottom, rect.right)?.classList.add('range-corner');
    };
    const updateTotal = () => {
      const total = [...rows.querySelectorAll('input[name="unitSheets"]')].reduce((sum, input) => sum + (Number(input.value) || 0), 0);
      document.getElementById('unitTotal').textContent = `${window.t('Total sheets')}: ${total}`;
      const summary = document.getElementById('unitDesignerSummary');
      if (!summary) return;
      const totals = new Map();
      const mode = document.getElementById('assignmentMode')?.value || assignmentMode;
      const deviceDesignerIds = [...(document.getElementById('deviceDesigners')?.selectedOptions || [])].map(option => option.value);
      for (const row of rowItems()) {
        const sheets = Number(row.querySelector('[name="unitSheets"]')?.value) || 0;
        const ids = mode === 'device' ? deviceDesignerIds : (designerIdsFromCell(row.querySelector('[name="unitDesignersText"]')?.value || '', false) || []);
        if (!ids.length) continue;
        const share = sheets / ids.length;
        ids.forEach(id => totals.set(id, (totals.get(id) || 0) + share));
      }
      const lines = [...totals].map(([id, sheets]) => {
        const person = assignablePeople().find(item => item.id === id);
        return person ? `${safe(person.name || person.employeeId)} - ${Number(sheets.toFixed(2))} ${window.t('sheets')}` : '';
      }).filter(Boolean);
      summary.textContent = lines.length ? `${window.t('Team sheet summary')}: ${lines.join('，')}` : `${window.t('Team sheet summary')}: ${window.t('No assigned sheets yet.')}`;
    };
    document.getElementById('addUnitRow').addEventListener('click', () => undoable(() => {
      rows.insertAdjacentHTML('beforeend', unitRowMarkup({}, assignmentMode));
      paintSelection();
      updateTotal();
    }));
    document.getElementById('undoUnitChange').addEventListener('click', undoUnitChange);
    const previousSheetValues = new WeakMap();
    rows.addEventListener('input', event => {
      const input = event.target;
      if (input.name === 'unitSheets' && !unitSheetDigits.test(input.value)) {
        input.value = previousSheetValues.get(input) ?? '';
      }
      updateTotal();
    });
    rows.addEventListener('beforeinput', event => {
      if (!event.target.matches('[data-grid-col]')) return;
      if (event.target.name === 'unitSheets') {
        if (event.cancelable && event.data && !unitSheetDigits.test(event.data)) {
          event.preventDefault();
          return;
        }
        if (unitSheetDigits.test(event.target.value)) previousSheetValues.set(event.target, event.target.value);
      }
      if (!typingSnapshot) typingSnapshot = captureUnitState();
    });
    rows.addEventListener('input', event => {
      if (!event.target.matches('[data-grid-col]') || !typingSnapshot) return;
      if (typingTimer) clearTimeout(typingTimer);
      typingTimer = setTimeout(finishTypingUndo, 700);
    });
    document.getElementById('deviceDesigners')?.addEventListener('focus', event => { event.currentTarget.dataset.undoBaseline = stateKey(captureUnitState()); });
    document.getElementById('deviceDesigners')?.addEventListener('change', event => {
      const before = event.currentTarget.dataset.undoBaseline;
      if (before) saveUndoSnapshot(JSON.parse(before));
      event.currentTarget.dataset.undoBaseline = stateKey(captureUnitState());
      updateTotal();
    });
    document.getElementById('assignmentMode')?.addEventListener('focus', event => { event.currentTarget.dataset.undoBaseline = stateKey(captureUnitState()); });
    document.getElementById('assignmentMode')?.addEventListener('change', event => {
      const before = event.currentTarget.dataset.undoBaseline;
      if (before) saveUndoSnapshot(JSON.parse(before));
      event.currentTarget.dataset.undoBaseline = stateKey(captureUnitState());
      updateTotal();
    });
    updateTotal();
    rows.addEventListener('keydown', event => {
      const handle = event.target.closest('[data-unit-reorder]');
      if (!handle || !['ArrowUp', 'ArrowDown'].includes(event.key)) return;
      const row = handle.closest('[data-unit-row]');
      const sibling = event.key === 'ArrowUp' ? row?.previousElementSibling : row?.nextElementSibling;
      if (!row || !sibling?.matches('[data-unit-row]')) return;
      event.preventDefault();
      selection = null;
      paintSelection();
      undoable(() => rows.insertBefore(row, event.key === 'ArrowUp' ? sibling : sibling.nextSibling));
      handle.focus({ preventScroll: true });
    });
    rows.addEventListener('click', event => {
      const designerTrigger = event.target.closest('[data-designer-picker-trigger]');
      if (designerTrigger) { openDesignerPicker(designerTrigger); return; }
      if (!event.target.closest('[data-remove-unit]')) return;
      const row = event.target.closest('[data-unit-row]');
      if (!row) return;
      undoable(() => row.remove());
      if (selection) {
        const count = rowItems().length;
        if (count) {
          selection.anchor.row = Math.min(selection.anchor.row, count - 1);
          selection.focus.row = Math.min(selection.focus.row, count - 1);
        } else {
          selection = null;
        }
        paintSelection();
      }
      updateTotal();
    });
    rows.addEventListener('paste', event => {
      const input = event.target.closest('[data-grid-col]');
      const text = event.clipboardData?.getData('text/plain') || '';
      if (!input) return;
      if (!/[\t\n\r]/.test(text)) {
        if (input.name === 'unitSheets' && !unitSheetDigits.test(text)) event.preventDefault();
        return;
      }
      event.preventDefault();
      const sourceRow = input.closest('[data-unit-row]');
      const startRow = [...rows.querySelectorAll('[data-unit-row]')].indexOf(sourceRow);
      const startColumn = Number(input.closest('[data-grid-cell]').dataset.colIndex);
      const matrix = text.replace(/\r/g, '').split('\n');
      if (matrix.at(-1) === '') matrix.pop();
      const values = matrix.map(line => line.split('\t'));
      const sheetColumn = 1 - startColumn;
      if (sheetColumn >= 0 && values.some(line => !unitSheetDigits.test((line[sheetColumn] ?? '').trim()))) {
        window.showToast('Enter a whole number of sheets for each unit.');
        return;
      }
      const before = captureUnitState();
      while (rows.querySelectorAll('[data-unit-row]').length < startRow + values.length) {
        rows.insertAdjacentHTML('beforeend', unitRowMarkup({}, assignmentMode));
      }
      const rowElements = [...rows.querySelectorAll('[data-unit-row]')];
      values.forEach((line, rowOffset) => line.forEach((value, columnOffset) => {
        const target = rowElements[startRow + rowOffset]?.querySelector(`[data-grid-col="${['unitNumber','sheets','designers'][startColumn + columnOffset] || ''}"]`);
        if (target && startColumn + columnOffset < 3) target.value = value.trim();
      }));
      saveUndoSnapshot(before);
      updateTotal();
    });
    rows.addEventListener('pointerdown', event => {
      const reorderHandle = event.target.closest('[data-unit-reorder]');
      if (reorderHandle && event.button === 0) {
        event.preventDefault();
        closeDesignerPicker();
        selection = null;
        paintSelection();
        const row = reorderHandle.closest('[data-unit-row]');
        if (!row) return;
        reorderDrag = { pointerId: event.pointerId, row, handle: reorderHandle, before: captureUnitState() };
        row.classList.add('unit-row-reordering');
        rows.classList.add('unit-grid-reordering');
        document.addEventListener('pointermove', onReorderMove);
        document.addEventListener('pointerup', onReorderUp, { once: true });
        document.addEventListener('pointercancel', onReorderUp, { once: true });
        return;
      }
      const handle = event.target.closest('[data-fill-handle]');
      if (handle) {
        if (!selection) return;
        event.preventDefault();
        const source = bounds(selection.anchor, selection.focus);
        const sourceValues = [];
        for (let row = source.top; row <= source.bottom; row++) {
          const line = [];
          for (let col = source.left; col <= source.right; col++) line.push(cellAt(row, col)?.querySelector('[data-grid-col]')?.value ?? '');
          sourceValues.push(line);
        }
        fillDrag = { pointerId: event.pointerId, source, sourceValues, target: { row: source.bottom, col: source.right }, handle };
        document.addEventListener('pointermove', onFillMove);
        document.addEventListener('pointerup', onFillUp, { once: true });
        document.addEventListener('pointercancel', onFillUp, { once: true });
        return;
      }
      if (event.target.closest('[data-unit-designer-picker-panel]')) return;
      const cell = event.target.closest('[data-grid-cell]');
      if (!cell || event.button !== 0) return;
      const point = coordFor(cell);
      selection = { anchor: point, focus: point };
      paintSelection();
      // Leave text selection and focus to the browser when a drag starts in a control.
      if (event.target.closest('input, textarea, select, button')) return;
      selectDrag = { pointerId: event.pointerId };
      document.addEventListener('pointermove', onSelectMove);
      document.addEventListener('pointerup', onSelectUp);
      document.addEventListener('pointercancel', onSelectUp);
    });
    function onReorderMove(event) {
      if (!reorderDrag || event.pointerId !== reorderDrag.pointerId) return;
      const target = document.elementFromPoint(event.clientX, event.clientY)?.closest('[data-unit-row]');
      if (!target || !rows.contains(target) || target === reorderDrag.row) return;
      const rect = target.getBoundingClientRect();
      rows.insertBefore(reorderDrag.row, event.clientY < rect.top + rect.height / 2 ? target : target.nextSibling);
    }
    function onReorderUp(event) {
      document.removeEventListener('pointermove', onReorderMove);
      document.removeEventListener('pointerup', onReorderUp);
      document.removeEventListener('pointercancel', onReorderUp);
      if (!reorderDrag || event.pointerId !== reorderDrag.pointerId) return;
      const finished = reorderDrag;
      reorderDrag = null;
      finished.row.classList.remove('unit-row-reordering');
      rows.classList.remove('unit-grid-reordering');
      saveUndoSnapshot(finished.before);
      finished.handle.focus({ preventScroll: true });
    }
    function onSelectMove(event) {
      if (!selectDrag || event.pointerId !== selectDrag.pointerId) return;
      const cell = document.elementFromPoint(event.clientX, event.clientY)?.closest('[data-grid-cell]');
      if (!cell || !rows.contains(cell)) return;
      const point = coordFor(cell);
      if (point.row === selection.focus.row && point.col === selection.focus.col) return;
      event.preventDefault();
      selection.focus = point;
      paintSelection();
    }
    function onSelectUp(event) {
      if (!selectDrag || event.pointerId !== selectDrag.pointerId) return;
      document.removeEventListener('pointermove', onSelectMove);
      document.removeEventListener('pointerup', onSelectUp);
      document.removeEventListener('pointercancel', onSelectUp);
      selectDrag = null;
    }
    function onFillMove(event) {
      if (!fillDrag || event.pointerId !== fillDrag.pointerId) return;
      const cell = document.elementFromPoint(event.clientX, event.clientY)?.closest('[data-grid-cell]');
      if (!cell || !rows.contains(cell)) return;
      const point = coordFor(cell);
      fillDrag.target = { row: Math.max(fillDrag.source.bottom, point.row), col: Math.max(fillDrag.source.right, point.col) };
      paintSelection(fillDrag.target);
    }
    function onFillUp(event) {
      document.removeEventListener('pointermove', onFillMove);
      document.removeEventListener('pointercancel', onFillUp);
      if (!fillDrag || event.pointerId !== fillDrag.pointerId) return;
      const fill = fillDrag;
      fillDrag = null;
      const before = captureUnitState();
      const target = fill.target;
      const unitSeries = fill.source.left === 0 && fill.source.right === 0
        ? fill.sourceValues.map(line => String(line[0] ?? '').match(/^(.*?)(\d+)$/))
        : [];
      const isUnitSeries = unitSeries.length > 0 && unitSeries.every(match => match && match[1] === unitSeries[0][1] && match[2].length === unitSeries[0][2].length);
      const unitStep = unitSeries.length > 1 ? Number(unitSeries.at(-1)[2]) - Number(unitSeries.at(-2)[2]) : 1;
      for (let row = fill.source.top; row <= target.row; row++) {
        for (let col = fill.source.left; col <= target.col; col++) {
          if (row <= fill.source.bottom && col <= fill.source.right) continue;
          const input = cellAt(row, col)?.querySelector('[data-grid-col]');
          if (!input) continue;
          if (col === 0 && isUnitSeries && row > fill.source.bottom) {
            const nextNumber = Number(unitSeries.at(-1)[2]) + unitStep * (row - fill.source.bottom);
            input.value = `${unitSeries[0][1]}${String(nextNumber).padStart(unitSeries[0][2].length, '0')}`;
          } else {
            input.value = fill.sourceValues[(row - fill.source.top) % fill.sourceValues.length][(col - fill.source.left) % fill.sourceValues[0].length];
          }
          input.dispatchEvent(new Event('input', { bubbles: true }));
        }
      }
      selection = { anchor: { row: fill.source.top, col: fill.source.left }, focus: target };
      saveUndoSnapshot(before);
      paintSelection();
      updateTotal();
    }
  }

  function designerIdsFromCell(value, notify = true) {
    const tokens = String(value || '').split(/[;,\n]+/).map(token => token.trim()).filter(Boolean);
    const selected = [];
    for (const token of tokens) {
      const normalized = token.toLowerCase();
      const matches = assignablePeople().filter(person => {
        const display = `${person.employeeId || person.name}`.trim().toLowerCase();
        return normalized === display || normalized === String(person.employeeId || '').toLowerCase() || normalized === String(person.employeeId || person.name || '').toLowerCase();
      });
      if (matches.length !== 1) {
        if (notify) window.showToast(matches.length ? 'Designer name is ambiguous. Include the employee ID.' : 'Designer not found. Choose a suggestion or use the employee ID.');
        return null;
      }
      if (!selected.includes(matches[0].id)) selected.push(matches[0].id);
    }
    return selected;
  }

  function readUnitRow(row) {
    const read = name => row.querySelector(`[name="${name}"]`)?.value || '';
    return { id: read('unitId'), unitNumber: read('unitNumber'), sheets: read('unitSheets'), designers: read('unitDesignersText') };
  }

  function collectUnits(assignmentMode, existing, initialRows) {
    const rowElements = [...document.querySelectorAll('#unitRows [data-unit-row]')];
    if (!rowElements.length && !existing) {
      window.showToast('Add at least one complete unit.');
      return null;
    }
    const usedNumbers = new Set();
    const units = [];
    for (const row of rowElements) {
      const values = readUnitRow(row);
      const unitNumber = values.unitNumber.trim();
      const sheetsValue = values.sheets.trim();
      const sheetCount = Number(sheetsValue);
      const id = values.id;
      const submitted = String(row.querySelector('[name="unitSubmitted"]')?.value) === 'true';
      const existingUnit = (existing?.units || []).find(unit => unit.id === id);
      const initial = initialRows.get(id);
      if (existingUnit && initial && JSON.stringify(initial) === JSON.stringify(values)) {
        units.push(existingUnit);
        usedNumbers.add(unitNumber.toLowerCase());
        continue;
      }
      const existingDesigners = existingUnit ? window.unitDesignerIds({ assignmentMode, designers: [] }, existingUnit) : [];
      const designers = assignmentMode === 'device' || initial?.designers === values.designers
        ? existingDesigners
        : designerIdsFromCell(values.designers);
      if (designers === null) return null;
      const key = unitNumber.toLowerCase();
      if (!unitNumber) {
        window.showToast('Enter a unit number for every row.');
        return null;
      }
      if (usedNumbers.has(key)) {
        window.showToast('Unit numbers must be unique within a device.');
        return null;
      }
      if (!unitSheetDigits.test(sheetsValue) || !Number.isInteger(sheetCount)) {
        window.showToast('Enter a whole number of sheets for each unit.');
        return null;
      }
      usedNumbers.add(key);
      units.push({
        ...existingUnit,
        id: id || `u${Date.now()}-${Math.random().toString(36).slice(2, 10)}`,
        unitNumber,
        sheets: sheetCount,
        designers,
        designer: designers.length === 1 ? designers[0] : '',
        submitted,
      });
    }
    return units;
  }

  function sheetTotal(units) {
    return units.reduce((total, unit) => total + Number(unit.sheets || 0), 0);
  }

  function updateUnitIncrease(unit) {
    if (Number.isInteger(unit?.sheetIncrease) && unit.sheetIncrease >= 0) return unit.sheetIncrease;
    if (unit?.changeType === 'added') return Number(unit.sheets) || 0;
    if (unit?.changeType === 'updated' && Number.isInteger(unit.previousSheets)) return Math.max(0, (Number(unit.sheets) || 0) - unit.previousSheets);
    return Number(unit?.sheets) || 0;
  }

  function renderDevices() {
    const db = state();
    const access = window.getWorkspaceAccess?.() || {}, isManager = access.role === 'admin';
    const filter = document.getElementById('deviceProjectFilter');
    const submissionFilter = document.getElementById('deviceSubmissionFilter');
    const teamFilter = document.getElementById('deviceDepartmentFilter');
    const teamFilterLabel = document.getElementById('deviceDepartmentFilterLabel');
    const selected = filter.value || 'all';
    const selectedSubmission = submissionFilter.value || 'all';
    const departments = window.getDeviceDepartments();
    if (teamFilterLabel) teamFilterLabel.classList.toggle('hidden', !isManager);
    if (isManager && teamFilter) {
      const previousTeam = teamFilter.value || 'all';
      teamFilter.innerHTML = `<option value="all">全部团队</option>${departments.map(department => `<option value="${safe(department)}" data-i18n-preserve>${safe(department)}</option>`).join('')}`;
      teamFilter.value = previousTeam === 'all' || departments.includes(previousTeam) ? previousTeam : 'all';
    }
    const selectedTeam = isManager ? (teamFilter?.value || 'all') : currentDepartment();
    filter.innerHTML = '<option value="all">All projects</option>' + db.projects.map(project =>
      `<option data-i18n-preserve value="${safe(project.id)}">${safe(project.code || project.name || '—')}</option>`
    ).join('');
    filter.value = db.projects.some(project => project.id === selected) || selected === 'all' ? selected : 'all';
    let devices = [...db.devices];
    if (window.isAdministrativeDepartment(selectedTeam)) devices = [];
    else if (selectedTeam !== 'all') devices = devices.filter(device => {
      const assignedDepartment = String(device.createdByDepartment || device.ownerDepartment || '').trim();
      const creator = String(device.createdByAccountId || '').toLowerCase();
      return (!assignedDepartment && creator && creator === String(access.accountId || '').toLowerCase())
        || (Boolean(selectedTeam) && window.deviceOwningDepartment(device) === selectedTeam);
    });
    if (filter.value !== 'all') devices = devices.filter(device => device.project === filter.value);
    if (selectedSubmission === 'submitted') devices = devices.filter(device => Boolean(device.returnedAt));
    if (selectedSubmission === 'unsubmitted') devices = devices.filter(device => !device.returnedAt);
    const query = (document.getElementById('search').value || '').trim().toLowerCase();
    if (query) devices = devices.filter(device =>
      `${device.deviceNumber} ${device.deviceName} ${projectName(device.project)} ${window.projectById(device.project)?.code || ''} ${(device.units || []).map(unit => `${unit.unitNumber} ${window.unitDesignerIds(device, unit).join(' ')}`).join(' ')}`.toLowerCase().includes(query)
    );
    document.getElementById('deviceRows').innerHTML = window.paginateList('devices', devices, device => {
      const units = Array.isArray(device.units) ? device.units : [];
      const sheets = window.deviceSheetTotal ? window.deviceSheetTotal(device) : (units.length ? sheetTotal(units) : Number(device.sheets) || 0);
      return `<tr>
        <td data-i18n-preserve>${safe(projectNumber(device.project))}</td>
        <td class="device-identity-cell"><span class="project-name">${safe(device.deviceNumber)}</span><span class="device-name-secondary" data-i18n-preserve>${safe(device.deviceName)}</span></td>
        <td>${device.screenshotKey ? `<button type="button" class="screenshot-thumb" data-view-screenshot="${safe(device.id)}" aria-label="View screenshot for ${safe(device.deviceNumber)}"><img src="${safe(screenshotSource(device.screenshotKey))}" alt="Screenshot of ${safe(device.deviceName)}" /></button>` : '<span class="person-email">—</span>'}</td>
        <td data-i18n-preserve>${safe(device.quantity)}</td>
        <td><span class="unit-table-total">${sheets} 张</span><span class="unit-table-count">${units.length} 个单元</span></td>
        <td><div class="unit-update-action"><button type="button" class="text-button" data-view-unit-updates="${safe(device.id)}">查看</button></div></td>
        <td class="device-received-cell"><span class="device-received-date">${safe(receivedDateLabel(device.receivedAt))}</span><span class="device-received-time">${safe(receivedTimeLabel(device.receivedAt))}</span></td>
        <td>${safe(deviceDurationLabel(device))}</td>
        <td><div class="row-actions"><button type="button" class="icon-only" data-edit-device="${safe(device.id)}" aria-label="编辑设备" title="编辑设备"></button><span class="device-edit-status" data-device-edit-status data-i18n-preserve hidden></span>${access.canDeleteRecords ? `<button type="button" class="icon-only" data-delete-device="${safe(device.id)}" aria-label="删除设备" title="删除设备"></button>` : ''}</div></td>
      </tr>`;
    }, `<tr><td colspan="9" class="empty">${db.projects.length ? 'No devices match this project or search.' : 'Add a project before adding devices.'}</td></tr>`);
    if (window.isWorkspaceShared()) {
      connectDeviceEdits();
      syncDeviceEditButtons();
    }
    document.getElementById('deviceCount').textContent = `共 ${devices.length} 台设备`;
  }

  function projectOptions(selected) {
    return state().projects.map(project => `<option data-i18n-preserve value="${safe(project.id)}" ${project.id === selected ? 'selected' : ''}>${safe(project.code || project.name || '—')}</option>`).join('');
  }

  function updateUnitRowMarkup(device, kind) {
    if (kind === 'added') {
      return `<tr data-unit-update-row="added"><td class="unit-grid-cell" data-grid-cell data-col-index="0"><div class="sheet-cell"><input class="grid-cell-input" data-update-grid-col="unitNumber" name="newUnitNumber" required maxlength="64" placeholder="Unit number" aria-label="New unit number" /><button type="button" class="fill-handle" data-update-fill-handle aria-label="Drag to fill unit numbers below" title="Drag to fill unit numbers below"></button></div></td><td class="unit-grid-cell" data-grid-cell data-col-index="1"><div class="sheet-cell"><input class="grid-cell-input" data-update-grid-col="sheets" name="newUnitSheets" type="number" min="0" step="1" required value="0" aria-label="New unit sheet count" /><button type="button" class="fill-handle" data-update-fill-handle aria-label="Drag to fill sheet counts below" title="Drag to fill sheet counts below"></button></div></td><td class="unit-grid-cell" data-grid-cell data-col-index="2"><div class="sheet-cell designer-picker"><input class="grid-cell-input" data-update-grid-col="designer" name="newUnitDesignersText" list="updateDesignerOptions" autocomplete="off" aria-label="New unit responsible designers" placeholder="Select one or more designers" /><button type="button" class="designer-picker-trigger has-action-icon" data-update-designer-picker-trigger aria-label="Choose responsible designers" aria-expanded="false" title="Choose responsible designers"><svg class="action-icon" data-svg-icon="users" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="9" cy="8" r="3"/><path d="M3.5 19.5c.4-3 2.4-4.7 5.5-4.7s5.1 1.7 5.5 4.7M16 5.5a3 3 0 0 1 0 5.8M17 14.5c2.1.6 3.2 2.2 3.5 5"/></svg></button><button type="button" class="fill-handle" data-update-fill-handle aria-label="Drag to fill responsible designers below" title="Drag to fill responsible designers below"></button></div></td><td class="unit-grid-action"><button type="button" class="btn btn-secondary btn-small" data-remove-unit-update-row>Remove</button></td></tr>`;
    }
    const selected = device.units.find(unit => unit.id === kind);
    const currentDesigners = selected ? window.unitDesignerIds(device, selected) : [];
    const designerText = currentDesigners.map(id => assignablePeople().find(person => person.id === id)).filter(Boolean).map(person => person.employeeId || person.name).join('; ');
    return `<tr data-unit-update-row="updated"><td><select class="grid-cell-input" name="updatedUnitId" required aria-label="Existing unit to update"><option value="">Select existing unit</option>${device.units.map(unit => `<option value="${safe(unit.id)}" ${unit.id === kind ? 'selected' : ''}>${safe(unit.unitNumber)} · ${Number(unit.sheets) || 0} sheets</option>`).join('')}</select></td><td class="unit-grid-cell" data-grid-cell data-col-index="1"><div class="sheet-cell"><input class="grid-cell-input" data-update-grid-col="sheets" name="updatedUnitSheets" type="number" min="0" step="1" required value="${Number(selected?.sheets) || 0}" aria-label="Updated unit sheet count" /><button type="button" class="fill-handle" data-update-fill-handle aria-label="Drag to fill sheet counts below" title="Drag to fill sheet counts below"></button></div></td><td class="unit-grid-cell" data-grid-cell data-col-index="2"><div class="sheet-cell designer-picker"><input class="grid-cell-input" data-update-grid-col="designer" name="updatedUnitDesignersText" list="updateDesignerOptions" autocomplete="off" value="${safe(designerText)}" aria-label="Updated unit responsible designers" placeholder="Select one or more designers" /><button type="button" class="designer-picker-trigger has-action-icon" data-update-designer-picker-trigger aria-label="Choose responsible designers" aria-expanded="false" title="Choose responsible designers"><svg class="action-icon" data-svg-icon="users" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="9" cy="8" r="3"/><path d="M3.5 19.5c.4-3 2.4-4.7 5.5-4.7s5.1 1.7 5.5 4.7M16 5.5a3 3 0 0 1 0 5.8M17 14.5c2.1.6 3.2 2.2 3.5 5"/></svg></button><button type="button" class="fill-handle" data-update-fill-handle aria-label="Drag to fill responsible designers below" title="Drag to fill responsible designers below"></button></div></td><td class="unit-grid-action"><button type="button" class="btn btn-secondary btn-small" data-remove-unit-update-row>Remove</button></td></tr>`;
  }

  function bindUpdateGridFill(table, appendRow) {
    if (!table) return;
    let fill = null;
    const rows = () => [...table.querySelectorAll('[data-unit-update-row]')];
    const clearMarkers = () => table.querySelectorAll('[data-grid-cell]').forEach(cell => cell.classList.remove('range-corner', 'fill-preview'));
    table.addEventListener('focusin', event => {
      const cell = event.target.closest('[data-grid-cell]');
      if (!cell) return;
      clearMarkers();
      cell.classList.add('range-corner');
    });
    const onMove = event => {
      if (!fill || event.pointerId !== fill.pointerId) return;
      let targetRow = document.elementFromPoint(event.clientX, event.clientY)?.closest('[data-unit-update-row]');
      if (!targetRow || !table.contains(targetRow)) {
        const currentRows = rows();
        const last = currentRows.at(-1);
        if (last && event.clientY > last.getBoundingClientRect().bottom && table.getBoundingClientRect().bottom >= last.getBoundingClientRect().bottom - 8) {
          appendRow();
          targetRow = rows().at(-1);
        }
      }
      if (!targetRow || !table.contains(targetRow)) return;
      fill.target = rows().indexOf(targetRow);
      table.querySelectorAll('[data-grid-cell]').forEach(cell => cell.classList.remove('fill-preview'));
      const sourceIndex = rows().indexOf(fill.row);
      for (let i = Math.min(sourceIndex, fill.target); i <= Math.max(sourceIndex, fill.target); i++) {
        if (i === sourceIndex) continue;
        rows()[i]?.querySelector(`[data-grid-cell][data-col-index="${fill.column}"]`)?.classList.add('fill-preview');
      }
    };
    const onUp = event => {
      document.removeEventListener('pointermove', onMove);
      document.removeEventListener('pointerup', onUp);
      document.removeEventListener('pointercancel', onUp);
      if (!fill || event.pointerId !== fill.pointerId) return;
      const current = fill;
      fill = null;
      const currentRows = rows();
      const sourceIndex = currentRows.indexOf(current.row);
      const first = Math.min(sourceIndex, current.target);
      const last = Math.max(sourceIndex, current.target);
      const unitMatch = current.column === '0' && current.row.dataset.unitUpdateRow === 'added'
        ? String(current.value).match(/^(.*?)(\d+)$/)
        : null;
      for (let i = first; i <= last; i++) {
        if (i === sourceIndex) continue;
        const target = currentRows[i]?.querySelector(`[data-grid-cell][data-col-index="${current.column}"] [data-update-grid-col]`);
        if (!target) continue;
        target.value = unitMatch
          ? `${unitMatch[1]}${String(Number(unitMatch[2]) + (i - sourceIndex)).padStart(unitMatch[2].length, '0')}`
          : current.value;
        target.dispatchEvent(new Event('input', { bubbles: true }));
        target.dispatchEvent(new Event('change', { bubbles: true }));
      }
      clearMarkers();
      currentRows[last]?.querySelector(`[data-grid-cell][data-col-index="${current.column}"]`)?.classList.add('range-corner');
      table.querySelectorAll('.fill-preview').forEach(cell => cell.classList.remove('fill-preview'));
    };
    table.addEventListener('pointerdown', event => {
      const handle = event.target.closest('[data-update-fill-handle]');
      if (!handle) return;
      const cell = handle.closest('[data-grid-cell]');
      const input = cell?.querySelector('[data-update-grid-col]');
      const row = handle.closest('[data-unit-update-row]');
      if (!cell || !input || !row) return;
      event.preventDefault();
      fill = { pointerId: event.pointerId, row, column: cell.dataset.colIndex, value: input.value, target: rows().indexOf(row) };
      document.addEventListener('pointermove', onMove);
      document.addEventListener('pointerup', onUp);
      document.addEventListener('pointercancel', onUp);
    });
  }

  function recordUnitUpdate(device) {
    const existingUnits = Array.isArray(device.units) ? device.units : [];
    if (!assignablePeople().length) {
      window.showToast('Add a team member before assigning an update.');
      return;
    }
    const body = `<div class="form-grid unit-update-form">
      <p class="person-email field full">只记录本批数据中包含的单元。新增单元会加入设备；更新已有单元会替换其张数和负责设计人员。单击单元格显示蓝色填充柄，再向下拖动即可填充多行。保存后，已完成的设备会重新打开。</p>
      <div class="field"><label>Data update received time</label><input name="updateReceivedAt" type="datetime-local" required value="${localInput(new Date().toISOString())}" /></div>
      <datalist id="updateDesignerOptions">${assignablePeople().map(person => `<option value="${safe(person.employeeId || person.name)}"></option>`).join('')}</datalist>
      <section class="field full unit-update-section"><div class="unit-update-section-head"><div><strong>New units</strong><span class="person-email">新增此前不存在的单元。</span></div><button type="button" class="btn btn-secondary btn-small" id="addNewUnitUpdateRow">＋ 添加新单元</button></div><div class="unit-grid-wrap"><table class="unit-grid unit-update-grid"><colgroup><col style="width:28%" /><col style="width:19%" /><col /><col style="width:112px" /></colgroup><thead><tr><th>单元编号</th><th>张数</th><th>负责设计人员</th><th></th></tr></thead><tbody id="newUnitUpdateRows"></tbody></table></div></section>
      <section class="field full unit-update-section"><div class="unit-update-section-head"><div><strong>更新已有单元</strong><span class="person-email">为每个变更的单元填写更新后的张数和负责设计人员。</span></div><button type="button" class="btn btn-secondary btn-small" id="addExistingUnitUpdateRow" ${existingUnits.length ? '' : 'disabled'}>＋ 更新已有单元</button></div>${existingUnits.length ? `<div class="unit-grid-wrap"><table class="unit-grid unit-update-grid"><colgroup><col style="width:28%" /><col style="width:19%" /><col /><col style="width:112px" /></colgroup><thead><tr><th>已有单元</th><th>更新后张数</th><th>负责设计人员</th><th></th></tr></thead><tbody id="existingUnitUpdateRows"></tbody></table></div>` : `<p class="person-email">目前没有可更新的已有单元。请先在设备编辑中添加单元。</p>`}</section>
    </div>`;
    window.openWorkspaceModal(`${window.t('Record unit update')} · ${safe(device.deviceNumber)}`, body, window.t('Save update'), async () => {
      const receivedAt = toIso(document.querySelector('#modalForm [name="updateReceivedAt"]')?.value || '');
      if (!receivedAt) { window.showToast('Enter when the update data arrived.'); return false; }
      const newRows = [...document.querySelectorAll('#newUnitUpdateRows [data-unit-update-row]')];
      const updatedRows = [...document.querySelectorAll('#existingUnitUpdateRows [data-unit-update-row]')];
      if (!newRows.length && !updatedRows.length) {
        window.showToast('Add at least one new or updated unit.');
        return false;
      }
      const currentNumbers = new Set(existingUnits.map(unit => String(unit.unitNumber).trim().toLowerCase()));
      const changedIds = new Set();
      const changes = [];
      for (const row of newRows) {
        const unitNumber = String(row.querySelector('[name="newUnitNumber"]')?.value || '').trim();
        const sheetsValue = String(row.querySelector('[name="newUnitSheets"]')?.value || '').trim();
        const sheets = Number(sheetsValue);
        const designers = designerIdsFromCell(row.querySelector('[name="newUnitDesignersText"]')?.value || '');
        const normalized = unitNumber.toLowerCase();
        if (designers === null) return false;
        if (!unitNumber || !sheetsValue || !Number.isInteger(sheets) || sheets < 0 || !designers.length) {
          window.showToast('Each new unit needs a number, sheet count, and responsible person.'); return false;
        }
        if (currentNumbers.has(normalized)) {
          window.showToast(`${window.t('Unit')} ${unitNumber} ${window.t('already exists. Use “Updated existing units” for it.')}`); return false;
        }
        currentNumbers.add(normalized);
        const unit = { id: `u${Date.now()}-${Math.random().toString(36).slice(2, 8)}`, unitNumber, sheets, designer: designers.length === 1 ? designers[0] : '', designers, submitted: false };
        changes.push({ changeType: 'added', ...unit });
      }
      for (const row of updatedRows) {
        const unitId = String(row.querySelector('[name="updatedUnitId"]')?.value || '');
        const sheetsValue = String(row.querySelector('[name="updatedUnitSheets"]')?.value || '').trim();
        const sheets = Number(sheetsValue);
        const designers = designerIdsFromCell(row.querySelector('[name="updatedUnitDesignersText"]')?.value || '');
        const unit = existingUnits.find(item => item.id === unitId);
        if (designers === null) return false;
        if (!unit || !sheetsValue || !Number.isInteger(sheets) || sheets < 0 || !designers.length) {
          window.showToast('Each updated unit needs a selected unit, sheet count, and responsible person.'); return false;
        }
        if (changedIds.has(unitId)) {
          window.showToast('Choose each existing unit only once in this update.'); return false;
        }
        changedIds.add(unitId);
        changes.push({ changeType: 'updated', id: unit.id, unitNumber: unit.unitNumber, previousSheets: Number(unit.sheets) || 0, sheets, designer: designers.length === 1 ? designers[0] : '', designers });
      }

      const nextUnits = existingUnits.map(unit => ({ ...unit }));
      for (const change of changes) {
        const index = nextUnits.findIndex(unit => unit.id === change.id);
        if (change.changeType === 'added') nextUnits.push({ ...change, changeType: undefined });
        else nextUnits[index] = { ...nextUnits[index], sheets: change.sheets, designer: change.designer, designers: change.designers, submitted: false };
      }
      const latest = state();
      const target = latest.devices.find(item => item.id === device.id);
      if (!target) { window.showToast('This device was removed. Reload and try again.'); return false; }
      if (nextUnits.length > 500) { window.showToast('A device can contain up to 500 units.'); return false; }
      if ((target.updates || []).length >= 1000) { window.showToast('This device has reached the 1,000 update record limit.'); return false; }
      const batch = {
        id: `up${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        receivedAt,
        returnedAt: null,
        sheets: changes.reduce((sum, change) => sum + (change.changeType === 'added' ? change.sheets : Math.max(0, change.sheets - change.previousSheets)), 0),
        units: changes.map(({ changeType, id, unitNumber, previousSheets, sheets, designer, designers }) => ({ changeType, id, unitNumber, ...(changeType === 'updated' ? { previousSheets } : {}), sheets, sheetIncrease: changeType === 'added' ? sheets : Math.max(0, sheets - previousSheets), designer, designerIds: designers })),
      };
      if (window.isWorkspaceShared()) return saveDeviceEdit(device, { ...device, units: nextUnits }, batch);
      const previous = { ...target };
      target.units = nextUnits;
      target.sheets = sheetTotal(nextUnits);
      target.receivedAt = receivedAt;
      target.returnedAt = null;
      target.updates = [...(target.updates || []), batch];
      const saved = await window.persistWorkspace();
      if (!saved) Object.assign(target, previous);
      return saved;
    }, { fullscreenToggle: true });

    const modalRoot = document.getElementById('modalRoot');
    const pickerPanel = document.createElement('div');
    pickerPanel.className = 'designer-picker-panel hidden';
    pickerPanel.setAttribute('role', 'dialog');
    pickerPanel.setAttribute('aria-label', window.t('Choose responsible designers'));
    pickerPanel.setAttribute('data-unit-designer-picker-panel', '');
    modalRoot.appendChild(pickerPanel);
    let activeDesignerInput = null;
    let activeDesignerTrigger = null;
    const closeUpdateDesignerPicker = () => {
      pickerPanel.classList.add('hidden');
      activeDesignerTrigger?.setAttribute('aria-expanded', 'false');
      activeDesignerInput = null;
      activeDesignerTrigger = null;
    };
    const openUpdateDesignerPicker = trigger => {
      const row = trigger.closest('[data-unit-update-row]');
      const input = row?.querySelector('[name$="DesignersText"]');
      if (!input) return;
      if (activeDesignerInput === input && !pickerPanel.classList.contains('hidden')) { closeUpdateDesignerPicker(); return; }
      closeUpdateDesignerPicker();
      activeDesignerInput = input;
      activeDesignerTrigger = trigger;
      trigger.setAttribute('aria-expanded', 'true');
      const selected = new Set(designerIdsFromCell(input.value, false) || []);
      const people = assignablePeople();
      const options = people.length ? people.map(person => `<label class="designer-picker-option"><input type="checkbox" data-update-designer-option value="${safe(person.id)}" ${selected.has(person.id) ? 'checked' : ''} /><span>${safe(person.employeeId || person.name)}</span></label>`).join('') : `<p class="designer-picker-empty">${window.t('No team members yet.')}</p>`;
      pickerPanel.innerHTML = `<div class="designer-picker-head"><strong>${window.t('Choose responsible designers')}</strong><button type="button" class="designer-picker-done" data-update-designer-picker-done>${window.t('Done')}</button></div><div class="designer-picker-options">${options}</div><p class="designer-picker-hint">${window.t('Selected designers share this unit’s sheets equally.')}</p>`;
      const rect = trigger.getBoundingClientRect();
      const width = Math.min(340, Math.max(220, window.innerWidth - 24));
      const left = Math.max(12, Math.min(rect.left, window.innerWidth - width - 12));
      const below = window.innerHeight - rect.bottom - 12;
      const above = rect.top - 12;
      const panelHeight = Math.min(280, Math.max(150, Math.max(below, above) - 8));
      const top = below >= panelHeight || below >= above ? rect.bottom + 4 : Math.max(12, rect.top - panelHeight - 4);
      pickerPanel.style.width = `${width}px`;
      pickerPanel.style.maxHeight = `${panelHeight}px`;
      pickerPanel.style.left = `${left}px`;
      pickerPanel.style.top = `${top}px`;
      pickerPanel.classList.remove('hidden');
    };
    pickerPanel.addEventListener('change', event => {
      if (!event.target.matches('[data-update-designer-option]') || !activeDesignerInput) return;
      activeDesignerInput.value = [...pickerPanel.querySelectorAll('[data-update-designer-option]:checked')]
        .map(input => assignablePeople().find(person => person.id === input.value))
        .filter(Boolean).map(person => `${person.employeeId || person.name}`.trim()).join('; ');
      activeDesignerInput.dispatchEvent(new Event('input', { bubbles: true }));
    });
    modalRoot.addEventListener('click', event => {
      const trigger = event.target.closest('[data-update-designer-picker-trigger]');
      if (trigger) { openUpdateDesignerPicker(trigger); return; }
      if (event.target.closest('[data-update-designer-picker-done]')) { closeUpdateDesignerPicker(); return; }
      if (event.target.closest('[data-unit-designer-picker-panel]')) return;
      if (!pickerPanel.classList.contains('hidden')) closeUpdateDesignerPicker();
    });

    const appendRow = (kind, existingId = '') => {
      const table = document.getElementById(kind === 'added' ? 'newUnitUpdateRows' : 'existingUnitUpdateRows');
      const usedUnitIds = new Set([...table.querySelectorAll('[name="updatedUnitId"]')].map(select => select.value).filter(Boolean));
      const defaultUnitId = device.units.find(unit => !usedUnitIds.has(unit.id))?.id || device.units[0]?.id || '';
      table.insertAdjacentHTML('beforeend', updateUnitRowMarkup(device, kind === 'added' ? 'added' : (existingId || defaultUnitId)));
      const row = table.lastElementChild;
      row.querySelector('[data-remove-unit-update-row]').addEventListener('click', () => row.remove());
      if (kind === 'updated') row.querySelector('[name="updatedUnitId"]').addEventListener('change', event => {
        const selected = device.units.find(unit => unit.id === event.target.value);
        const designers = selected ? window.unitDesignerIds(device, selected) : [];
        row.querySelector('[name="updatedUnitDesignersText"]').value = designers.map(id => assignablePeople().find(person => person.id === id)).filter(Boolean).map(person => person.employeeId || person.name).join('; ');
        row.querySelector('[name="updatedUnitSheets"]').value = Number(selected?.sheets) || 0;
      });
    };
    bindUpdateGridFill(document.getElementById('newUnitUpdateRows'), () => appendRow('added'));
    bindUpdateGridFill(document.getElementById('existingUnitUpdateRows'), () => appendRow('updated', ''));
    document.getElementById('addNewUnitUpdateRow').addEventListener('click', () => appendRow('added'));
    if (existingUnits.length) document.getElementById('addExistingUnitUpdateRow').addEventListener('click', () => appendRow('updated'));
  }

  function showUnitUpdateHistory(device) {
    const updates = [...(device.updates || [])].reverse();
    const body = updates.length ? updates.map((update, index) => {
      const rows = (update.units || []).map(unit => {
        const designerIds = Array.isArray(unit.designerIds) ? unit.designerIds : (unit.designer ? [unit.designer] : []);
        const designer = designerIds.map(id => assignablePeople().find(person => person.id === id)).filter(Boolean).map(person => person.name || person.employeeId).join('; ') || 'Unassigned';
        const changeLabel = unit.changeType === 'added' ? '新增单元' : '既有单元更新';
        const increase = Number.isInteger(unit.sheetIncrease) ? unit.sheetIncrease : unit.changeType === 'added' ? Number(unit.sheets) || 0 : Number.isInteger(unit.previousSheets) ? Math.max(0, (Number(unit.sheets) || 0) - unit.previousSheets) : null;
        const repair = unit.changeType === 'updated' && !Number.isInteger(unit.previousSheets) ? `<button type="button" class="text-button" data-backfill-unit-baseline data-device-id="${safe(device.id)}" data-batch-id="${safe(update.id)}" data-unit-id="${safe(unit.id)}">补录更新前张数</button>` : '';
        return `<tr><td>${safe(changeLabel)}</td><td>${safe(unit.unitNumber)}</td><td>${Number(unit.sheets) || 0}</td><td>${increase===null?'待补录':increase}</td><td>${safe(designer)}</td><td>${repair}</td></tr>`;
      }).join('');
      return `<section class="unit-update-history-batch"><header><strong>批次 ${updates.length - index}</strong><span>${safe(dateLabel(update.receivedAt))}</span></header><div class="table-wrap"><table><thead><tr><th>变更类型</th><th>单元</th><th>更新后张数</th><th>本次增加张数</th><th>负责人</th><th>修正</th></tr></thead><tbody>${rows || `<tr><td colspan="6" class="empty">没有明细。</td></tr>`}</tbody></table></div></section>`;
    }).join('') : `<p class="empty">${window.t('No unit updates have been recorded yet.')}</p>`;
    showReadOnlyModal(`${window.t('Unit update history')} · ${safe(device.deviceNumber)}`, `<div class="unit-update-history">${body}</div>`);
    const headerActions = document.querySelector('#modalForm')?.closest('.modal')?.querySelector('.modal-head-actions');
    if (headerActions) {
      const editButton = document.createElement('button');
      editButton.type = 'button';
      editButton.className = 'btn btn-secondary btn-small';
      editButton.dataset.editUnitUpdates = device.id;
      editButton.textContent = 'Edit updates';
      headerActions.prepend(editButton);
    }
    document.getElementById('modalRoot').onclick = async event => {
      const editButton = event.target.closest('[data-edit-unit-updates]');
      if (editButton) {
        const target = state().devices.find(item => item.id === editButton.dataset.editUnitUpdates);
        document.getElementById('modalRoot').innerHTML = '';
        if (target) recordUnitUpdate(target);
        return;
      }
      const button = event.target.closest('[data-backfill-unit-baseline]');
      if (!button) return;
      const unitNumber = button.closest('tr')?.children[1]?.textContent || '';
      const input = prompt(`请输入单元“${unitNumber}”本次更新前的张数：`);
      if (input === null) return;
      const previousSheets = Number(input.trim());
      if (!Number.isInteger(previousSheets) || previousSheets < 0) { window.showToast('请输入大于或等于零的整数张数。'); return; }
      const target = state().devices.find(item => item.id === button.dataset.deviceId);
      const batch = target?.updates?.find(item => item.id === button.dataset.batchId);
      const changedUnit = batch?.units?.find(item => item.id === button.dataset.unitId);
      if (!target || !batch || !changedUnit) { window.showToast('更新记录已变化，请重新打开。'); return; }
      changedUnit.previousSheets = previousSheets;
      changedUnit.sheetIncrease = Math.max(0, (Number(changedUnit.sheets) || 0) - previousSheets);
      batch.sheets = (batch.units || []).reduce((sum, unit) => sum + updateUnitIncrease(unit), 0);
      if (await window.persistWorkspace()) showUnitUpdateHistory(target);
    };
  }

  function deviceForm(existing = null, presetProject = '', editLock = null) {
    const db = state();
    if (editLock && !db.projects.some(project => project.id === existing.project)) {
      window.showToast('设备所属项目已变更，请刷新工作区后重试。');
      return;
    }
    if (!db.projects.length) { window.showToast('Add a project before adding devices.'); return; }
    const isAdmin = window.getWorkspaceAccess?.().role === 'admin';
    const departments = window.getAssignableDepartments();
    const deviceDepartment = existing ? window.deviceOwningDepartment(existing) : currentDepartment();
    if (!isAdmin && window.isAdministrativeDepartment(deviceDepartment)) {
      window.showToast('管理部不承接设备。');
      return;
    }
    const selectedTeam = existing ? deviceDepartment : document.getElementById('deviceDepartmentFilter')?.value;
    const departmentOptions = existing && deviceDepartment && !window.isAdministrativeDepartment(deviceDepartment)
      && !departments.includes(deviceDepartment) ? [deviceDepartment, ...departments] : departments;
    const departmentField = isAdmin
      ? `<select id="deviceOwnerDepartment" name="deviceOwnerDepartment" required><option value="">请选择所属团队</option>${departmentOptions.map(department => `<option value="${safe(department)}" data-i18n-preserve ${selectedTeam === department ? 'selected' : ''}>${safe(department)}</option>`).join('')}</select>`
      : `<input id="deviceOwnerDepartment" value="${safe(deviceDepartment || '未分配')}" readonly />`;
    const legacyUnit = { id: '', unitNumber: existing ? '' : '总图', sheets: Number(existing?.sheets) || 0, designers: existing?.designer ? [existing.designer] : [] };
    const units = !existing || (!existing.units?.length && legacyUnit.sheets) ? [legacyUnit] : (existing.units || []);
    const assignmentMode = existing?.assignmentMode || 'unit';
    const body = `<div class="form-grid">
      <div class="field"><label>Project</label><select name="project" required>${projectOptions(existing?.project || presetProject || db.projects[0].id)}</select></div>
      <div class="field"><label>Device number</label><input name="deviceNumber" maxlength="64" required value="${safe(existing?.deviceNumber || '')}" placeholder="DEV-001" /></div>
      <div class="field full"><label for="deviceOwnerDepartment">所属团队</label>${departmentField}</div>
      <div class="field full"><label>Device name</label><input name="deviceName" required value="${safe(existing?.deviceName || '')}" placeholder="Control cabinet" /></div>
      <div class="field full device-quantity-field"><label>设备数量</label><div class="device-quantity-row"><input name="quantity" type="text" maxlength="128" required value="${safe(existing?.quantity ?? '1')}" placeholder="例如：2套+1套备用" /><strong class="unit-total" id="unitTotal">${window.t('Total sheets')}: ${sheetTotal(units)}</strong></div></div>
      <div class="field full"><label>Assignment method</label><select name="assignmentMode" id="assignmentMode"><option value="unit" ${assignmentMode === 'unit' ? 'selected' : ''}>Assign by unit</option><option value="device" ${assignmentMode === 'device' ? 'selected' : ''}>Assign entire device to a team</option></select><span class="person-email">Hold Ctrl to select multiple designers. Shared sheets are split equally.</span></div>
      <div class="field full ${assignmentMode === 'device' ? '' : 'hidden'}" id="deviceAssigneeField"><label>Device collaborators</label><select name="deviceDesigners" id="deviceDesigners" multiple size="4" aria-label="Device collaborators">${designerOptions(existing?.designers || [])}</select><span class="person-email">The selected team shares all unit sheets on this device equally.</span></div>
      ${unitEditorMarkup(units, assignmentMode)}
      <div class="field full"><label>Device screenshot</label>
        <input id="deviceScreenshotKey" name="screenshotKey" type="hidden" value="${safe(existing?.screenshotKey || '')}" />
        <div class="image-paste-zone" contenteditable="true" data-device-screenshot-paste data-placeholder="${window.t('Click here, then paste a screenshot (Ctrl+V)')}" aria-label="粘贴设备截图"></div>
        <span class="person-email" data-screenshot-paste-name></span>
        <div class="screenshot-preview-wrap">
          <img id="screenshotPreview" src="${safe(screenshotSource(existing?.screenshotKey || ''))}" alt="设备截图预览" class="device-screenshot-preview ${existing?.screenshotKey ? '' : 'hidden'}" />
          <button type="button" class="screenshot-remove-overlay ${existing?.screenshotKey ? '' : 'hidden'}" id="removeDeviceScreenshot" aria-label="Remove screenshot" title="Remove screenshot"></button>
        </div>
        <span class="person-email">${window.t('Optional · paste a screenshot here. Maximum 5 MB after image resizing.')}</span>
      </div>
      <div class="field"><label>Data received time</label><input name="receivedAt" type="datetime-local" value="${localInput(existing ? existing.receivedAt : new Date().toISOString())}" /></div>
      ${existing ? `<div class="field"><label>${window.t('Submission status')}</label><select name="deviceSubmissionStatus" id="deviceSubmissionStatus"><option value="unsubmitted" ${existing.returnedAt?'':'selected'}>${window.t('Not submitted')}</option><option value="submitted" ${existing.returnedAt?'selected':''}>${window.t('Submitted')}</option></select></div>
      <div class="field"><label>Drawings returned time</label><input name="returnedAt" id="deviceReturnedAt" type="datetime-local" value="${localInput(existing.returnedAt)}" ${existing.returnedAt?'':'disabled'} /></div>` : ''}
    </div>`;
    const initialRows = new Map();
    window.openWorkspaceModal(existing ? 'Edit device' : 'Add device', body, existing ? 'Save changes' : 'Add device', async form => {
      if (editLock && !editLock.valid) return false;
      const project = form.get('project');
      const deviceNumber = form.get('deviceNumber').trim();
      if (state().devices.some(device => device.id !== existing?.id && device.project === project && String(device.deviceNumber).trim().toLowerCase() === deviceNumber.toLowerCase())) {
        window.showToast('That device number is already used in this project.'); return false;
      }
      const quantity = form.get('quantity').trim();
      if (!quantity) { window.showToast('Enter the device quantity.'); return false; }
      const selectedDepartment = isAdmin
        ? String(form.get('deviceOwnerDepartment') || '').trim()
        : (existing ? deviceDepartment : currentDepartment());
      const keepsExistingDepartment = Boolean(existing && selectedDepartment && selectedDepartment === deviceDepartment);
      if (isAdmin && !keepsExistingDepartment && !window.getAssignableDepartments().includes(selectedDepartment)) {
        window.showToast('请选择所属团队');
        return false;
      }
      const createdByDepartment = isAdmin && keepsExistingDepartment
        ? existing.createdByDepartment : selectedDepartment;
      const assignmentMode = String(form.get('assignmentMode') || 'unit');
      const deviceDesigners = [...document.getElementById('deviceDesigners').selectedOptions].map(option => option.value);
      const deviceUnits = collectUnits(assignmentMode, existing, initialRows);
      if (!deviceUnits) return false;
      if (deviceUnits.length && assignmentMode === 'device' && !deviceDesigners.length) { window.showToast('Select at least one device collaborator.'); return false; }
      const screenshotFile = pendingScreenshotFile;
      const previousScreenshotKey = existing?.screenshotKey || '';
      let screenshotKey = String(form.get('screenshotKey') || '');
      if (screenshotFile instanceof File && screenshotFile.size > 0) {
        if (screenshotFile.size > 5 * 1024 * 1024) { window.showToast('Screenshot must be smaller than 5 MB.'); return false; }
        if (!['image/jpeg', 'image/png', 'image/webp'].includes(screenshotFile.type)) { window.showToast('Choose a JPG, PNG, or WebP screenshot.'); return false; }
        if (!editLock && !window.isWorkspaceShared()) {
          screenshotKey = await localScreenshotData(screenshotFile);
        } else {
          const upload = new FormData();
          upload.append('file', screenshotFile);
          const response = await fetch('/api/device-image', { method: 'POST', body: upload });
          const result = await response.json();
          if (!response.ok) { window.showToast(result.error || 'Screenshot upload failed.'); return false; }
          screenshotKey = result.key;
        }
      }
      const receivedAt = existing && form.get('receivedAt') === localInput(existing.receivedAt)
        ? existing.receivedAt : toIso(form.get('receivedAt'));
      const submitted = form.get('deviceSubmissionStatus') === 'submitted';
      const returnedAt = submitted
        ? (existing?.returnedAt && form.get('returnedAt') === localInput(existing.returnedAt)
          ? existing.returnedAt : (toIso(form.get('returnedAt')) || new Date().toISOString()))
        : (existing && !existing.returnedAt ? existing.returnedAt : null);
      const data = existing ? { ...existing, createdByDepartment, project, deviceNumber, deviceName: form.get('deviceName').trim(), quantity, assignmentMode, designers: assignmentMode === 'device' ? deviceDesigners : [], units: deviceUnits, sheets: sheetTotal(deviceUnits), screenshotKey, receivedAt, returnedAt } : {
        id: `d${Date.now()}`, createdByAccountId: window.getWorkspaceAccess?.().accountId, project, deviceNumber, deviceName: form.get('deviceName').trim(), quantity, assignmentMode, designers: assignmentMode === 'device' ? deviceDesigners : [],
        createdByDepartment, units: deviceUnits, sheets: sheetTotal(deviceUnits), screenshotKey, receivedAt, returnedAt, updates: []
      };
      if (editLock) {
        const saved = await saveDeviceEdit(existing, data, undefined, editLock);
        if (!saved) {
          if (screenshotFile && screenshotKey !== previousScreenshotKey) removeStoredScreenshot(screenshotKey);
          return false;
        }
        if (previousScreenshotKey && previousScreenshotKey !== screenshotKey) removeStoredScreenshot(previousScreenshotKey);
        return true;
      }
      const latest = state();
      if (existing) latest.devices[latest.devices.findIndex(device => device.id === existing.id)] = data;
      else latest.devices.unshift(data);
      const saved = await window.persistWorkspace();
      if (!saved) {
        if (screenshotKey !== previousScreenshotKey) removeStoredScreenshot(screenshotKey);
        return false;
      }
      if (previousScreenshotKey && previousScreenshotKey !== screenshotKey) removeStoredScreenshot(previousScreenshotKey);
      return true;
    }, { startFullscreen: true, onClose: editLock?.release });
    if (existing) {
      const exportButton = document.createElement('button');
      exportButton.type = 'button';
      exportButton.className = 'btn btn-secondary btn-small';
      exportButton.textContent = '导出设备 Excel';
      exportButton.title = '导出已保存的设备数据';
      exportButton.addEventListener('click', async () => {
        exportButton.disabled = true;
        try {
          await window.deviceExcel.exportDevice(existing);
        } catch (error) {
          window.showToast(error.message || '导出设备 Excel 失败。');
        } finally {
          exportButton.disabled = false;
        }
      });
      document.querySelector('#modalForm')?.closest('.modal')?.querySelector('.modal-head-actions')?.prepend(exportButton);
    }
    bindUnitEditor(assignmentMode);
    document.querySelectorAll('#unitRows [data-unit-row]').forEach(row => {
      const values = readUnitRow(row);
      if (values.id) initialRows.set(values.id, values);
    });
    const assignmentModeSelect = document.getElementById('assignmentMode');
    const deviceAssigneeField = document.getElementById('deviceAssigneeField');
    const syncAssignmentMode = () => {
      const wholeDevice = assignmentModeSelect.value === 'device';
      deviceAssigneeField.classList.toggle('hidden', !wholeDevice);
      document.querySelectorAll('#unitEditorTable .unit-designer-column').forEach(field => field.classList.toggle('hidden', wholeDevice));
    };
    assignmentModeSelect.addEventListener('change', syncAssignmentMode);
    document.getElementById('addUnitRow').addEventListener('click', syncAssignmentMode);
    const screenshotPasteZone = document.querySelector('#modalForm [data-device-screenshot-paste]');
    const submissionStatus = document.getElementById('deviceSubmissionStatus');
    const returnedAtInput = document.getElementById('deviceReturnedAt');
    if (submissionStatus && returnedAtInput) {
      const syncReturnTime = () => {
        const submitted = submissionStatus.value === 'submitted';
        returnedAtInput.disabled = !submitted;
        if (submitted && !returnedAtInput.value) returnedAtInput.value = localInput(new Date().toISOString());
        if (!submitted) returnedAtInput.value = '';
      };
      submissionStatus.addEventListener('change', syncReturnTime);
    }
    let pendingScreenshotFile = null;
    let screenshotPreviewUrl = '';
    const removeScreenshotButton = document.getElementById('removeDeviceScreenshot');
    const showScreenshotPreview = (file, name = '') => {
      const preview = document.getElementById('screenshotPreview');
      if (screenshotPreviewUrl) URL.revokeObjectURL(screenshotPreviewUrl);
      screenshotPreviewUrl = URL.createObjectURL(file);
      preview.src = screenshotPreviewUrl;
      preview.classList.remove('hidden');
      removeScreenshotButton.classList.remove('hidden');
      document.querySelector('#modalForm [data-screenshot-paste-name]').textContent = name;
    };
    removeScreenshotButton.addEventListener('click', () => {
      pendingScreenshotFile = null;
      if (screenshotPreviewUrl) URL.revokeObjectURL(screenshotPreviewUrl);
      screenshotPreviewUrl = '';
      document.getElementById('deviceScreenshotKey').value = '';
      const preview = document.getElementById('screenshotPreview');
      preview.removeAttribute('src');
      preview.classList.add('hidden');
      removeScreenshotButton.classList.add('hidden');
      document.querySelector('#modalForm [data-screenshot-paste-name]').textContent = '';
      screenshotPasteZone.textContent = '';
    });
    screenshotPasteZone.addEventListener('paste', async event => {
      const source = clipboardScreenshotSource(event);
      event.preventDefault();
      if (!source) { window.showToast(window.t('Copy a JPG, PNG, or WebP image first, then paste it here.')); return; }
      const file = await resizeClipboardScreenshot(source);
      screenshotPasteZone.textContent = '';
      pendingScreenshotFile = file;
      showScreenshotPreview(file, `${window.t('Pasted image')}: ${file.name}`);
    });
    return document.getElementById('modalForm');
  }

  function showReadOnlyModal(title, body, { hideCancel = false } = {}) {
    window.openWorkspaceModal(title, body, 'Close', () => true);
    if (hideCancel) document.querySelector('#modalForm #cancelModal')?.remove();
    const button = document.querySelector('#modalForm .modal-actions .btn-primary');
    button.type = 'button';
    button.onclick = () => document.getElementById('modalRoot').innerHTML = '';
  }

  function showScreenshot(device) {
    if (!device?.screenshotKey) return;
    const body = `<img src="${safe(screenshotSource(device.screenshotKey))}" alt="Screenshot of ${safe(device.deviceName)}" class="device-screenshot-large" />`;
    showReadOnlyModal(`${device.deviceNumber} · ${window.t('Screenshot')}`, body, { hideCancel: true });
  }

  document.addEventListener('click', async event => {
    const action = event.target.closest('[data-action]')?.dataset.action;
    if (action === 'new-device') deviceForm();
    const manage = event.target.closest('[data-project-devices]');
    if (manage) {
      document.getElementById('deviceProjectFilter').value = manage.dataset.projectDevices;
      window.goToView('devices');
    }
    const db = state();
    const edit = event.target.closest('[data-edit-device]');
    if (edit) openDeviceEdit(db.devices.find(device => device.id === edit.dataset.editDevice));
    const unitHistory = event.target.closest('[data-view-unit-updates]');
    if (unitHistory) showUnitUpdateHistory(db.devices.find(device => device.id === unitHistory.dataset.viewUnitUpdates));
    const screenshot = event.target.closest('[data-view-screenshot]');
    if (screenshot) showScreenshot(db.devices.find(device => device.id === screenshot.dataset.viewScreenshot));
    const remove = event.target.closest('[data-delete-device]');
    if (remove) {
      const deleted = db.devices.find(device => device.id === remove.dataset.deleteDevice);
      const assignmentCount = (db.assignments || []).filter(item => String(item.device || item.deviceId || '') === String(deleted?.id || '')).length;
      if (assignmentCount) {
        window.showToast(`无法删除设备“${deleted?.deviceNumber || ''}”：仍关联${assignmentCount}条任务分配。请先移除这些关联数据。`);
        return;
      }
      const detail = `${Array.isArray(deleted?.units) ? deleted.units.length : 0}个单元、${Array.isArray(deleted?.updates) ? deleted.updates.length : 0}次更新记录`;
      if (!confirm(`确定删除设备“${deleted?.deviceNumber || ''}”及其${detail}吗？`)) return;
      db.devices = db.devices.filter(device => device.id !== remove.dataset.deleteDevice);
      window.persistWorkspace().then(saved => {
        if (saved && deleted?.screenshotKey && !deleted.screenshotKey.startsWith('data:') && !state().devices.some(device => device.screenshotKey === deleted.screenshotKey)) removeStoredScreenshot(deleted.screenshotKey);
      });
    }
  });
  document.getElementById('deviceProjectFilter').addEventListener('change', () => { window.resetListPage('devices'); renderDevices(); });
  document.getElementById('deviceDepartmentFilter')?.addEventListener('change', () => { window.resetListPage('devices'); renderDevices(); });
  document.getElementById('deviceSubmissionFilter').addEventListener('change', () => { window.resetListPage('devices'); renderDevices(); });
  window.renderDevices = renderDevices;
  window.renderWorkspace();
})();
