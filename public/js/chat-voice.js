(() => {
  const starts = [
    ['voice', document.getElementById('startVoiceCall')],
    ['video', document.getElementById('startVideoCall')],
    ['screen', document.getElementById('startScreenCall')]
  ];
  const localVideo = document.getElementById('chatCallLocalVideo');
  const remoteVideo = document.getElementById('chatCallRemoteVideo');
  const relayImage = document.getElementById('chatCallRelayImage');
  const videos = document.getElementById('chatCallVideos');
  const toggleFullscreen = document.getElementById('toggleChatFullscreen');
  const toggleScreen = document.getElementById('toggleChatScreen');
  const toggleMic = document.getElementById('toggleChatMic');
  const qualityControl = document.getElementById('chatScreenQualityControl');
  const qualitySelect = document.getElementById('chatScreenQuality');
  const qualityPresets = {
    smooth: { width: 960, height: 540, fps: 30, interval: 125, jpeg: 0.65, bytes: 64 * 1024 },
    balanced: { width: 1600, height: 900, fps: 20, interval: 160, jpeg: 0.78, bytes: 128 * 1024 },
    sharp: { width: 1920, height: 1080, fps: 15, interval: 200, jpeg: 0.9, bytes: 224 * 1024 }
  };
  const labels = { voice: '语音通话', video: '视频通话', screen: '屏幕共享' };
  const dialog = document.getElementById('voiceCallDialog');
  const name = document.getElementById('voiceCallName');
  const status = document.getElementById('voiceCallStatus');
  const accept = document.getElementById('acceptVoiceCall');
  const decline = document.getElementById('declineVoiceCall');
  const hangUp = document.getElementById('hangUpVoiceCall');
  const audio = document.getElementById('voiceCallAudio');
  const messages = {
    unavailable: '对方当前无法接听。',
    busy: '当前正在通话。',
    declined: '通话已拒绝。',
    unanswered: '对方未接听。',
    disconnected: '通话连接已中断。',
    ended: '通话已结束。'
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
    updateScreenButton(call);
    updateMicButton(call);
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
    call.closeNotification?.();
    clearTimeout(call.timeout);
    clearTimeout(call.relayTimer);
    clearInterval(call.frameTimer);
    if (call.frameUrl) URL.revokeObjectURL(call.frameUrl);
    relayImage.removeAttribute('src');
    relayImage.hidden = true;
    call.controller.abort();
    call.peer?.close();
    call.stream?.getTracks().forEach(track => track.stop());
    call.screen?.stop();
    call.mic?.stop();
    audio.srcObject = null;
    showVideo(localVideo, null);
    showVideo(remoteVideo, null);
    toggleScreen.hidden = true;
    toggleMic.hidden = true;
    qualityControl.hidden = true;
    if (dialog.open) dialog.close();
    if (notice) toast(notice);
  }

  function end(call, notice, type = 'end') {
    if (!call || current !== call) return;
    if (call.id) send({ type, id: call.id });
    release(call, notice);
  }

  function fail(call, notice = '无法建立通话。') {
    end(call, notice);
  }

  async function prepare(call) {
    if (!window.isSecureContext) {
      fail(call, '通话需要通过 HTTPS 访问工作区。');
      return false;
    }
    if (!window.RTCPeerConnection || (call.mode !== 'screen' && !navigator.mediaDevices?.getUserMedia)) {
      fail(call, '当前浏览器不支持通话。');
      return false;
    }
    if (call.outgoing && call.mode === 'screen' && !await pickScreen(call)) {
      release(call);
      return false;
    }
    if (call.mode === 'screen') {
      showVideo(localVideo, call.screen);
    } else {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: call.mode === 'video' });
        if (current !== call) {
          stream.getTracks().forEach(track => track.stop());
          return false;
        }
        call.stream = stream;
        call.camera = stream.getVideoTracks()[0];
        showVideo(localVideo, call.screen || call.camera);
      } catch (error) {
        const devices = call.mode === 'video' ? '麦克风和摄像头' : '麦克风';
        fail(call, error.name === 'NotAllowedError' ? `请允许浏览器使用${devices}后再通话。` : `无法使用${devices}。`);
        return false;
      }
    }
    try {
      const response = await fetch('/api/meeting-config', { cache: 'no-store', signal: call.controller.signal });
      if (!response.ok) throw new Error('ICE configuration unavailable');
      call.iceServers = (await response.json()).iceServers || [];
      return current === call;
    } catch {
      fail(call, '无法读取通话配置。');
      return false;
    }
  }

  function showVideo(element, track) {
    if (element.srcObject?.getVideoTracks()[0] !== track || !track) {
      element.srcObject = track ? new MediaStream([track]) : null;
    }
    element.hidden = !track;
    updateFullscreenButton();
  }

  function updateFullscreenButton() {
    const fullscreen = document.fullscreenElement === videos;
    const hasPicture = !remoteVideo.hidden || !localVideo.hidden || !relayImage.hidden;
    toggleFullscreen.hidden = !hasPicture || !document.fullscreenEnabled || !videos.requestFullscreen;
    toggleFullscreen.textContent = fullscreen ? '退出全屏' : '全屏';
    if (fullscreen && !hasPicture) void document.exitFullscreen().catch(() => {});
  }

  toggleFullscreen.onclick = async () => {
    try {
      if (document.fullscreenElement === videos) await document.exitFullscreen();
      else if (current && !toggleFullscreen.hidden) await videos.requestFullscreen();
    } catch {
      if (current) toast('无法切换全屏显示。');
    }
  };
  document.addEventListener('fullscreenchange', updateFullscreenButton);

  function updateScreenButton(call) {
    toggleScreen.hidden = call.relay ? !call.outgoing : (!navigator.mediaDevices?.getDisplayMedia ||
      call.video?.currentDirection !== 'sendrecv' || call.peer.connectionState !== 'connected');
    toggleScreen.disabled = Boolean(call.changingScreen);
    toggleScreen.textContent = call.screen ? '停止共享' : '共享屏幕';
    qualityControl.hidden = !call.screen;
    qualitySelect.value = call.quality || 'balanced';
    qualitySelect.disabled = Boolean(call.changingScreen || call.changingQuality);
  }

  async function applyScreenQuality(track, preset) {
    if (!track.applyConstraints) return;
    const { width, height, fps } = preset;
    const settings = track.getSettings?.();
    const portrait = settings?.height > settings?.width;
    await track.applyConstraints({
      width: { max: portrait ? height : width },
      height: { max: portrait ? width : height },
      frameRate: { max: fps }
    });
  }

  qualitySelect.onchange = async () => {
    const call = current;
    const quality = qualitySelect.value;
    if (!call?.screen || call.changingQuality || !Object.hasOwn(qualityPresets, quality)) return;
    call.changingQuality = true;
    updateScreenButton(call);
    const track = call.screen;
    try {
      await applyScreenQuality(track, qualityPresets[quality]);
    } catch {
      if (current === call && call.screen === track && !call.relay) toast('浏览器未能调整采集画质。');
    } finally {
      call.changingQuality = false;
      if (current === call) {
        if (call.screen === track) call.quality = quality;
        updateScreenButton(call);
      }
    }
  };

  function updateMicButton(call) {
    toggleMic.hidden = call.relay || call.mode !== 'screen' || !navigator.mediaDevices?.getUserMedia ||
      call.audio?.currentDirection !== 'sendrecv' || call.peer.connectionState !== 'connected';
    toggleMic.disabled = Boolean(call.changingMic);
    toggleMic.textContent = call.mic ? '关闭麦克风' : '开启麦克风';
  }

  toggleMic.onclick = async () => {
    const call = current;
    if (!call || toggleMic.hidden || call.changingMic) return;
    call.changingMic = true;
    updateMicButton(call);
    let nextTrack;
    try {
      if (call.mic) {
        call.mic.stop();
        call.mic = undefined;
        await call.audio.sender.replaceTrack(null);
      } else {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        nextTrack = stream.getAudioTracks()[0];
        if (!nextTrack) throw new Error('Missing microphone track');
        if (current !== call) return;
        await call.audio.sender.replaceTrack(nextTrack);
        if (current !== call || nextTrack.readyState !== 'live') return;
        call.mic = nextTrack;
        nextTrack.addEventListener('ended', () => {
          if (current !== call || call.mic !== nextTrack) return;
          call.mic = undefined;
          updateMicButton(call);
        });
      }
    } catch (error) {
      if (current === call) {
        toast(error.name === 'NotAllowedError' ? '未授权使用麦克风。' : '无法切换麦克风。');
      }
    } finally {
      if (nextTrack && (current !== call || call.mic !== nextTrack)) nextTrack.stop();
      call.changingMic = false;
      if (current === call) updateMicButton(call);
    }
  };

  function announceVideo(call) {
    send({ type: 'signal', id: call.id, videoVisible: Boolean(call.video?.sender.track) });
  }

  async function stopSharing(call) {
    const track = call.screen;
    call.screen = undefined;
    track?.stop();
    if (track && call.video?.sender.track === track) {
      await call.video.sender.replaceTrack(call.camera || null);
    }
    if (current !== call) return;
    showVideo(localVideo, call.camera);
    announceVideo(call);
  }

  async function pickScreen(call) {
    if (!navigator.mediaDevices?.getDisplayMedia) {
      toast('当前浏览器不支持屏幕共享。');
      return false;
    }
    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: false });
      const track = stream.getVideoTracks()[0];
      if (current !== call || !track || track.readyState !== 'live') {
        stream.getTracks().forEach(item => item.stop());
        return false;
      }
      call.screen = track;
      track.addEventListener('ended', async () => {
        if (current !== call || call.screen !== track || call.changingScreen) return;
        if (!call.peer || call.relay || call.relayRequested) return end(call, '屏幕共享已停止。');
        call.changingScreen = true;
        updateScreenButton(call);
        try {
          await stopSharing(call);
        } catch {
          fail(call, '无法停止屏幕共享。');
        } finally {
          call.changingScreen = false;
          if (current === call) updateScreenButton(call);
        }
      });
      try {
        await applyScreenQuality(track, qualityPresets[call.quality || 'balanced']);
      } catch {
        // The relay can resize frames even if the capture source rejects the constraints.
      }
      if (current !== call || call.screen !== track) return false;
      updateScreenButton(call);
      return true;
    } catch (error) {
      if (current === call && error.name !== 'AbortError') {
        toast(error.name === 'NotAllowedError' ? '未授权或已取消屏幕共享。' : '无法共享屏幕。');
      }
      return false;
    }
  }

  toggleScreen.onclick = async () => {
    const call = current;
    if (!call || toggleScreen.hidden || call.changingScreen) return;
    if (call.relay) return end(call, '屏幕共享已停止。');
    call.changingScreen = true;
    updateScreenButton(call);
    try {
      if (call.screen) await stopSharing(call);
      else if (await pickScreen(call)) {
        await call.video.sender.replaceTrack(call.screen);
        if (current !== call) return;
        if (call.screen.readyState === 'ended') await stopSharing(call);
        else {
          showVideo(localVideo, call.screen);
          announceVideo(call);
        }
      }
    } catch {
      if (current === call) {
        try {
          await stopSharing(call);
          toast('无法切换屏幕共享。');
        } catch {
          fail(call, '无法切换屏幕共享。');
        }
      }
    } finally {
      call.changingScreen = false;
      if (current === call) updateScreenButton(call);
    }
  };

  function describe(call) {
    if (current !== call) return;
    const { type, sdp } = call.peer.localDescription;
    if (!send({ type: 'signal', id: call.id, description: { type, sdp } })) {
      return fail(call, messages.disconnected);
    }
    call.localDescriptionSent = true;
    for (const candidate of call.localCandidates.splice(0)) sendCandidate(call, candidate);
    announceVideo(call);
  }

  function sendCandidate(call, candidate) {
    send({ type: 'signal', id: call.id, candidate });
  }

  async function addCandidate(call, candidate) {
    try {
      await call.peer.addIceCandidate(candidate);
    } catch (error) {
      if (current === call) console.warn('通话无法使用一条 ICE 候选。', error.name);
    }
  }

  function connectionFailure(call) {
    if (!call.peer.remoteDescription) return '未收到对方的通话连接信息，请重试。';
    if (!call.iceServers.length) {
      return '无法建立媒体连接。请确认双方网络可以直连，跨网络时请配置 TURN 中继。';
    }
    return '无法建立媒体连接，请检查网络或 TURN 中继配置后重试。';
  }

  async function startInitialShare(call) {
    call.changingScreen = true;
    try {
      if (!call.video || !['sendrecv', 'sendonly'].includes(call.video.currentDirection)) {
        throw new Error('Video sending was not negotiated');
      }
      await call.video.sender.replaceTrack(call.screen);
      if (current !== call) return;
      if (call.screen.readyState === 'ended') await stopSharing(call);
      else announceVideo(call);
    } catch {
      if (current === call) fail(call, '连接已建立，但无法发送共享画面。');
    } finally {
      call.changingScreen = false;
      if (current === call) updateScreenButton(call);
    }
  }

  function requestScreenRelay(call) {
    if (current !== call || call.relay || call.relayRequested || !call.screen ||
        (call.peer?.connectionState === 'connected' && call.hasConnected)) return;
    if (!send({ type: 'screen-relay', id: call.id })) return;
    call.relayRequested = true;
    show(call, '正在切换到服务器转发…');
  }

  function startScreenRelay(call) {
    if (call.mode !== 'screen' || call.relay) return;
    call.relay = true;
    clearTimeout(call.timeout);
    clearTimeout(call.relayTimer);
    call.peer?.close();
    call.mic?.stop();
    call.mic = undefined;
    audio.srcObject = null;
    showVideo(remoteVideo, null);
    show(call, call.outgoing ? '正在共享屏幕（服务器转发，无音频）' : '正在等待共享画面（服务器转发）');
    if (!call.outgoing) {
      call.timeout = setTimeout(() => fail(call, '服务器未收到共享画面。'), 15_000);
      return;
    }

    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d', { alpha: false });
    if (!context || !call.screen) return fail(call, '无法通过服务器发送共享画面。');
    let encoding = false;
    let nextFrame = 0;
    const queueLimit = 256 * 1024;
    call.frameTimer = setInterval(() => {
      const now = performance.now();
      if (now < nextFrame || encoding || !localVideo.videoWidth || socket?.readyState !== WebSocket.OPEN ||
          socket.bufferedAmount > 32 * 1024) return;
      const preset = qualityPresets[call.quality || 'balanced'];
      nextFrame = now + preset.interval;
      const portrait = localVideo.videoHeight > localVideo.videoWidth;
      const scale = Math.min(1,
        (portrait ? preset.height : preset.width) / localVideo.videoWidth,
        (portrait ? preset.width : preset.height) / localVideo.videoHeight);
      const width = Math.max(1, Math.round(localVideo.videoWidth * scale));
      const height = Math.max(1, Math.round(localVideo.videoHeight * scale));
      encoding = true;
      function encode(sizeScale, jpeg, retry) {
        canvas.width = Math.max(1, Math.round(width * sizeScale));
        canvas.height = Math.max(1, Math.round(height * sizeScale));
        context.drawImage(localVideo, 0, 0, canvas.width, canvas.height);
        canvas.toBlob(frame => {
          if (current === call && call.relay && frame) {
            if (frame.size > preset.bytes && retry) {
              const smaller = Math.min(0.85, Math.sqrt(preset.bytes / frame.size) * 0.9);
              return encode(smaller, jpeg * 0.85, false);
            }
            if (frame.size <= preset.bytes && socket?.readyState === WebSocket.OPEN &&
                socket.bufferedAmount + frame.size <= queueLimit) socket.send(frame);
          }
          encoding = false;
        }, 'image/jpeg', jpeg);
      }
      encode(1, preset.jpeg, true);
    }, 40);
  }

  function showRelayFrame(frame) {
    const call = current;
    if (!call?.relay || call.outgoing) return;
    clearTimeout(call.timeout);
    const firstFrame = relayImage.hidden;
    if (firstFrame) status.textContent = '正在接收共享画面（服务器转发，无音频）';
    const previous = call.frameUrl;
    call.frameUrl = URL.createObjectURL(new Blob([frame], { type: 'image/jpeg' }));
    relayImage.src = call.frameUrl;
    relayImage.hidden = false;
    if (firstFrame) updateFullscreenButton();
    if (previous) URL.revokeObjectURL(previous);
  }

  function createPeer(call) {
    const peer = new RTCPeerConnection({ iceServers: call.iceServers });
    call.peer = peer;
    call.candidates = [];
    call.localCandidates = [];
    call.signalQueue = Promise.resolve();
    for (const track of call.stream?.getAudioTracks() || []) peer.addTrack(track, call.stream);
    peer.onicecandidate = event => {
      if (current !== call || !event.candidate) return;
      const candidate = event.candidate.toJSON();
      if (call.localDescriptionSent) sendCandidate(call, candidate);
      else call.localCandidates.push(candidate);
    };
    peer.ontrack = event => {
      if (current !== call || call.relay) return;
      if (event.track.kind === 'video') {
        call.remoteTrack = event.track;
        showVideo(remoteVideo, call.remoteVideoVisible ? event.track : null);
        return;
      }
      audio.srcObject = new MediaStream([event.track]);
      audio.play().catch(() => {});
    };
    peer.onconnectionstatechange = () => {
      if (current !== call || call.relay || call.relayRequested) return;
      if (peer.connectionState === 'connected') {
        clearTimeout(call.timeout);
        clearTimeout(call.relayTimer);
        if (call.screen && !call.hasConnected) void startInitialShare(call);
        call.hasConnected = true;
        show(call, call.mode === 'screen' ? '通话中' : `${labels[call.mode]}中`);
      } else if (peer.connectionState === 'disconnected') {
        clearTimeout(call.timeout);
        show(call, '正在恢复通话连接…');
        call.timeout = setTimeout(() => fail(call, messages.disconnected), 10_000);
      } else if (peer.connectionState === 'failed') {
        if (call.mode === 'screen' && !call.hasConnected) {
          if (call.outgoing) requestScreenRelay(call);
        } else fail(call, call.hasConnected ? messages.disconnected : connectionFailure(call));
      }
    };
    call.timeout = setTimeout(() => fail(call, connectionFailure(call)), 30_000);
    if (call.mode === 'screen' && call.outgoing) {
      call.relayTimer = setTimeout(() => requestScreenRelay(call), 8_000);
    }
    return peer;
  }

  async function establish(call) {
    show(call, '正在连接…');
    try {
      const peer = createPeer(call);
      if (call.outgoing) {
        if (call.mode === 'screen') call.audio = peer.addTransceiver('audio', { direction: 'sendrecv' });
        call.video = peer.addTransceiver(call.camera || 'video', { direction: 'sendrecv' });
        await peer.setLocalDescription(await peer.createOffer());
        describe(call);
      }
    } catch {
      fail(call);
    }
  }

  async function applySignal(call, message) {
    if (current !== call || call.relay) return;
    const peer = call.peer;
    if (message.description) {
      await peer.setRemoteDescription(message.description);
      for (const candidate of call.candidates.splice(0)) await addCandidate(call, candidate);
      if (message.description.type === 'offer') {
        const transceivers = peer.getTransceivers();
        if (call.mode === 'screen') {
          call.audio = transceivers.find(item => item.receiver.track.kind === 'audio');
          if (call.audio) call.audio.direction = 'sendrecv';
        }
        call.video = transceivers.find(item => item.receiver.track.kind === 'video');
        if (call.video) {
          call.video.direction = 'sendrecv';
          await call.video.sender.replaceTrack(call.camera || null);
        }
        await peer.setLocalDescription(await peer.createAnswer());
        describe(call);
      }
    } else if (typeof message.videoVisible === 'boolean') {
      call.remoteVideoVisible = message.videoVisible;
      showVideo(remoteVideo, message.videoVisible ? call.remoteTrack : null);
    } else if (message.candidate) {
      if (peer.remoteDescription) await addCandidate(call, message.candidate);
      else call.candidates.push(message.candidate);
    }
  }

  function onSignal(message) {
    const call = current;
    if (message.type === 'incoming') {
      if (call) release(call);
      const mode = Object.hasOwn(labels, message.mode) ? message.mode : 'voice';
      current = { id: message.id, name: message.from, mode, controller: new AbortController() };
      show(current, `邀请你进行${labels[mode]}`, true);
      if (mode === 'voice') current.closeNotification = window.showChatCallNotification?.(message.id, message.from);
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
        ? `未接${labels[call.mode]}邀请。` : messages[message.reason]);
    } else if (message.type === 'screen-relay') {
      startScreenRelay(call);
    } else if (message.type === 'accepted' && !call.peer) {
      void establish(call);
    } else if (message.type === 'signal' && call.peer) {
      call.signalQueue = call.signalQueue.then(() => applySignal(call, message)).catch(() => {
        if (!call.relay) fail(call);
      });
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
      if (socket !== connection || suspended) return;
      if (typeof event.data === 'string') onSignal(JSON.parse(event.data));
      else showRelayFrame(event.data);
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

  for (const [mode, start] of starts) {
    start.onclick = async () => {
      if (current || !start.dataset.contact) return;
      if (socket?.readyState !== WebSocket.OPEN) return toast('通话服务尚未连接，请稍后再试。');
      const call = {
        mode, outgoing: true, name: start.dataset.name, contact: start.dataset.contact,
        requestId: ++requestId, controller: new AbortController()
      };
      current = call;
      show(call, mode === 'screen' ? '请选择要共享的屏幕或窗口…' : '正在准备通话设备…');
      if (!await prepare(call)) return;
      if (!send({ type: 'invite', to: call.contact, requestId: call.requestId, mode })) {
        fail(call, messages.disconnected);
      }
    };
  }
  accept.onclick = async () => {
    const call = current;
    if (!call || accept.hidden) return;
    call.closeNotification?.();
    call.closeNotification = undefined;
    show(call, call.mode === 'screen' ? '正在接听屏幕共享…' : '正在准备通话设备…');
    if (await prepare(call) && !send({ type: 'accept', id: call.id })) fail(call, messages.disconnected);
  };
  decline.onclick = () => end(current, '已拒绝通话邀请。', 'decline');
  hangUp.onclick = () => end(current, messages.ended);
  dialog.addEventListener('cancel', event => {
    event.preventDefault();
    if (document.fullscreenElement === videos) {
      void document.exitFullscreen().catch(() => {});
      return;
    }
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
