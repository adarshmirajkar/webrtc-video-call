# WebRTC Video Call App

A simple peer-to-peer video calling application built with React, TypeScript, Node.js, WebSocket, and WebRTC.

## Features
- Two-person video/audio call
- Mute/unmute audio
- Turn video on/off
- Room-based joining
- Connection status indicator

## Tech Stack
- **Frontend:** React, TypeScript, Tailwind CSS v4, Vite
- **Backend:** Node.js, Express, WebSocket (ws)
- **WebRTC:** RTCPeerConnection, getUserMedia

## Setup

### 1. Clone the repository
```bash
git clone <your-repo-url>
cd webrtc-video-call
```

### 2. Install dependencies
```bash
cd server && npm install
cd ../client && npm install
```

### 3. Run the backend
```bash
cd server
npm run dev
```

### 4. Run the frontend
```bash
cd client
npm run dev
```

### 5. Open two browser windows
Go to `http://localhost:5173` in both windows and join the same room.
