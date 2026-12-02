(() => {
  const shapes = {
    overview: '<rect x="3.5" y="3.5" width="7" height="7" rx="1.7"/><rect x="13.5" y="3.5" width="7" height="7" rx="1.7"/><rect x="3.5" y="13.5" width="7" height="7" rx="1.7"/><rect x="13.5" y="13.5" width="7" height="7" rx="1.7"/>',
    projects: '<path d="M3.5 7.5h6l2 2h9v8.8a1.7 1.7 0 0 1-1.7 1.7H5.2a1.7 1.7 0 0 1-1.7-1.7z"/><path d="M3.5 7.5V5.8a1.8 1.8 0 0 1 1.8-1.8h4.4l2.1 2.2h6.4a1.8 1.8 0 0 1 1.8 1.8v1.5"/>',
    devices: '<path d="M12.22 2h-.44a2 2 0 0 0-1.99 1.78l-.2 1.62a8.03 8.03 0 0 0-1.72.99l-1.56-.62a2 2 0 0 0-2.45.91l-.22.38a2 2 0 0 0 .46 2.57l1.27 1.02a8.24 8.24 0 0 0 0 1.98L4.1 13.65a2 2 0 0 0-.46 2.57l.22.38a2 2 0 0 0 2.45.91l1.56-.62c.52.41 1.1.75 1.72.99l.2 1.62A2 2 0 0 0 11.78 21h.44a2 2 0 0 0 1.99-1.78l.2-1.62a8.03 8.03 0 0 0 1.72-.99l1.56.62a2 2 0 0 0 2.45-.91l.22-.38a2 2 0 0 0-.46-2.57l-1.27-1.02a8.24 8.24 0 0 0 0-1.98l1.27-1.02a2 2 0 0 0 .46-2.57l-.22-.38a2 2 0 0 0-2.45-.91l-1.56.62a8.03 8.03 0 0 0-1.72-.99l-.2-1.62A2 2 0 0 0 12.22 2Z"/><circle cx="12" cy="12" r="3"/>',
    admin: '<path d="M12 3.2 19 6v5.1c0 4.5-2.7 7.7-7 9.7-4.3-2-7-5.2-7-9.7V6z"/><path d="M9 12h6M12 9v6"/>',
    statistics: '<path d="M4 19.5h16"/><rect x="5.2" y="11.5" width="3.2" height="6" rx=".8"/><rect x="10.4" y="7.5" width="3.2" height="10" rx=".8"/><rect x="15.6" y="4.5" width="3.2" height="13" rx=".8"/>',
    chat: '<path d="M4 5h16v11H10l-6 4zM8 9h8M8 12h5"/>',
    meeting: '<rect x="3" y="6" width="12" height="12" rx="2"/><path d="m15 10 6-3v10l-6-3"/>',
    search: '<circle cx="10.8" cy="10.8" r="6.3"/><path d="m15.4 15.4 4.3 4.3"/>',
    help: '<circle cx="12" cy="12" r="9"/><path d="M9.7 9a2.4 2.4 0 1 1 4.1 1.7c-1.1 1-1.8 1.4-1.8 2.8M12 17.1h.01"/>',
    menu: '<path d="M4 6.5h16M4 12h16M4 17.5h16"/>',
    paws: '<g transform="rotate(-20 7 8)"><ellipse cx="4.4" cy="5" rx="1.35" ry="1.9"/><ellipse cx="7.5" cy="3.9" rx="1.35" ry="1.9"/><ellipse cx="10.4" cy="5" rx="1.35" ry="1.9"/><ellipse cx="12" cy="8" rx="1.25" ry="1.8"/><path d="M4.5 11.5c0-2.4 1.6-4.3 3.6-4.3s3.7 1.9 3.7 4.3c0 1.8-1.6 2.7-3.7 2.7s-3.6-.9-3.6-2.7z"/></g><g transform="rotate(-20 17 16)"><ellipse cx="14.1" cy="13.1" rx="1.15" ry="1.65"/><ellipse cx="16.7" cy="12.2" rx="1.15" ry="1.65"/><ellipse cx="19.1" cy="13.1" rx="1.15" ry="1.65"/><ellipse cx="20.5" cy="15.6" rx="1.1" ry="1.55"/><path d="M14.2 18c0-2.1 1.3-3.7 3.1-3.7s3.2 1.6 3.2 3.7c0 1.5-1.4 2.2-3.2 2.2s-3.1-.7-3.1-2.2z"/></g>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    projectAdd: '<path d="M3.5 7.5h6l2 2h9v8.8a1.7 1.7 0 0 1-1.7 1.7H5.2a1.7 1.7 0 0 1-1.7-1.7z"/><path d="M3.5 7.5V5.8A1.8 1.8 0 0 1 5.3 4h4.4l2.1 2.2h6.4A1.8 1.8 0 0 1 20 8"/><path d="M15 12.5v5M12.5 15h5"/>',
    deviceAdd: '<path d="m11 3 7.5 4.1v7.4M11 3 3.5 7.1v8.2L11 19.5l2-.9M3.8 7.3 11 11.2l7.2-3.9M11 11.2v4.1"/><path d="M18 16v6M15 19h6"/>',
    userAdd: '<circle cx="9" cy="8" r="3.4"/><path d="M3.5 19.5c.4-3.1 2.5-4.8 5.5-4.8 1.2 0 2.2.2 3 .7M18 14v7M14.5 17.5h7"/>',
    buildingAdd: '<path d="M4.5 20V5.5L12 3l7.5 2.5V20M2.5 20h19"/><path d="M8 8h.01M12 8h.01M16 8h.01M8 12h.01M12 12h.01M16 12h.01M11 20v-4h2v4M17 16v4M15 18h4"/>',
    listAdd: '<path d="M4 6h11M4 12h8M4 18h6M18 14v8M14 18h8"/>',
    upload: '<path d="M12 15V4M7.5 8.5 12 4l4.5 4.5"/><path d="M4 15.5v3A1.5 1.5 0 0 0 5.5 20h13a1.5 1.5 0 0 0 1.5-1.5v-3"/>',
    download: '<path d="M12 4v11M7.5 10.5 12 15l4.5-4.5"/><path d="M4 16.5v2A1.5 1.5 0 0 0 5.5 20h13a1.5 1.5 0 0 0 1.5-1.5v-2"/>',
    export: '<path d="M13 4h7v7M20 4l-9 9"/><path d="M18 13v5.5a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 4 18.5v-11A1.5 1.5 0 0 1 5.5 6H11"/>',
    save: '<path d="M4 3.5h13l3.5 3.5v13H3.5v-15A1.5 1.5 0 0 1 5 3.5z"/><path d="M7 3.8v5h9v-5M7.5 20v-7h9v7"/>',
    edit: '<path d="m4 16.7-.8 4.1 4.1-.8L19 8.3 15.7 5z"/><path d="m13.8 6.9 3.3 3.3M4 20.8l3.3-.8"/>',
    trash: '<path d="M4.5 7h15M9 7V4.5h6V7M7 7l.8 13h8.4L17 7M10 10.5v6M14 10.5v6"/>',
    close: '<path d="m6 6 12 12M18 6 6 18"/>',
    check: '<path d="m5 12.5 4.4 4.2L19 7"/>',
    eye: '<path d="M2.8 12s3.3-6.2 9.2-6.2 9.2 6.2 9.2 6.2-3.3 6.2-9.2 6.2S2.8 12 2.8 12z"/><circle cx="12" cy="12" r="2.6"/>',
    image: '<rect x="3.5" y="4" width="17" height="16" rx="2"/><circle cx="9" cy="9" r="1.5"/><path d="m4.5 17 4.6-4.7 3 2.8 2.7-2.5 4.7 4.5"/>',
    imageRemove: '<rect x="3.5" y="4" width="17" height="16" rx="2"/><circle cx="9" cy="9" r="1.4"/><path d="m4.5 17 4.6-4.7 2.7 2.5M15.5 13.5l4 4M19.5 13.5l-4 4"/>',
    refresh: '<path d="M20 7v5h-5M4 17v-5h5"/><path d="M5.8 9A7 7 0 0 1 18 6.5L20 12M4 12l2 5.5A7 7 0 0 0 18.2 15"/>',
    history: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.4 2M4 7v4h4"/>',
    settings: '<path d="M4 6h16M4 12h16M4 18h16"/><circle cx="9" cy="6" r="2"/><circle cx="15" cy="12" r="2"/><circle cx="11" cy="18" r="2"/>',
    key: '<circle cx="8.2" cy="15.8" r="4.2"/><path d="m11.2 12.8 8.3-8.3 2 2-2 2 1.7 1.7-2.1 2.1-1.7-1.7-3.2 3.2"/>',
    expand: '<path d="M8 4H4v4M16 4h4v4M4 16v4h4M20 16v4h-4"/><path d="m4 8 5-5M20 8l-5-5M4 16l5 5M20 16l-5 5"/>',
    compress: '<path d="M9 4v5H4M15 4v5h5M4 15h5v5M20 15h-5v5"/><path d="m4 9 5-5M20 9l-5-5M4 15l5 5M20 15l-5 5"/>',
    grip: '<circle cx="8" cy="6" r="1"/><circle cx="16" cy="6" r="1"/><circle cx="8" cy="12" r="1"/><circle cx="16" cy="12" r="1"/><circle cx="8" cy="18" r="1"/><circle cx="16" cy="18" r="1"/>',
    fill: '<rect x="4" y="4" width="6" height="6" rx="1"/><rect x="14" y="4" width="6" height="6" rx="1"/><path d="M7 13v6M4.5 16.5 7 19l2.5-2.5M17 13v6M14.5 16.5 17 19l2.5-2.5"/>',
    users: '<circle cx="9" cy="8" r="3"/><path d="M3.5 19.5c.4-3 2.4-4.7 5.5-4.7s5.1 1.7 5.5 4.7M16 5.5a3 3 0 0 1 0 5.8M17 14.5c2.1.6 3.2 2.2 3.5 5"/>',
    left: '<path d="m15 18-6-6 6-6"/>',
    right: '<path d="m9 18 6-6-6-6"/>',
    logout: '<path d="M10 4H5.5A1.5 1.5 0 0 0 4 5.5v13A1.5 1.5 0 0 0 5.5 20H10"/><path d="M14 8l4 4-4 4M8 12h10"/>',
  };

  const iconMarkup = (name, className = 'action-icon') => `<svg class="${className}" data-svg-icon="${name}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${shapes[name] || shapes.plus}</svg>`;
  const attr = button => [button.id, button.className, button.getAttribute('aria-label'), button.title, ...[...button.attributes].filter(item => item.name.startsWith('data-')).map(item => item.name), button.dataset.action, button.dataset.view].filter(Boolean).join(' ').toLowerCase();

  function iconFor(button) {
    if (button.classList.contains('fill-handle')) return '';
    if (button.closest('.overview-month-navigation')) return '';
    if (button.hasAttribute('data-project-info-view')) return '';
    if (button.hasAttribute('data-view-unit-updates')) return '';
    const meta = attr(button), text = (button.innerText || button.textContent || '').replace(/\s+/g, ' ').trim().toLowerCase(), value = `${meta} ${text}`;
    if (button.id === 'removeDeviceScreenshot') return 'close';
    if (button.classList.contains('requirement-remove-pasted') || button.hasAttribute('data-remove-pasted-requirement')) return 'close';
    if (button.id === 'menuBtn') return 'menu';
    if (button.id === 'helpBtn') return 'help';
    if (button.id === 'logoutBtn') return 'logout';
    if (button.id === 'exportProjectStatsButton' || /export|导出/.test(value)) return 'export';
    if (/account|账号|账户/.test(value) && /add|create|添加|新增/.test(value)) return 'userAdd';
    if (/toggle.*fullscreen/.test(meta)) return /exit|退出/.test(text) ? 'compress' : 'expand';
    if (/unit-reorder|drag to reorder|拖动排序/.test(value)) return 'grip';
    if (/designer-picker|responsible designers|负责设计人员/.test(value)) return 'users';
    if (/view-screenshot|screenshot|截图/.test(value)) return /remove|删除/.test(value) ? 'imageRemove' : 'image';
    if (/record-unit-update|update units|更新单元|refresh|刷新/.test(value)) return 'refresh';
    if (/view-unit-updates|history|历史/.test(value)) return 'history';
    if (text === '×') return 'close';
    if (/reset-user|reset password|重置密码/.test(value)) return 'key';
    if (/delete|remove|删除|移除|清除/.test(value)) return 'trash';
    if (/edit|编辑|修改/.test(value)) return 'edit';
    if (/download|下载/.test(value)) return 'download';
    if (/upload|上传/.test(value)) return 'upload';
    if (/save|保存/.test(value)) return 'save';
    if (/cancel|close|关闭|取消|^×$/.test(value)) return 'close';
    if (/done|complete|完成|确定/.test(value)) return 'check';
    if (/new-project|project add|new project|新建项目/.test(value)) return 'projectAdd';
    if (/new-device|device add|add device|添加设备/.test(value)) return 'deviceAdd';
    if (/add.*person|add.*designer|添加人员|新增人员/.test(value)) return 'userAdd';
    if (/department|部门/.test(value)) return 'buildingAdd';
    if (/add.*unit|new unit|添加.*单元|新增.*单元/.test(value)) return 'listAdd';
    if (/add|new|create|添加|新增|新建|^\+|^＋/.test(value)) return 'plus';
    if (/view|preview|查看|浏览/.test(value)) return 'eye';
    if (/manage|管理/.test(value)) return 'settings';
    if (/next|下一页/.test(value)) return 'right';
    if (/previous|prev|上一页/.test(value)) return 'left';
    return '';
  }

  function decorateButton(button) {
    if (!(button instanceof HTMLButtonElement || button instanceof HTMLAnchorElement) || button.querySelector('img') || button.closest('.nav')) return;
    const seenIcons = new Set(), seenShapes = new Set();
    button.querySelectorAll('svg[data-svg-icon]').forEach(icon => {
      const name = icon.dataset.svgIcon;
      const shape = (icon.innerHTML || '').replace(/\s+/g, ' ').trim();
      if (seenIcons.has(name) || (shape && seenShapes.has(shape))) icon.remove();
      else { seenIcons.add(name); if (shape) seenShapes.add(shape); }
    });
    if (button.classList.contains('modal-close')) {
      const icons = button.querySelectorAll('[data-svg-icon]');
      if (icons.length === 1 && icons[0].dataset.svgIcon === 'close' && button.childNodes.length === 1) return;
      button.innerHTML = iconMarkup('close');
      button.classList.add('has-action-icon');
      return;
    }
    const name = iconFor(button);
    if (!name) return;
    const addIcons = ['plus', 'userAdd', 'projectAdd', 'deviceAdd', 'buildingAdd', 'listAdd'];
    if (addIcons.includes(name) && /^[＋+]/.test((button.textContent || '').trimStart())) {
      button.querySelectorAll('[data-svg-icon]').forEach(icon => icon.remove());
      button.classList.remove('has-action-icon');
      return;
    }
    for (const node of [...button.childNodes]) {
      if (node.nodeType !== Node.TEXT_NODE) continue;
      node.textContent = node.textContent.replace(/^\s*(?:[＋+✦✓×?⌕☷▦▣▤▥]\s*)+/, '');
    }
    if (button.querySelector('[data-svg-icon]')) return;
    button.insertAdjacentHTML('afterbegin', iconMarkup(name));
    button.classList.add('has-action-icon');
  }

  function decorate() {
    document.querySelectorAll('.nav button').forEach(button => {
      const view = button.dataset.view;
      const name = button.id === 'chatNav' ? 'chat' : button.id === 'meetingNav' ? 'meeting' : view === 'overview' ? 'overview' : view === 'projects' ? 'projects' : view === 'devices' ? 'devices' : view === 'admin' ? 'admin' : 'statistics';
      const host = button.querySelector('.nav-icon');
      if (host && !host.querySelector('[data-svg-icon]')) host.innerHTML = iconMarkup(name, 'nav-svg');
    });
    const brand = document.querySelector('.brand-mark');
    if (brand && !brand.querySelector('[data-svg-icon]')) brand.innerHTML = iconMarkup('paws', 'brand-svg');
    const search = document.querySelector('[data-search-icon]');
    if (search && !search.querySelector('[data-svg-icon]')) search.innerHTML = iconMarkup('search', 'search-svg');
    document.querySelectorAll('button, a.btn').forEach(decorateButton);
  }

  window.decorateWorkspaceIcons = decorate;
  decorate();
  let queued = false;
  new MutationObserver(() => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => { queued = false; decorate(); });
  }).observe(document.body, { childList: true, subtree: true, characterData: true });
})();
