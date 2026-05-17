/**
 * SERVIDOR WEBSOCKET - Laboratorio de Sistemas Distribuidos
 * Implementa los 9 retos de comunicación distribuida en tiempo real
 */

const express = require('express');
const http = require('http');
const WebSocket = require('ws');
const path = require('path');
const fs = require('fs');
const { v4: uuidv4 } = require('uuid');

const app = express();
const server = http.createServer(app);
const wss = new WebSocket.Server({ server });

// ─────────────────────────────────────────────────────────────────────────────
// ESTADO GLOBAL DEL SERVIDOR
// ─────────────────────────────────────────────────────────────────────────────
const clients = new Map();       // clientId → { ws, username, room, typing }
const rooms = new Map();         // roomName → Set<clientId>
const messageHistory = [];       // Historial temporal (últimos 100 mensajes)
const MAX_HISTORY = 100;

// Crear carpeta de uploads si no existe
const uploadsDir = path.join(__dirname, 'public', 'uploads');
if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir, { recursive: true });

// ─────────────────────────────────────────────────────────────────────────────
// UTILIDADES
// ─────────────────────────────────────────────────────────────────────────────
function broadcast(data, excludeId = null, room = null) {
  const message = JSON.stringify(data);
  clients.forEach((client, id) => {
    if (id === excludeId) return;
    if (room && client.room !== room) return;
    if (client.ws.readyState === WebSocket.OPEN) {
      client.ws.send(message);
    }
  });
}

function sendTo(clientId, data) {
  const client = clients.get(clientId);
  if (client && client.ws.readyState === WebSocket.OPEN) {
    client.ws.send(JSON.stringify(data));
  }
}

function getConnectedUsers(room = null) {
  const users = [];
  clients.forEach((client, id) => {
    if (!room || client.room === room) {
      users.push({ id, username: client.username, room: client.room });
    }
  });
  return users;
}

function addToHistory(msg) {
  messageHistory.push({ ...msg, timestamp: Date.now() });
  if (messageHistory.length > MAX_HISTORY) messageHistory.shift();
}

function joinRoom(clientId, roomName) {
  const client = clients.get(clientId);
  if (!client) return;

  // Salir de sala anterior
  if (client.room) {
    const oldRoom = rooms.get(client.room);
    if (oldRoom) oldRoom.delete(clientId);
    broadcast({ type: 'user_left_room', username: client.username, room: client.room }, clientId, client.room);
  }

  // Unirse a nueva sala
  if (!rooms.has(roomName)) rooms.set(roomName, new Set());
  rooms.get(roomName).add(clientId);
  client.room = roomName;

  // Notificar a la sala
  broadcast({ type: 'user_joined_room', username: client.username, room: roomName }, clientId, roomName);

  // Enviar historial de la sala al cliente
  const roomHistory = messageHistory.filter(m => m.room === roomName).slice(-30);
  sendTo(clientId, { type: 'room_history', room: roomName, messages: roomHistory });
  sendTo(clientId, { type: 'room_joined', room: roomName, users: getConnectedUsers(roomName) });
}

// ─────────────────────────────────────────────────────────────────────────────
// SERVIDOR WEBSOCKET - EVENTOS PRINCIPALES
// ─────────────────────────────────────────────────────────────────────────────
wss.on('connection', (ws, req) => {
  const clientId = uuidv4();
  const username = `Usuario-${Math.floor(Math.random() * 9000) + 1000}`;

  // Registrar cliente
  clients.set(clientId, { ws, username, room: 'general', typing: false });

  console.log(`[+] Cliente conectado: ${username} (${clientId}) | Total: ${clients.size}`);

  // Unirse a sala general automáticamente
  if (!rooms.has('general')) rooms.set('general', new Set());
  rooms.get('general').add(clientId);

  // Enviar bienvenida al cliente
  sendTo(clientId, {
    type: 'welcome',
    clientId,
    username,
    room: 'general',
    history: messageHistory.filter(m => m.room === 'general').slice(-30),
    connectedUsers: getConnectedUsers()
  });

  // ── RETO 4: Notificación de conexión ──────────────────────────────────────
  broadcast(
    { type: 'user_connected', username, clientId, totalUsers: clients.size },
    clientId
  );

  // ── MANEJO DE MENSAJES ENTRANTES ──────────────────────────────────────────
  ws.on('message', (rawData) => {
    let data;
    try {
      // Intentar parsear como JSON
      data = JSON.parse(rawData.toString());
    } catch {
      // Si no es JSON, podría ser binario (archivos/imágenes)
      console.log('Datos binarios recibidos');
      return;
    }

    const client = clients.get(clientId);
    if (!client) return;

    switch (data.type) {

      // ── RETO 1: Envío de imágenes ────────────────────────────────────────
      case 'send_image': {
        const imgData = {
          type: 'image_message',
          from: client.username,
          fromId: clientId,
          imageData: data.imageData,   // base64
          mimeType: data.mimeType,
          filename: data.filename,
          room: client.room,
          timestamp: Date.now()
        };
        addToHistory(imgData);
        sendTo(clientId, imgData);
        broadcast(imgData, clientId, client.room);
        console.log(`[IMG] ${client.username} envió imagen: ${data.filename}`);
        break;
      }

      // ── RETO 2: Envío de archivos ────────────────────────────────────────
      case 'send_file': {
        const fileData = {
          type: 'file_message',
          from: client.username,
          fromId: clientId,
          fileData: data.fileData,   // base64
          mimeType: data.mimeType,
          filename: data.filename,
          fileSize: data.fileSize,
          room: client.room,
          timestamp: Date.now()
        };
        addToHistory(fileData);
        sendTo(clientId, fileData);
        broadcast(fileData, clientId, client.room);
        console.log(`[FILE] ${client.username} envió archivo: ${data.filename} (${data.fileSize} bytes)`);
        break;
      }

      // ── MENSAJE DE TEXTO NORMAL ──────────────────────────────────────────
      case 'message': {
        const msgData = {
          type: 'message',
          from: client.username,
          fromId: clientId,
          text: data.text,
          room: client.room,
          timestamp: Date.now()
        };
        // ── RETO 5: Historial temporal ──
        addToHistory(msgData);
        // Enviar a todos en la sala (incluyendo al emisor)
        sendTo(clientId, msgData);
        broadcast(msgData, clientId, client.room);
        console.log(`[MSG] [${client.room}] ${client.username}: ${data.text}`);
        break;
      }

      // ── RETO 6: Salas o canales ──────────────────────────────────────────
      case 'join_room': {
        const roomName = data.room?.trim() || 'general';
        joinRoom(clientId, roomName);
        console.log(`[ROOM] ${client.username} se unió a sala: ${roomName}`);
        break;
      }

      // ── RETO 3: Lista de usuarios conectados ─────────────────────────────
      case 'get_users': {
        sendTo(clientId, {
          type: 'users_list',
          users: getConnectedUsers(),
          totalUsers: clients.size
        });
        break;
      }

      // ── RETO 7: Indicador de escritura ──────────────────────────────────
      case 'typing_start': {
        client.typing = true;
        broadcast({ type: 'user_typing', username: client.username, isTyping: true, room: client.room }, clientId, client.room);
        break;
      }

      case 'typing_stop': {
        client.typing = false;
        broadcast({ type: 'user_typing', username: client.username, isTyping: false, room: client.room }, clientId, client.room);
        break;
      }

      // ── RETO 9: Pizarra colaborativa ─────────────────────────────────────
      case 'canvas_draw': {
        broadcast({
          type: 'canvas_draw',
          drawData: data.drawData,
          room: client.room,
          username: client.username
        }, clientId, client.room);
        break;
      }

      case 'canvas_clear': {
        broadcast({
          type: 'canvas_clear',
          room: client.room,
          username: client.username
        }, clientId, client.room);
        break;
      }

      case 'set_username': {
        const oldName = client.username;
        client.username = data.username?.trim().substring(0, 30) || client.username;
        broadcast({ type: 'user_renamed', oldName, newName: client.username }, null, null);
        sendTo(clientId, { type: 'username_updated', username: client.username });
        break;
      }

      // Ping/Pong para mantener conexión viva
      case 'ping': {
        sendTo(clientId, { type: 'pong', timestamp: Date.now() });
        break;
      }

      default:
        console.log(`[?] Tipo desconocido: ${data.type}`);
    }
  });

  // ── RETO 4: Notificación de desconexión ──────────────────────────────────
  ws.on('close', () => {
    const client = clients.get(clientId);
    if (client) {
      // Limpiar de sala
      const room = rooms.get(client.room);
      if (room) room.delete(clientId);

      console.log(`[-] Cliente desconectado: ${client.username} | Total: ${clients.size - 1}`);

      // Notificar a todos
      broadcast({
        type: 'user_disconnected',
        username: client.username,
        clientId,
        totalUsers: clients.size - 1
      });

      clients.delete(clientId);
    }
  });

  ws.on('error', (err) => {
    console.error(`[ERROR] ${clientId}:`, err.message);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// SERVIDOR HTTP - Servir archivos estáticos
// ─────────────────────────────────────────────────────────────────────────────
app.use(express.static(path.join(__dirname, 'public')));

// API REST: estado del servidor
app.get('/api/status', (req, res) => {
  res.json({
    status: 'online',
    connectedClients: clients.size,
    rooms: Array.from(rooms.entries()).map(([name, members]) => ({
      name,
      members: members.size
    })),
    historyCount: messageHistory.length,
    uptime: process.uptime()
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// INICIAR SERVIDOR
// ─────────────────────────────────────────────────────────────────────────────
const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log('═══════════════════════════════════════════════════════');
  console.log('  🚀 SERVIDOR WEBSOCKET - LABORATORIO DISTRIBUIDO');
  console.log('═══════════════════════════════════════════════════════');
  console.log(`  🌐 HTTP:      http://localhost:${PORT}`);
  console.log(`  🔌 WebSocket: ws://localhost:${PORT}`);
  console.log(`  📊 Estado:    http://localhost:${PORT}/api/status`);
  console.log('───────────────────────────────────────────────────────');
  console.log('  Retos implementados:');
  console.log('  ✅ 1. Envío de imágenes');
  console.log('  ✅ 2. Envío de archivos');
  console.log('  ✅ 3. Usuarios conectados');
  console.log('  ✅ 4. Notificación de conexión/desconexión');
  console.log('  ✅ 5. Historial temporal');
  console.log('  ✅ 6. Salas o canales');
  console.log('  ✅ 7. Indicador de escritura');
  console.log('  ✅ 8. Reconexión automática (cliente)');
  console.log('  ✅ 9. Pizarra colaborativa');
  console.log('═══════════════════════════════════════════════════════');
});
