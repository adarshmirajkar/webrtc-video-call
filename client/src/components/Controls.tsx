interface ControlsProps {
  isAudioEnabled: boolean;
  isVideoEnabled: boolean;
  isConnected: boolean;
  isScreenSharing?: boolean;
  onToggleAudio: () => void;
  onToggleVideo: () => void;
  onEndCall: () => void;
  onToggleScreen?: () => void;
}

export const Controls = ({
  isAudioEnabled,
  isVideoEnabled,
  isConnected,
  isScreenSharing = false,
  onToggleAudio,
  onToggleVideo,
  onEndCall,
  onToggleScreen,
}: ControlsProps) => {
  console.log('🎮 Controls render:', { isAudioEnabled, isVideoEnabled, isConnected });

  return (
    <div className="flex justify-center gap-3 p-4 bg-white/5 backdrop-blur-xl rounded-2xl flex-wrap border border-white/5">
      <button
        onClick={() => {
          console.log('🎤 Toggle audio clicked');
          onToggleAudio();
        }}
        className={`control-btn ${!isAudioEnabled ? 'muted' : ''}`}
        title={isAudioEnabled ? 'Mute Audio' : 'Unmute Audio'}
      >
        <span className="icon">{isAudioEnabled ? '🎙️' : '🔇'}</span>
        <span className="label">{isAudioEnabled ? 'Mute' : 'Unmute'}</span>
      </button>

      <button
        onClick={() => {
          console.log('📹 Toggle video clicked');
          onToggleVideo();
        }}
        className={`control-btn ${!isVideoEnabled ? 'video-off' : ''}`}
        title={isVideoEnabled ? 'Turn Off Video' : 'Turn On Video'}
      >
        <span className="icon">{isVideoEnabled ? '📹' : '🚫'}</span>
        <span className="label">{isVideoEnabled ? 'Stop Video' : 'Start Video'}</span>
      </button>

      {onToggleScreen && (
        <button
          onClick={onToggleScreen}
          className={`control-btn ${isScreenSharing ? 'active' : ''}`}
          title={isScreenSharing ? 'Stop Sharing' : 'Share Screen'}
        >
          <span className="icon">{isScreenSharing ? '🖥️' : '💻'}</span>
          <span className="label">{isScreenSharing ? 'Stop Share' : 'Share Screen'}</span>
        </button>
      )}

      <button
        onClick={() => {
          console.log('📞 End call clicked');
          onEndCall();
        }}
        className="control-btn danger"
        title="End Call"
        disabled={!isConnected}
      >
        <span className="icon">📞</span>
        <span className="label">End Call</span>
      </button>
    </div>
  );
};