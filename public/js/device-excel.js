(() => {
  async function imageForDevice(device, includeDimensions = false) {
    const key = String(device.screenshotKey || '');
    if (!key) return null;
    const response = await fetch(key.startsWith('data:') ? key : `/api/device-image?key=${encodeURIComponent(key)}`, { cache: 'no-store' });
    if (!response.ok) throw new Error(`无法读取设备“${device.deviceNumber || ''}”的图片。`);
    let blob = await response.blob();
    const type = blob.type.toLowerCase();
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(type)) {
      throw new Error(`设备“${device.deviceNumber || ''}”的图片格式不受支持。`);
    }

    let dimensions;
    if (type === 'image/webp' || includeDimensions) {
      const bitmap = await createImageBitmap(blob);
      try {
        dimensions = { width: bitmap.width, height: bitmap.height };
        if (type === 'image/webp') {
          const canvas = document.createElement('canvas');
          canvas.width = bitmap.width;
          canvas.height = bitmap.height;
          canvas.getContext('2d').drawImage(bitmap, 0, 0);
          blob = await new Promise((resolve, reject) => canvas.toBlob(value => value ? resolve(value) : reject(new Error('无法转换设备图片。')), 'image/png'));
        }
      } finally {
        bitmap.close();
      }
    }
    return { buffer: await blob.arrayBuffer(), extension: type === 'image/jpeg' ? 'jpeg' : 'png', ...dimensions };
  }

  async function exportDevice(device) {
    if (!window.ExcelJS) throw new Error('Excel 导出组件尚未加载，请刷新页面后重试。');
    const workbook = new window.ExcelJS.Workbook();
    const rowHeight = 13.5;
    const screenshotColumnWidth = 40;
    const sheet = workbook.addWorksheet('设备工作表', {
      properties: { defaultRowHeight: rowHeight },
      views: [{ showGridLines: true, zoomScale: 70 }],
      pageSetup: { orientation: 'portrait', paperSize: 1, fitToPage: true, fitToWidth: 1, fitToHeight: 0 }
    });
    sheet.columns = [9, 9, 47.43, 59.29, 9, screenshotColumnWidth, 9].map(width => ({ width }));
    sheet.addRow(['No', '日期', '工位编号', '单元编号', '数量', '截图', '备注']);

    const units = Array.isArray(device.units) && device.units.length
      ? device.units
      : (Number(device.sheets) > 0 ? [{ unitNumber: '', sheets: device.sheets }] : []);
    const blankRowsBeforeTotal = 2;
    const totalRow = Math.max(15, units.length + 2 + blankRowsBeforeTotal);
    let totalSheets = 0;
    units.forEach((unit, index) => {
      const sheets = Number(unit.sheets) || 0;
      sheet.getCell(index + 2, 4).value = String(unit.unitNumber ?? '');
      sheet.getCell(index + 2, 5).value = sheets;
      totalSheets += sheets;
    });

    for (let row = 1; row <= totalRow; row++) {
      sheet.getRow(row).height = rowHeight;
      for (let column = 1; column <= 7; column++) {
        const cell = sheet.getCell(row, column);
        cell.font = { name: '宋体', size: 11 };
        cell.alignment = { horizontal: 'center', vertical: 'middle' };
      }
    }
    for (const column of ['A', 'B', 'C', 'F']) {
      sheet.mergeCells(`${column}2:${column}${totalRow}`);
    }
    sheet.getCell('A2').value = 1;
    const received = new Date(device.receivedAt || '');
    if (Number.isFinite(received.getTime())) {
      sheet.getCell('B2').value = new Date(Date.UTC(received.getFullYear(), received.getMonth(), received.getDate()));
      sheet.getCell('B2').numFmt = 'm.dd';
    }
    sheet.getCell('C2').value = String(device.deviceNumber ?? '');
    sheet.getCell(`D${totalRow}`).value = '合计';
    sheet.getCell(`E${totalRow}`).value = { formula: `SUM(E2:E${totalRow - 1})`, result: totalSheets };
    sheet.getCell(`G${totalRow}`).value = { formula: `SUM(E${totalRow}:F${totalRow})`, result: totalSheets };
    sheet.pageSetup.printArea = `A1:G${totalRow}`;

    const image = await imageForDevice(device, true);
    if (image) {
      const columnPixels = screenshotColumnWidth * 7;
      const rowPixels = rowHeight * 96 / 72;
      const imageAreaHeight = (totalRow - 2) * rowPixels;
      const scale = Math.min((columnPixels - 16) / image.width, (imageAreaHeight - 16) / image.height);
      const width = image.width * scale;
      const height = image.height * scale;
      const top = (imageAreaHeight - height) / 2;
      const imageId = workbook.addImage({ buffer: image.buffer, extension: image.extension });
      sheet.addImage(imageId, {
        tl: {
          nativeCol: 5,
          nativeColOff: Math.round((columnPixels - width) / 2 * 9525),
          nativeRow: 1 + Math.floor(top / rowPixels),
          nativeRowOff: Math.round((top % rowPixels) * 9525)
        },
        ext: { width, height },
        editAs: 'oneCell'
      });
    }

    const bytes = await workbook.xlsx.writeBuffer();
    const blob = new Blob([bytes], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const number = String(device.deviceNumber || '设备').replace(/[<>:"/\\|?*\u0000-\u001F]/g, '_');
    link.href = url;
    link.download = `${number}-设备工作表.xlsx`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  }

  window.deviceExcel = { imageForDevice, exportDevice };
})();
