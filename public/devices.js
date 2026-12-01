(() => {
  const state = () => window.getWorkspaceState();
  const safe = value => window.safeText(value ?? '');
  const projectName = id => window.projectById(id)?.name || 'Unknown project';
  const projectNumber = id => window.projectById(id)?.code || window.projectById(id)?.name || '—';
  const dateLabel = value => value ? new Date(value).toLocaleString('zh-CN', { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false }) : '—';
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
    return state().people.map(person =>
      `<option data-i18n-preserve value="${safe(person.id)}" ${chosen.includes(person.id) ? 'selected' : ''}>${safe(person.name)} · ${safe(person.employeeId || '')}</option>`
    ).join('');
  }

  function unitDesignerText(unit = {}) {
    const selected = Array.isArray(unit.designers) && unit.designers.length ? unit.designers : (unit.designer ? [unit.designer] : []);
    return selected.map(id => state().people.find(person => person.id === id))
      .filter(Boolean)
      .map(person => `${person.name} · ${person.employeeId || ''}`.trim())
      .join('; ');
  }

  function unitRowMarkup(unit = {}, assignmentMode = 'unit') {
    const deviceMode = assignmentMode === 'device';
    return `<tr class="unit-row" data-unit-row>
      <td class="unit-grid-cell" data-grid-cell data-grid-col="unitNumber" data-col-index="0">
        <input type="hidden" name="unitId" value="${safe(unit.id || '')}" />
        <input type="hidden" name="unitSubmitted" value="${unit.submitted === true ? 'true' : 'false'}" />
        <div class="sheet-cell"><input class="grid-cell-input" name="unitNumber" data-grid-col="unitNumber" required maxlength="64" value="${safe(unit.unitNumber || '')}" placeholder="Unit number" aria-label="Unit number" /><button type="button" class="fill-handle" data-fill-handle aria-label="Drag to fill selected range" title="Drag to fill selected range"></button></div>
      </td>
      <td class="unit-grid-cell" data-grid-cell data-grid-col="sheets" data-col-index="1"><div class="sheet-cell"><input class="grid-cell-input" name="unitSheets" data-grid-col="sheets" type="number" min="0" step="1" required value="${Number(unit.sheets) || 0}" placeholder="0" aria-label="Unit drawing sheets" /><button type="button" class="fill-handle" data-fill-handle aria-label="Drag to fill selected range" title="Drag to fill selected range"></button></div></td>
      <td class="unit-grid-cell unit-designer-column ${deviceMode ? 'hidden' : ''}" data-grid-cell data-grid-col="designers" data-col-index="2"><div class="sheet-cell designer-picker"><input class="grid-cell-input" name="unitDesignersText" data-grid-col="designers" list="unitDesignerOptions" value="${safe(unitDesignerText(unit))}" placeholder="Select one or more designers" aria-label="Responsible designers" autocomplete="off" /><button type="button" class="designer-picker-trigger" data-designer-picker-trigger data-grid-col="designers" aria-label="Choose responsible designers" aria-expanded="false" title="Choose responsible designers">☷</button><button type="button" class="fill-handle" data-fill-handle aria-label="Drag to fill selected range" title="Drag to fill selected range"></button></div></td>
      <td class="unit-grid-action"><button type="button" class="btn btn-secondary btn-small" data-remove-unit>Remove</button></td>
    </tr>`;
  }

  function unitEditorMarkup(units, assignmentMode = 'unit') {
    const deviceMode = assignmentMode === 'device';
    const designerChoices = state().people.map(person =>
      `<option value="${safe(`${person.name} · ${person.employeeId || ''}`.trim())}"></option>`
    ).join('');
    return `<div class="field full"><label>Device units</label>
      <div class="unit-grid-wrap"><table class="unit-grid"><thead><tr><th>Unit number</th><th>Sheets</th><th class="unit-designer-column ${deviceMode ? 'hidden' : ''}">Responsible designers</th><th></th></tr></thead><tbody id="unitRows">${units.map(unit => unitRowMarkup(unit, assignmentMode)).join('')}</tbody></table></div>
      <datalist id="unitDesignerOptions">${designerChoices}</datalist>
      <div class="unit-grid-toolbar"><button type="button" class="btn btn-secondary btn-small" id="addUnitRow">＋ Add unit</button></div>
      <span class="person-email">${window.t('Select one or more designers per unit; their sheets are shared equally. Drag fill copies the complete designer selection.')}</span>
    </div>`;
  }

  function bindUnitEditor(assignmentMode = 'unit') {
    const rows = document.getElementById('unitRows');
    const modalRoot = document.getElementById('modalRoot');
    let selection = null;
    let selectDrag = null;
    let fillDrag = null;
    let activeDesignerInput = null;
    let activeDesignerTrigger = null;
    const rowItems = () => [...rows.querySelectorAll('[data-unit-row]')];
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
      const people = state().people;
      const peopleMarkup = people.length ? people.map(person => `<label class="designer-picker-option"><input type="checkbox" data-designer-option value="${safe(person.id)}" ${selected.has(person.id) ? 'checked' : ''} /><span>${safe(person.name)}${person.employeeId ? ` · ${safe(person.employeeId)}` : ''}</span></label>`).join('') : `<p class="designer-picker-empty">${window.t('No team members yet.')}</p>`;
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
      activeDesignerInput.value = ids.map(id => state().people.find(person => person.id === id)).filter(Boolean).map(person => `${person.name} · ${person.employeeId || ''}`.trim()).join('; ');
      activeDesignerInput.dispatchEvent(new Event('input', { bubbles: true }));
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
    };
    document.getElementById('addUnitRow').addEventListener('click', () => {
      rows.insertAdjacentHTML('beforeend', unitRowMarkup({}, assignmentMode));
      paintSelection();
      updateTotal();
    });
    rows.addEventListener('input', updateTotal);
    rows.addEventListener('click', event => {
      const designerTrigger = event.target.closest('[data-designer-picker-trigger]');
      if (designerTrigger) { openDesignerPicker(designerTrigger); return; }
      if (!event.target.closest('[data-remove-unit]')) return;
      if (rows.querySelectorAll('[data-unit-row]').length === 1) {
        window.showToast('Keep at least one unit on the device.');
        return;
      }
      event.target.closest('[data-unit-row]').remove();
      if (selection) {
        const count = rowItems().length;
        selection.anchor.row = Math.min(selection.anchor.row, count - 1);
        selection.focus.row = Math.min(selection.focus.row, count - 1);
        paintSelection();
      }
      updateTotal();
    });
    rows.addEventListener('paste', event => {
      const input = event.target.closest('[data-grid-col]');
      const text = event.clipboardData?.getData('text/plain') || '';
      if (!input || !/[\t\n\r]/.test(text)) return;
      event.preventDefault();
      const sourceRow = input.closest('[data-unit-row]');
      const startRow = [...rows.querySelectorAll('[data-unit-row]')].indexOf(sourceRow);
      const startColumn = Number(input.closest('[data-grid-cell]').dataset.colIndex);
      const matrix = text.replace(/\r/g, '').split('\n');
      if (matrix.at(-1) === '') matrix.pop();
      const values = matrix.map(line => line.split('\t'));
      while (rows.querySelectorAll('[data-unit-row]').length < startRow + values.length) {
        rows.insertAdjacentHTML('beforeend', unitRowMarkup({}, assignmentMode));
      }
      const rowElements = [...rows.querySelectorAll('[data-unit-row]')];
      values.forEach((line, rowOffset) => line.forEach((value, columnOffset) => {
        const target = rowElements[startRow + rowOffset]?.querySelector(`[data-grid-col="${['unitNumber','sheets','designers'][startColumn + columnOffset] || ''}"]`);
        if (target && startColumn + columnOffset < 3) target.value = value.trim();
      }));
      updateTotal();
    });
    rows.addEventListener('pointerdown', event => {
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
      if (!cell || !event.target.closest('[data-grid-col]') || event.button !== 0) return;
      const point = coordFor(cell);
      selection = { anchor: point, focus: point };
      selectDrag = { pointerId: event.pointerId, start: point, moved: false };
      paintSelection();
      document.addEventListener('pointermove', onSelectMove);
      document.addEventListener('pointerup', onSelectUp, { once: true });
      document.addEventListener('pointercancel', onSelectUp, { once: true });
    });
    function onSelectMove(event) {
      if (!selectDrag || event.pointerId !== selectDrag.pointerId) return;
      const cell = document.elementFromPoint(event.clientX, event.clientY)?.closest('[data-grid-cell]');
      if (!cell || !rows.contains(cell)) return;
      const point = coordFor(cell);
      if (point.row === selection.focus.row && point.col === selection.focus.col) return;
      event.preventDefault();
      selectDrag.moved = true;
      selection.focus = point;
      paintSelection();
    }
    function onSelectUp(event) {
      document.removeEventListener('pointermove', onSelectMove);
      document.removeEventListener('pointercancel', onSelectUp);
      if (!selectDrag || event.pointerId !== selectDrag.pointerId) return;
      const moved = selectDrag.moved;
      selectDrag = null;
      if (moved) {
        const active = cellAt(selection.focus.row, selection.focus.col)?.querySelector('[data-grid-col]');
        active?.focus({ preventScroll: true });
        active?.select();
      }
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
      paintSelection();
      updateTotal();
    }
  }

  function designerIdsFromCell(value, notify = true) {
    const tokens = String(value || '').split(/[;,\n]+/).map(token => token.trim()).filter(Boolean);
    const selected = [];
    for (const token of tokens) {
      const normalized = token.toLowerCase();
      const matches = state().people.filter(person => {
        const display = `${person.name} · ${person.employeeId || ''}`.trim().toLowerCase();
        return normalized === display || normalized === String(person.employeeId || '').toLowerCase() || normalized === String(person.name || '').toLowerCase();
      });
      if (matches.length !== 1) {
        if (notify) window.showToast(matches.length ? 'Designer name is ambiguous. Include the employee ID.' : 'Designer not found. Choose a suggestion or use the employee ID.');
        return null;
      }
      if (!selected.includes(matches[0].id)) selected.push(matches[0].id);
    }
    return selected;
  }

  function collectUnits(form, assignmentMode = 'unit', existingUnits = []) {
    const rowElements = [...document.querySelectorAll('#unitRows [data-unit-row]')];
    if (!rowElements.length) {
      window.showToast('Add at least one complete unit.');
      return null;
    }
    const usedNumbers = new Set();
    const units = [];
    for (const row of rowElements) {
      const unitNumber = String(row.querySelector('[name="unitNumber"]')?.value || '').trim();
      const sheetsValue = String(row.querySelector('[name="unitSheets"]')?.value || '').trim();
      const sheetCount = Number(sheetsValue);
      const id = String(row.querySelector('[name="unitId"]')?.value || '').trim();
      const submitted = String(row.querySelector('[name="unitSubmitted"]')?.value) === 'true';
      const existingUnit = existingUnits.find(unit => unit.id === id);
      const existingDesigners = Array.isArray(existingUnit?.designers) && existingUnit.designers.length
        ? existingUnit.designers
        : (existingUnit?.designer ? [existingUnit.designer] : []);
      const designers = assignmentMode === 'device'
        ? existingDesigners
        : designerIdsFromCell(row.querySelector('[name="unitDesignersText"]')?.value || '');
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
      if (!sheetsValue || !Number.isInteger(sheetCount) || sheetCount < 0) {
        window.showToast('Enter a whole number of sheets for each unit.');
        return null;
      }
      usedNumbers.add(key);
      units.push({
        id: id || `u${Date.now()}-${units.length}`,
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

  function renderDevices() {
    const db = state();
    const access = window.getWorkspaceAccess?.() || {};
    const isManager = ['admin', 'head'].includes(String(access.role || '').toLowerCase());
    const currentAccount = String(access.accountId || '').trim().toLowerCase();
    const selfPerson = db.people.find(person => String(person.accountId || '').trim().toLowerCase() === currentAccount)
      || db.people.find(person => [person.employeeId, person.name, person.id].some(value => String(value || '').trim().toLowerCase() === currentAccount));
    const teamDepartment = String(selfPerson?.department || '').trim();
    const teamPersonIds = new Set(db.people.filter(person => String(person.accountRole || '').toLowerCase() !== 'admin'
      && teamDepartment && String(person.department || '').trim() === teamDepartment).map(person => person.id));
    const filter = document.getElementById('deviceProjectFilter');
    const selected = filter.value || 'all';
    filter.innerHTML = '<option value="all">All projects</option>' + db.projects.map(project =>
      `<option data-i18n-preserve value="${safe(project.id)}">${safe(project.code || project.name || '—')}</option>`
    ).join('');
    filter.value = db.projects.some(project => project.id === selected) || selected === 'all' ? selected : 'all';
    let devices = [...db.devices];
    if (!isManager) devices = devices.filter(device => (Array.isArray(device.units) ? device.units : [])
      .some(unit => window.unitDesignerIds(device, unit).some(personId => teamPersonIds.has(personId))));
    if (filter.value !== 'all') devices = devices.filter(device => device.project === filter.value);
    const query = (document.getElementById('search').value || '').trim().toLowerCase();
    if (query) devices = devices.filter(device =>
      `${device.deviceNumber} ${device.deviceName} ${projectName(device.project)} ${window.projectById(device.project)?.code || ''} ${(device.units || []).map(unit => `${unit.unitNumber} ${window.unitDesignerIds(device, unit).join(' ')}`).join(' ')}`.toLowerCase().includes(query)
    );
    document.getElementById('deviceRows').innerHTML = devices.length ? devices.map(device => {
      const units = Array.isArray(device.units) ? device.units : [];
      const sheets = window.deviceSheetTotal ? window.deviceSheetTotal(device) : (units.length ? sheetTotal(units) : Number(device.sheets) || 0);
      return `<tr>
        <td><span class="project-name">${safe(device.deviceNumber)}</span></td>
        <td data-i18n-preserve>${safe(device.deviceName)}</td>
        <td>${device.screenshotKey ? `<button type="button" class="screenshot-thumb" data-view-screenshot="${safe(device.id)}" aria-label="View screenshot for ${safe(device.deviceNumber)}"><img src="${safe(screenshotSource(device.screenshotKey))}" alt="Screenshot of ${safe(device.deviceName)}" /></button>` : '<span class="person-email">No screenshot</span>'}</td>
        <td data-i18n-preserve>${safe(projectNumber(device.project))}</td>
        <td data-i18n-preserve>${safe(device.quantity)}</td>
        <td><span class="unit-table-count">${units.length} ${units.length === 1 ? 'unit' : 'units'}</span><span class="unit-table-total">Total: ${sheets} sheets</span></td>
        <td><div class="unit-update-action"><button class="btn btn-primary btn-small" data-record-unit-update="${safe(device.id)}">Update units</button><button class="text-button unit-update-history-link" data-view-unit-updates="${safe(device.id)}"><span>History</span> (${(device.updates || []).length})</button></div></td>
        <td>${safe(dateLabel(device.receivedAt))}</td><td>${safe(dateLabel(device.returnedAt))}</td>
        <td><div class="row-actions"><button data-edit-device="${safe(device.id)}">Edit</button><button data-delete-device="${safe(device.id)}">Delete</button></div></td>
      </tr>`;
    }).join('') : `<tr><td colspan="10" class="empty">${db.projects.length ? 'No devices match this project or search.' : 'Add a project before adding devices.'}</td></tr>`;
    document.getElementById('deviceCount').textContent = `${devices.length} devices`;
  }

  function projectOptions(selected) {
    return state().projects.map(project => `<option data-i18n-preserve value="${safe(project.id)}" ${project.id === selected ? 'selected' : ''}>${safe(project.code || project.name || '—')}</option>`).join('');
  }

  function updateUnitRowMarkup(device, kind) {
    const people = state().people;
    const designerOptions = `<option value="">Select responsible person</option>${people.map(person => `<option value="${safe(person.id)}">${safe(person.name)}${person.employeeId ? ` · ${safe(person.employeeId)}` : ''}</option>`).join('')}`;
    if (kind === 'added') {
      return `<tr data-unit-update-row="added"><td class="unit-grid-cell" data-grid-cell data-col-index="0"><div class="sheet-cell"><input class="grid-cell-input" data-update-grid-col="unitNumber" name="newUnitNumber" required maxlength="64" placeholder="Unit number" aria-label="New unit number" /><button type="button" class="fill-handle" data-update-fill-handle aria-label="Drag to fill unit numbers below" title="Drag to fill unit numbers below"></button></div></td><td class="unit-grid-cell" data-grid-cell data-col-index="1"><div class="sheet-cell"><input class="grid-cell-input" data-update-grid-col="sheets" name="newUnitSheets" type="number" min="0" step="1" required value="0" aria-label="New unit sheet count" /><button type="button" class="fill-handle" data-update-fill-handle aria-label="Drag to fill sheet counts below" title="Drag to fill sheet counts below"></button></div></td><td class="unit-grid-cell" data-grid-cell data-col-index="2"><div class="sheet-cell"><select class="grid-cell-input" data-update-grid-col="designer" name="newUnitDesigner" required aria-label="New unit responsible person">${designerOptions}</select><button type="button" class="fill-handle" data-update-fill-handle aria-label="Drag to fill responsible person below" title="Drag to fill responsible person below"></button></div></td><td><button type="button" class="btn btn-secondary btn-small" data-remove-unit-update-row>Remove</button></td></tr>`;
    }
    const selected = device.units.find(unit => unit.id === kind);
    const currentDesigner = selected?.designers?.[0] || selected?.designer || (device.assignmentMode === 'device' ? device.designers?.[0] : '') || '';
    return `<tr data-unit-update-row="updated"><td><select class="grid-cell-input" name="updatedUnitId" required aria-label="Existing unit to update"><option value="">Select existing unit</option>${device.units.map(unit => `<option value="${safe(unit.id)}" ${unit.id === kind ? 'selected' : ''}>${safe(unit.unitNumber)} · ${Number(unit.sheets) || 0} sheets</option>`).join('')}</select></td><td class="unit-grid-cell" data-grid-cell data-col-index="1"><div class="sheet-cell"><input class="grid-cell-input" data-update-grid-col="sheets" name="updatedUnitSheets" type="number" min="0" step="1" required value="${Number(selected?.sheets) || 0}" aria-label="Updated unit sheet count" /><button type="button" class="fill-handle" data-update-fill-handle aria-label="Drag to fill sheet counts below" title="Drag to fill sheet counts below"></button></div></td><td class="unit-grid-cell" data-grid-cell data-col-index="2"><div class="sheet-cell"><select class="grid-cell-input" data-update-grid-col="designer" name="updatedUnitDesigner" required aria-label="Updated responsible person">${designerOptions.replace(`value="${safe(currentDesigner)}"`, `value="${safe(currentDesigner)}" selected`)}</select><button type="button" class="fill-handle" data-update-fill-handle aria-label="Drag to fill responsible person below" title="Drag to fill responsible person below"></button></div></td><td><button type="button" class="btn btn-secondary btn-small" data-remove-unit-update-row>Remove</button></td></tr>`;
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
    if (!state().people.length) {
      window.showToast('Add a team member before assigning an update.');
      return;
    }
    const body = `<div class="form-grid unit-update-form">
      <p class="person-email field full">Record only the units included in this data batch. New units are added; updated units replace their current sheet count and responsible person. Click a cell to show its blue fill handle, then drag it down to fill rows. Saving reopens a completed device.</p>
      <div class="field"><label>Data update received time</label><input name="updateReceivedAt" type="datetime-local" required value="${localInput(new Date().toISOString())}" /></div>
      <section class="field full unit-update-section"><div class="unit-update-section-head"><div><strong>New units</strong><span class="person-email">Add units that did not exist before.</span></div><button type="button" class="btn btn-secondary btn-small" id="addNewUnitUpdateRow">＋ Add new unit</button></div><div class="unit-grid-wrap"><table class="unit-grid unit-update-grid"><thead><tr><th>Unit number</th><th>Sheets</th><th>Responsible person</th><th></th></tr></thead><tbody id="newUnitUpdateRows"></tbody></table></div></section>
      <section class="field full unit-update-section"><div class="unit-update-section-head"><div><strong>Updated existing units</strong><span class="person-email">Enter the new sheet count and responsible person for each changed unit.</span></div><button type="button" class="btn btn-secondary btn-small" id="addExistingUnitUpdateRow" ${existingUnits.length ? '' : 'disabled'}>＋ Update existing unit</button></div>${existingUnits.length ? `<div class="unit-grid-wrap"><table class="unit-grid unit-update-grid"><thead><tr><th>Existing unit</th><th>Updated sheets</th><th>Responsible person</th><th></th></tr></thead><tbody id="existingUnitUpdateRows"></tbody></table></div>` : `<p class="person-email">There are no existing units to update yet. Add them in the device editor first.</p>`}</section>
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
        const designer = String(row.querySelector('[name="newUnitDesigner"]')?.value || '');
        const normalized = unitNumber.toLowerCase();
        if (!unitNumber || !sheetsValue || !Number.isInteger(sheets) || sheets < 0 || !designer) {
          window.showToast('Each new unit needs a number, sheet count, and responsible person.'); return false;
        }
        if (currentNumbers.has(normalized)) {
          window.showToast(`${window.t('Unit')} ${unitNumber} ${window.t('already exists. Use “Updated existing units” for it.')}`); return false;
        }
        currentNumbers.add(normalized);
        const unit = { id: `u${Date.now()}-${Math.random().toString(36).slice(2, 8)}`, unitNumber, sheets, designer, designers: [designer], submitted: false };
        changes.push({ changeType: 'added', ...unit });
      }
      for (const row of updatedRows) {
        const unitId = String(row.querySelector('[name="updatedUnitId"]')?.value || '');
        const sheetsValue = String(row.querySelector('[name="updatedUnitSheets"]')?.value || '').trim();
        const sheets = Number(sheetsValue);
        const designer = String(row.querySelector('[name="updatedUnitDesigner"]')?.value || '');
        const unit = existingUnits.find(item => item.id === unitId);
        if (!unit || !sheetsValue || !Number.isInteger(sheets) || sheets < 0 || !designer) {
          window.showToast('Each updated unit needs a selected unit, sheet count, and responsible person.'); return false;
        }
        if (changedIds.has(unitId)) {
          window.showToast('Choose each existing unit only once in this update.'); return false;
        }
        changedIds.add(unitId);
        changes.push({ changeType: 'updated', id: unit.id, unitNumber: unit.unitNumber, sheets, designer });
      }

      const nextUnits = existingUnits.map(unit => ({ ...unit }));
      for (const change of changes) {
        const index = nextUnits.findIndex(unit => unit.id === change.id);
        if (change.changeType === 'added') nextUnits.push({ ...change, changeType: undefined });
        else nextUnits[index] = { ...nextUnits[index], sheets: change.sheets, designer: change.designer, designers: [change.designer], submitted: false };
      }
      const latest = state();
      const target = latest.devices.find(item => item.id === device.id);
      if (!target) { window.showToast('This device was removed. Reload and try again.'); return false; }
      if (nextUnits.length > 500) { window.showToast('A device can contain up to 500 units.'); return false; }
      if ((target.updates || []).length >= 1000) { window.showToast('This device has reached the 1,000 update record limit.'); return false; }
      const previous = { ...target, units: target.units, updates: target.updates };
      target.units = nextUnits;
      target.sheets = sheetTotal(nextUnits);
      target.receivedAt = receivedAt;
      target.returnedAt = null;
      target.updates = [...(target.updates || []), {
        id: `up${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        receivedAt,
        returnedAt: null,
        sheets: changes.reduce((sum, change) => sum + change.sheets, 0),
        units: changes.map(({ changeType, id, unitNumber, sheets, designer }) => ({ changeType, id, unitNumber, sheets, designer })),
      }];
      const saved = await window.persistWorkspace();
      if (!saved) Object.assign(target, previous);
      return saved;
    }, { fullscreenToggle: true });

    const appendRow = (kind, existingId = '') => {
      const table = document.getElementById(kind === 'added' ? 'newUnitUpdateRows' : 'existingUnitUpdateRows');
      table.insertAdjacentHTML('beforeend', updateUnitRowMarkup(device, kind === 'added' ? 'added' : (existingId || device.units[0]?.id || '')));
      const row = table.lastElementChild;
      if (kind === 'updated' && !existingId) row.querySelector('[name="updatedUnitId"]').value = '';
      row.querySelector('[data-remove-unit-update-row]').addEventListener('click', () => row.remove());
      if (kind === 'updated') row.querySelector('[name="updatedUnitId"]').addEventListener('change', event => {
        const selected = device.units.find(unit => unit.id === event.target.value);
        const designer = selected?.designers?.[0] || selected?.designer || (device.assignmentMode === 'device' ? device.designers?.[0] : '') || '';
        const designerSelect = row.querySelector('[name="updatedUnitDesigner"]');
        designerSelect.value = designer;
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
        const designerId = unit.designer || '';
        const designer = state().people.find(person => person.id === designerId)?.name || 'Unassigned';
        const changeLabel = unit.changeType === 'added' ? 'New unit' : 'Existing unit updated';
        return `<tr><td>${window.t(changeLabel)}</td><td>${safe(unit.unitNumber)}</td><td>${Number(unit.sheets) || 0}</td><td>${safe(designer)}</td></tr>`;
      }).join('');
      return `<section class="unit-update-history-batch"><header><strong>${window.t('Batch')} ${updates.length - index}</strong><span>${safe(dateLabel(update.receivedAt))}</span></header><div class="table-wrap"><table><thead><tr><th>Change</th><th>Unit</th><th>Sheets</th><th>Responsible person</th></tr></thead><tbody>${rows || `<tr><td colspan="4" class="empty">No unit details in this record.</td></tr>`}</tbody></table></div></section>`;
    }).join('') : `<p class="empty">${window.t('No unit updates have been recorded yet.')}</p>`;
    showReadOnlyModal(`${window.t('Unit update history')} · ${safe(device.deviceNumber)}`, `<div class="unit-update-history">${body}</div>`);
  }

  function deviceForm(existing = null, presetProject = '') {
    const db = state();
    if (!db.projects.length) { window.showToast('Add a project before adding devices.'); return; }
    const units = existing?.units?.length ? existing.units : [{ id: '', unitNumber: '', sheets: Number(existing?.sheets) || 0, designers: existing?.designer ? [existing.designer] : [] }];
    const assignmentMode = existing?.assignmentMode || 'unit';
    const body = `<div class="form-grid">
      <div class="field"><label>Project</label><select name="project" required>${projectOptions(existing?.project || presetProject || db.projects[0].id)}</select></div>
      <div class="field"><label>Device number</label><input name="deviceNumber" maxlength="64" required value="${safe(existing?.deviceNumber || '')}" placeholder="DEV-001" /></div>
      <div class="field full"><label>Device name</label><input name="deviceName" required value="${safe(existing?.deviceName || '')}" placeholder="Control cabinet" /></div>
      <div class="field full device-quantity-field"><label>Device quantity</label><div class="device-quantity-row"><input name="quantity" type="text" maxlength="128" required value="${safe(existing?.quantity ?? '1')}" placeholder="e.g. 2 sets + 1 spare" /><strong class="unit-total" id="unitTotal">${window.t('Total sheets')}: ${sheetTotal(units)}</strong></div></div>
      <div class="field full"><label>Assignment method</label><select name="assignmentMode" id="assignmentMode"><option value="unit" ${assignmentMode === 'unit' ? 'selected' : ''}>Assign by unit</option><option value="device" ${assignmentMode === 'device' ? 'selected' : ''}>Assign entire device to a team</option></select><span class="person-email">Hold Ctrl to select multiple designers. Shared sheets are split equally.</span></div>
      <div class="field full ${assignmentMode === 'device' ? '' : 'hidden'}" id="deviceAssigneeField"><label>Device collaborators</label><select name="deviceDesigners" id="deviceDesigners" multiple size="4" aria-label="Device collaborators">${designerOptions(existing?.designers || [])}</select><span class="person-email">The selected team shares all unit sheets on this device equally.</span></div>
      ${unitEditorMarkup(units, assignmentMode)}
      <div class="field full"><label>Device screenshot</label>
        <input name="screenshotKey" type="hidden" value="${safe(existing?.screenshotKey || '')}" />
        <div class="image-paste-zone" contenteditable="true" data-device-screenshot-paste data-placeholder="${window.t('Click here, then paste a screenshot (Ctrl+V)')}" aria-label="Paste device screenshot"></div>
        <span class="person-email" data-screenshot-paste-name></span>
        <img id="screenshotPreview" src="${safe(screenshotSource(existing?.screenshotKey || ''))}" alt="Device screenshot preview" class="device-screenshot-preview ${existing?.screenshotKey ? '' : 'hidden'}" />
        <span class="person-email">${window.t('Optional · paste a screenshot here. Maximum 5 MB after image resizing.')}</span>
      </div>
      <div class="field"><label>Data received time</label><input name="receivedAt" type="datetime-local" value="${localInput(existing?.receivedAt)}" /></div>
      <div class="field"><label>${window.t('Submission status')}</label><select name="deviceSubmissionStatus" id="deviceSubmissionStatus"><option value="unsubmitted" ${existing?.returnedAt?'':'selected'}>${window.t('Not submitted')}</option><option value="submitted" ${existing?.returnedAt?'selected':''}>${window.t('Submitted')}</option></select></div>
      <div class="field"><label>Drawings returned time</label><input name="returnedAt" id="deviceReturnedAt" type="datetime-local" value="${localInput(existing?.returnedAt)}" ${existing?.returnedAt?'':'disabled'} /></div>
    </div>`;
    window.openWorkspaceModal(existing ? 'Edit device' : 'Add device', body, existing ? 'Save changes' : 'Add device', async form => {
      const project = form.get('project');
      const deviceNumber = form.get('deviceNumber').trim();
      if (state().devices.some(device => device.id !== existing?.id && device.project === project && String(device.deviceNumber).trim().toLowerCase() === deviceNumber.toLowerCase())) {
        window.showToast('That device number is already used in this project.'); return false;
      }
      const quantity = form.get('quantity').trim();
      if (!quantity) { window.showToast('Enter the device quantity.'); return false; }
      const assignmentMode = String(form.get('assignmentMode') || 'unit');
      const deviceDesigners = [...document.getElementById('deviceDesigners').selectedOptions].map(option => option.value);
      if (assignmentMode === 'device' && !deviceDesigners.length) { window.showToast('Select at least one device collaborator.'); return false; }
      const deviceUnits = collectUnits(form, assignmentMode, existing?.units || []);
      if (!deviceUnits) return false;
      const screenshotFile = pendingScreenshotFile;
      const previousScreenshotKey = existing?.screenshotKey || '';
      let screenshotKey = String(form.get('screenshotKey') || '');
      if (screenshotFile instanceof File && screenshotFile.size > 0) {
        if (screenshotFile.size > 5 * 1024 * 1024) { window.showToast('Screenshot must be smaller than 5 MB.'); return false; }
        if (!['image/jpeg', 'image/png', 'image/webp'].includes(screenshotFile.type)) { window.showToast('Choose a JPG, PNG, or WebP screenshot.'); return false; }
        if (!window.isWorkspaceShared()) {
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
      const receivedAt = toIso(form.get('receivedAt'));
      const submitted = form.get('deviceSubmissionStatus') === 'submitted';
      const returnedAt = submitted ? (toIso(form.get('returnedAt')) || new Date().toISOString()) : null;
      const data = existing ? { ...existing, project, deviceNumber, deviceName: form.get('deviceName').trim(), quantity, assignmentMode, designers: assignmentMode === 'device' ? deviceDesigners : [], units: deviceUnits, sheets: sheetTotal(deviceUnits), screenshotKey, receivedAt, returnedAt } : {
        id: `d${Date.now()}`, project, deviceNumber, deviceName: form.get('deviceName').trim(), quantity, assignmentMode, designers: assignmentMode === 'device' ? deviceDesigners : [],
        units: deviceUnits, sheets: sheetTotal(deviceUnits), screenshotKey, receivedAt, returnedAt, updates: []
      };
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
    }, { fullscreenToggle: true });
    bindUnitEditor(assignmentMode);
    const assignmentModeSelect = document.getElementById('assignmentMode');
    const deviceAssigneeField = document.getElementById('deviceAssigneeField');
    const syncAssignmentMode = () => {
      const wholeDevice = assignmentModeSelect.value === 'device';
      deviceAssigneeField.classList.toggle('hidden', !wholeDevice);
      document.querySelectorAll('#unitRows .unit-designer-column').forEach(field => field.classList.toggle('hidden', wholeDevice));
    };
    assignmentModeSelect.addEventListener('change', syncAssignmentMode);
    document.getElementById('addUnitRow').addEventListener('click', syncAssignmentMode);
    const screenshotPasteZone = document.querySelector('#modalForm [data-device-screenshot-paste]');
    const submissionStatus = document.getElementById('deviceSubmissionStatus');
    const returnedAtInput = document.getElementById('deviceReturnedAt');
    const syncReturnTime = () => {
      const submitted = submissionStatus.value === 'submitted';
      returnedAtInput.disabled = !submitted;
      if (submitted && !returnedAtInput.value) returnedAtInput.value = localInput(new Date().toISOString());
      if (!submitted) returnedAtInput.value = '';
    };
    submissionStatus.addEventListener('change', syncReturnTime);
    let pendingScreenshotFile = null;
    let screenshotPreviewUrl = '';
    const showScreenshotPreview = (file, name = '') => {
      const preview = document.getElementById('screenshotPreview');
      if (screenshotPreviewUrl) URL.revokeObjectURL(screenshotPreviewUrl);
      screenshotPreviewUrl = URL.createObjectURL(file);
      preview.src = screenshotPreviewUrl;
      preview.classList.remove('hidden');
      document.querySelector('#modalForm [data-screenshot-paste-name]').textContent = name;
    };
    screenshotPasteZone.addEventListener('paste', async event => {
      const source = clipboardScreenshotSource(event);
      event.preventDefault();
      if (!source) { window.showToast(window.t('Copy a JPG, PNG, or WebP image first, then paste it here.')); return; }
      const file = await resizeClipboardScreenshot(source);
      screenshotPasteZone.textContent = '';
      pendingScreenshotFile = file;
      showScreenshotPreview(file, `${window.t('Pasted image')}: ${file.name}`);
    });
  }

  function showReadOnlyModal(title, body) {
    window.openWorkspaceModal(title, body, 'Close', () => true);
    const button = document.querySelector('#modalForm .modal-actions .btn-primary');
    button.type = 'button';
    button.onclick = () => document.getElementById('modalRoot').innerHTML = '';
  }

  function showScreenshot(device) {
    if (!device?.screenshotKey) return;
    const body = `<img src="${safe(screenshotSource(device.screenshotKey))}" alt="Screenshot of ${safe(device.deviceName)}" class="device-screenshot-large" />`;
    showReadOnlyModal(`${device.deviceNumber} · ${window.t('Screenshot')}`, body);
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
    if (edit) deviceForm(db.devices.find(device => device.id === edit.dataset.editDevice));
    const unitUpdate = event.target.closest('[data-record-unit-update]');
    if (unitUpdate) recordUnitUpdate(db.devices.find(device => device.id === unitUpdate.dataset.recordUnitUpdate));
    const unitHistory = event.target.closest('[data-view-unit-updates]');
    if (unitHistory) showUnitUpdateHistory(db.devices.find(device => device.id === unitHistory.dataset.viewUnitUpdates));
    const screenshot = event.target.closest('[data-view-screenshot]');
    if (screenshot) showScreenshot(db.devices.find(device => device.id === screenshot.dataset.viewScreenshot));
    const remove = event.target.closest('[data-delete-device]');
    if (remove && confirm('Delete this device and its update history?')) {
      const deleted = db.devices.find(device => device.id === remove.dataset.deleteDevice);
      db.devices = db.devices.filter(device => device.id !== remove.dataset.deleteDevice);
      window.persistWorkspace().then(saved => { if (saved) removeStoredScreenshot(deleted?.screenshotKey || ''); });
    }
  });
  document.getElementById('deviceProjectFilter').addEventListener('change', renderDevices);
  window.renderDevices = renderDevices;
  window.renderWorkspace();
})();
