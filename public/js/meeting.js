(() => {
  const roomPattern = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/;
  const params = new URLSearchParams(location.search);
  const panel = document.getElementById('view-meeting');
  const lobby = document.getElementById('meetingLobby');
  const createForm = document.getElementById('meetingCreateForm');
  const createButton = document.getElementById('meetingCreate');
  const invitees = document.getElementById('meetingInvitees');
  const invitations = document.getElementById('meetingInvitations');
  const invitationsStatus = document.getElementById('meetingInvitationsStatus');
  const leave = document.getElementById('meetingLeave');
  const invite = document.getElementById('meetingInvite');
  const play = document.getElementById('meetingPlay');
  const share = document.getElementById('meetingScreenShare');
  const sharedScreen = document.getElementById('meetingScreen');
  const screenCaption = document.getElementById('meetingScreenCaption');
  const screenPreview = document.getElementById('meetingScreenPreview');
  const screenImage = document.getElementById('meetingScreenImage');
  const participants = document.getElementById('meetingParticipants');
  const inviteFallback = document.getElementById('meetingInviteFallback');
  const inviteUrl = document.getElementById('meetingInviteUrl');
  const statusLine = document.getElementById('meetingStatus');
  const controls = {
    audio: { button: document.getElementById('meetingMicrophone'), name: '麦克风' },
    video: { button: document.getElementById('meetingCamera'), name: '摄像头' }
  };
  const fromInvite = params.get('view') === 'meeting';
  const requestedRoom = fromInvite ? params.get('room') : null;
  let room = requestedRoom || '';
  let wasOpen = false;
  let initialized = false;
  let activeCall;
  let starting = false;
  let supportsMeetings = false;
  let lobbyLoaded = false;
  let lobbyLoading = false;
  let usersKey;
  let invitationsKey;
  const showStatus = message => { statusLine.textContent = message; };

  function meetingUrl(target = room) {
    const url = new URL('/workspace.html?view=meeting', location.href);
    if (target) url.searchParams.set('room', target);
    return url;
  }

  function syncLocation() {
    const open = !panel.classList.contains('hidden');
    if (!open && !wasOpen) return;
    const url = new URL(location.href);
    if (open) {
      url.searchParams.set('view', 'meeting');
      url.searchParams.delete('contact');
      url.searchParams.delete('group');
      if (room) url.searchParams.set('room', room);
      else url.searchParams.delete('room');
    } else {
      if (url.searchParams.get('view') === 'meeting') url.searchParams.delete('view');
      url.searchParams.delete('room');
    }
    if (url.href !== location.href) history.replaceState(null, '', url);
    const justOpened = open && !wasOpen;
    wasOpen = open;
    if (open && !initialized) {
      initialized = true;
      if (!window.isSecureContext) {
        showStatus('请通过 HTTPS 地址打开会议。仅在本机测试时，可使用 localhost。');
      } else if (!navigator.mediaDevices?.getUserMedia || !window.RTCPeerConnection) {
        showStatus('此浏览器不支持视频会议，请换用其他浏览器。');
      } else {
        supportsMeetings = true;
        if (requestedRoom !== null && !roomPattern.test(room)) {
          showStatus('会议链接无效，请向发起人索取正确的链接。');
        } else {
          showStatus('加入后可按需开启麦克风和摄像头。');
        }
      }
      updateControls();
    }
    if (justOpened) void loadLobby();
  }

  async function loadLobby() {
    if (lobbyLoading || activeCall || !wasOpen) return;
    lobbyLoading = true;
    try {
      const response = await fetch('/api/meetings', { cache: 'no-store' });
      if (response.status === 401) return login();
      if (!response.ok) throw new Error('Meeting lobby unavailable');
      const data = await response.json();

      const nextUsersKey = JSON.stringify(data.users);
      if (usersKey !== nextUsersKey) {
        usersKey = nextUsersKey;
        const checked = new Set([...invitees.querySelectorAll('input:checked')].map(input => input.value));
        invitees.replaceChildren(...data.users.map(({ id, name }) => {
          const input = document.createElement('input');
          input.type = 'checkbox';
          input.name = 'users';
          input.value = id;
          input.checked = checked.has(id);
          const label = document.createElement('label');
          label.setAttribute('data-i18n-preserve', '');
          label.append(input, name === id ? id : name + '（' + id + '）');
          return label;
        }));
      }

      const nextInvitationsKey = JSON.stringify(data.invitations);
      if (invitationsKey !== nextInvitationsKey) {
        invitationsKey = nextInvitationsKey;
        invitations.replaceChildren(...data.invitations.map(({ id, owner, createdAt }) => {
          const row = document.createElement('li');
          const ownerName = document.createElement('span');
          ownerName.setAttribute('data-i18n-preserve', '');
          ownerName.textContent = owner;
          const time = document.createElement('time');
          time.dateTime = createdAt;
          time.dataset.chatTimestamp = '';
          const link = document.createElement('a');
          link.href = meetingUrl(id).href;
          link.textContent = '加入会议';
          link.onclick = event => {
            if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
            event.preventDefault();
            void start(id);
          };
          row.append(ownerName, time, link);
          return row;
        }));
      }
      invitationsStatus.textContent = data.invitations.length ? '' : '暂无会议邀请。';
      lobbyLoaded = true;
    } catch {
      invitationsStatus.textContent = '无法读取会议邀请，请重试。';
    } finally {
      lobbyLoading = false;
      updateControls();
    }
  }

  function updateControls() {
    const connected = Boolean(activeCall?.joined);
    lobby.hidden = Boolean(activeCall);
    createButton.disabled = !supportsMeetings || !lobbyLoaded || starting;
    invite.hidden = !connected;
    leave.hidden = !activeCall;
    const presenter = activeCall?.presenter;
    const sharing = Boolean(presenter && presenter.id === activeCall.self);
    share.hidden = !connected || !activeCall.self || !navigator.mediaDevices?.getDisplayMedia;
    share.disabled = Boolean(activeCall?.pickingScreen || activeCall?.screenPending || (presenter && !sharing));
    share.textContent = sharing ? '停止共享' : '共享屏幕';
    for (const [kind, { button, name }] of Object.entries(controls)) {
      const enabled = Boolean(activeCall?.tracks.get(kind));
      button.hidden = !connected;
      button.textContent = (enabled ? '关闭' : '开启') + name;
      button.setAttribute('aria-pressed', String(enabled));
    }
  }

  function makeTile(name, muted = false) {
    const tile = document.createElement('figure');
    const video = document.createElement('video');
    video.autoplay = true;
    video.playsInline = true;
    video.muted = muted;
    const label = document.createElement('figcaption');
    label.textContent = name;
    tile.append(video, label);
    participants.append(tile);
    return { tile, video, label };
  }

  function send(call, to, signal) {
    if (call.socket.readyState === WebSocket.OPEN) {
      call.socket.send(JSON.stringify({ to, ...signal }));
    }
  }

  function sendRelayFrame(call, kind, payload = new Uint8Array()) {
    if (activeCall !== call || call.socket.readyState !== WebSocket.OPEN ||
        call.socket.bufferedAmount + payload.byteLength > 176 * 1024) return;
    const frame = new Uint8Array(1 + payload.byteLength);
    frame[0] = kind;
    frame.set(payload, 1);
    call.socket.send(frame);
  }

  function startFrameCapture(call, video, options) {
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d', { alpha: false });
    if (!context) return;
    let encoding = false;
    let lastFrame;
    let lastSent = 0;
    return setInterval(() => {
      if (!options.active() || encoding || !video.videoWidth || call.socket.bufferedAmount > 48 * 1024) return;
      const portrait = video.videoHeight > video.videoWidth;
      const scale = Math.min(1, (portrait ? options.height : options.width) / video.videoWidth,
        (portrait ? options.width : options.height) / video.videoHeight);
      const width = video.videoWidth * scale;
      const height = video.videoHeight * scale;
      encoding = true;
      function encode(shrink) {
        canvas.width = Math.max(1, Math.round(width * shrink));
        canvas.height = Math.max(1, Math.round(height * shrink));
        context.drawImage(video, 0, 0, canvas.width, canvas.height);
        canvas.toBlob(async blob => {
          if (blob && blob.size > options.maxBytes && shrink === 1 && options.active()) {
            return encode(Math.min(0.8, Math.sqrt(options.maxBytes / blob.size) * 0.9));
          }
          try {
            if (blob && blob.size <= options.maxBytes && options.active()) {
              const bytes = new Uint8Array(await blob.arrayBuffer());
              if (!options.active()) return;
              const now = Date.now();
              if (options.kind === 4 && now - lastSent < 2_000 && lastFrame?.length === bytes.length &&
                  bytes.every((byte, index) => byte === lastFrame[index])) return;
              sendRelayFrame(call, options.kind, bytes);
              lastFrame = bytes;
              lastSent = now;
            }
          } catch {
            // Drop this frame and try again on the next tick.
          } finally {
            encoding = false;
          }
        }, 'image/jpeg', options.quality);
      }
      encode(1);
    }, options.interval);
  }

  function clearScreenImage(call) {
    if (call.screenUrl) URL.revokeObjectURL(call.screenUrl);
    call.screenUrl = undefined;
    screenImage.removeAttribute('src');
    screenImage.hidden = true;
  }

  function stopScreenCapture(call) {
    clearInterval(call.screenTimer);
    call.screenTimer = undefined;
    const track = call.screenTrack;
    call.screenTrack = undefined;
    track?.stop();
    screenPreview.srcObject = null;
    screenPreview.hidden = true;
  }

  function updatePresenter(call, presenter) {
    call.presenter = presenter;
    call.screenPending = false;
    clearScreenImage(call);
    sharedScreen.hidden = !presenter;
    if (presenter && presenter.id === call.self) {
      const track = call.screenTrack;
      if (track?.readyState === 'live') {
        screenCaption.textContent = '你正在共享屏幕';
      } else {
        stopScreenCapture(call);
        send(call, undefined, { type: 'screen-stop' });
        showStatus('无法发送共享画面。');
      }
    } else {
      const lostRequest = Boolean(presenter && call.screenTrack);
      stopScreenCapture(call);
      if (presenter) screenCaption.textContent = presenter.name + '正在共享屏幕';
      if (lostRequest) showStatus('已有参会者正在共享屏幕。');
    }
    syncMeetingScreen(call);
    updateControls();
  }

  function screenTransceiver(peer) {
    return peer.pc.getTransceivers().filter(item => item.receiver.track.kind === 'video')[1];
  }

  function syncMeetingScreen(call) {
    const presenter = call.presenter;
    const localPresenter = presenter?.id === call.self && Boolean(presenter);
    const screen = localPresenter && call.screenTrack;
    const presenterPeer = presenter && call.peers.get(presenter.id);
    const presenterConnected = presenterPeer && !presenterPeer.relay && presenterPeer.pc.connectionState === 'connected';
    const remoteTrack = presenterConnected && screenTransceiver(presenterPeer)?.receiver.track;
    if (presenterConnected && !remoteTrack) requestRelay(call, presenterPeer, true);
    const preview = screen || remoteTrack;
    if (screenPreview.srcObject?.getVideoTracks()[0] !== preview || !preview) {
      screenPreview.srcObject = preview ? new MediaStream([preview]) : null;
    }
    screenPreview.hidden = !preview;
    if (preview) clearScreenImage(call);

    const relayNeeded = screen && [...call.peers.values()].some(peer => peer.relay);
    if (relayNeeded && !call.screenTimer) {
      call.screenTimer = startFrameCapture(call, screenPreview, {
        kind: 4, width: 1280, height: 720, quality: 0.76, maxBytes: 80 * 1024, interval: 250,
        active: () => call.screenTrack === screen && Boolean(call.screenTimer)
      });
    } else if (!relayNeeded && call.screenTimer) {
      clearInterval(call.screenTimer);
      call.screenTimer = undefined;
    }

    for (const peer of call.peers.values()) {
      if (peer.relay) continue;
      const sender = screenTransceiver(peer)?.sender;
      const track = screen || null;
      if (sender && sender.track !== track) {
        void sender.replaceTrack(track).catch(() => {
          if (track && call.screenTrack === track) requestRelay(call, peer, true);
        });
      } else if (!sender && track && peer.pc.connectionState === 'connected') {
        requestRelay(call, peer, true);
      }
    }
  }

  share.onclick = async () => {
    const call = activeCall;
    if (!call?.joined || share.disabled || share.hidden) return;
    if (call.presenter && call.presenter.id === call.self) {
      stopScreenCapture(call);
      call.screenPending = true;
      send(call, undefined, { type: 'screen-stop' });
      updateControls();
      return;
    }

    call.pickingScreen = true;
    updateControls();
    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: false });
      const track = stream.getVideoTracks()[0];
      if (activeCall !== call || call.presenter || track?.readyState !== 'live') {
        stream.getTracks().forEach(item => item.stop());
        if (activeCall === call && call.presenter) showStatus('已有参会者正在共享屏幕。');
        return;
      }
      call.screenTrack = track;
      track.addEventListener('ended', () => {
        if (activeCall !== call || call.screenTrack !== track) return;
        stopScreenCapture(call);
        call.screenPending = true;
        send(call, undefined, { type: 'screen-stop' });
        updateControls();
      });
      call.screenPending = true;
      send(call, undefined, { type: 'screen-start' });
    } catch (error) {
      if (activeCall === call && !['NotAllowedError', 'AbortError'].includes(error.name)) {
        showStatus('无法打开屏幕共享，请检查浏览器设置。');
      }
    } finally {
      call.pickingScreen = false;
      if (activeCall === call) updateControls();
    }
  };

  function syncRelayMedia(call) {
    const relayActive = [...call.peers.values()].some(peer => peer.relay);
    const camera = relayActive && call.tracks.get('video');
    if (camera && !call.cameraTimer) {
      call.cameraTimer = startFrameCapture(call, call.localVideo, {
        kind: 1, width: 640, height: 360, quality: 0.62, maxBytes: 48 * 1024, interval: 200,
        active: () => call.tracks.get('video') === camera
      });
    } else if (!camera && call.cameraTimer) {
      clearInterval(call.cameraTimer);
      call.cameraTimer = undefined;
      sendRelayFrame(call, 3);
    }

    const microphone = relayActive && call.tracks.get('audio');
    if (!microphone) {
      call.audioSource?.disconnect();
      call.audioCapture?.disconnect();
      call.audioSource = call.audioCapture = undefined;
    } else if (!call.audioSource && call.audioContext?.audioWorklet) {
      const audioContext = call.audioContext;
      call.worklet ||= audioContext.audioWorklet.addModule('/js/meeting-audio-worklet.js?v=1');
      void call.worklet.then(() => {
        if (activeCall !== call || call.audioSource || call.tracks.get('audio') !== microphone ||
            ![...call.peers.values()].some(peer => peer.relay)) return;
        const source = audioContext.createMediaStreamSource(new MediaStream([microphone]));
        const capture = new AudioWorkletNode(audioContext, 'meeting-audio-capture');
        capture.port.onmessage = ({ data }) => {
          if (call.audioCapture === capture && call.tracks.get('audio') === microphone) {
            sendRelayFrame(call, 2, new Uint8Array(data.buffer));
          }
        };
        source.connect(capture).connect(audioContext.destination);
        call.audioSource = source;
        call.audioCapture = capture;
      }).catch(() => {
        if (activeCall === call) showStatus('无法开启会议音频转发，请重新加入会议。');
      });
    }
  }

  function showRelayFrame(call, data) {
    if (activeCall !== call || data.byteLength < 37) return;
    const memberId = new TextDecoder().decode(new Uint8Array(data, 0, 36));
    const kind = new Uint8Array(data, 36, 1)[0];
    if (kind === 4 && memberId === call.presenter?.id && call.peers.get(memberId)?.relay) {
      if (call.screenUrl) URL.revokeObjectURL(call.screenUrl);
      call.screenUrl = URL.createObjectURL(new Blob([new Uint8Array(data, 37)], { type: 'image/jpeg' }));
      screenImage.src = call.screenUrl;
      screenImage.hidden = false;
      return;
    }
    const peer = call.peers.get(memberId);
    if (!peer?.relay) return;
    if (kind === 1) {
      if (peer.imageUrl) URL.revokeObjectURL(peer.imageUrl);
      peer.imageUrl = URL.createObjectURL(new Blob([new Uint8Array(data, 37)], { type: 'image/jpeg' }));
      peer.image.src = peer.imageUrl;
      peer.image.hidden = false;
      peer.view.video.hidden = true;
    } else if (kind === 3) {
      clearRelayImage(peer);
    } else if (kind === 2 && data.byteLength === 1317 && call.audioContext) {
      const context = call.audioContext;
      if (context.state !== 'running') {
        play.hidden = false;
        return;
      }
      if (peer.audioTime > context.currentTime + 0.25) return;
      const buffer = context.createBuffer(1, 640, 16000);
      const samples = buffer.getChannelData(0);
      const packet = new DataView(data, 37);
      for (let i = 0; i < samples.length; i++) samples[i] = packet.getInt16(i * 2, true) / 32768;
      const source = context.createBufferSource();
      source.buffer = buffer;
      source.connect(context.destination);
      const start = Math.max(context.currentTime + 0.02, peer.audioTime || 0);
      source.start(start);
      peer.audioTime = start + buffer.duration;
    }
  }

  function clearRelayImage(peer) {
    if (!peer.image) return;
    if (peer.imageUrl) URL.revokeObjectURL(peer.imageUrl);
    peer.imageUrl = undefined;
    peer.image.removeAttribute('src');
    peer.image.hidden = true;
    peer.view.video.hidden = false;
  }

  function requestRelay(call, peer, force = false) {
    if (activeCall === call && call.peers.get(peer.member.id) === peer && !peer.relay &&
        (force || peer.pc.connectionState !== 'connected')) {
      if (peer.relayRequested) return;
      peer.relayRequested = true;
      send(call, peer.member.id, { type: 'relay' });
      peer.view.label.textContent = peer.member.name + ' · 正在切换到服务器转发';
    }
  }

  function addPeer(call, member) {
    const pc = new RTCPeerConnection({ iceServers: call.iceServers });
    const view = makeTile(member.name + ' · 连接中');
    const stream = new MediaStream();
    const peer = { pc, view, member, candidates: [] };
    peer.relayTimer = setTimeout(() => requestRelay(call, peer), 8_000);
    call.peers.set(member.id, peer);
    view.video.srcObject = stream;
    pc.ontrack = event => {
      if (peer.relay || activeCall !== call) return;
      if (event.transceiver === screenTransceiver(peer)) {
        syncMeetingScreen(call);
        return;
      }
      stream.addTrack(event.track);
      view.video.play().catch(() => {
        if (activeCall === call && call.peers.get(member.id) === peer) play.hidden = false;
      });
    };
    pc.onicecandidate = event => {
      if (event.candidate) send(call, member.id, { candidate: event.candidate.toJSON() });
    };
    pc.onconnectionstatechange = () => {
      if (peer.relay || activeCall !== call) return;
      if (pc.connectionState === 'connected') {
        clearTimeout(peer.relayTimer);
        syncMeetingScreen(call);
      }
      if (pc.connectionState === 'failed') requestRelay(call, peer);
      if (pc.connectionState === 'disconnected') {
        clearTimeout(peer.relayTimer);
        peer.relayTimer = setTimeout(() => requestRelay(call, peer), 8_000);
      }
      const states = { disconnected: ' · 连接中断' };
      if (pc.connectionState !== 'failed') {
        view.label.textContent = member.name + (pc.connectionState === 'connected' ? '' : states[pc.connectionState] || ' · 连接中');
      }
    };
    return peer;
  }

  function syncSenders(call, peer) {
    const screen = screenTransceiver(peer);
    return Promise.all(peer.pc.getTransceivers().map(transceiver => {
      if (transceiver === screen) {
        const track = call.presenter?.id === call.self ? call.screenTrack : null;
        return transceiver.sender.replaceTrack(track || null);
      }
      return transceiver.sender.replaceTrack(call.tracks.get(transceiver.receiver.track.kind) || null);
    }));
  }

  async function receive(call, message) {
    if (activeCall !== call) return;
    if (message.type === 'joined') {
      call.joined = true;
      call.isHost = message.isHost;
      call.self = message.self;
      updatePresenter(call, message.presenter);
      for (const member of message.members) {
        if (activeCall !== call) return;
        const peer = addPeer(call, member);
        for (const kind of ['audio', 'video', 'video']) peer.pc.addTransceiver(kind, { direction: 'sendrecv' });
        await syncSenders(call, peer);
        await peer.pc.setLocalDescription(await peer.pc.createOffer());
        send(call, member.id, { description: peer.pc.localDescription });
      }
    } else if (message.type === 'member') {
      addPeer(call, message.member);
    } else if (message.type === 'left') {
      const peer = call.peers.get(message.id);
      if (peer) {
        clearTimeout(peer.relayTimer);
        clearRelayImage(peer);
        peer.pc.close();
        peer.view.tile.remove();
        call.peers.delete(message.id);
        syncRelayMedia(call);
        syncMeetingScreen(call);
      }
    } else if (message.type === 'screen-state') {
      updatePresenter(call, message.presenter);
      return;
    } else if (message.type === 'relay') {
      const peer = call.peers.get(message.from);
      if (!peer || peer.relay) return;
      peer.relay = true;
      clearTimeout(peer.relayTimer);
      peer.pc.close();
      peer.view.video.srcObject = null;
      peer.image = document.createElement('img');
      peer.image.hidden = true;
      peer.image.alt = peer.member.name + '的摄像头画面';
      peer.view.tile.prepend(peer.image);
      peer.view.label.textContent = peer.member.name + ' · 服务器转发';
      if (call.audioContext?.state === 'suspended') play.hidden = false;
      syncRelayMedia(call);
      syncMeetingScreen(call);
      return;
    } else if (message.type === 'signal') {
      const peer = call.peers.get(message.from);
      if (!peer || peer.relay) return;
      if (message.description) {
        await peer.pc.setRemoteDescription(message.description);
        for (const candidate of peer.candidates.splice(0)) await peer.pc.addIceCandidate(candidate);
        if (message.description.type === 'offer') {
          for (const transceiver of peer.pc.getTransceivers()) transceiver.direction = 'sendrecv';
          await syncSenders(call, peer);
          await peer.pc.setLocalDescription(await peer.pc.createAnswer());
          send(call, message.from, { description: peer.pc.localDescription });
        }
      } else if (peer.pc.remoteDescription) {
        await peer.pc.addIceCandidate(message.candidate);
      } else {
        peer.candidates.push(message.candidate);
      }
      return;
    }
    if (activeCall === call) {
      showStatus(call.peers.size ? `${call.peers.size + 1} 人在会议中` : '已加入会议。复制邀请链接，邀请同事加入。');
    }
  }

  function finish(message) {
    const call = activeCall;
    if (!call) return;
    activeCall = null;
    if (call.socket.readyState < WebSocket.CLOSING) call.socket.close();
    clearInterval(call.cameraTimer);
    stopScreenCapture(call);
    clearScreenImage(call);
    sharedScreen.hidden = true;
    void call.audioContext?.close().catch(() => {});
    for (const peer of call.peers.values()) {
      clearTimeout(peer.relayTimer);
      clearRelayImage(peer);
      peer.pc.close();
    }
    for (const track of call.tracks.values()) track.stop();
    participants.replaceChildren();
    inviteFallback.hidden = true;
    play.hidden = true;
    updateControls();
    showStatus(message);
    void loadLobby();
  }

  function login() {
    location.replace('/login.html' + (roomPattern.test(room) ? '?meeting=' + room : '?meeting=1'));
  }

  async function loadConfig() {
    const response = await fetch('/api/meeting-config', { cache: 'no-store' });
    if (response.status === 401) {
      login();
      return;
    }
    if (!response.ok) throw new Error('Meeting configuration unavailable');
    return response.json();
  }

  async function start(targetRoom, selectedUsers) {
    if (activeCall || starting || !supportsMeetings) return;
    starting = true;
    if (targetRoom && roomPattern.test(targetRoom)) {
      room = targetRoom;
      if (wasOpen) syncLocation();
    }
    updateControls();
    showStatus(selectedUsers ? '正在创建会议…' : '正在加入会议…');
    let audioContext;
    try {
      if (window.AudioContext) {
        try {
          audioContext = new AudioContext();
          void audioContext.resume().catch(() => {});
        } catch {
          // Direct WebRTC audio remains available without a relay audio context.
        }
      }
      const config = await loadConfig();
      if (!config) {
        void audioContext?.close().catch(() => {});
        return;
      }
      if (selectedUsers) {
        const response = await fetch('/api/meetings', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ users: selectedUsers })
        });
        if (response.status === 401) {
          void audioContext?.close().catch(() => {});
          login();
          return;
        }
        if (!response.ok) {
          const body = await response.json().catch(() => ({}));
          throw new Error(body.error || '无法创建会议，请重试。');
        }
        targetRoom = (await response.json()).room;
        createForm.reset();
      }
      if (!roomPattern.test(targetRoom || '')) throw new Error('会议链接无效，请向发起人索取正确的链接。');
      room = targetRoom;
      if (wasOpen) syncLocation();
      const socketUrl = new URL('/api/meeting-signal', location.href);
      socketUrl.protocol = location.protocol === 'https:' ? 'wss:' : 'ws:';
      socketUrl.searchParams.set('room', room);
      const socket = new WebSocket(socketUrl);
      socket.binaryType = 'arraybuffer';
      const self = makeTile('我', true);
      const preview = new MediaStream();
      self.video.srcObject = preview;
      const call = { socket, preview, localVideo: self.video, audioContext, iceServers: config.iceServers, tracks: new Map(), peers: new Map(), joined: false };
      activeCall = call;
      updateControls();
      let queue = Promise.resolve();
      socket.onmessage = event => {
        queue = queue.then(() => {
          if (typeof event.data === 'string') return receive(call, JSON.parse(event.data));
          showRelayFrame(call, event.data);
        }).catch(() => {
          if (activeCall === call) showStatus('部分音视频连接失败，可离开会议后重新加入。');
        });
      };
      socket.onclose = event => {
        if (activeCall !== call) return;
        if (event.code === 4003) {
          finish('登录已过期。');
          login();
        } else if (event.code === 4001) {
          finish('会议已满，最多 6 人。');
        } else if (event.code === 4005) {
          finish('只有受邀用户可以加入此会议。');
        } else if (event.code === 4006) {
          room = '';
          if (wasOpen) syncLocation();
          finish('会议已结束。');
        } else {
          finish('会议连接已断开，请重新加入。');
        }
      };
    } catch (error) {
      void audioContext?.close().catch(() => {});
      showStatus(error.message || '无法连接会议服务，请重试。');
    } finally {
      starting = false;
      updateControls();
    }
  }

  async function toggleTrack(kind) {
    const call = activeCall;
    const { button, name } = controls[kind];
    const previous = call.tracks.get(kind);
    button.disabled = true;
    try {
      if (previous) {
        previous.stop();
        call.tracks.delete(kind);
        call.preview.removeTrack(previous);
      } else {
        const stream = await navigator.mediaDevices.getUserMedia({
          [kind]: kind === 'video' ? { width: { ideal: 640 }, height: { ideal: 360 } } : true
        });
        const track = stream.getTracks()[0];
        if (activeCall !== call) {
          track.stop();
          return;
        }
        call.tracks.set(kind, track);
        if (kind === 'video') call.preview.addTrack(track);
        track.onended = () => {
          if (call.tracks.get(kind) !== track) return;
          call.tracks.delete(kind);
          call.preview.removeTrack(track);
          updateControls();
          syncRelayMedia(call);
          showStatus(name + '已断开。');
        };
      }
      syncRelayMedia(call);
      await Promise.all([...call.peers.values()].filter(peer => !peer.relay).map(peer => syncSenders(call, peer)));
    } catch (error) {
      if (activeCall !== call) return;
      showStatus(error.name === 'NotAllowedError' ? '请在浏览器中允许访问' + name + '。'
        : error.name === 'NotFoundError' ? '找不到可用的' + name + '。' : name + '切换失败，请重试。');
    } finally {
      button.disabled = false;
      updateControls();
    }
  }

  createForm.onsubmit = event => {
    event.preventDefault();
    if (!createButton.disabled) void start(null, new FormData(createForm).getAll('users'));
  };
  leave.onclick = () => {
    if (activeCall?.isHost) {
      room = '';
      if (wasOpen) syncLocation();
    }
    finish('已离开会议。');
  };
  for (const kind of Object.keys(controls)) controls[kind].button.onclick = () => toggleTrack(kind);
  invite.onclick = async () => {
    try {
      await navigator.clipboard.writeText(meetingUrl().href);
      showStatus('邀请链接已复制。');
    } catch {
      inviteUrl.value = meetingUrl().href;
      inviteFallback.hidden = false;
      inviteUrl.select();
    }
  };
  play.onclick = async () => {
    const videos = [...participants.querySelectorAll('video')].filter(video =>
      !video.muted && video.srcObject?.getTracks().length);
    const audioContext = activeCall?.audioContext;
    const results = await Promise.allSettled([
      ...videos.map(video => video.play()),
      ...(audioContext?.state === 'suspended' ? [audioContext.resume()] : [])
    ]);
    play.hidden = results.every(result => result.status === 'fulfilled');
  };
  window.addEventListener('pagehide', () => {
    wasOpen = false;
    finish('已离开会议。');
  });
  setInterval(() => { if (!document.hidden) void loadLobby(); }, 5_000);

  new MutationObserver(syncLocation).observe(panel, { attributes: true, attributeFilter: ['class'] });
  if (fromInvite) window.goToView('meeting');
  syncLocation();
  if (fromInvite && roomPattern.test(room)) void start(room);
})();
