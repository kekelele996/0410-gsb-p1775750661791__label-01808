import React from 'react';
import Editor from '@monaco-editor/react';
import { useCodeEditor } from '../hooks/useCodeEditor';
import './CodeEditor.css';

export interface CodeEditorProps {
  sessionId: string;
  userId: string;
  userType: 'teacher' | 'student';
  language?: string;
  initialContent?: string;
  readOnly?: boolean;
}

const CodeEditor: React.FC<CodeEditorProps> = ({
  sessionId,
  userId,
  userType,
  language = 'javascript',
  initialContent = '',
  readOnly = false
}) => {
  const {
    content,
    isConnected,
    saveStatus,
    saveContent,
    handleEditorChange,
    handleEditorDidMount
  } = useCodeEditor({
    sessionId,
    userId,
    userType,
    language,
    initialContent,
    readOnly
  });

  return (
    <div className="code-editor-container">
      <div className="editor-header">
        <div className="editor-info">
          <span className="language-badge">{language}</span>
          <span className={`connection-status ${isConnected ? 'connected' : 'disconnected'}`}>
            {isConnected ? '🟢 已连接' : '🔴 未连接'}
          </span>
          {userType === 'teacher' && (
            <span className={`save-status ${saveStatus}`}>
              {saveStatus === 'saved' && '✓ 已保存'}
              {saveStatus === 'saving' && '⏳ 保存中...'}
              {saveStatus === 'unsaved' && '● 未保存'}
            </span>
          )}
          {readOnly && <span className="readonly-badge">只读模式</span>}
        </div>
        {userType === 'teacher' && (
          <button
            onClick={saveContent}
            className="save-btn"
            disabled={saveStatus === 'saving'}
            title="手动保存 (Ctrl+S)"
          >
            💾 保存
          </button>
        )}
      </div>
      <div className="editor-wrapper">
        <Editor
          height="100%"
          language={language}
          value={content}
          onChange={handleEditorChange}
          onMount={handleEditorDidMount}
          theme="vs-dark"
          options={{
            readOnly,
            minimap: { enabled: true },
            fontSize: 14,
            wordWrap: 'on',
            automaticLayout: true,
            scrollBeyondLastLine: false,
            formatOnPaste: true,
            formatOnType: true
          }}
        />
      </div>
    </div>
  );
};

export default CodeEditor;
