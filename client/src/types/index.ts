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