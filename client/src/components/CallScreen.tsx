import { useRef, useEffect } from 'react';
import { Controls } from './Controls';

interface CallScreenProps {
  localStream: MediaStream | null;
  remoteStream: MediaStream | null;
  isConnected: boolean;
  isAudioEnabled: boolean;
  isVideoEnabled: boolean;
  myNickname?: string;
  peerNickname?: string;
  connectionStatus: 'idle' | 'connecting' | 'connected' | 'disconnected' | 'failed';
  onToggleAudio: () => void;
  onToggleVideo: () => void;
  onEndCall: () => void;
}

export const CallScreen = ({
  localStream,
  remoteStream,
  isConnected,
  isAudioEnabled,
  isVideoEnabled,
  myNickname,
  peerNickname,
  connectionStatus,
  onToggleAudio,
  onToggleVideo,
  onEndCall,
}: CallScreenProps) => {
  const localVideoRef = useRef<HTMLVideoElement>(null);
  const remoteVideoRef = useRef<HTMLVideoElement>(null);

  // Set local video stream
  useEffect(() => {
    if (localVideoRef.current) {
      if (localStream) {
        console.log('📹 Setting local video stream');
        localVideoRef.current.srcObject = localStream;
        localVideoRef.current.play().catch(e => console.log('Local video play error:', e));
      } else {
        console.log('📹 No local stream available');
        localVideoRef.current.srcObject = null;
      }
    }
  }, [localStream]);

  // Set remote video stream
  useEffect(() => {
    if (remoteVideoRef.current) {
      if (remoteStream) {
        console.log('📺 Setting remote video stream. Tracks:', remoteStream.getTracks().length);
        remoteVideoRef.current.srcObject = remoteStream;
        remoteVideoRef.current.play().catch(e => console.log('Remote video play error:', e));
      } else {
        console.log('📺 No remote stream available');
        remoteVideoRef.current.srcObject = null;
      }
    }
  }, [remoteStream]);

  // Log when remote stream changes
  useEffect(() => {
    if (remoteStream) {
      console.log('📺 Remote stream updated. Tracks:', remoteStream.getTracks().length);
      remoteStream.getTracks().forEach(track => {
        console.log(`   ${track.kind} track: ${track.enabled ? 'enabled' : 'disabled'}`);
      });
    }
  }, [remoteStream]);

  const getStatusColor = () => {
    switch (connectionStatus) {
      case 'connected':
        return 'text-emerald-400';
      case 'connecting':
        return 'text-amber-400 animate-pulse-slow';
      case 'disconnected':
        return 'text-red-400';
      case 'failed':
        return 'text-red-400';
      default:
        return 'text-white/40';
    }
  };

  const getStatusText = () => {
    switch (connectionStatus) {
      case 'connected':
        return 'Connected';
      case 'connecting':
        return 'Connecting...';
      case 'disconnected':
        return 'Disconnected';
      case 'failed':
        return 'Failed';
      default:
        return 'Idle';
    }
  };

  return (
    <div className="w-full h-screen p-4 flex flex-col gap-4 animate-fade-in">
      {/* Video Grid */}
      <div className="video-grid">
        {/* Local Video */}
        <div className="video-wrapper">
          <video
            ref={localVideoRef}
            autoPlay
            playsInline
            muted
            className="w-full h-full object-cover"
          />
          <div className="video-label">
            <span>{myNickname || 'You'}</span>
            {!isVideoEnabled && (
              <span className="text-xs text-red-400">(Video off)</span>
            )}
            {!isAudioEnabled && (
              <span className="text-xs text-red-400">🔇</span>
            )}
          </div>
          <div className={`video-status-badge ${isVideoEnabled ? 'connected' : 'disconnected'}`}>
            {isVideoEnabled ? '📹 On' : '📹 Off'}
          </div>
        </div>

        {/* Remote Video */}
        <div className="video-wrapper">
          <video
            ref={remoteVideoRef}
            autoPlay
            playsInline
            className="w-full h-full object-cover"
          />
          <div className="video-label">
            <span>{peerNickname || 'Peer'}</span>
          </div>
          <div className={`video-status-badge ${getStatusColor()}`}>
            {getStatusText()}
          </div>
          {!remoteStream && (
            <div className="absolute inset-0 flex items-center justify-center text-white/30 gap-3 pointer-events-none">
              <span className="text-5xl">👤</span>
              <span className="text-sm">Waiting for peer video...</span>
            </div>
          )}
        </div>
      </div>

      {/* Status Bar */}
      <div className="status-bar">
        <div className="flex items-center gap-2">
          <span className={`status-dot ${connectionStatus === 'connected' ? 'connected' : 'disconnected'}`} />
          <span>Connection: {getStatusText()}</span>
        </div>
        <div className="peer-info">
          {peerNickname ? (
            <span>In call with: <span className="text-white/80 font-medium">{peerNickname}</span></span>
          ) : (
            <span className="text-white/40">No peer connected</span>
          )}
        </div>
      </div>

      {/* Controls */}
      <Controls
        isAudioEnabled={isAudioEnabled}
        isVideoEnabled={isVideoEnabled}
        isConnected={isConnected}
        onToggleAudio={onToggleAudio}
        onToggleVideo={onToggleVideo}
        onEndCall={onEndCall}
      />
    </div>
  );
};