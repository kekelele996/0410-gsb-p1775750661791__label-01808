import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { apiService, Session } from '../services/apiService';
import './SessionListPage.css';

const SessionListPage: React.FC = () => {
  const navigate = useNavigate();
  const [sessions, setSessions] = useState<Session[]>([]);
  const [loading, setLoading] = useState(false);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [messageType, setMessageType] = useState<'info' | 'error'>('info');
  const [newSession, setNewSession] = useState({
    title: '',
    language: 'javascript',
    initialContent: ''
  });

  const [teacherId] = useState(() => {
    const stored = localStorage.getItem('teacherId');
    if (stored) return stored;
    const newId = `teacher-${Math.random().toString(36).substr(2, 9)}`;
    localStorage.setItem('teacherId', newId);
    return newId;
  });

  useEffect(() => {
    loadSessions();
  }, []);

  const loadSessions = async () => {
    try {
      setLoading(true);
      const data = await apiService.getTeacherSessions(teacherId);
      setSessions(data);
    } catch (error) {
      console.error('加载会话列表失败:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleCreateSession = async () => {
    try {
      const session = await apiService.createSession({
        ...newSession,
        teacherId
      });
      setShowCreateModal(false);
      setNewSession({ title: '', language: 'javascript', initialContent: '' });
      setMessageType('info');
      setMessage('会话创建成功');
      navigate(`/editor/${session.sessionId}`);
    } catch (error) {
      console.error('创建会话失败:', error);
      setMessageType('error');
      setMessage('创建会话失败，请稍后重试');
    }
  };

  const handleDeleteSession = async (sessionId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await apiService.deleteSession(sessionId);
      setSessions(sessions.filter(s => s.sessionId !== sessionId));
      setMessageType('info');
      setMessage('会话已删除');
    } catch (error) {
      console.error('删除会话失败:', error);
      setMessageType('error');
      setMessage('删除会话失败');
    }
  };

  const languages = [
    { value: 'javascript', label: 'JavaScript' },
    { value: 'typescript', label: 'TypeScript' },
    { value: 'python', label: 'Python' },
    { value: 'java', label: 'Java' },
    { value: 'cpp', label: 'C++' },
    { value: 'csharp', label: 'C#' },
    { value: 'go', label: 'Go' },
    { value: 'rust', label: 'Rust' }
  ];

  return (
    <div className="session-list-page">
      <div className="page-container">
        <div className="page-header">
          <h1>👨‍🏫 教师端 - 代码协作教育平台</h1>
          <button
            onClick={() => setShowCreateModal(true)}
            className="create-btn"
          >
            + 创建新会话
          </button>
        </div>

        {message && (
          <div className={`banner banner-${messageType}`} onClick={() => setMessage(null)}>
            {message}
          </div>
        )}

        {loading ? (
          <div className="loading">加载中...</div>
        ) : sessions.length === 0 ? (
          <div className="empty-state">
            <p>还没有会话，创建一个开始吧！</p>
          </div>
        ) : (
          <div className="sessions-grid">
            {sessions.map(session => (
              <div
                key={session.sessionId}
                className="session-card"
                onClick={() => navigate(`/editor/${session.sessionId}`)}
              >
                <div className="session-header">
                  <h3>{session.title}</h3>
                  <button
                    onClick={(e) => handleDeleteSession(session.sessionId, e)}
                    className="delete-btn"
                  >
                    ×
                  </button>
                </div>
                <div className="session-info">
                  <span className="language-badge">{session.language}</span>
                  <span className="date">
                    {new Date(session.createdAt).toLocaleDateString('zh-CN')}
                  </span>
                </div>
                <div className="session-actions">
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      navigate(`/editor/${session.sessionId}`);
                    }}
                    className="action-btn"
                  >
                    编辑
                  </button>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      navigate(`/replay/${session.sessionId}`);
                    }}
                    className="action-btn"
                  >
                    回放
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {showCreateModal && (
        <div className="modal-overlay" onClick={() => setShowCreateModal(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <h2>创建新会话</h2>
            <div className="form-group">
              <label>标题</label>
              <input
                type="text"
                value={newSession.title}
                onChange={(e) => setNewSession({ ...newSession, title: e.target.value })}
                placeholder="输入会话标题"
              />
            </div>
            <div className="form-group">
              <label>编程语言</label>
              <select
                value={newSession.language}
                onChange={(e) => setNewSession({ ...newSession, language: e.target.value })}
              >
                {languages.map(lang => (
                  <option key={lang.value} value={lang.value}>
                    {lang.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="form-group">
              <label>初始代码（可选）</label>
              <textarea
                value={newSession.initialContent}
                onChange={(e) => setNewSession({ ...newSession, initialContent: e.target.value })}
                placeholder="输入初始代码..."
                rows={6}
              />
            </div>
            <div className="modal-actions">
              <button onClick={() => setShowCreateModal(false)} className="cancel-btn">
                取消
              </button>
              <button onClick={handleCreateSession} className="confirm-btn">
                创建
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default SessionListPage;
