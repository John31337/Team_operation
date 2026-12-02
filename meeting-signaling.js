import { randomUUID } from 'node:crypto';
import { WebSocket, WebSocketServer } from 'ws';

export const meetingSocketPath = '/api/meeting-signal';
export const meetingRoomPattern = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/;

function send(socket, message) {
  if (socket.readyState !== WebSocket.OPEN) return;
  if (socket.bufferedAmount > 256 * 1024) return socket.terminate();
  socket.send(JSON.stringify(message));
}

export function createMeetingSignaling(currentUser) {
  const signaling = new WebSocketServer({ noServer: true, maxPayload: 64 * 1024 });
  const rooms = new Map();

  signaling.on('connection', (socket, request, roomId, user) => {
    const room = rooms.get(roomId) || new Map();
    socket.on('error', () => socket.terminate());
    if (room.size >= 6) return socket.close(4001, 'Room full');

    const member = { id: randomUUID(), name: user.id };
    socket.request = request;
    socket.alive = true;
    socket.on('pong', () => { socket.alive = true; });
    send(socket, { type: 'joined', members: [...room.values()].map(entry => entry.member) });
    for (const entry of room.values()) send(entry.socket, { type: 'member', member });
    room.set(member.id, { member, socket });
    rooms.set(roomId, room);

    socket.on('message', (data, binary) => {
      if (!currentUser(request)) return socket.close(4003, 'Session expired');
      if (binary) return;
      let message;
      try { message = JSON.parse(data.toString()); } catch { return; }
      if (!message || typeof message !== 'object') return;
      const target = room.get(message.to);
      if (!target || target.socket === socket) return;

      const { description, candidate } = message;
      if (['offer', 'answer'].includes(description?.type) && typeof description.sdp === 'string') {
        send(target.socket, { type: 'signal', from: member.id, description: { type: description.type, sdp: description.sdp } });
      } else if (typeof candidate?.candidate === 'string') {
        send(target.socket, { type: 'signal', from: member.id, candidate });
      }
    });

    socket.on('close', () => {
      room.delete(member.id);
      if (!room.size) rooms.delete(roomId);
      for (const entry of room.values()) send(entry.socket, { type: 'left', id: member.id });
    });
  });

  const heartbeat = setInterval(() => {
    for (const socket of signaling.clients) {
      if (!socket.request || !socket.alive) {
        socket.terminate();
      } else if (socket.readyState === WebSocket.OPEN) {
        if (!currentUser(socket.request)) socket.close(4003, 'Session expired');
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
