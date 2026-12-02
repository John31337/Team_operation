const roomPattern = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/;
const params = new URLSearchParams(location.search);
const join = document.getElementById('join');
const leave = document.getElementById('leave');
const invite = document.getElementById('invite');
const play = document.getElementById('play');
const participants = document.getElementById('participants');
const inviteFallback = document.getElementById('inviteFallback');
const inviteUrl = document.getElementById('inviteUrl');
const statusLine = document.getElementById('status');
const controls = {
  audio: { button: document.getElementById('microphone'), name: '麦克风' },
  video: { button: document.getElementById('camera'), name: '摄像头' }
};
let room = params.get('room') || '';
let activeCall;
const showStatus = message => { statusLine.textContent = message; };

function updateControls() {
  const connected = Boolean(activeCall?.joined);
  join.hidden = Boolean(activeCall);
  join.textContent = room ? '加入会议' : '创建会议';
  invite.hidden = !connected;
  leave.hidden = !activeCall;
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

function addPeer(call, member) {
  const pc = new RTCPeerConnection({ iceServers: call.iceServers });
  const view = makeTile(member.name + ' · 连接中');
  const stream = new MediaStream();
  const peer = { pc, view, candidates: [] };
  call.peers.set(member.id, peer);
  view.video.srcObject = stream;
  pc.ontrack = event => {
    stream.addTrack(event.track);
    view.video.play().catch(() => {
      if (activeCall === call && call.peers.get(member.id) === peer) play.hidden = false;
    });
  };
  pc.onicecandidate = event => {
    if (event.candidate) send(call, member.id, { candidate: event.candidate.toJSON() });
  };
  pc.onconnectionstatechange = () => {
    const states = { disconnected: ' · 连接中断', failed: ' · 连接失败，可离开后重试' };
    view.label.textContent = member.name + (pc.connectionState === 'connected' ? '' : states[pc.connectionState] || ' · 连接中');
  };
  return peer;
}

function syncSenders(call, peer) {
  return Promise.all(peer.pc.getTransceivers().map(transceiver =>
    transceiver.sender.replaceTrack(call.tracks.get(transceiver.receiver.track.kind) || null)));
}

async function receive(call, message) {
  if (activeCall !== call) return;
  if (message.type === 'joined') {
    call.joined = true;
    updateControls();
    for (const member of message.members) {
      if (activeCall !== call) return;
      const peer = addPeer(call, member);
      for (const kind of Object.keys(controls)) peer.pc.addTransceiver(kind, { direction: 'sendrecv' });
      await syncSenders(call, peer);
      await peer.pc.setLocalDescription(await peer.pc.createOffer());
      send(call, member.id, { description: peer.pc.localDescription });
    }
  } else if (message.type === 'member') {
    addPeer(call, message.member);
  } else if (message.type === 'left') {
    const peer = call.peers.get(message.id);
    if (peer) {
      peer.pc.close();
      peer.view.tile.remove();
      call.peers.delete(message.id);
    }
  } else if (message.type === 'signal') {
    const peer = call.peers.get(message.from);
    if (!peer) return;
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
  for (const peer of call.peers.values()) peer.pc.close();
  for (const track of call.tracks.values()) track.stop();
  participants.replaceChildren();
  inviteFallback.hidden = true;
  play.hidden = true;
  updateControls();
  showStatus(message);
}

function login() {
  location.replace('/login.html' + (roomPattern.test(room) ? '?meeting=' + room : ''));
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

async function start() {
  join.disabled = true;
  showStatus('正在加入会议…');
  try {
    const config = await loadConfig();
    if (!config) return;
    if (!room) {
      room = crypto.randomUUID();
      params.set('room', room);
      history.replaceState(null, '', '?' + params);
    }
    const socketUrl = new URL('/api/meeting-signal', location.href);
    socketUrl.protocol = location.protocol === 'https:' ? 'wss:' : 'ws:';
    socketUrl.searchParams.set('room', room);
    const socket = new WebSocket(socketUrl);
    const self = makeTile('我', true);
    const preview = new MediaStream();
    self.video.srcObject = preview;
    const call = { socket, preview, iceServers: config.iceServers, tracks: new Map(), peers: new Map(), joined: false };
    activeCall = call;
    updateControls();
    let queue = Promise.resolve();
    socket.onmessage = event => {
      queue = queue.then(() => receive(call, JSON.parse(event.data))).catch(() => {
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
      } else {
        finish('会议连接已断开，请重新加入。');
      }
    };
  } catch {
    showStatus('无法连接会议服务，请重试。');
  } finally {
    join.disabled = false;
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
        showStatus(name + '已断开。');
      };
    }
    await Promise.all([...call.peers.values()].map(peer => syncSenders(call, peer)));
  } catch (error) {
    if (activeCall !== call) return;
    showStatus(error.name === 'NotAllowedError' ? '请在浏览器中允许访问' + name + '。'
      : error.name === 'NotFoundError' ? '找不到可用的' + name + '。' : name + '切换失败，请重试。');
  } finally {
    button.disabled = false;
    updateControls();
  }
}

join.onclick = start;
leave.onclick = () => finish('已离开会议。');
for (const kind of Object.keys(controls)) controls[kind].button.onclick = () => toggleTrack(kind);
invite.onclick = async () => {
  try {
    await navigator.clipboard.writeText(location.href);
    showStatus('邀请链接已复制。');
  } catch {
    inviteUrl.value = location.href;
    inviteFallback.hidden = false;
    inviteUrl.select();
  }
};
play.onclick = async () => {
  const videos = [...participants.querySelectorAll('video')].filter(video =>
    !video.muted && video.srcObject?.getTracks().length);
  const results = await Promise.allSettled(videos.map(video => video.play()));
  play.hidden = results.every(result => result.status === 'fulfilled');
};
window.addEventListener('pagehide', () => finish('已离开会议。'));

(async () => {
  if (params.has('room') && !roomPattern.test(room)) return showStatus('会议链接无效，请向发起人索取正确的链接。');
  updateControls();
  if (!window.isSecureContext) return showStatus('请通过 HTTPS 地址打开会议。仅在本机测试时，可使用 localhost。');
  if (!navigator.mediaDevices?.getUserMedia || !window.RTCPeerConnection) return showStatus('此浏览器不支持视频会议，请换用其他浏览器。');
  try {
    if (!await loadConfig()) return;
    join.disabled = false;
    showStatus('加入后可按需开启麦克风和摄像头。');
  } catch {
    showStatus('无法连接会议服务，请刷新页面重试。');
  }
})();
