import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import CodeEditor from '../components/CodeEditor';
import { apiService } from '../services/apiService';
import './StudentEditorPage.css';

const StudentEditorPage: React.FC = () => {
  const { sessionId } = useParams<{ sessionId: string }>();
  const navigate = useNavigate();
  const [session, setSession] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // 学生 ID：每个会话分配一个唯一的学生 ID
  const [studentId] = useState(() => {
    const key = `studentId_${sessionId}`;
    const stored = localStorage.getItem(key);
    if (stored) return stored;
    const newId = `student-${Math.random().toString(36).substr(2, 9)}`;
    localStorage.setItem(key, newId);
    return newId;
  });

  useEffect(() => {
    if (!sessionId) {
      navigate('/');
      return;
    }
    loadSession();
  }, [sessionId]);

  const loadSession = async () => {
    try {
      const sessionData = await apiService.getSession(sessionId!);
      setSession(sessionData);
    } catch (err) {
      console.error('加载会话失败:', err);
      setError('会话不存在或已过期');
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="student-editor-page loading-state">
        <div>加载中...</div>
      </div>
    );
  }

  if (error || !session) {
    return (
      <div className="student-editor-page error-state">
        <div className="error-box">
          <h2>😥 {error || '会话不存在'}</h2>
          <p>请检查链接是否正确，或联系教师获取新的链接。</p>
          <button onClick={() => navigate('/')} className="back-home-btn">
            返回首页
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="student-editor-page">
      <div className="page-header">
        <div className="header-left">
          <button onClick={() => navigate('/')} className="back-btn">
            ← 返回
          </button>
          <h2>{session.title}</h2>
          <span className="user-badge student-badge">👨‍🎓 学生</span>
        </div>
        <div className="header-right">
          <button
            onClick={() => navigate(`/replay/${sessionId}`)}
            className="replay-btn"
          >
            🎬 回放
          </button>
          <span className="student-id-label">ID: {studentId}</span>
        </div>
      </div>
      <div className="editor-content">
        <CodeEditor
          sessionId={sessionId!}
          userId={studentId}
          userType="student"
          language={session.language}
          initialContent={session.currentContent || session.initialContent || ''}
          readOnly={false}
        />
      </div>
    </div>
  );
};

export default StudentEditorPage;
