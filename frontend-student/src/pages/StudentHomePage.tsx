import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import './StudentHomePage.css';

const StudentHomePage: React.FC = () => {
  const navigate = useNavigate();
  const [sessionInput, setSessionInput] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const handleJoin = () => {
    if (!sessionInput.trim()) {
      setErrorMsg('请输入会话 ID 或链接');
      return;
    }

    // 从链接或纯 ID 中提取 sessionId
    let sessionId = sessionInput.trim();

    // 尝试从 URL 中提取 sessionId
    try {
      const url = new URL(sessionId);
      const parts = url.pathname.split('/');
      const lastPart = parts[parts.length - 1];
      if (lastPart) {
        sessionId = lastPart;
      }
    } catch {
      // 不是 URL，直接当 sessionId 用
    }

    setErrorMsg('');
    navigate(`/session/${sessionId}`);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      handleJoin();
    }
  };

  return (
    <div className="student-home-page">
      <div className="home-container">
        <div className="home-header">
          <h1>👨‍🎓 学生端 - 代码协作教育平台</h1>
          <p className="subtitle">请输入教师分享的会话链接或 ID 加入课堂</p>
        </div>

        <div className="join-section">
          <div className="input-group">
            <input
              type="text"
              value={sessionInput}
              onChange={(e) => setSessionInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="粘贴会话链接或输入会话 ID..."
              className="session-input"
            />
            <button onClick={handleJoin} className="join-btn">
              加入会话
            </button>
          </div>
          {errorMsg && <div className="error-msg">{errorMsg}</div>}
        </div>

        <div className="help-section">
          <h3>如何加入？</h3>
          <ol>
            <li>从教师处获取会话链接</li>
            <li>将链接粘贴到上方输入框</li>
            <li>点击「加入会话」即可开始协同编程</li>
          </ol>
        </div>
      </div>
    </div>
  );
};

export default StudentHomePage;
