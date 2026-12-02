import { randomUUID } from 'node:crypto';
import { WebSocket, WebSocketServer } from 'ws';

export const voiceSocketPath = '/api/chat/voice';
export const presenceSocketPath = '/api/chat/presence';

const maxSignalBytes = 64 * 1024;
const maxFrameBytes = 224 * 1024;
const maxBufferedBytes = 256 * 1024;

function send(socket, message) {
  if (socket.readyState !== WebSocket.OPEN) return;
  if (socket.bufferedAmount > maxBufferedBytes) return socket.terminate();
  socket.send(JSON.stringify(message));
}

export function createVoiceSignaling(currentUser) {
  const signaling = new WebSocketServer({ noServer: true, maxPayload: maxFrameBytes });
  const socketsByUser = new Map();
  const callsByUser = new Map();

  function authorized(socket) {
    const user = currentUser(socket.request);
    if (user?.id === socket.userId) return true;
    if (user) socket.close(4004, 'Account changed');
    else socket.close(4003, 'Session expired');
    return false;
  }

  function finish(call, reason) {
    clearTimeout(call.timer);
    callsByUser.delete(call.from.userKey);
    callsByUser.delete(call.to);
    send(call.from, { type: 'ended', id: call.id, reason });
    for (const socket of call.ringing) send(socket, { type: 'ended', id: call.id, reason });
  }

  function invite(from, target, requestId, mode) {
    if (!Number.isSafeInteger(requestId)) return;
    if (!['voice', 'video', 'screen'].includes(mode)) return;
    const to = typeof target === 'string' ? target.toLowerCase() : '';
    const fail = reason => send(from, { type: 'invite-failed', reason, requestId });
    if (!to || to === from.userKey) return fail('unavailable');
    if (callsByUser.has(from.userKey) || callsByUser.has(to)) return fail('busy');
    const ringing = new Set([...(socketsByUser.get(to) || [])].filter(
      socket => socket.readyState === WebSocket.OPEN && authorized(socket)
    ));
    if (!ringing.size) return fail('unavailable');
    const call = { id: randomUUID(), from, to, ringing, mode };
    call.timer = setTimeout(() => finish(call, 'unanswered'), 45_000).unref();
    callsByUser.set(from.userKey, call);
    callsByUser.set(to, call);
    send(from, { type: 'outgoing', id: call.id, requestId });
    for (const socket of ringing) send(socket, { type: 'incoming', id: call.id, from: from.userId, mode });
  }

  signaling.on('connection', (socket, request, user, voiceEnabled) => {
    socket.request = request;
    socket.userId = user.id;
    socket.userKey = user.id.toLowerCase();
    socket.alive = true;
    socket.on('pong', () => { socket.alive = true; });
    socket.on('error', () => socket.terminate());
    if (!voiceEnabled) return;
    const sockets = socketsByUser.get(socket.userKey) || new Set();
    sockets.add(socket);
    socketsByUser.set(socket.userKey, sockets);

    socket.on('message', (data, binary) => {
      if (!authorized(socket)) return;
      if (binary) {
        const call = callsByUser.get(socket.userKey);
        if (!call?.relay || call.from !== socket) return;
        const receiver = call.answerer;
        if (!authorized(receiver)) return finish(call, 'disconnected');
        const now = Date.now();
        if (now - (call.lastFrame || 0) < 100 || receiver.readyState !== WebSocket.OPEN ||
            receiver.bufferedAmount + data.length > maxBufferedBytes || data.length < 4 ||
            data[0] !== 0xff || data[1] !== 0xd8 || data.at(-2) !== 0xff || data.at(-1) !== 0xd9) return;
        call.lastFrame = now;
        receiver.send(data, { binary: true });
        return;
      }
      if (data.length > maxSignalBytes) return;
      let message;
      try { message = JSON.parse(data.toString()); } catch { return; }
      if (!message || typeof message !== 'object') return;
      if (message.type === 'invite') return invite(socket, message.to, message.requestId, message.mode ?? 'voice');

      const call = callsByUser.get(socket.userKey);
      if (!call || message.id !== call.id) return;
      const caller = call.from === socket;
      if (!caller && !call.ringing.has(socket)) return;
      if (message.type === 'end') return finish(call, 'ended');
      if (!call.answerer && !caller) {
        if (message.type === 'decline') return finish(call, 'declined');
        if (message.type !== 'accept') return;
        clearTimeout(call.timer);
        call.answerer = socket;
        for (const other of call.ringing) {
          if (other !== socket) send(other, { type: 'ended', id: call.id, reason: 'answered' });
        }
        call.ringing = new Set([socket]);
        send(socket, { type: 'accepted', id: call.id });
        return send(call.from, { type: 'accepted', id: call.id });
      }
      if (!call.answerer) return;
      if (message.type === 'screen-relay' && call.mode === 'screen' && caller && !call.relay) {
        if (!authorized(call.answerer)) return finish(call, 'disconnected');
        call.relay = true;
        send(call.answerer, { type: 'screen-relay', id: call.id });
        return send(socket, { type: 'screen-relay', id: call.id });
      }
      if (call.relay || message.type !== 'signal') return;
      const peer = caller ? call.answerer : call.from;
      if (!authorized(peer)) return finish(call, 'disconnected');
      const { description, candidate } = message;
      if (description?.type === (caller ? 'offer' : 'answer') && typeof description.sdp === 'string') {
        send(peer, { type: 'signal', id: call.id, description: { type: description.type, sdp: description.sdp } });
      } else if (typeof message.videoVisible === 'boolean') {
        send(peer, { type: 'signal', id: call.id, videoVisible: message.videoVisible });
      } else if (typeof candidate?.candidate === 'string') {
        send(peer, { type: 'signal', id: call.id, candidate });
      }
    });

    socket.on('close', () => {
      sockets.delete(socket);
      if (!sockets.size) socketsByUser.delete(socket.userKey);
      const call = callsByUser.get(socket.userKey);
      if (!call) return;
      if (call.from === socket || call.answerer === socket) return finish(call, 'disconnected');
      if (call.ringing.delete(socket) && !call.ringing.size) finish(call, 'disconnected');
    });
  });

  const heartbeat = setInterval(() => {
    for (const socket of signaling.clients) {
      if (!socket.alive) socket.terminate();
      else if (socket.readyState === WebSocket.OPEN && authorized(socket)) {
        socket.alive = false;
        socket.ping();
      }
    }
  }, 15_000).unref();
  signaling.on('close', () => clearInterval(heartbeat));
  return signaling;
}
