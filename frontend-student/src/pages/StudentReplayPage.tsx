import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import Editor from '@monaco-editor/react';
import ReplayController from '../components/ReplayController';
import { apiService } from '../services/apiService';
import { Operation } from '../services/socketService';
import './StudentReplayPage.css';

const StudentReplayPage: React.FC = () => {
  const { sessionId } = useParams<{ sessionId: string }>();
  const navigate = useNavigate();
  const [session, setSession] = useState<any>(null);
  const [operations, setOperations] = useState<Operation[]>([]);
  const [currentContent, setCurrentContent] = useState('');
  const [language, setLanguage] = useState('javascript');
  const [frequencyData, setFrequencyData] = useState<Array<{ time: number; count: number; intensity: number }>>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!sessionId) {
      navigate('/');
      return;
    }
    loadReplayData();
  }, [sessionId]);

  const loadReplayData = async () => {
    try {
      setLoading(true);

      const sessionData = await apiService.getSession(sessionId!);
      setSession(sessionData);
      setLanguage(sessionData.language);
      setCurrentContent(sessionData.initialContent || '');

      // 加载所有操作（学生端看全部操作）
      const replayData = await apiService.getReplayOperations(sessionId!);
      const ops: Operation[] = replayData.operations || [];
      setOperations(ops);

      const freq = buildFrequencyData(ops);
      setFrequencyData(freq);
    } catch (error) {
      console.error('加载回放数据失败:', error);
    } finally {
      setLoading(false);
    }
  };

  const buildFrequencyData = (ops: Operation[]) => {
    if (!ops.length) return [];
    const sorted = [...ops].sort((a, b) => (a.timestamp || 0) - (b.timestamp || 0));
    const start = sorted[0].timestamp || 0;
    const end = sorted[sorted.length - 1].timestamp || 0;
    const total = end - start || 1;

    const bucketCount = 20;
    const bucketSize = total / bucketCount;
    const buckets = Array.from({ length: bucketCount }, (_, i) => ({
      time: i * bucketSize,
      count: 0
    }));

    sorted.forEach(op => {
      if (op.type !== 'insert') return;
      const rel = (op.timestamp || 0) - start;
      let idx = Math.floor(rel / bucketSize);
      if (idx < 0) idx = 0;
      if (idx >= bucketCount) idx = bucketCount - 1;
      buckets[idx].count += 1;
    });

    const maxCount = Math.max(1, ...buckets.map(b => b.count));
    return buckets.map(b => ({
      time: b.time,
      count: b.count,
      intensity: b.count / maxCount
    }));
  };

  const handleContentChange = (content: string) => {
    setCurrentContent(content);
  };

  if (loading) {
    return (
      <div className="student-replay-page loading">
        <div>加载回放数据中...</div>
      </div>
    );
  }

  const totalDuration = operations.length > 0
    ? (operations[operations.length - 1].timestamp || 0) - (operations[0]?.timestamp || 0)
    : 0;

  return (
    <div className="student-replay-page">
      <div className="replay-header">
        <div className="header-left">
          <button onClick={() => navigate(-1)} className="back-btn">
            ← 返回
          </button>
          <h2>回放: {session?.title}</h2>
          <span className="user-badge student-badge">👨‍🎓 学生</span>
        </div>
      </div>

      <div className="replay-content">
        <div className="editor-section">
          <Editor
            height="100%"
            language={language}
            value={currentContent}
            theme="vs-dark"
            options={{
              readOnly: true,
              minimap: { enabled: true },
              fontSize: 14,
              wordWrap: 'on',
              automaticLayout: true
            }}
          />
        </div>

        <div className="controller-section">
          <ReplayController
            operations={operations}
            initialContent={session?.initialContent || ''}
            onContentChange={handleContentChange}
            frequencyData={frequencyData}
            totalDuration={totalDuration}
            autoPlay={true}
          />
        </div>
      </div>
    </div>
  );
};

export default StudentReplayPage;
