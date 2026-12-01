(() => {
  const downloadStatus = document.getElementById('softwareDownloadStatus');
  const downloadLink = document.getElementById('softwareDownloadLink');
  const adminStatus = document.getElementById('adminSoftwareStatus');
  const form = document.getElementById('softwareUploadForm');
  const deleteButton = document.getElementById('deleteSoftwareButton');
  const uploadButton = document.getElementById('softwareUploadButton');
  const fileInput = form?.querySelector('[name="file"]');
  const maximumBytes = 500 * 1024 * 1024;
  let hasSoftware = false;

  const formatSize = bytes => {
    if (!Number.isFinite(Number(bytes)) || Number(bytes) <= 0) return '';
    const size = Number(bytes);
    return size >= 1024 * 1024 * 1024 ? `${(size / 1024 / 1024 / 1024).toFixed(2)} GB` : `${(size / 1024 / 1024).toFixed(1)} MB`;
  };

  async function loadSoftwareDownload() {
    if (!downloadStatus) return;
    try {
      const response = await fetch('/api/software', { cache: 'no-store' });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || '无法读取软件下载信息。');
      hasSoftware = result.available === true;
      if (hasSoftware) {
        const detail = [result.fileName, formatSize(result.size)].filter(Boolean).join(' · ');
        downloadStatus.textContent = `管理员已提供专用软件${detail ? `：${detail}` : ''}`;
        downloadLink.classList.remove('hidden');
        if (adminStatus) adminStatus.textContent = `当前软件：${detail || result.fileName}。上传新文件会替换当前版本。`;
        deleteButton?.classList.remove('hidden');
      } else {
        downloadStatus.textContent = '管理员尚未上传专用软件。';
        downloadLink.classList.add('hidden');
        if (adminStatus) adminStatus.textContent = '尚未上传软件。支持 EXE、MSI、ZIP、7Z、RAR、DMG 或 PKG，最大 500 MB。';
        deleteButton?.classList.add('hidden');
      }
    } catch (error) {
      downloadStatus.textContent = '暂时无法读取软件下载信息。';
      if (adminStatus) adminStatus.textContent = error.message || '读取软件信息失败。';
    }
  }

  window.loadSoftwareDownload = loadSoftwareDownload;

  form?.addEventListener('submit', async event => {
    event.preventDefault();
    const file = fileInput.files?.[0];
    if (!file) return;
    if (file.size > maximumBytes) { toast('安装包不能超过 500 MB。'); return; }
    if (hasSoftware && !confirm('上传后将替换当前专用软件，确定继续吗？')) return;
    uploadButton.disabled = true;
    adminStatus.textContent = '正在上传软件安装包…';
    try {
      const data = new FormData();
      data.append('file', file);
      const response = await fetch('/api/software', { method: 'POST', body: data });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || '上传软件失败。');
      form.reset();
      await loadSoftwareDownload();
      toast('专用软件已更新。');
    } catch (error) {
      adminStatus.textContent = error.message || '上传软件失败。';
    } finally {
      uploadButton.disabled = false;
    }
  });

  uploadButton?.addEventListener('click', () => {
    if (!fileInput) return;
    fileInput.value = '';
    fileInput.click();
  });
  fileInput?.addEventListener('change', () => {
    if (fileInput.files?.length) form.requestSubmit();
  });

  deleteButton?.addEventListener('click', async () => {
    if (!hasSoftware || !confirm('确定删除当前专用软件吗？')) return;
    deleteButton.disabled = true;
    try {
      const response = await fetch('/api/software', { method: 'DELETE' });
      if (!response.ok) {
        const result = await response.json();
        throw new Error(result.error || '删除软件失败。');
      }
      await loadSoftwareDownload();
      toast('专用软件已删除。');
    } catch (error) {
      adminStatus.textContent = error.message || '删除软件失败。';
    } finally {
      deleteButton.disabled = false;
    }
  });
})();
