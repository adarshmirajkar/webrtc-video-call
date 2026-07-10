import { useState } from 'react';

interface ConnectionScreenProps {
  onJoin: (roomId: string, nickname: string) => void;
  error?: string;
  isLoading?: boolean;
}

export const ConnectionScreen = ({
  onJoin,
  error,
  isLoading = false,
}: ConnectionScreenProps) => {
  const [roomId, setRoomId] = useState('demo-room');
  const [nickname, setNickname] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (roomId.trim() && nickname.trim()) {
      onJoin(roomId.trim(), nickname.trim());
    }
  };

  return (
    <div className="w-full max-w-md p-5 animate-fade-in">
      <div className="bg-white/5 backdrop-blur-xl border border-white/10 rounded-3xl p-8 md:p-10 shadow-2xl">
        <div className="text-center mb-8">
          <h1 className="text-4xl font-bold bg-liner-to-r from-primary-400 to-purple-500 bg-clip-text text-transparent">
            Video Call
          </h1>
          <p className="text-white/50 text-sm mt-2">
            Connect with anyone, anywhere
          </p>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="mb-5">
            <label className="block text-xs font-semibold text-white/70 uppercase tracking-wider mb-1.5">
              Room Name
            </label>
            <input
              type="text"
              value={roomId}
              onChange={(e) => setRoomId(e.target.value)}
              placeholder="Enter room name..."
              className="w-full px-4 py-3 bg-white/5 border-2 border-white/10 rounded-xl text-white text-base 
                       placeholder-white/30 transition-all duration-300
                       focus:outline-none focus:border-primary-500 focus:bg-white/10
                       disabled:opacity-50 disabled:cursor-not-allowed"
              required
              disabled={isLoading}
            />
            <p className="text-white/30 text-xs mt-1.5">
              Share this name with others to join the same call
            </p>
          </div>

          <div className="mb-6">
            <label className="block text-xs font-semibold text-white/70 uppercase tracking-wider mb-1.5">
              Your Name
            </label>
            <input
              type="text"
              value={nickname}
              onChange={(e) => setNickname(e.target.value)}
              placeholder="Enter your name..."
              className="w-full px-4 py-3 bg-white/5 border-2 border-white/10 rounded-xl text-white text-base 
                       placeholder-white/30 transition-all duration-300
                       focus:outline-none focus:border-primary-500 focus:bg-white/10
                       disabled:opacity-50 disabled:cursor-not-allowed"
              required
              disabled={isLoading}
            />
          </div>

          {error && (
            <div className="mb-4 p-3 bg-red-500/10 border border-red-500/20 rounded-xl text-red-400 text-sm text-center">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={isLoading || !roomId.trim() || !nickname.trim()}
            className="w-full py-3.5 bg-liner-to-r from-primary-500 to-purple-600 
                     rounded-xl text-white text-lg font-semibold
                     transition-all duration-300
                     hover:from-primary-600 hover:to-purple-700
                     hover:shadow-lg hover:shadow-primary-500/30
                     hover:-translate-y-0.5
                     disabled:opacity-50 disabled:cursor-not-allowed 
                     disabled:hover:transform-none disabled:hover:shadow-none"
          >
            {isLoading ? (
              <span className="flex items-center justify-center gap-2">
                <svg className="animate-spin h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                </svg>
                Joining...
              </span>
            ) : (
              'Join Room'
            )}
          </button>
        </form>
      </div>
    </div>
  );
};