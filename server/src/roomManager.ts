import { Client, Room } from './types';
import WebSocket from 'ws';

export class RoomManager {
  // Store all rooms: roomId -> Room object
  private rooms: Map<string, Room> = new Map();
  // Store all clients: clientId -> Client object
  private clients: Map<string, Client> = new Map();

  /**
   * Add a client to a room
   * Returns the list of other clients in the room
   */
  joinRoom(clientId: string, roomId: string, nickname: string, ws: WebSocket): Client[] {
    // If client already exists in another room, remove them first
    if (this.clients.has(clientId)) {
      const existingClient = this.clients.get(clientId)!;
      if (existingClient.roomId) {
        this.leaveRoom(clientId);
      }
    }

    // Create or get the room using the PROVIDED roomId
    if (!this.rooms.has(roomId)) {
      this.rooms.set(roomId, {
        id: roomId,
        clients: new Map()
      });
      console.log(`📁 Created new room: ${roomId}`);
    }

    const room = this.rooms.get(roomId)!;

    // Create client object
    const client: Client = {
      id: clientId,
      ws: ws,
      roomId: roomId,
      nickname: nickname
    };

    // Store client
    this.clients.set(clientId, client);
    room.clients.set(clientId, client);

    // Return all other clients in the room (excluding this one)
    const otherClients = Array.from(room.clients.values())
      .filter(c => c.id !== clientId);

    console.log(`📨 ${nickname} (${clientId}) joined room: ${roomId} (${room.clients.size} total)`);

    return otherClients;
  }

  /**
   * Remove a client from their room
   */
  leaveRoom(clientId: string): void {
    const client = this.clients.get(clientId);
    if (!client) return;

    const room = this.rooms.get(client.roomId!);
    if (room) {
      room.clients.delete(clientId);
      
      // If room is empty, remove it
      if (room.clients.size === 0) {
        this.rooms.delete(room.id);
        console.log(`🗑️ Room ${room.id} deleted (empty)`);
      } else {
        console.log(`👋 ${client.nickname} left room: ${room.id} (${room.clients.size} remaining)`);
      }
    }

    this.clients.delete(clientId);
  }

  /**
   * Get all clients in a room (excluding a specific client)
   */
  getOtherClientsInRoom(clientId: string): Client[] {
    const client = this.clients.get(clientId);
    if (!client || !client.roomId) return [];

    const room = this.rooms.get(client.roomId);
    if (!room) return [];

    return Array.from(room.clients.values())
      .filter(c => c.id !== clientId);
  }

  /**
   * Check if a client is in a room
   */
  isClientInRoom(clientId: string): boolean {
    const client = this.clients.get(clientId);
    return client !== undefined && client.roomId !== null;
  }

  /**
   * Get a client by ID
   */
  getClient(clientId: string): Client | undefined {
    return this.clients.get(clientId);
  }

  /**
   * Get all clients in a specific room
   */
  getClientsInRoom(roomId: string): Client[] {
    const room = this.rooms.get(roomId);
    if (!room) return [];
    return Array.from(room.clients.values());
  }

  /**
   * Get all active room IDs
   */
  getActiveRooms(): string[] {
    return Array.from(this.rooms.keys());
  }

  /**
   * Get all clients (for debugging)
   */
  getAllClients(): Client[] {
    return Array.from(this.clients.values());
  }

  /**
   * Get room by client ID
   */
  getRoomByClientId(clientId: string): Room | undefined {
    const client = this.clients.get(clientId);
    if (!client || !client.roomId) return undefined;
    return this.rooms.get(client.roomId);
  }
}