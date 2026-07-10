import { useEffect, useRef, useState, useCallback } from 'react';
import type { ServerMessage, ClientMessage } from '../types';

interface UseWebSocketOptions {
  onMessage: (message: ServerMessage) => void;
  onOpen?: () => void;
  onClose?: () => void;
  onError?: (error: Event) => void;
}

export function useWebSocket({ onMessage, onOpen, onClose, onError }: UseWebSocketOptions) {
  const [isConnected, setIsConnected] = useState<boolean>(false);
  const [lastError, setLastError] = useState<string | null>(null);
  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const shouldReconnectRef = useRef<boolean>(true);

  const connect = useCallback((url: string) => {
    // Close existing connection if any
    if (wsRef.current) {
      console.log('🔄 Closing existing WebSocket connection');
      wsRef.current.close(1000, 'Reconnecting');
      wsRef.current = null;
    }

    // Reset reconnect flag
    shouldReconnectRef.current = true;

    try {
      console.log('🔌 Connecting to WebSocket:', url);
      const ws = new WebSocket(url);
      wsRef.current = ws;

      ws.onopen = () => {
        console.log('✅ WebSocket connected');
        setIsConnected(true);
        setLastError(null);
        if (onOpen) onOpen();
      };

      ws.onmessage = (event) => {
        try {
          const message: ServerMessage = JSON.parse(event.data);
          console.log('📨 Received:', message.type);
          onMessage(message);
        } catch (error) {
          console.error('❌ Error parsing WebSocket message:', error);
        }
      };

      ws.onclose = (event) => {
        console.log(`🔌 WebSocket disconnected. Code: ${event.code}, Reason: ${event.reason || 'No reason'}`);
        setIsConnected(false);
        if (onClose) onClose();
        
        // Auto-reconnect only if not closed intentionally and reconnect is enabled
        if (event.code !== 1000 && shouldReconnectRef.current) {
          if (reconnectTimeoutRef.current) {
            clearTimeout(reconnectTimeoutRef.current);
            reconnectTimeoutRef.current = null;
          }
          reconnectTimeoutRef.current = setTimeout(() => {
            console.log('🔄 Attempting to reconnect...');
            connect(url);
          }, 5000); // Increased to 5 seconds to avoid loops
        }
      };

      ws.onerror = (error) => {
        console.error('❌ WebSocket error:', error);
        setLastError('WebSocket connection error');
        if (onError) onError(error);
      };
    } catch (error) {
      console.error('❌ Failed to create WebSocket:', error);
      setLastError('Failed to create WebSocket connection');
    }
  }, [onMessage, onOpen, onClose, onError]);

  const disconnect = useCallback(() => {
    console.log('🔌 Disconnecting WebSocket manually');
    shouldReconnectRef.current = false;
    if (reconnectTimeoutRef.current) {
      clearTimeout(reconnectTimeoutRef.current);
      reconnectTimeoutRef.current = null;
    }
    if (wsRef.current) {
      wsRef.current.close(1000, 'Normal disconnection');
      wsRef.current = null;
    }
    setIsConnected(false);
  }, []);

  const sendMessage = useCallback((message: ClientMessage) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify(message));
      console.log('📤 Sent:', message.type);
      return true;
    } else {
      console.warn('⚠️ Cannot send message: WebSocket not open. State:', wsRef.current?.readyState);
      return false;
    }
  }, []);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      shouldReconnectRef.current = false;
      if (reconnectTimeoutRef.current) {
        clearTimeout(reconnectTimeoutRef.current);
        reconnectTimeoutRef.current = null;
      }
      if (wsRef.current) {
        wsRef.current.close(1000, 'Component unmounting');
        wsRef.current = null;
      }
    };
  }, []);

  return {
    isConnected,
    lastError,
    sendMessage,
    connect,
    disconnect,
  };
}