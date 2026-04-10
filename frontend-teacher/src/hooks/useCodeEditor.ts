import { useEffect, useRef, useState, useCallback } from 'react';
import { Monaco } from '@monaco-editor/react';
import * as monaco from 'monaco-editor';
import socketService, { Operation } from '../services/socketService';
import { apiService } from '../services/apiService';

export interface UseCodeEditorOptions {
  sessionId: string;
  userId: string;
  userType: 'teacher' | 'student';
  language?: string;
  initialContent?: string;
  onContentChange?: (content: string) => void;
  readOnly?: boolean;
}

export function useCodeEditor(options: UseCodeEditorOptions) {
  const {
    sessionId,
    userId,
    userType,
    language = 'javascript',
    initialContent = '',
    readOnly = false
  } = options;

  const editorRef = useRef<monaco.editor.IStandaloneCodeEditor | null>(null);
  const monacoRef = useRef<Monaco | null>(null);
  const [content, setContent] = useState(initialContent);
  const [isConnected, setIsConnected] = useState(false);
  const [saveStatus, setSaveStatus] = useState<'saved' | 'saving' | 'unsaved'>('saved');
  const isApplyingRemoteChange = useRef(false);
  const lastContentRef = useRef(initialContent);
  const saveTimerRef = useRef<NodeJS.Timeout | null>(null);
  const lastSavedContentRef = useRef(initialContent);
  const contentChangeDisposableRef = useRef<monaco.IDisposable | null>(null);
  const saveContentRef = useRef<(() => Promise<void>) | null>(null);

  // 初始化 Socket 连接
  useEffect(() => {
    socketService.connect(sessionId, userId, userType);
    setIsConnected(true);

    const handleSessionState = (state: { content: string; operations: Operation[]; language: string }) => {
      setContent(state.content);
      lastContentRef.current = state.content;
      lastSavedContentRef.current = state.content;
      if (editorRef.current) {
        isApplyingRemoteChange.current = true;
        editorRef.current.setValue(state.content);
        isApplyingRemoteChange.current = false;
      }
      setSaveStatus('saved');
    };

    const handleCodeChange = ({ operation, userId: opUserId }: { operation: Operation; userId: string }) => {
      if (opUserId === userId) return;
      applyOperation(operation);
    };

    socketService.on('session-state', handleSessionState);
    socketService.on('code-change', handleCodeChange);

    return () => {
      socketService.off('session-state', handleSessionState);
      socketService.off('code-change', handleCodeChange);
      socketService.disconnect();
    };
  }, [sessionId, userId, userType]);

  const applyOperation = useCallback((operation: Operation) => {
    if (!editorRef.current) return;

    isApplyingRemoteChange.current = true;
    const model = editorRef.current.getModel();
    if (!model) return;

    const position = new monaco.Position(
      operation.position.line + 1,
      operation.position.column + 1
    );

    try {
      if (operation.type === 'insert' && operation.text) {
        const range = new monaco.Range(
          position.lineNumber, position.column,
          position.lineNumber, position.column
        );
        model.pushEditOperations([], [{ range, text: operation.text }], () => null);
      } else if (operation.type === 'delete' && operation.length) {
        const endColumn = position.column + operation.length;
        const range = new monaco.Range(
          position.lineNumber, position.column,
          position.lineNumber, endColumn
        );
        model.pushEditOperations([], [{ range, text: '' }], () => null);
      }
    } catch (error) {
      console.error('应用操作错误:', error);
    }

    isApplyingRemoteChange.current = false;
  }, []);

  const handleEditorChange = useCallback((value: string | undefined) => {
    if (isApplyingRemoteChange.current || !value) return;
    setContent(value);
  }, []);

  const handleEditorDidMount = useCallback((editor: monaco.editor.IStandaloneCodeEditor, monacoInstance: Monaco) => {
    editorRef.current = editor;
    monacoRef.current = monacoInstance;

    editor.updateOptions({
      readOnly,
      minimap: { enabled: true },
      fontSize: 14,
      wordWrap: 'on',
      automaticLayout: true
    });

    const initialValue = lastContentRef.current || initialContent || '';
    if (initialValue) {
      editor.setValue(initialValue);
      lastContentRef.current = initialValue;
      lastSavedContentRef.current = initialValue;
    }

    if (contentChangeDisposableRef.current) {
      contentChangeDisposableRef.current.dispose();
      contentChangeDisposableRef.current = null;
    }

    const model = editor.getModel();
    if (model) {
      const disposable = model.onDidChangeContent((e) => {
        if (isApplyingRemoteChange.current) return;

        e.changes.forEach((change) => {
          const startLine = change.range.startLineNumber - 1;
          const startColumn = change.range.startColumn - 1;

          let operation: Operation;

          if (change.text.length > 0 && change.rangeLength === 0) {
            operation = {
              type: 'insert',
              position: { line: startLine, column: startColumn },
              text: change.text
            };
          } else if (change.text.length === 0 && change.rangeLength > 0) {
            operation = {
              type: 'delete',
              position: { line: startLine, column: startColumn },
              length: change.rangeLength
            };
          } else if (change.text.length > 0 && change.rangeLength > 0) {
            socketService.sendCodeChange(
              sessionId,
              {
                type: 'delete',
                position: { line: startLine, column: startColumn },
                length: change.rangeLength
              },
              userId,
              userType
            );
            operation = {
              type: 'insert',
              position: { line: startLine, column: startColumn },
              text: change.text
            };
          } else {
            return;
          }

          socketService.sendCodeChange(sessionId, operation, userId, userType);
        });

        const currentContent = model.getValue();
        lastContentRef.current = currentContent;

        // 教师端自动保存（3秒节流）
        if (userType === 'teacher' && currentContent !== lastSavedContentRef.current) {
          setSaveStatus('unsaved');
          if (saveTimerRef.current) {
            clearTimeout(saveTimerRef.current);
          }
          saveTimerRef.current = setTimeout(async () => {
            try {
              setSaveStatus('saving');
              await apiService.saveContent(sessionId, currentContent);
              lastSavedContentRef.current = currentContent;
              setSaveStatus('saved');
            } catch (error) {
              console.error('自动保存失败:', error);
              setSaveStatus('unsaved');
            }
          }, 3000);
        }
      });

      contentChangeDisposableRef.current = disposable;
    }
  }, [initialContent, readOnly, sessionId, userId, userType]);

  const saveContent = useCallback(async () => {
    if (!editorRef.current || userType !== 'teacher') return;

    const currentContent = editorRef.current.getValue();
    if (currentContent === lastSavedContentRef.current) return;

    try {
      setSaveStatus('saving');
      await apiService.saveContent(sessionId, currentContent);
      lastSavedContentRef.current = currentContent;
      setSaveStatus('saved');
    } catch (error) {
      console.error('保存失败:', error);
      setSaveStatus('unsaved');
      throw error;
    }
  }, [sessionId, userType]);

  saveContentRef.current = saveContent;

  // 注册 Ctrl+S 快捷键
  useEffect(() => {
    if (!editorRef.current || readOnly || userType !== 'teacher') return;

    const editor = editorRef.current;
    editor.addCommand(
      monaco.KeyMod.CtrlCmd | monaco.KeyCode.KeyS,
      async () => {
        if (saveContentRef.current) {
          await saveContentRef.current();
        }
      }
    );
  }, [readOnly, userType, saveContent]);

  useEffect(() => {
    return () => {
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    };
  }, []);

  useEffect(() => {
    return () => {
      if (contentChangeDisposableRef.current) {
        contentChangeDisposableRef.current.dispose();
        contentChangeDisposableRef.current = null;
      }
    };
  }, []);

  return {
    editorRef,
    monacoRef,
    content,
    isConnected,
    saveStatus,
    saveContent,
    handleEditorChange,
    handleEditorDidMount
  };
}
