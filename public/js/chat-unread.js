(() => {
  const nav = document.getElementById('chatNav');
  const badge = document.getElementById('chatUnreadBadge');
  if (!nav || !badge) return;
  let refreshing = false;
  let queued = false;
  let shown = 0;
  let useConversationCounts = false;

  function render(unread) {
    if (shown === unread) return;
    shown = unread;
    badge.hidden = unread === 0;
    badge.textContent = unread > 99 ? '99+' : String(unread);
    nav.setAttribute('aria-label', unread ? '聊天，' + unread + ' 条未读消息' : '聊天');
  }

  const read = path => fetch('/api/chat/' + path, { cache: 'no-store' });
  const isJson = response => response.headers.get('content-type')?.includes('application/json');

  async function getUnread() {
    if (!useConversationCounts) {
      const response = await read('unread');
      if (response.status === 401) return 0;
      if (response.ok && isJson(response)) return (await response.json()).unread;
      if (response.status !== 404 && !response.ok) return;
      useConversationCounts = true;
    }
    // Older servers supply the same counts in the directory and group list.
    const [directory, groupList] = await Promise.all([read('contacts'), read('groups')]);
    if (directory.status === 401 || groupList.status === 401) return 0;
    if (!directory.ok || !isJson(directory)) return;
    const { contacts } = await directory.json();
    const { groups } = groupList.ok && isJson(groupList) ? await groupList.json() : { groups: [] };
    return [...contacts.filter(contact => contact.status !== 'disabled'), ...groups]
      .reduce((total, conversation) => total + (conversation.unread || 0), 0);
  }

  async function refresh() {
    if (refreshing) {
      queued = true;
      return;
    }
    if (document.hidden) return;
    refreshing = true;
    try {
      const unread = await getUnread();
      if (Number.isSafeInteger(unread) && unread >= 0) render(unread);
    } catch {
      // Keep the last known count until the server is reachable again.
    } finally {
      refreshing = false;
      if (queued) {
        queued = false;
        refresh();
      }
    }
  }

  document.addEventListener('zoo-chat-read', refresh);
  document.addEventListener('visibilitychange', refresh);
  setInterval(refresh, 5000);
  refresh();
})();
