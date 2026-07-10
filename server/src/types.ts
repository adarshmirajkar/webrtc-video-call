import WebSocket from 'ws';

// ============================================
// WebSocket Message Types
// ============================================

// Messages that a client sends TO the server
export type ClientMessage = 
  | {
      type: 'join-room';
      roomId: string;
      nickname: string;
    }
  | {
      type: 'offer';
      recipient: string;
      data: RTCSessionDescriptionInit;
    }
  | {
      type: 'answer';
      recipient: string;
      data: RTCSessionDescriptionInit;
    }
  | {
      type: 'ice-candidate';
      recipient: string;
      data: RTCIceCandidate;
    }
  | {
      type: 'leave-room';
    };

// Messages that the server sends TO clients
export type ServerMessage = 
  | {
      type: 'welcome';
      clientId: string;
    }
  | {
      type: 'user-joined';
      clientId: string;
      nickname: string;
    }
  | {
      type: 'user-left';
      clientId: string;
      nickname: string;
    }
  | {
      type: 'offer';
      sender: string;
      data: RTCSessionDescriptionInit;
    }
  | {
      type: 'answer';
      sender: string;
      data: RTCSessionDescriptionInit;
    }
  | {
      type: 'ice-candidate';
      sender: string;
      data: RTCIceCandidate;
    };

// ============================================
// Client Information
// ============================================

export interface Client {
  id: string;
  ws: WebSocket;
  roomId: string | null;
  nickname: string;
}

// ============================================
// Room Information
// ============================================

export interface Room {
  id: string;
  clients: Map<string, Client>;
}