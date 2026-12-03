import { randomUUID } from 'node:crypto';
import { WebSocket, WebSocketServer } from 'ws';

export const meetingSocketPath = '/api/meeting-signal';
export const meetingRoomPattern = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/;

function send(socket, message) {
  if (socket.readyState !== WebSocket.OPEN) return;
  if (socket.bufferedAmount > 256 * 1024) return socket.terminate();
  socket.send(JSON.stringify(message));
}

export function createMeetingSignaling(currentUser, invitations) {
  const signaling = new WebSocketServer({ noServer: true, maxPayload: 160 * 1024 });
  const rooms = new Map();

  signaling.on('connection', (socket, request, roomId, user) => {
    socket.on('error', () => socket.terminate());
    const record = invitations?.meetingRoom(roomId);
    if (record?.closedAt) return socket.close(4006, 'Meeting ended');
    if (invitations && !invitations.canJoinMeeting(roomId, user.id)) return socket.close(4005, 'Invitation required');
    const state = rooms.get(roomId) || { members: new Map(), presenter: null, owner: record?.owner || user.id };
    const isHost = (record?.owner || state.owner).toLowerCase() === user.id.toLowerCase();
    const room = state.members;
    if (room.size >= 6) return socket.close(4001, 'Room full');

    const member = { id: randomUUID(), name: user.id };
    socket.request = request;
    socket.userId = user.id;
    socket.alive = true;
    socket.on('pong', () => { socket.alive = true; });
    send(socket, {
      type: 'joined', self: member.id, presenter: state.presenter, isHost,
      members: [...room.values()].map(entry => entry.member)
    });
    for (const entry of room.values()) send(entry.socket, { type: 'member', member });
    const entry = { member, socket, isHost, relays: new Set(), frameTimes: new Map() };
    room.set(member.id, entry);
    rooms.set(roomId, state);

    function setPresenter(presenter) {
      state.presenter = presenter;
      for (const participant of room.values()) {
        send(participant.socket, { type: 'screen-state', presenter });
      }
    }

    socket.on('message', (data, binary) => {
      if (currentUser(request)?.id !== user.id) return socket.close(4003, 'Session expired');
      if (binary) {
        const kind = data[0];
        const jpeg = data.length >= 5 && data[1] === 255 && data[2] === 216 &&
          data.at(-2) === 255 && data.at(-1) === 217;
        const video = kind === 1 && data.length <= 64 * 1024 && jpeg;
        const screen = kind === 4 && state.presenter?.id === member.id && jpeg;
        const audio = kind === 2 && data.length === 1281;
        const cameraOff = kind === 3 && data.length === 1;
        if (!screen && (!entry.relays.size || (!video && !audio && !cameraOff))) return;
        const now = Date.now();
        if (!cameraOff && now - (entry.frameTimes.get(kind) || 0) < (screen ? 210 : video ? 175 : 28)) return;
        entry.frameTimes.set(kind, now);
        const frame = Buffer.concat([Buffer.from(member.id, 'ascii'), data]);
        for (const targetId of entry.relays) {
          const peer = room.get(targetId)?.socket;
          if (peer?.readyState === WebSocket.OPEN && peer.bufferedAmount + frame.length <= 192 * 1024 &&
              currentUser(peer.request)?.id === peer.userId) peer.send(frame, { binary: true });
        }
        return;
      }
      if (data.length > 64 * 1024) return;
      let message;
      try { message = JSON.parse(data.toString()); } catch { return; }
      if (!message || typeof message !== 'object') return;
      if (message.type === 'screen-start') {
        if (!state.presenter) setPresenter(member);
        else send(socket, { type: 'screen-state', presenter: state.presenter });
        return;
      }
      if (message.type === 'screen-stop') {
        if (state.presenter?.id === member.id) setPresenter(null);
        return;
      }
      const target = room.get(message.to);
      if (!target || target.socket === socket) return;

      if (message.type === 'relay') {
        if (entry.relays.has(target.member.id) || currentUser(target.socket.request)?.id !== target.socket.userId) return;
        entry.relays.add(target.member.id);
        target.relays.add(member.id);
        send(socket, { type: 'relay', from: target.member.id });
        send(target.socket, { type: 'relay', from: member.id });
        return;
      }
      if (entry.relays.has(target.member.id)) return;
      const { description, candidate } = message;
      if (['offer', 'answer'].includes(description?.type) && typeof description.sdp === 'string') {
        send(target.socket, { type: 'signal', from: member.id, description: { type: description.type, sdp: description.sdp } });
      } else if (typeof candidate?.candidate === 'string') {
        send(target.socket, { type: 'signal', from: member.id, candidate });
      }
    });

    socket.on('close', () => {
      if (!room.delete(member.id)) return;
      if (isHost && ![...room.values()].some(participant => participant.isHost)) {
        invitations?.endMeeting(roomId, state.owner);
        rooms.delete(roomId);
        const remaining = [...room.values()];
        room.clear();
        for (const participant of remaining) participant.socket.close(4006, 'Meeting ended');
        return;
      }
      if (state.presenter?.id === member.id) setPresenter(null);
      if (!room.size) rooms.delete(roomId);
      for (const remaining of room.values()) {
        remaining.relays.delete(member.id);
        send(remaining.socket, { type: 'left', id: member.id });
      }
    });
  });

  const heartbeat = setInterval(() => {
    for (const socket of signaling.clients) {
      if (!socket.request || !socket.alive) {
        socket.terminate();
      } else if (socket.readyState === WebSocket.OPEN) {
        if (currentUser(socket.request)?.id !== socket.userId) socket.close(4003, 'Session expired');
        else {
          socket.alive = false;
          socket.ping();
        }
      }
    }
  }, 15_000).unref();
  signaling.on('close', () => clearInterval(heartbeat));
  return signaling;
}
