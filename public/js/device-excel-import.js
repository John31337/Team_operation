(() => {
  const formats = [
    { name: '项目统计表', row: 3, headers: ['序号', '日期', '设备编号', '单元编号', '图纸数量', '设备图片', '总计'] },
    { name: '设备工作表', row: 1, headers: ['No', '日期', '工位编号', '单元编号', '数量', '截图', '备注'] }
  ];
  const cellValue = cell => cell.value?.result ?? cell.value;
  const cellText = cell => cell.text.trim();

  function importDate(cell) {
    const value = cellValue(cell);
    if (!cellText(cell)) return null;
    const parts = value instanceof Date
      ? [value.getUTCFullYear(), value.getUTCMonth() + 1, value.getUTCDate()]
      : cellText(cell).match(/^(\d{4})[.\/-](\d{1,2})[.\/-](\d{1,2})$/)?.slice(1).map(Number);
    if (parts) {
      const [year, month, day] = parts;
      const date = new Date(year, month - 1, day);
      if (date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day) return date.toISOString();
    }
    throw new Error(`第 ${cell.row} 行日期无效，请使用包含年份的日期。`);
  }

  async function readWorkbook(file) {
    if (!file?.size || !/\.xlsx$/i.test(file.name)) throw new Error('请选择 .xlsx 文件。');
    if (!window.ExcelJS) throw new Error('Excel 组件尚未加载，请刷新页面后重试。');
    const workbook = new ExcelJS.Workbook();
    try {
      await workbook.xlsx.load(await file.arrayBuffer());
    } catch {
      throw new Error('无法读取此 Excel 文件，请检查文件是否损坏或加密。');
    }
    const matches = workbook.worksheets.flatMap(sheet => formats
      .filter(format => format.headers.every((header, index) => cellText(sheet.getCell(format.row, index + 1)) === header))
      .map(format => ({ sheet, format })));
    if (matches.length !== 1) throw new Error('请选择一份网站导出的项目统计表或设备工作表。');

    const { sheet, format } = matches[0];
    const isProject = format.row === 3;
    const devices = [];
    const devicesByRow = new Map();
    let device;
    sheet.eachRow((row, rowNumber) => {
      if (rowNumber <= format.row) return;
      const numberCell = row.getCell(3);
      const unitNumber = cellText(row.getCell(4));
      const sheetsCell = row.getCell(5);
      if (row.getCell(1).type !== ExcelJS.ValueType.Merge && !cellText(row.getCell(1)) &&
          !cellText(numberCell) && ['小计', '合计', '总计'].includes(unitNumber)) return;
      if (!isProject && ['小计', '合计', '总计'].includes(unitNumber) && sheetsCell.value?.formula) return;

      if (numberCell.type !== ExcelJS.ValueType.Merge && cellText(numberCell)) {
        const date = importDate(row.getCell(2));
        device = {
          deviceNumber: cellText(numberCell),
          receivedAt: isProject ? null : date,
          returnedAt: isProject ? date : null,
          units: []
        };
        devices.push(device);
      }
      if (device) devicesByRow.set(rowNumber, device);
      if (!unitNumber && !cellText(sheetsCell)) return;
      if (!device) throw new Error(`第 ${rowNumber} 行缺少设备编号。`);
      const count = cellText(sheetsCell);
      if (!/^\d+$/.test(count) || !Number.isSafeInteger(Number(count))) {
        throw new Error(`第 ${rowNumber} 行的图纸数量须为非负整数。`);
      }
      device.units.push({ unitNumber: unitNumber || '总图', sheets: Number(count) });
    });
    if (!devices.length) throw new Error('表格中没有设备数据。');
    for (const image of sheet.getImages()) {
      if (image.range.tl.nativeCol !== 5) continue;
      const owner = isProject ? devicesByRow.get(image.range.tl.nativeRow + 1) : devices[0];
      if (!owner || owner.screenshot) continue;
      const media = workbook.getImage(image.imageId);
      const type = { png: 'image/png', jpeg: 'image/jpeg', jpg: 'image/jpeg' }[media?.extension];
      if (!type || !media.buffer?.length || media.buffer.length > 5 * 1024 * 1024) {
        throw new Error(`设备“${owner.deviceNumber}”的截图须为 5 MB 以内的 PNG 或 JPEG。`);
      }
      owner.screenshot = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = () => reject(new Error('无法读取 Excel 中的截图。'));
        reader.readAsDataURL(new Blob([media.buffer], { type }));
      });
    }
    return { devices, format: format.name };
  }

  document.getElementById('importDeviceExcelButton')?.addEventListener('click', () => {
    const { role } = window.getWorkspaceAccess();
    if (role !== 'admin') return;
    if (!window.isWorkspaceShared()) return window.showToast('请连接工作区数据库后再导入。');
    const { projects } = window.getWorkspaceState();
    const teams = window.getAssignableDepartments();
    if (!projects.length) return window.showToast('请先创建目标项目。');
    if (!teams.length) return window.showToast('当前账号没有可选的团队。');
    const safe = window.safeText;
    const options = (items, selected) => items.map(([value, label]) =>
      `<option value="${safe(value)}" ${value === selected ? 'selected' : ''} data-i18n-preserve>${safe(label)}</option>`).join('');
    const projectFilter = document.getElementById('statsProject').value;
    const teamFilter = document.getElementById('statsDepartment').value;
    const body = `<div class="form-grid">
      <div class="field full"><label id="deviceImportFileLabel">Excel 文件</label><div id="deviceImportFile" class="image-paste-zone" contenteditable="true" role="textbox" aria-labelledby="deviceImportFileLabel" aria-describedby="deviceImportSummary" data-placeholder="复制 .xlsx 文件，单击此处后按 Ctrl+V 粘贴"></div></div>
      <div class="field"><label for="deviceImportProject">项目编号</label><select id="deviceImportProject" name="project" required><option value="">请选择项目编号</option>${options(projects.map(project => [project.id, project.code || '未编号']), projectFilter)}</select></div>
      <div class="field"><label for="deviceImportTeam">所属团队</label><select id="deviceImportTeam" name="team" required><option value="">请选择所属团队</option>${options(teams.map(team => [team, team]), teams.length === 1 ? teams[0] : teamFilter)}</select></div>
    </div><p class="person-email">支持项目统计表和设备工作表。同一项目内已有同编号设备时，整批导入会停止。</p>
    <p class="person-email" id="deviceImportSummary" aria-live="polite" data-i18n-preserve></p>`;

    let preview;
    let importing = false;
    window.openWorkspaceModal('导入 Excel', body, '导入到数据库', async form => {
      if (!preview) return false;
      importing = true;
      pasteZone.setAttribute('aria-disabled', 'true');
      try {
        const { devices } = preview;
        const response = await fetch('/api/workspace/device-import', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ project: form.get('project'), team: form.get('team'), devices })
        });
        if (response.status === 413) throw new Error('导入数据过大，请拆分表格后重试。');
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || '导入失败。');
        await loadWorkspace();
        window.showToast(`已导入 ${result.devices} 台设备、${result.units} 个单元。`);
      } finally {
        importing = false;
        pasteZone.removeAttribute('aria-disabled');
      }
    });
    const pasteZone = document.getElementById('deviceImportFile');
    const summary = document.getElementById('deviceImportSummary');
    const submit = pasteZone.closest('form').querySelector('.modal-actions .btn-primary');
    let pending;
    submit.disabled = true;
    pasteZone.addEventListener('beforeinput', event => event.preventDefault());
    pasteZone.addEventListener('paste', async event => {
      event.preventDefault();
      if (importing) return;
      preview = null;
      pending = null;
      submit.disabled = true;
      pasteZone.textContent = '';
      const clipboard = event.clipboardData;
      const files = Array.from(clipboard?.files || []);
      if (!files.length) {
        for (const item of clipboard?.items || []) {
          const file = item.kind === 'file' ? item.getAsFile() : null;
          if (file) files.push(file);
        }
      }
      if (files.length !== 1 || !/\.xlsx$/i.test(files[0].name)) {
        summary.textContent = '请在文件管理器中复制一个 .xlsx 文件，再粘贴到此处。';
        return;
      }
      const [file] = files;
      pasteZone.textContent = file.name;
      const current = pending = readWorkbook(file);
      summary.textContent = '正在读取 Excel…';
      try {
        const parsed = await current;
        if (pending !== current) return;
        preview = parsed;
        const { devices, format } = parsed;
        const unitCount = devices.reduce((total, device) => total + device.units.length, 0);
        summary.textContent = `已识别${format}，共 ${devices.length} 台设备、${unitCount} 个单元。`;
        submit.disabled = false;
      } catch (error) {
        if (pending === current) summary.textContent = error.message;
      }
    });
  });
})();
