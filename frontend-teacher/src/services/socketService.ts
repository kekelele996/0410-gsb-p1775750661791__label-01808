import { io, Socket } from 'socket.io-client';

const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || 
  (import.meta.env.PROD ? window.location.origin : 'http://localhost:3000');

export interface Operation {
  type: 'insert' | 'delete' | 'retain';
  position: {
    line: number;
    column: number;
  };
  text?: string;
  length?: number;
  timestamp?: number;
  userId?: string;
}

export interface SessionState {
  content: string;
  operations: Operation[];
  language: string;
}

class SocketService {
  private socket: Socket | null = null;
  private listeners: Map<string, Function[]> = new Map();

  connect(sessionId: string, userId: string, userType: 'teacher' | 'student') {
    if (this.socket?.connected) {
      this.disconnect();
    }

    this.socket = io(SOCKET_URL, {
      transports: ['websocket']
    });

    this.socket.on('connect', () => {
      console.log('✅ Socket 连接成功');
      this.socket?.emit('join-session', { sessionId, userId, userType });
    });

    this.socket.on('disconnect', () => {
      console.log('❌ Socket 断开连接');
    });

    this.setupEventListeners();
  }

  private setupEventListeners() {
    if (!this.socket) return;

    this.socket.on('session-state', (state: SessionState) => {
      this.emit('session-state', state);
    });

    this.socket.on('code-change', (data: { operation: Operation; userId: string }) => {
      this.emit('code-change', data);
    });

    this.socket.on('user-joined', (data: { userId: string; userType: string }) => {
      this.emit('user-joined', data);
    });

    this.socket.on('user-left', (data: { userId: string }) => {
      this.emit('user-left', data);
    });

    this.socket.on('replay-data', (data: unknown) => {
      this.emit('replay-data', data);
    });

    this.socket.on('student-activity', (data: unknown) => {
      this.emit('student-activity', data);
    });

    this.socket.on('error', (error: { message: string }) => {
      this.emit('error', error);
    });
  }

  on(event: string, callback: Function) {
    if (!this.listeners.has(event)) {
      this.listeners.set(event, []);
    }
    this.listeners.get(event)!.push(callback);
  }

  off(event: string, callback?: Function) {
    if (!callback) {
      this.listeners.delete(event);
      return;
    }
    const callbacks = this.listeners.get(event);
    if (callbacks) {
      const index = callbacks.indexOf(callback);
      if (index > -1) {
        callbacks.splice(index, 1);
      }
    }
  }

  private emit(event: string, data: unknown) {
    const callbacks = this.listeners.get(event);
    if (callbacks) {
      callbacks.forEach(callback => callback(data));
    }
  }

  sendCodeChange(sessionId: string, operation: Operation, userId: string, userType: string) {
    this.socket?.emit('code-change', { sessionId, operation, userId, userType });
  }

  requestReplay(sessionId: string, userId: string, startTime?: number, endTime?: number) {
    this.socket?.emit('request-replay', { sessionId, userId, startTime, endTime });
  }

  requestStudentActivity(sessionId: string, studentId: string) {
    this.socket?.emit('request-student-activity', { sessionId, studentId });
  }

  disconnect() {
    if (this.socket) {
      this.socket.disconnect();
      this.socket = null;
    }
    this.listeners.clear();
  }
}

export default new SocketService();
