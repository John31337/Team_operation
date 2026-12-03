(() => {
  const button = document.getElementById('enableChatNotifications');
  const status = document.getElementById('notificationStatus');
  const preferenceKey = 'zoo-chat-desktop-notifications';
  const openPopups = new Set();
  let localPreference;
  let statusTimer;
  const supported = window.isSecureContext && 'Notification' in window;
  let account;
  let checking = false;
  let memoryCursor = 0;

  function isEnabled() {
    let preference = localPreference;
    try { preference = localStorage.getItem(preferenceKey) ?? preference; }
    catch { /* Use the in-page preference when storage is unavailable. */ }
    return supported && preference !== 'off' && Notification.permission === 'granted';
  }

  window.showChatCallNotification = (id, caller) => {
    if (!isEnabled()) return;
    try {
      const popup = new Notification(window.t('语音来电'), {
        body: caller,
        icon: '/favicon.svg',
        tag: 'zoo-voice-call-' + id,
        requireInteraction: true
      });
      openPopups.add(popup);
      popup.onclose = () => openPopups.delete(popup);
      popup.onclick = () => {
        popup.close();
        window.focus();
      };
      return () => {
        openPopups.delete(popup);
        popup.close();
      };
    } catch {
      // The in-page call dialog is still available.
    }
  };

  function setPreference(value) {
    localPreference = value;
    try { localStorage.setItem(preferenceKey, value); }
    catch { /* Use the in-page preference when storage is unavailable. */ }
    applyPreference();
  }

  function applyPreference() {
    const enabled = isEnabled();
    if (button) {
      button.setAttribute('aria-pressed', String(enabled));
      button.title = enabled ? '关闭桌面通知' : '开启桌面通知';
    }
    if (enabled) check();
    else {
      for (const popup of openPopups) popup.close();
      openPopups.clear();
    }
  }

  function showStatus(message) {
    if (!status) return;
    status.textContent = message;
    status.hidden = false;
    clearTimeout(statusTimer);
    statusTimer = setTimeout(() => { status.hidden = true; }, 6500);
  }

  function readCursor() {
    try { return Math.max(memoryCursor, Number(localStorage.getItem('zoo-chat-notification:' + account)) || 0); }
    catch { return memoryCursor; }
  }

  function writeCursor(value) {
    memoryCursor = value;
    try { localStorage.setItem('zoo-chat-notification:' + account, String(value)); }
    catch { /* In private contexts the cursor remains in memory. */ }
  }

  async function check() {
    if (!isEnabled() || checking) return;
    checking = true;
    try {
      const cursor = readCursor();
      const response = await fetch('/api/chat/notifications?since=' + cursor + (cursor ? '' : '&initial=1'), { cache: 'no-store' });
      if (!response.ok) return;
      const result = await response.json();
      if (account !== result.me) {
        account = result.me;
        memoryCursor = 0;
        // Fetch again using the new account's own cursor.
        if (cursor) {
          setTimeout(check, 0);
          return;
        }
      }
      const notify = () => {
        if (!isEnabled()) return;
        let last = readCursor();
        for (const message of result.messages) {
          if (message.id <= last) continue;
          const popup = new Notification(window.t?.(message.groupName ? '群聊 · ' : '新消息 · ') + (message.groupName || message.sender), {
            body: (message.groupName ? message.sender + '：' : '') + (message.text?.startsWith('视频会议邀请\n/workspace.html?view=meeting&room=') ? window.t('视频会议邀请') : message.text || window.t('发送了附件 ') + message.fileName).slice(0, 140),
            icon: '/favicon.svg',
            tag: 'zoo-chat-' + account + '-' + message.id
          });
          openPopups.add(popup);
          popup.onclose = () => openPopups.delete(popup);
          popup.onclick = () => {
            popup.close();
            const params = new URLSearchParams(message.groupId ? { group: message.groupId } : { contact: message.sender });
            window.focus();
            if (window.openWorkspaceChat) window.openWorkspaceChat(params);
            else {
              params.set('view', 'chat');
              location.assign('/workspace.html?' + params);
            }
          };
          last = message.id;
          writeCursor(last);
        }
      };
      if (navigator.locks) await navigator.locks.request('zoo-chat-notification:' + account, notify);
      else notify();
    } catch {
      // Unread counts remain available in the chat page when notifications fail.
    } finally {
      checking = false;
    }
  }

  if (button) {
    button.onclick = async () => {
      if (isEnabled()) {
        setPreference('off');
        showStatus('桌面通知已关闭。');
        return;
      }
      if (!supported) {
        showStatus('桌面通知需要 HTTPS，或使用本机 localhost 地址。');
        return;
      }
      button.disabled = true;
      try {
        const permission = Notification.permission === 'granted' ? 'granted' : await Notification.requestPermission();
        if (permission === 'granted') {
          setPreference('on');
          showStatus('桌面通知已开启。');
        } else {
          showStatus('请在浏览器的网站权限中允许通知。');
        }
      } catch {
        showStatus('无法启用桌面通知，请检查浏览器设置。');
      } finally {
        button.disabled = false;
      }
    };
  }
  window.addEventListener('storage', event => {
    if (event.key === preferenceKey || event.key === null) {
      localPreference = event.newValue;
      applyPreference();
    }
  });
  document.addEventListener('visibilitychange', applyPreference);
  setInterval(applyPreference, 5000);
  applyPreference();
})();
