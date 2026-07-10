import { useState, useCallback, useRef, useEffect } from 'react';
import { ConnectionScreen } from './components/ConnectionScreen';
import { CallScreen } from './components/CallScreen';
//@ts-ignore
import { useWebRTC } from './hooks/useWebRTC';
import { getWebSocketUrl } from './utils';
import type { ServerMessage, ClientMessage } from './types';

function App() {
  // App state
  const [isInCall, setIsInCall] = useState<boolean>(false);
  const [error, setError] = useState<string>('');
  const [isJoining, setIsJoining] = useState<boolean>(false);
  const [connectionStatus, setConnectionStatus] = useState<'idle' | 'connecting' | 'connected' | 'disconnected' | 'failed'>('idle');
  
  // Refs for WebSocket and state
  const wsRef = useRef<WebSocket | null>(null);
  const clientIdRef = useRef<string | null>(null);
  const peerIdRef = useRef<string | null>(null);
  const peerNicknameRef = useRef<string>('');
  const myNicknameRef = useRef<string>('');
  const hasInitiatedCall = useRef<boolean>(false);
  const isWsConnectedRef = useRef<boolean>(false);
  const localStreamRef = useRef<MediaStream | null>(null);
  const isInCallRef = useRef<boolean>(false);
  const isProcessingAnswer = useRef<boolean>(false);
  const reconnectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hasReceivedOfferRef = useRef<boolean>(false);
  const hasSentOfferRef = useRef<boolean>(false);
  const callInitTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // WebRTC Hook
  const {
    localStream,
    remoteStream,
    isConnected: isRtcConnected,
    isAudioEnabled,
    isVideoEnabled,
    createPeerConnection,
    getLocalStream,
    createOffer,
    createAnswer,
    setRemoteDescription,
    addIceCandidate,
    toggleAudio,
    toggleVideo,
    closePeerConnection,  // new
    cleanup,
    connectionState,
  } = useWebRTC({
    onRemoteStream: () => {
      console.log('📺 Remote stream received in App');
    },
    onConnectionStateChange: (state) => {
      console.log('RTC state:', state);
      if (state === 'connected') {
        setConnectionStatus('connected');
      } else if (state === 'connecting') {
        setConnectionStatus('connecting');
      } else if (state === 'disconnected') {
        setConnectionStatus('disconnected');
      } else if (state === 'failed') {
        setConnectionStatus('failed');
        handleCallFailure();
      }
    },
    onIceCandidate: (candidate) => {
      if (peerIdRef.current) {
        console.log('📤 Sending ICE candidate to peer:', peerIdRef.current);
        sendMessage({
          type: 'ice-candidate',
          recipient: peerIdRef.current,
          data: candidate,
        });
      }
    },
  });

  // Update refs when state changes
  useEffect(() => {
    localStreamRef.current = localStream;
  }, [localStream]);

  useEffect(() => {
    isInCallRef.current = isInCall;
  }, [isInCall]);

  // Send message via WebSocket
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

  // Handle call failure
  const handleCallFailure = useCallback(() => {
    console.log('🔄 Call failed, resetting state...');
    hasInitiatedCall.current = false;
    isProcessingAnswer.current = false;
    hasReceivedOfferRef.current = false;
    hasSentOfferRef.current = false;
    setConnectionStatus('disconnected');
    
    cleanup();
    
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      sendMessage({
        type: 'leave-room',
      });
    }
    
    peerIdRef.current = null;
    peerNicknameRef.current = '';
    
    if (reconnectTimerRef.current) {
      clearTimeout(reconnectTimerRef.current);
    }
    reconnectTimerRef.current = setTimeout(() => {
      console.log('🔄 Attempting to recover from call failure...');
      setIsInCall(false);
      isInCallRef.current = false;
      setIsJoining(false);
    }, 2000);
  }, [cleanup, sendMessage]);

  // Initialize a call (caller)
  const initiateCall = useCallback(async (peerId: string) => {
    if (hasInitiatedCall.current || hasSentOfferRef.current) {
      console.log('⏳ Call already initiated or offer sent, skipping');
      return;
    }
    
    if (hasReceivedOfferRef.current) {
      console.log('📥 Received offer while waiting, becoming callee');
      return;
    }
    
    try {
      console.log('📞 Initiating call to', peerId);
      setConnectionStatus('connecting');
      isProcessingAnswer.current = false;
      hasInitiatedCall.current = true;
      hasSentOfferRef.current = true;
      
      createPeerConnection();
      console.log('✅ Peer connection created');
      
      await new Promise(resolve => setTimeout(resolve, 300));
      
      if (hasReceivedOfferRef.current) {
        console.log('📥 Received offer during setup, becoming callee');
        hasSentOfferRef.current = false;
        hasInitiatedCall.current = false;
        closePeerConnection(); // keep local stream
        return;
      }
      
      const offer = await createOffer();
      console.log('✅ Offer created');
      
      sendMessage({
        type: 'offer',
        recipient: peerId,
        data: offer,
      });
      
      console.log('📤 Offer sent to', peerId);
    } catch (error) {
      console.error('Failed to initiate call:', error);
      setError('Failed to initiate call');
      setConnectionStatus('failed');
      hasInitiatedCall.current = false;
      hasSentOfferRef.current = false;
    }
  }, [createPeerConnection, createOffer, sendMessage, closePeerConnection]);

  // Handle receiving an offer (callee)
  const handleReceiveOffer = useCallback(async (senderId: string, offer: RTCSessionDescriptionInit) => {
    hasReceivedOfferRef.current = true;
    
    if (hasSentOfferRef.current) {
      console.log('📥 Received offer after sending ours, becoming callee');
      closePeerConnection(); // keep local stream
      hasSentOfferRef.current = false;
      hasInitiatedCall.current = false;
      await new Promise(resolve => setTimeout(resolve, 300));
    }
    
    if (isProcessingAnswer.current) {
      console.log('⏳ Already processing an offer, ignoring duplicate');
      return;
    }
    
    try {
      console.log('📞 Handling offer from', senderId);
      setConnectionStatus('connecting');
      isProcessingAnswer.current = false;
      hasInitiatedCall.current = true;
      
      createPeerConnection();
      console.log('✅ Peer connection created');
      
      await new Promise(resolve => setTimeout(resolve, 300));
      
      await setRemoteDescription(offer);
      console.log('✅ Remote description set');
      
      const answer = await createAnswer();
      console.log('✅ Answer created');
      
      sendMessage({
        type: 'answer',
        recipient: senderId,
        data: answer,
      });
      
      console.log('📤 Answer sent to', senderId);
    } catch (error) {
      console.error('Failed to handle offer:', error);
      setError('Failed to handle offer');
      setConnectionStatus('failed');
      hasReceivedOfferRef.current = false;
      hasInitiatedCall.current = false;
    }
  }, [createPeerConnection, setRemoteDescription, createAnswer, sendMessage, closePeerConnection]);

  // Handle receiving an answer
  const handleReceiveAnswer = useCallback(async (answer: RTCSessionDescriptionInit) => {
    if (!hasSentOfferRef.current) {
      console.log('⏳ Not the caller, ignoring answer');
      return;
    }
    
    if (isProcessingAnswer.current) {
      console.log('⏳ Already processing an answer, ignoring duplicate');
      return;
    }
    
    try {
      console.log('📥 Setting remote description (answer)');
      isProcessingAnswer.current = true;
      await setRemoteDescription(answer);
      console.log('✅ Answer received and set');
      isProcessingAnswer.current = false;
    } catch (error) {
      console.error('Failed to handle answer:', error);
      isProcessingAnswer.current = false;
      setError('Failed to handle answer');
      setConnectionStatus('failed');
    }
  }, [setRemoteDescription]);

  // Handle receiving ICE candidate
  const handleReceiveIceCandidate = useCallback(async (candidate: RTCIceCandidate) => {
    try {
      await addIceCandidate(candidate);
      console.log('✅ ICE candidate added');
    } catch (error) {
      console.error('❌ Failed to add ICE candidate:', error);
    }
  }, [addIceCandidate]);

  // Handle messages from server
  const handleMessage = useCallback((message: ServerMessage) => {
    switch (message.type) {
      case 'welcome':
        clientIdRef.current = message.clientId;
        console.log('🎯 Welcome! My Client ID:', message.clientId);
        break;

      case 'user-joined':
        console.log(`👤 User joined: ${message.nickname} (${message.clientId})`);
        
        if (message.clientId === clientIdRef.current) {
          console.log('⏳ This is our own join message, ignoring');
          return;
        }
        
        if (peerIdRef.current && peerIdRef.current !== message.clientId) {
          console.log(`⚠️ Already have a peer (${peerIdRef.current}), ignoring new peer ${message.clientId}`);
          return;
        }
        
        peerIdRef.current = message.clientId;
        peerNicknameRef.current = message.nickname;
        console.log(`✅ Set peer nickname to: ${message.nickname}`);
        
        if (isInCallRef.current && localStreamRef.current && 
            !hasSentOfferRef.current && !hasReceivedOfferRef.current && 
            connectionState !== 'connected' && peerIdRef.current) {
          
          const delay = 300 + Math.random() * 500;
          console.log(`🔄 Waiting ${Math.round(delay)}ms before initiating call...`);
          
          if (callInitTimerRef.current) {
            clearTimeout(callInitTimerRef.current);
          }
          
          callInitTimerRef.current = setTimeout(() => {
            if (!hasReceivedOfferRef.current && !hasSentOfferRef.current && peerIdRef.current) {
              console.log('🚀 Initiating call to', peerIdRef.current);
              initiateCall(peerIdRef.current);
            } else {
              console.log('⏳ State changed during delay, not initiating');
            }
            callInitTimerRef.current = null;
          }, delay);
          
        } else {
          console.log('⏳ Not initiating call - waiting for conditions');
        }
        break;

      case 'user-left':
        console.log(`👋 User left: ${message.nickname}`);
        if (message.clientId === peerIdRef.current) {
          peerIdRef.current = null;
          peerNicknameRef.current = '';
          setConnectionStatus('disconnected');
          hasInitiatedCall.current = false;
          isProcessingAnswer.current = false;
          hasReceivedOfferRef.current = false;
          hasSentOfferRef.current = false;
          if (callInitTimerRef.current) {
            clearTimeout(callInitTimerRef.current);
            callInitTimerRef.current = null;
          }
          closePeerConnection(); // keep local stream
        }
        break;

      case 'offer':
        console.log('📤 Received offer from', message.sender);
        if (message.sender && message.sender !== clientIdRef.current) {
          if (callInitTimerRef.current) {
            clearTimeout(callInitTimerRef.current);
            callInitTimerRef.current = null;
            console.log('🛑 Cancelled pending call initiation due to offer');
          }
          peerIdRef.current = message.sender;
          if (!peerNicknameRef.current) {
            peerNicknameRef.current = message.sender.substring(0, 6);
          }
          handleReceiveOffer(message.sender, message.data);
        }
        break;

      case 'answer':
        console.log('📤 Received answer from', message.sender);
        if (message.sender && message.sender === peerIdRef.current) {
          handleReceiveAnswer(message.data);
        }
        break;

      case 'ice-candidate':
        console.log('🧊 Received ICE candidate from', message.sender);
        if (message.sender && message.sender === peerIdRef.current) {
          handleReceiveIceCandidate(message.data);
        }
        break;
    }
  }, [connectionState, closePeerConnection, handleReceiveOffer, handleReceiveAnswer, handleReceiveIceCandidate, initiateCall]);

  // Connect to WebSocket
  const connectWebSocket = useCallback((onConnected: () => void) => {
    const url = getWebSocketUrl();
    console.log('🔌 Connecting to WebSocket:', url);
    
    const ws = new WebSocket(url);
    wsRef.current = ws;

    ws.onopen = () => {
      console.log('✅ WebSocket connected');
      isWsConnectedRef.current = true;
      onConnected();
    };

    ws.onmessage = (event) => {
      try {
        const message: ServerMessage = JSON.parse(event.data);
        console.log('📨 Received:', message.type);
        handleMessage(message);
      } catch (error) {
        console.error('❌ Error parsing message:', error);
      }
    };

    ws.onclose = (event) => {
      console.log(`🔌 WebSocket closed. Code: ${event.code}`);
      isWsConnectedRef.current = false;
      wsRef.current = null;
      setConnectionStatus('disconnected');
      closePeerConnection(); // keep local stream
    };

    ws.onerror = (error) => {
      console.error('❌ WebSocket error:', error);
      isWsConnectedRef.current = false;
    };
  }, [handleMessage, closePeerConnection]);

  // Join a room
  const handleJoinRoom = useCallback(async (roomId: string, nickname: string) => {
    try {
      setError('');
      setIsJoining(true);
      hasInitiatedCall.current = false;
      isProcessingAnswer.current = false;
      hasReceivedOfferRef.current = false;
      hasSentOfferRef.current = false;
      peerNicknameRef.current = '';
      myNicknameRef.current = nickname;
      
      if (callInitTimerRef.current) {
        clearTimeout(callInitTimerRef.current);
        callInitTimerRef.current = null;
      }
      
      cleanup(); // full cleanup when joining new room
      
      console.log(`📥 Joining room: ${roomId} as ${nickname}`);
      
      await new Promise<void>((resolve) => {
        connectWebSocket(() => {
          console.log('✅ WebSocket ready, proceeding...');
          resolve();
        });
      });
      
      await new Promise(resolve => setTimeout(resolve, 200));
      
      const stream = await getLocalStream(true, true);
      localStreamRef.current = stream;
      console.log('📷 Local stream acquired');
      
      sendMessage({
        type: 'join-room',
        roomId: roomId,
        nickname: nickname,
      });
      
      setIsInCall(true);
      isInCallRef.current = true;
      setIsJoining(false);
      
      console.log('✅ Joined room successfully');
      
    } catch (error) {
      console.error('Failed to join room:', error);
      setError(error instanceof Error ? error.message : 'Failed to join room');
      setIsJoining(false);
      cleanup();
    }
  }, [connectWebSocket, getLocalStream, sendMessage, cleanup]);

  // Leave the call
  const handleLeaveCall = useCallback(() => {
    console.log('📞 Ending call...');
    
    if (reconnectTimerRef.current) {
      clearTimeout(reconnectTimerRef.current);
      reconnectTimerRef.current = null;
    }
    if (callInitTimerRef.current) {
      clearTimeout(callInitTimerRef.current);
      callInitTimerRef.current = null;
    }
    
    sendMessage({
      type: 'leave-room',
    });
    
    cleanup(); // full cleanup when leaving
    
    setIsInCall(false);
    isInCallRef.current = false;
    peerNicknameRef.current = '';
    peerIdRef.current = null;
    setConnectionStatus('idle');
    hasInitiatedCall.current = false;
    isProcessingAnswer.current = false;
    hasReceivedOfferRef.current = false;
    hasSentOfferRef.current = false;
    localStreamRef.current = null;
    
    if (wsRef.current) {
      wsRef.current.close(1000, 'Normal disconnection');
      wsRef.current = null;
    }
    
    console.log('✅ Call ended');
  }, [sendMessage, cleanup]);

  // Toggle audio
  const handleToggleAudio = useCallback(() => {
    console.log('🎤 Toggle audio called');
    const enabled = toggleAudio();
    console.log(`🎤 Audio now ${enabled ? 'enabled' : 'muted'}`);
  }, [toggleAudio]);

  // Toggle video
  const handleToggleVideo = useCallback(() => {
    console.log('📹 Toggle video called');
    const enabled = toggleVideo();
    console.log(`📹 Video now ${enabled ? 'enabled' : 'disabled'}`);
  }, [toggleVideo]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (reconnectTimerRef.current) {
        clearTimeout(reconnectTimerRef.current);
        reconnectTimerRef.current = null;
      }
      if (callInitTimerRef.current) {
        clearTimeout(callInitTimerRef.current);
        callInitTimerRef.current = null;
      }
      if (wsRef.current) {
        wsRef.current.close(1000, 'Component unmounting');
        wsRef.current = null;
      }
      cleanup();
    };
  }, [cleanup]);

  return (
    <div className="h-screen flex items-center justify-center bg-linear-to-br from-[#0f0c29] via-[#302b63] to-[#24243e]">
      {!isInCall ? (
        <ConnectionScreen
          onJoin={handleJoinRoom}
          error={error}
          isLoading={isJoining}
        />
      ) : (
        <CallScreen
          localStream={localStream}
          remoteStream={remoteStream}
          isConnected={isRtcConnected}
          isAudioEnabled={isAudioEnabled}
          isVideoEnabled={isVideoEnabled}
          myNickname={myNicknameRef.current}
          peerNickname={peerNicknameRef.current || 'Peer'}
          connectionStatus={connectionStatus}
          onToggleAudio={handleToggleAudio}
          onToggleVideo={handleToggleVideo}
          onEndCall={handleLeaveCall}
        />
      )}
    </div>
  );
}

export default App;