(() => {
  let socket;
  let retry;
  let delay = 1000;
  let suspended = false;

  function connect() {
    if (suspended || socket) return;
    const url = new URL('/api/chat/presence', location.href);
    url.protocol = location.protocol === 'https:' ? 'wss:' : 'ws:';
    socket = new WebSocket(url);
    socket.onopen = () => { delay = 1000; };
    socket.onclose = event => {
      socket = undefined;
      if (!suspended && event.code !== 4003) {
        retry = setTimeout(connect, delay);
        delay = Math.min(15_000, delay * 2);
      }
    };
  }

  window.addEventListener('pagehide', () => {
    suspended = true;
    clearTimeout(retry);
    socket?.close();
  });
  window.addEventListener('pageshow', () => {
    suspended = false;
    connect();
  });
  connect();
})();
