import axios from 'axios';

const API_URL = import.meta.env.VITE_API_URL || 
  (import.meta.env.PROD ? '/api' : 'http://localhost:3000/api');

const api = axios.create({
  baseURL: API_URL,
  headers: {
    'Content-Type': 'application/json'
  }
});

export interface Session {
  sessionId: string;
  title: string;
  language: string;
  initialContent?: string;
  currentContent?: string;
  teacherId: string;
  createdAt: string;
  updatedAt: string;
}

export const apiService = {
  async getSession(sessionId: string): Promise<Session> {
    const response = await api.get(`/sessions/${sessionId}`);
    return response.data.session;
  },

  async getReplayOperations(
    sessionId: string,
    options?: { startTime?: number; endTime?: number; userId?: string }
  ) {
    const response = await api.get(`/replay/${sessionId}/operations`, { params: options });
    return response.data;
  },

  async getStudentsOverview(sessionId: string) {
    const response = await api.get(`/replay/${sessionId}/students/overview`);
    return response.data;
  }
};
