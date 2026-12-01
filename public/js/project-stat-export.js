(() => {
  const byId = id => document.getElementById(id);
  const localDateValue = value => {
    const raw = String(value || '').trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) return raw;
    const date = new Date(raw);
    if (Number.isNaN(date.getTime())) return '';
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  };
  const displayDate = value => {
    const dateValue = localDateValue(value);
    const [year, month, day] = dateValue.split('-');
    return year && month && day ? `${year}.${Number(month)}.${Number(day)}` : '';
  };
  const projectDateRange = devices => {
    const returned = devices.map(device => {
      const value = String(device.returnedAt || '').trim();
      const timestamp = new Date(value).getTime();
      return Number.isNaN(timestamp) ? null : { timestamp, date: localDateValue(value) };
    }).filter(Boolean).sort((a, b) => a.timestamp - b.timestamp);
    if (!returned.length) return null;
    return { start: returned[0].date, end: returned[returned.length - 1].date };
  };
  const displayDateRange = range => {
    if (!range) return '';
    const start = displayDate(range.start);
    const end = displayDate(range.end);
    return start === end ? start : `${start}至${end}`;
  };
  const projectNoteDefault = (project, pattern) => {
    const notes = project?.projectNotes && typeof project.projectNotes === 'object' ? project.projectNotes : {};
    for (const [key, value] of Object.entries(notes)) {
      if (pattern.test(key) && String(value || '').trim()) return String(value).trim();
    }
    return '';
  };
  const border = { style: 'thin', color: { argb: 'FF000000' } };
  const worksheetGreenFill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFA9D08E' } };
  const yellowFill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFFFF00' } };
  const cellBorder = { top: border, left: border, bottom: border, right: border };

  function projectContext(projectId, state = window.getWorkspaceState()) {
    const project = state.projects.find(item => item.id === projectId);
    if (!project) return { project: null, devices: [], dateRange: null };
    const devices = state.devices.filter(device => device.project === project.id);
    return { project, devices, dateRange: projectDateRange(devices) };
  }

  function modalMarkup(state, selectedProjectId = '') {
    const projects = state.projects.slice().sort((a, b) => String(a.code || a.name || '').localeCompare(String(b.code || b.name || '')));
    const projectOptions = projects.map(project => `<option value="${window.safeText(project.id)}" ${project.id === selectedProjectId ? 'selected' : ''}>${window.safeText(project.code || project.name || '未编号项目')}</option>`).join('');
    const { project, devices, dateRange } = projectContext(selectedProjectId, state);
    const software = project?.software || projectNoteDefault(project, /software|软件|出图/i);
    const group = window.currentLanguage?.() === 'en' ? 'Group 2' : '二组';
    const responsible = project?.customerLeadName || '';
    const unitCount = devices.reduce((sum, device) => sum + (Array.isArray(device.units) && device.units.length ? device.units.length : 1), 0);
    const scopeText = project
      ? `当前项目包含 ${devices.length} 台设备、${unitCount} 个单元；导出将包含该项目全部设备。`
      : '请先选择项目；导出范围仅包含所选项目的设备和单元。';
    return `<div class="form-grid">
      <section class="field full"><label for="exportProjectSelect">导出项目</label><select id="exportProjectSelect" name="projectId" required><option value="">请选择项目</option>${projectOptions}</select></section>
      <section class="field"><label for="projectStatsDate">项目时间（自动计算）</label><input id="projectStatsDate" type="text" value="${window.safeText(displayDateRange(dateRange))}" readonly placeholder="选择项目后自动计算" /></section>
      <section class="field"><label for="projectStatsLead">负责人</label><input id="projectStatsLead" name="lead" maxlength="80" value="${window.safeText(responsible)}" required /></section>
      <section class="field"><label for="projectStatsSoftware">出图软件</label><input id="projectStatsSoftware" name="software" maxlength="100" value="${window.safeText(software)}" placeholder="例如 CATIA 2018" /></section>
      <section class="field"><label for="projectStatsGroup">出图组别</label><input id="projectStatsGroup" name="group" maxlength="80" value="${window.safeText(group)}" placeholder="例如 二组" /></section>
    </div><p class="person-email" id="projectStatsScope">${window.safeText(scopeText)}</p>`;
  }

  function addTemplateStyles(sheet, finalRow) {
    const widths = [12.74, 21.11, 67.99, 76.11, 14.23, 69.99, 12.23];
    widths.forEach((width, index) => { sheet.getColumn(index + 1).width = width; });
    sheet.getRow(1).height = 59.25;
    sheet.getRow(2).height = 79.9;
    sheet.getRow(3).height = 24.75;
    for (let row = 4; row < finalRow; row++) sheet.getRow(row).height = 33;
    sheet.getRow(finalRow).height = 36.95;
    sheet.pageSetup = {
      paperSize: 9,
      orientation: 'landscape',
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 1,
      horizontalCentered: true,
      margins: { left: 0.25, right: 0.25, top: 0.25, bottom: 0.25, header: 0.1, footer: 0.1 }
    };
    sheet.views = [{ state: 'normal', showGridLines: false }];
    sheet.properties.defaultRowHeight = 33;
    sheet.getRow(finalRow).eachCell({ includeEmpty: true }, cell => {
      cell.fill = yellowFill;
      cell.border = cellBorder;
      cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
    });
    for (let row = 1; row <= finalRow; row++) {
      for (let col = 1; col <= 7; col++) {
        const cell = sheet.getCell(row, col);
        cell.border = cellBorder;
        cell.fill = worksheetGreenFill;
      }
    }
  }

  async function imageForDevice(device) {
    const key = String(device.screenshotKey || '');
    if (!key) return null;
    const response = await fetch(key.startsWith('data:') ? key : `/api/device-image?key=${encodeURIComponent(key)}`, { cache: 'no-store' });
    if (!response.ok) throw new Error(`无法读取设备“${device.deviceNumber || ''}”的图片。`);
    const blob = await response.blob();
    let finalBlob = blob;
    let type = blob.type.toLowerCase();
    if (type === 'image/webp') {
      const bitmap = await createImageBitmap(blob);
      const canvas = document.createElement('canvas');
      canvas.width = bitmap.width;
      canvas.height = bitmap.height;
      canvas.getContext('2d').drawImage(bitmap, 0, 0);
      bitmap.close?.();
      finalBlob = await new Promise((resolve, reject) => canvas.toBlob(value => value ? resolve(value) : reject(new Error('无法转换设备图片。')), 'image/png'));
      type = 'image/png';
    }
    if (!['image/png', 'image/jpeg'].includes(type)) throw new Error(`设备“${device.deviceNumber || ''}”的图片格式不受支持。`);
    return { buffer: await finalBlob.arrayBuffer(), extension: type === 'image/jpeg' ? 'jpeg' : 'png' };
  }

  async function makeWorkbook(project, devices, meta) {
    if (!window.ExcelJS) throw new Error('Excel 导出组件尚未加载，请刷新页面后重试。');
    const workbook = new ExcelJS.Workbook();
    workbook.creator = meta.lead;
    workbook.subject = `${project.code || project.name} 项目统计表`;
    workbook.created = new Date();
    workbook.modified = new Date();
    const sheet = workbook.addWorksheet('项目统计表');
    const rows = devices.map(device => {
      const units = Array.isArray(device.units) && device.units.length
        ? device.units
        : [{ unitNumber: '总图', sheets: Number(device.sheets) || 0 }];
      return { device, units };
    });
    const detailCount = rows.reduce((sum, group) => sum + group.units.length, 0);
    // The supplied workbook template keeps two blank detail rows before the subtotal.
    const totalRow = 3 + detailCount + 2 + 1;
    addTemplateStyles(sheet, totalRow);
    sheet.mergeCells('A1:G1');
    sheet.getCell('A1').value = project.code || project.name || '';
    sheet.getCell('A1').font = { name: '宋体', size: 24, bold: true, color: { argb: 'FF000000' } };
    sheet.getCell('A1').fill = worksheetGreenFill;
    sheet.getCell('A1').alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
    sheet.mergeCells('A2:B2');
    sheet.mergeCells('E2:F2');
    sheet.getCell('A2').value = `项目时间：${meta.dateRangeText}`;
    sheet.getCell('C2').value = `负责人：${meta.lead}`;
    sheet.getCell('D2').value = `出图软件：${meta.software}`;
    sheet.getCell('E2').value = `出图组别：${meta.group}`;
    const totalSheets = rows.reduce((sum, group) => sum + group.units.reduce((subtotal, unit) => subtotal + (Number(unit.sheets) || 0), 0), 0);
    sheet.getCell('G2').value = totalSheets;
    for (let col = 1; col <= 7; col++) {
      const cell = sheet.getCell(2, col);
      cell.font = { name: '宋体', size: 18, bold: true, color: { argb: 'FF000000' } };
      cell.fill = worksheetGreenFill;
      cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: col <= 2 };
    }
    const headers = ['序号', '日期', '设备编号', '单元编号', '图纸数量', '设备图片', '总计'];
    headers.forEach((value, index) => {
      const cell = sheet.getCell(3, index + 1);
      cell.value = value;
      cell.font = { name: '宋体', size: index === 6 ? 11 : 14, color: { argb: 'FF000000' } };
      cell.fill = worksheetGreenFill;
      cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: index < 3 };
    });

    let cursor = 4;
    let sequence = 1;
    for (const group of rows) {
      const startRow = cursor;
      const endRow = cursor + group.units.length - 1;
      group.units.forEach((unit, index) => {
        const row = cursor + index;
        const cells = [index === 0 ? sequence : '', index === 0 ? displayDate(group.device.returnedAt) : '', index === 0 ? group.device.deviceNumber || '' : '', unit.unitNumber || '', Number(unit.sheets) || 0, '', index === 0 ? group.units.reduce((sum, item) => sum + (Number(item.sheets) || 0), 0) : ''];
        cells.forEach((value, column) => {
          const cell = sheet.getCell(row, column + 1);
          cell.value = value;
          cell.font = { name: '宋体', size: 11, color: { argb: 'FF000000' } };
          cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: column === 2 };
          cell.border = cellBorder;
        });
      });
      for (const column of ['A', 'B', 'C', 'F', 'G']) {
        if (endRow > startRow) sheet.mergeCells(`${column}${startRow}:${column}${endRow}`);
        const cell = sheet.getCell(`${column}${startRow}`);
        cell.border = cellBorder;
        cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: column === 'C' };
      }
      const image = await imageForDevice(group.device);
      if (image) {
        const imageId = workbook.addImage({ buffer: image.buffer, extension: image.extension });
        sheet.addImage(imageId, { tl: { col: 5.12, row: startRow - 1 + 0.12 }, br: { col: 5.88, row: endRow - 0.12 }, editAs: 'oneCell' });
      }
      cursor = endRow + 1;
      sequence++;
    }
    sheet.getCell(`D${totalRow}`).value = '小计';
    sheet.getCell(`E${totalRow}`).value = totalSheets;
    sheet.getCell(`G${totalRow}`).value = totalSheets;
    for (let col = 1; col <= 7; col++) {
      const cell = sheet.getCell(totalRow, col);
      cell.fill = col <= 3 ? worksheetGreenFill : yellowFill;
      cell.border = cellBorder;
      cell.font = { name: '宋体', size: 11, color: { argb: 'FF000000' } };
      cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: col === 4 };
    }
    sheet.autoFilter = undefined;
    sheet.pageSetup.printArea = `A1:G${totalRow}`;
    sheet.pageSetup.printTitlesRow = '1:3';
    return workbook;
  }

  async function exportProject(project, devices, meta) {
    const workbook = await makeWorkbook(project, devices, meta);
    const bytes = await workbook.xlsx.writeBuffer();
    const blob = new Blob([bytes], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const startTag = String(meta.dateStart || '').replace(/-/g, '');
    const endTag = String(meta.dateEnd || '').replace(/-/g, '');
    const dateTag = startTag && endTag ? (startTag === endTag ? startTag : `${startTag}-${endTag}`) : '日期未定';
    link.href = url;
    link.download = `${project.code || project.name || '项目'}-项目统计表-${dateTag}.xlsx`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  }

  byId('exportProjectStatsButton')?.addEventListener('click', () => {
    const currentState = window.getWorkspaceState();
    const filteredProjectId = byId('statsProject')?.value || '';
    const selectedProjectId = filteredProjectId !== 'all' && currentState.projects.some(project => project.id === filteredProjectId)
      ? filteredProjectId
      : '';
    const initialProject = selectedProjectId ? window.projectById(selectedProjectId) : null;
    const title = initialProject ? `导出 ${window.safeText(initialProject.code || initialProject.name)} 项目统计表` : '导出项目统计表';
    window.openWorkspaceModal(title, modalMarkup(currentState, selectedProjectId), '导出 Excel', async form => {
      const projectId = String(form.get('projectId') || '');
      if (!projectId) throw new Error('请先选择要导出的项目。');
      const { project, devices, dateRange } = projectContext(projectId);
      if (!project) throw new Error('所选项目不存在，请重新选择。');
      if (!devices.length) throw new Error('该项目还没有设备，无法生成项目统计表。');
      if (!dateRange) throw new Error('该项目还没有设备返图时间，无法自动计算项目日期。');
      const meta = {
        dateStart: dateRange.start,
        dateEnd: dateRange.end,
        dateRangeText: displayDateRange(dateRange),
        lead: String(form.get('lead') || '').trim(),
        software: String(form.get('software') || '').trim(),
        group: String(form.get('group') || '').trim()
      };
      if (!meta.lead) throw new Error('请填写负责人。');
      await exportProject(project, devices, meta);
    });
    const projectSelect = byId('exportProjectSelect');
    projectSelect?.addEventListener('change', () => {
      const selected = String(projectSelect.value || '');
      const { project, devices, dateRange } = projectContext(selected, currentState);
      const rangeInput = byId('projectStatsDate');
      const scope = byId('projectStatsScope');
      if (rangeInput) rangeInput.value = displayDateRange(dateRange);
      if (scope) {
        const unitCount = devices.reduce((sum, device) => sum + (Array.isArray(device.units) && device.units.length ? device.units.length : 1), 0);
        scope.textContent = project
          ? `当前项目包含 ${devices.length} 台设备、${unitCount} 个单元；导出将包含该项目全部设备。`
          : '请先选择项目；导出范围仅包含所选项目的设备和单元。';
      }
      const leadInput = byId('projectStatsLead');
      const softwareInput = byId('projectStatsSoftware');
      const groupInput = byId('projectStatsGroup');
      if (leadInput) leadInput.value = project?.customerLeadName || '';
      if (softwareInput) softwareInput.value = project?.software || projectNoteDefault(project, /software|软件|出图/i);
      if (groupInput) groupInput.value = window.currentLanguage?.() === 'en' ? 'Group 2' : '二组';
    });
  });
})();
