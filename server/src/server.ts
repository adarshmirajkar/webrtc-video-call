import express from 'express';
import http from 'http';
import WebSocket from 'ws';
import { RoomManager } from './roomManager';
import { ClientMessage, ServerMessage } from './types';

// ============================================
// Setup Express
// ============================================

const app = express();
const PORT = process.env.PORT || 3000;

// CORS middleware
app.use((req, res, next) => {
  res.header('Access-Control-Allow-Origin', '*');
  res.header('Access-Control-Allow-Headers', 'Origin, X-Requested-With, Content-Type, Accept');
  next();
});

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({ 
    status: 'ok', 
    timestamp: new Date().toISOString(),
    activeRooms: roomManager.getActiveRooms().length
  });
});

app.get('/', (req, res) => {
  res.send('WebRTC Signaling Server is running! 🚀');
});

// ============================================
// Setup WebSocket Server
// ============================================

const server = http.createServer(app);
const wss = new WebSocket.Server({ 
  server,
  handleProtocols: () => false,
});

// Create room manager
const roomManager = new RoomManager();

// Generate unique client IDs
function generateClientId(): string {
  return Math.random().toString(36).substring(2, 10);
}

// ============================================
// WebSocket Connection Handler
// ============================================

wss.on('connection', (ws: WebSocket, req) => {
  // Assign a unique ID to this client
  const clientId = generateClientId();
  console.log(`🔌 New client connected: ${clientId}`);

  // Send welcome message with client ID
  try {
    const welcomeMessage: ServerMessage = {
      type: 'welcome',
      clientId: clientId
    };
    ws.send(JSON.stringify(welcomeMessage));
    console.log(`📤 Sent welcome to ${clientId}`);
  } catch (error) {
    console.error(`❌ Failed to send welcome to ${clientId}:`, error);
    return;
  }

  // ==========================================
  // Handle incoming messages
  // ==========================================
  
  ws.on('message', (data: Buffer) => {
    try {
      const message: ClientMessage = JSON.parse(data.toString());
      console.log(`📨 Received ${message.type} from ${clientId}`);
      handleMessage(clientId, ws, message);
    } catch (error) {
      console.error(`❌ Error processing message from ${clientId}:`, error);
    }
  });

  // ==========================================
  // Handle client disconnection
  // ==========================================
  
  ws.on('close', (code, reason) => {
    console.log(`❌ Client disconnected: ${clientId} (Code: ${code}, Reason: ${reason || 'No reason'})`);
    
    // Get client info before removing
    const client = roomManager.getClient(clientId);
    if (client && client.roomId) {
      // Notify other clients in the room that this user is leaving
      const roomClients = roomManager.getClientsInRoom(client.roomId);
      const leaveMessage: ServerMessage = {
        type: 'user-left',
        clientId: clientId,
        nickname: client.nickname
      };
      
      // Send to everyone except the leaving client
      roomClients.forEach(otherClient => {
        if (otherClient.id !== clientId && otherClient.ws.readyState === WebSocket.OPEN) {
          try {
            otherClient.ws.send(JSON.stringify(leaveMessage));
            console.log(`📤 Notified ${otherClient.nickname} that ${client.nickname} left`);
          } catch (error) {
            console.error(`❌ Failed to send leave message to ${otherClient.id}:`, error);
          }
        }
      });
    }
    
    // Remove client from room manager
    roomManager.leaveRoom(clientId);
    console.log(`🧹 Cleaned up client ${clientId}`);
  });

  // ==========================================
  // Handle WebSocket errors
  // ==========================================
  
  ws.on('error', (error) => {
    console.error(`⚠️ WebSocket error for ${clientId}:`, error);
  });

  // Send ping to keep connection alive
  const pingInterval = setInterval(() => {
    if (ws.readyState === WebSocket.OPEN) {
      ws.ping();
    } else {
      clearInterval(pingInterval);
    }
  }, 30000);

  // Clear interval on close
  ws.on('close', () => {
    clearInterval(pingInterval);
  });
});

// ==========================================
// Message Router
// ==========================================

function handleMessage(clientId: string, ws: WebSocket, message: ClientMessage) {
  // Use type assertion to tell TypeScript this is a valid message
  const msg = message as any;
  
  switch (msg.type) {
    case 'join-room':
      handleJoinRoom(clientId, ws, msg.roomId, msg.nickname);
      break;

    case 'offer':
    case 'answer':
    case 'ice-candidate':
      handleForwardMessage(clientId, msg);
      break;

    case 'leave-room':
      handleLeaveRoom(clientId);
      break;

    default:
      console.warn(`⚠️ Unknown message type from ${clientId}:`, msg.type);
  }
}

// ==========================================
// Specific Message Handlers
// ==========================================

function handleJoinRoom(clientId: string, ws: WebSocket, roomId: string, nickname: string) {
  console.log(`📥 ${nickname} (${clientId}) joining room: ${roomId}`);
  
  // Add client to room
  const existingClients = roomManager.joinRoom(clientId, roomId, nickname, ws);
  
  // Notify all existing clients about the new user
  existingClients.forEach(existingClient => {
    if (existingClient.ws.readyState === WebSocket.OPEN) {
      try {
        const userJoinedMessage: ServerMessage = {
          type: 'user-joined',
          clientId: clientId,
          nickname: nickname
        };
        existingClient.ws.send(JSON.stringify(userJoinedMessage));
        console.log(`📤 Notified ${existingClient.nickname} about ${nickname}`);
      } catch (error) {
        console.error(`❌ Failed to notify ${existingClient.id}:`, error);
      }
    }
  });

  // Tell the new client about all existing clients
  existingClients.forEach(existingClient => {
    if (ws.readyState === WebSocket.OPEN) {
      try {
        const userJoinedMessage: ServerMessage = {
          type: 'user-joined',
          clientId: existingClient.id,
          nickname: existingClient.nickname
        };
        ws.send(JSON.stringify(userJoinedMessage));
        console.log(`📤 Told ${nickname} about ${existingClient.nickname}`);
      } catch (error) {
        console.error(`❌ Failed to tell ${nickname} about ${existingClient.id}:`, error);
      }
    }
  });
}

function handleForwardMessage(senderId: string, message: any) {
  // Make sure message has a recipient
  if (!('recipient' in message)) {
    console.warn(`⚠️ Missing recipient in message from ${senderId}`);
    return;
  }

  const recipient = roomManager.getClient(message.recipient);
  
  if (!recipient) {
    console.warn(`⚠️ Recipient ${message.recipient} not found`);
    return;
  }

  if (recipient.ws.readyState !== WebSocket.OPEN) {
    console.warn(`⚠️ Recipient ${message.recipient} is not connected`);
    return;
  }

  // Handle each message type separately
  if (message.type === 'offer') {
    const forwardMessage: ServerMessage = {
      type: 'offer',
      sender: senderId,
      data: message.data
    };
    try {
      recipient.ws.send(JSON.stringify(forwardMessage));
      console.log(`📤 Forwarded offer from ${senderId} to ${message.recipient}`);
    } catch (error) {
      console.error(`❌ Failed to forward offer:`, error);
    }
    
  } else if (message.type === 'answer') {
    const forwardMessage: ServerMessage = {
      type: 'answer',
      sender: senderId,
      data: message.data
    };
    try {
      recipient.ws.send(JSON.stringify(forwardMessage));
      console.log(`📤 Forwarded answer from ${senderId} to ${message.recipient}`);
    } catch (error) {
      console.error(`❌ Failed to forward answer:`, error);
    }
    
  } else if (message.type === 'ice-candidate') {
    const forwardMessage: ServerMessage = {
      type: 'ice-candidate',
      sender: senderId,
      data: message.data
    };
    try {
      recipient.ws.send(JSON.stringify(forwardMessage));
      console.log(`📤 Forwarded ICE candidate from ${senderId} to ${message.recipient}`);
    } catch (error) {
      console.error(`❌ Failed to forward ICE candidate:`, error);
    }
    
  } else {
    console.warn(`⚠️ Cannot forward message type: ${message.type}`);
  }
}

function handleLeaveRoom(clientId: string) {
  const client = roomManager.getClient(clientId);
  if (!client || !client.roomId) return;

  const roomId = client.roomId;
  const nickname = client.nickname;

  // Get other clients in the room before removing
  const otherClients = roomManager.getOtherClientsInRoom(clientId);
  
  // Remove client from room
  roomManager.leaveRoom(clientId);
  
  console.log(`🚪 ${nickname} left room: ${roomId}`);

  // Notify other clients
  const leaveMessage: ServerMessage = {
    type: 'user-left',
    clientId: clientId,
    nickname: nickname
  };

  otherClients.forEach(otherClient => {
    if (otherClient.ws.readyState === WebSocket.OPEN) {
      try {
        otherClient.ws.send(JSON.stringify(leaveMessage));
        console.log(`📤 Notified ${otherClient.nickname} that ${nickname} left`);
      } catch (error) {
        console.error(`❌ Failed to send leave message:`, error);
      }
    }
  });
}

// ==========================================
// Start the Server
// ==========================================

server.listen(PORT, () => {
  console.log(`🚀 Server running on http://localhost:${PORT}`);
  console.log(`📡 WebSocket server ready at ws://localhost:${PORT}`);
  console.log(`🔍 Health check: http://localhost:${PORT}/health`);
});

// Graceful shutdown
process.on('SIGINT', () => {
  console.log('🛑 Shutting down server...');
  
  // Close all WebSocket connections
  wss.clients.forEach((ws) => {
    ws.close(1000, 'Server shutting down');
  });
  
  server.close(() => {
    console.log('✅ Server closed');
    process.exit(0);
  });
});