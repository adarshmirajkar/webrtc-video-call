import { useState, useRef, useCallback, useEffect } from 'react';

interface UseWebRTCOptions {
  onRemoteStream: (stream: MediaStream) => void;
  onConnectionStateChange?: (state: RTCPeerConnectionState) => void;
  onIceCandidate?: (candidate: RTCIceCandidate) => void;
}

export function useWebRTC({ 
  onRemoteStream, 
  onConnectionStateChange,
  onIceCandidate 
}: UseWebRTCOptions) {
  const [isConnected, setIsConnected] = useState<boolean>(false);
  const [connectionState, setConnectionState] = useState<RTCPeerConnectionState>('new');
  const [isAudioEnabled, setIsAudioEnabled] = useState<boolean>(true);
  const [isVideoEnabled, setIsVideoEnabled] = useState<boolean>(true);
  
  const peerConnectionRef = useRef<RTCPeerConnection | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const remoteStreamRef = useRef<MediaStream | null>(null);
  const iceCandidateQueueRef = useRef<RTCIceCandidate[]>([]);

  const iceServers: RTCIceServer[] = [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
    { urls: 'stun:stun2.l.google.com:19302' },
    { urls: 'stun:stun3.l.google.com:19302' },
    { urls: 'stun:stun4.l.google.com:19302' },
  ];

  const createPeerConnection = useCallback(() => {
    if (peerConnectionRef.current) {
      peerConnectionRef.current.close();
      peerConnectionRef.current = null;
    }

    const pc = new RTCPeerConnection({
      iceServers,
      iceCandidatePoolSize: 10,
    });

    // Add local tracks to peer connection
    if (localStreamRef.current) {
      console.log('📹 Adding local tracks to peer connection');
      localStreamRef.current.getTracks().forEach(track => {
        console.log(`   Adding ${track.kind} track`);
        pc.addTrack(track, localStreamRef.current!);
      });
    }

    // Handle remote tracks
    pc.ontrack = (event) => {
      console.log('📺 Received remote track:', event.track.kind);
      console.log('📺 Stream ID:', event.streams[0]?.id);
      
      if (!remoteStreamRef.current) {
        console.log('📺 Creating new remote stream');
        remoteStreamRef.current = new MediaStream();
        onRemoteStream(remoteStreamRef.current);
      }
      
      remoteStreamRef.current.addTrack(event.track);
      console.log(`📺 Added ${event.track.kind} track to remote stream. Total tracks: ${remoteStreamRef.current.getTracks().length}`);
    };

    // Handle ICE candidates
    pc.onicecandidate = (event) => {
      if (event.candidate) {
        console.log('🧊 New ICE candidate');
        if (onIceCandidate) {
          onIceCandidate(event.candidate);
        } else {
          iceCandidateQueueRef.current.push(event.candidate);
        }
      } else {
        console.log('🧊 ICE gathering complete');
      }
    };

    // Track connection state
    pc.onconnectionstatechange = () => {
      const state = pc.connectionState;
      console.log('🔗 Connection state:', state);
      setConnectionState(state);
      
      if (state === 'connected') {
        console.log('🎉 Peer connection connected!');
        setIsConnected(true);
      } else if (state === 'disconnected' || state === 'failed' || state === 'closed') {
        console.log('😢 Peer connection lost');
        setIsConnected(false);
      }
      
      if (onConnectionStateChange) {
        onConnectionStateChange(state);
      }
    };

    // Track ICE connection state
    pc.oniceconnectionstatechange = () => {
      console.log('🧊 ICE connection state:', pc.iceConnectionState);
      if (pc.iceConnectionState === 'connected' || pc.iceConnectionState === 'completed') {
        console.log('✅ ICE connection established!');
      }
    };

    // Track ICE gathering state
    pc.onicegatheringstatechange = () => {
      console.log('🧊 ICE gathering state:', pc.iceGatheringState);
    };

    // Handle negotiation needed
    pc.onnegotiationneeded = () => {
      console.log('🔄 Negotiation needed');
    };

    peerConnectionRef.current = pc;
    return pc;
  }, [onRemoteStream, onConnectionStateChange, onIceCandidate]);

  // Process queued ICE candidates
  useEffect(() => {
    if (onIceCandidate && iceCandidateQueueRef.current.length > 0) {
      console.log(`📤 Sending ${iceCandidateQueueRef.current.length} queued ICE candidates`);
      iceCandidateQueueRef.current.forEach(candidate => {
        onIceCandidate(candidate);
      });
      iceCandidateQueueRef.current = [];
    }
  }, [onIceCandidate]);

  const getLocalStream = useCallback(async (audio: boolean = true, video: boolean = true) => {
    try {
      console.log('🎥 Requesting local media stream...');
      const constraints: MediaStreamConstraints = {
        audio: audio ? {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        } : false,
        video: video ? {
          width: { ideal: 1280 },
          height: { ideal: 720 },
          frameRate: { ideal: 30 },
        } : false,
      };

      const stream = await navigator.mediaDevices.getUserMedia(constraints);
      console.log('📷 Local stream acquired. Tracks:', stream.getTracks().length);
      stream.getTracks().forEach(track => {
        console.log(`   ${track.kind} track: ${track.enabled ? 'enabled' : 'disabled'}`);
      });
      localStreamRef.current = stream;
      
      // Update enabled states
      const audioTracks = stream.getAudioTracks();
      const videoTracks = stream.getVideoTracks();
      setIsAudioEnabled(audioTracks.length > 0 ? audioTracks[0].enabled : false);
      setIsVideoEnabled(videoTracks.length > 0 ? videoTracks[0].enabled : false);
      
      return stream;
    } catch (error) {
      console.error('❌ Failed to get local stream:', error);
      throw error;
    }
  }, []);

  const createOffer = useCallback(async () => {
    const pc = peerConnectionRef.current;
    if (!pc) {
      throw new Error('Peer connection not created');
    }

    try {
      console.log('📞 Creating offer...');
      const offer = await pc.createOffer({
        offerToReceiveAudio: true,
        offerToReceiveVideo: true,
      });
      await pc.setLocalDescription(offer);
      console.log('✅ Local description set (offer)');
      return offer;
    } catch (error) {
      console.error('❌ Failed to create offer:', error);
      throw error;
    }
  }, []);

  const createAnswer = useCallback(async () => {
    const pc = peerConnectionRef.current;
    if (!pc) {
      throw new Error('Peer connection not created');
    }

    try {
      console.log('📞 Creating answer...');
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);
      console.log('✅ Local description set (answer)');
      return answer;
    } catch (error) {
      console.error('❌ Failed to create answer:', error);
      throw error;
    }
  }, []);

  const setRemoteDescription = useCallback(async (description: RTCSessionDescriptionInit) => {
    const pc = peerConnectionRef.current;
    if (!pc) {
      throw new Error('Peer connection not created');
    }

    try {
      console.log('📥 Setting remote description...');
      await pc.setRemoteDescription(description);
      console.log('✅ Remote description set');
    } catch (error) {
      console.error('❌ Failed to set remote description:', error);
      throw error;
    }
  }, []);

  const addIceCandidate = useCallback(async (candidate: RTCIceCandidate) => {
    const pc = peerConnectionRef.current;
    if (!pc) {
      console.warn('⚠️ No peer connection to add ICE candidate to');
      return;
    }

    try {
      await pc.addIceCandidate(candidate);
      console.log('✅ ICE candidate added');
    } catch (error) {
      console.error('❌ Failed to add ICE candidate:', error);
    }
  }, []);

  const toggleAudio = useCallback(() => {
    if (localStreamRef.current) {
      const audioTracks = localStreamRef.current.getAudioTracks();
      console.log(`🔊 Audio tracks: ${audioTracks.length}`);
      if (audioTracks.length > 0) {
        const newState = !audioTracks[0].enabled;
        audioTracks.forEach(track => {
          track.enabled = newState;
        });
        setIsAudioEnabled(newState);
        console.log(`🔊 Audio ${newState ? 'enabled' : 'muted'}`);
        return newState;
      }
    }
    return isAudioEnabled;
  }, [isAudioEnabled]);

  const toggleVideo = useCallback(() => {
    if (localStreamRef.current) {
      const videoTracks = localStreamRef.current.getVideoTracks();
      console.log(`📹 Video tracks: ${videoTracks.length}`);
      if (videoTracks.length > 0) {
        const newState = !videoTracks[0].enabled;
        videoTracks.forEach(track => {
          track.enabled = newState;
        });
        setIsVideoEnabled(newState);
        console.log(`📹 Video ${newState ? 'enabled' : 'disabled'}`);
        return newState;
      }
    }
    return isVideoEnabled;
  }, [isVideoEnabled]);

  // NEW: Close only peer connection, keep local stream
  const closePeerConnection = useCallback(() => {
    console.log('🔌 Closing peer connection (keeping local stream)');
    if (peerConnectionRef.current) {
      peerConnectionRef.current.close();
      peerConnectionRef.current = null;
    }
    if (remoteStreamRef.current) {
      remoteStreamRef.current.getTracks().forEach(track => {
        track.stop();
        console.log(`   Stopped remote ${track.kind} track`);
      });
      remoteStreamRef.current = null;
    }
    setIsConnected(false);
    setConnectionState('closed');
  }, []);

  // Full cleanup - releases everything including local stream
  const cleanup = useCallback(() => {
    console.log('🧹 Cleaning up WebRTC resources (full)');
    
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach(track => {
        track.stop();
        console.log(`   Stopped ${track.kind} track`);
      });
      localStreamRef.current = null;
    }
    
    if (remoteStreamRef.current) {
      remoteStreamRef.current.getTracks().forEach(track => {
        track.stop();
        console.log(`   Stopped remote ${track.kind} track`);
      });
      remoteStreamRef.current = null;
    }
    
    if (peerConnectionRef.current) {
      peerConnectionRef.current.close();
      peerConnectionRef.current = null;
      console.log('   Closed peer connection');
    }
    
    iceCandidateQueueRef.current = [];
    setIsConnected(false);
    setConnectionState('closed');
  }, []);

  useEffect(() => {
    return cleanup;
  }, [cleanup]);

  return {
    peerConnection: peerConnectionRef.current,
    localStream: localStreamRef.current,
    remoteStream: remoteStreamRef.current,
    isConnected,
    connectionState,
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
  };
}