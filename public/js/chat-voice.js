(() => {
  const start = document.getElementById('startVoiceCall');
  const dialog = document.getElementById('voiceCallDialog');
  const name = document.getElementById('voiceCallName');
  const status = document.getElementById('voiceCallStatus');
  const accept = document.getElementById('acceptVoiceCall');
  const decline = document.getElementById('declineVoiceCall');
  const hangUp = document.getElementById('hangUpVoiceCall');
  const audio = document.getElementById('voiceCallAudio');
  const messages = {
    unavailable: '对方当前无法接听。',
    busy: '当前有另一通语音通话。',
    declined: '通话已拒绝。',
    unanswered: '对方未接听。',
    disconnected: '语音通话连接已中断。',
    ended: '语音通话已结束。'
  };
  let current;
  let socket;
  let reconnectTimer;
  let reconnectDelay = 1000;
  let suspended = false;
  let requestId = 0;

  function show(call, text, incoming = false) {
    const focusHangUp = hangUp.hidden && dialog.open && !incoming;
    name.textContent = call.name;
    status.textContent = text;
    accept.hidden = decline.hidden = !incoming;
    hangUp.hidden = incoming;
    if (!dialog.open) dialog.showModal();
    else if (focusHangUp) hangUp.focus();
  }

  function send(message) {
    if (socket?.readyState !== WebSocket.OPEN) return false;
    socket.send(JSON.stringify(message));
    return true;
  }

  function release(call, notice) {
    if (current !== call) return;
    current = undefined;
    clearTimeout(call.timeout);
    call.controller.abort();
    call.peer?.close();
    call.stream?.getTracks().forEach(track => track.stop());
    audio.srcObject = null;
    if (dialog.open) dialog.close();
    if (notice) toast(notice);
  }

  function end(call, notice, type = 'end') {
    if (!call || current !== call) return;
    if (call.id) send({ type, id: call.id });
    release(call, notice);
  }

  function fail(call, notice = '无法建立语音通话。') {
    end(call, notice);
  }

  async function prepare(call) {
    if (!window.isSecureContext) {
      fail(call, '语音通话需要通过 HTTPS 访问工作区。');
      return false;
    }
    if (!navigator.mediaDevices?.getUserMedia || !window.RTCPeerConnection) {
      fail(call, '当前浏览器不支持语音通话。');
      return false;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
      if (current !== call) {
        stream.getTracks().forEach(track => track.stop());
        return false;
      }
      call.stream = stream;
    } catch (error) {
      fail(call, error.name === 'NotAllowedError' ? '请允许浏览器使用麦克风后再通话。' : '无法使用麦克风。');
      return false;
    }
    try {
      const response = await fetch('/api/meeting-config', { cache: 'no-store', signal: call.controller.signal });
      if (!response.ok) throw new Error('ICE configuration unavailable');
      call.iceServers = (await response.json()).iceServers;
      return current === call;
    } catch {
      fail(call, '无法读取语音通话配置。');
      return false;
    }
  }

  function describe(call) {
    if (current !== call) return;
    const { type, sdp } = call.peer.localDescription;
    if (!send({ type: 'signal', id: call.id, description: { type, sdp } })) {
      fail(call, messages.disconnected);
    }
  }

  function createPeer(call) {
    const peer = new RTCPeerConnection({ iceServers: call.iceServers });
    call.peer = peer;
    call.candidates = [];
    call.signalQueue = Promise.resolve();
    for (const track of call.stream.getAudioTracks()) peer.addTrack(track, call.stream);
    peer.onicecandidate = event => {
      if (current === call && event.candidate) {
        send({ type: 'signal', id: call.id, candidate: event.candidate.toJSON() });
      }
    };
    peer.ontrack = event => {
      if (current !== call || event.track.kind !== 'audio') return;
      audio.srcObject = event.streams[0] || new MediaStream([event.track]);
      audio.play().catch(() => {});
    };
    peer.onconnectionstatechange = () => {
      if (current !== call) return;
      if (peer.connectionState === 'connected') {
        clearTimeout(call.timeout);
        show(call, '语音通话中');
      } else if (peer.connectionState === 'disconnected') {
        clearTimeout(call.timeout);
        show(call, '正在恢复语音连接…');
        call.timeout = setTimeout(() => fail(call, messages.disconnected), 10_000);
      } else if (peer.connectionState === 'failed') {
        fail(call, messages.disconnected);
      }
    };
    call.timeout = setTimeout(() => fail(call, '语音连接超时。'), 30_000);
    return peer;
  }

  async function establish(call) {
    show(call, '正在连接语音…');
    try {
      const peer = createPeer(call);
      if (call.outgoing) {
        await peer.setLocalDescription(await peer.createOffer());
        describe(call);
      }
    } catch {
      fail(call);
    }
  }

  async function applySignal(call, message) {
    if (current !== call) return;
    const peer = call.peer;
    if (message.description) {
      await peer.setRemoteDescription(message.description);
      for (const candidate of call.candidates.splice(0)) await peer.addIceCandidate(candidate);
      if (message.description.type === 'offer') {
        await peer.setLocalDescription(await peer.createAnswer());
        describe(call);
      }
    } else if (message.candidate) {
      if (peer.remoteDescription) await peer.addIceCandidate(message.candidate);
      else call.candidates.push(message.candidate);
    }
  }

  function onSignal(message) {
    const call = current;
    if (message.type === 'incoming') {
      if (call) release(call);
      current = { id: message.id, name: message.from, controller: new AbortController() };
      show(current, '邀请你进行语音通话', true);
      return;
    }
    if (message.type === 'outgoing' || message.type === 'invite-failed') {
      if (!call?.outgoing || call.requestId !== message.requestId) {
        if (message.type === 'outgoing') send({ type: 'end', id: message.id });
        return;
      }
      if (message.type === 'invite-failed') return release(call, messages[message.reason]);
      call.id = message.id;
      show(call, '等待对方接听…');
      return;
    }
    if (!call || call.id !== message.id) return;
    if (message.type === 'ended') {
      release(call, message.reason === 'unanswered' && !call.outgoing
        ? '未接语音通话。' : messages[message.reason]);
    } else if (message.type === 'accepted' && !call.peer) {
      void establish(call);
    } else if (message.type === 'signal' && call.peer) {
      call.signalQueue = call.signalQueue.then(() => applySignal(call, message)).catch(() => fail(call));
    }
  }

  function connect() {
    if (suspended || socket) return;
    const url = new URL('/api/chat/voice', location.href);
    url.protocol = location.protocol === 'https:' ? 'wss:' : 'ws:';
    const connection = new WebSocket(url);
    socket = connection;
    connection.onopen = () => { reconnectDelay = 1000; };
    connection.onmessage = event => {
      if (socket === connection && !suspended) onSignal(JSON.parse(event.data));
    };
    connection.onclose = event => {
      if (socket !== connection) return;
      socket = undefined;
      if (current) release(current, messages.disconnected);
      if (!suspended && event.code !== 4003) {
        reconnectTimer = setTimeout(connect, reconnectDelay);
        reconnectDelay = Math.min(15_000, reconnectDelay * 2);
      }
    };
  }

  start.onclick = async () => {
    if (current || !start.dataset.contact) return;
    if (socket?.readyState !== WebSocket.OPEN) return toast('语音服务尚未连接，请稍后再试。');
    const call = {
      outgoing: true, name: start.dataset.name, contact: start.dataset.contact,
      requestId: ++requestId, controller: new AbortController()
    };
    current = call;
    show(call, '正在准备麦克风…');
    if (!await prepare(call)) return;
    if (!send({ type: 'invite', to: call.contact, requestId: call.requestId })) fail(call, messages.disconnected);
  };
  accept.onclick = async () => {
    const call = current;
    if (!call || accept.hidden) return;
    show(call, '正在准备麦克风…');
    if (await prepare(call) && !send({ type: 'accept', id: call.id })) fail(call, messages.disconnected);
  };
  decline.onclick = () => end(current, '已拒绝语音通话。', 'decline');
  hangUp.onclick = () => end(current, messages.ended);
  dialog.addEventListener('cancel', event => {
    event.preventDefault();
    if (decline.hidden) hangUp.click();
    else decline.click();
  });
  window.addEventListener('pagehide', () => {
    suspended = true;
    clearTimeout(reconnectTimer);
    if (current) end(current);
    socket?.close();
  });
  window.addEventListener('pageshow', () => {
    suspended = false;
    connect();
  });
  connect();
})();
