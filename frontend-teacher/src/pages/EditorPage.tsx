import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import CodeEditor from '../components/CodeEditor';
import { apiService } from '../services/apiService';
import './EditorPage.css';

const EditorPage: React.FC = () => {
  const { sessionId } = useParams<{ sessionId: string }>();
  const navigate = useNavigate();
  const [session, setSession] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [shareCopied, setShareCopied] = useState(false);

  // 教师端始终使用 localStorage 中的 teacherId
  const [teacherId] = useState(() => {
    const stored = localStorage.getItem('teacherId');
    if (stored) return stored;
    const newId = `teacher-${Math.random().toString(36).substr(2, 9)}`;
    localStorage.setItem('teacherId', newId);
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
    } catch (error) {
      console.error('加载会话失败:', error);
    } finally {
      setLoading(false);
    }
  };

  // 生成学生端链接
  const getStudentShareUrl = () => {
    // 在生产环境（Docker）中，学生端在 8082 端口
    // 在开发环境中，学生端在 5174 端口
    const currentHost = window.location.hostname;
    const studentPort = import.meta.env.PROD ? '8082' : '5174';
    return `${window.location.protocol}//${currentHost}:${studentPort}/session/${sessionId}`;
  };

  if (loading) {
    return (
      <div className="editor-page loading">
        <div>加载中...</div>
      </div>
    );
  }

  if (!session) {
    return (
      <div className="editor-page error">
        <div>会话不存在</div>
        <button onClick={() => navigate('/')}>返回首页</button>
      </div>
    );
  }

  return (
    <div className="editor-page">
      <div className="page-header">
        <div className="header-left">
          <button onClick={() => navigate('/')} className="back-btn">
            ← 返回
          </button>
          <h2>{session.title}</h2>
          <span className="user-badge teacher-badge">👨‍🏫 教师</span>
        </div>
        <div className="header-right">
          <button
            onClick={() => {
              const shareUrl = getStudentShareUrl();
              navigator.clipboard
                .writeText(shareUrl)
                .then(() => {
                  setShareCopied(true);
                  setTimeout(() => setShareCopied(false), 2000);
                })
                .catch((err) => {
                  console.error('复制链接失败:', err);
                });
            }}
            className="share-btn"
            title="复制学生端链接"
          >
            🔗 分享给学生
          </button>
          <span className={`share-tip ${shareCopied ? 'visible' : ''}`}>
            {shareCopied ? '学生端链接已复制' : ''}
          </span>
          <button
            onClick={() => navigate(`/replay/${sessionId}`)}
            className="replay-btn"
          >
            🎬 回放
          </button>
        </div>
      </div>
      <div className="editor-content">
        <CodeEditor
          sessionId={sessionId!}
          userId={teacherId}
          userType="teacher"
          language={session.language}
          initialContent={session.currentContent || session.initialContent || ''}
          readOnly={false}
        />
      </div>
    </div>
  );
};

export default EditorPage;
