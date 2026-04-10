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

export interface CreateSessionParams {
  title?: string;
  language?: string;
  initialContent?: string;
  teacherId: string;
}

export const apiService = {
  async createSession(params: CreateSessionParams): Promise<Session> {
    const response = await api.post('/sessions', params);
    return response.data.session;
  },

  async getSession(sessionId: string): Promise<Session> {
    const response = await api.get(`/sessions/${sessionId}`);
    return response.data.session;
  },

  async getTeacherSessions(teacherId: string): Promise<Session[]> {
    const response = await api.get(`/sessions/teacher/${teacherId}`);
    return response.data.sessions;
  },

  async getReplayOperations(
    sessionId: string,
    options?: { startTime?: number; endTime?: number; userId?: string }
  ) {
    const response = await api.get(`/replay/${sessionId}/operations`, { params: options });
    return response.data;
  },

  async getStudentActivity(sessionId: string, studentId: string, windowSize?: number) {
    const response = await api.get(`/replay/${sessionId}/student/${studentId}/activity`, {
      params: { windowSize }
    });
    return response.data;
  },

  async getStudentsOverview(sessionId: string) {
    const response = await api.get(`/replay/${sessionId}/students/overview`);
    return response.data;
  },

  async saveContent(sessionId: string, content: string): Promise<void> {
    await api.put(`/sessions/${sessionId}/content`, { content });
  },

  async deleteSession(sessionId: string): Promise<void> {
    await api.delete(`/sessions/${sessionId}`);
  }
};
