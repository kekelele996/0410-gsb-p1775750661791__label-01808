import React, { useState, useEffect, useMemo, useRef } from 'react';
import { Operation } from '../services/socketService';
import './ReplayController.css';

export interface ReplayControllerProps {
  operations: Operation[];
  initialContent: string;
  onContentChange: (content: string) => void;
  frequencyData?: Array<{ time: number; count: number; intensity: number }>;
  totalDuration?: number;
  autoPlay?: boolean;
}

interface TimelineOp extends Operation {
  relative: number;
}

const ReplayController: React.FC<ReplayControllerProps> = ({
  operations,
  initialContent,
  onContentChange,
  frequencyData = [],
  totalDuration,
  autoPlay = true
}) => {
  const [isPlaying, setIsPlaying] = useState(false);
  const [playbackSpeed, setPlaybackSpeed] = useState(1);
  const [currentTime, setCurrentTime] = useState(0);
  const [currentIndex, setCurrentIndex] = useState(-1);

  const rafIdRef = useRef<number | null>(null);
  const isPlayingRef = useRef(false);
  const playbackSpeedRef = useRef(1);
  const playStartWallRef = useRef(0);
  const playStartLogicalRef = useRef(0);
  const currentTimeRef = useRef(0);

  const { timeline, duration } = useMemo(() => {
    if (!operations || operations.length === 0) {
      return { timeline: [] as TimelineOp[], duration: 0 };
    }
    const sorted = [...operations].sort((a, b) => (a.timestamp! - b.timestamp!));
    const start = sorted[0].timestamp!;
    const end = sorted[sorted.length - 1].timestamp!;
    const d = totalDuration ?? (end - start);
    const tl = sorted.map(op => ({
      ...op,
      relative: op.timestamp! - start
    }));
    return { timeline: tl, duration: d };
  }, [operations, totalDuration]);

  const rebuildContentUpTo = (index: number): string => {
    let content = initialContent;
    for (let i = 0; i <= index; i++) {
      const op = timeline[i];
      if (!op) break;
      if (op.type === 'insert' && op.text) {
        const lines = content.split('\n');
        const line = lines[op.position.line] || '';
        const before = line.substring(0, op.position.column);
        const after = line.substring(op.position.column);
        const text = op.text;
        if (text.includes('\n')) {
          const textLines = text.split('\n');
          lines[op.position.line] = before + textLines[0];
          for (let j = 1; j < textLines.length - 1; j++) {
            lines.splice(op.position.line + j, 0, textLines[j]);
          }
          const last = textLines[textLines.length - 1];
          lines.splice(op.position.line + textLines.length - 1, 0, last + after);
        } else {
          lines[op.position.line] = before + text + after;
        }
        content = lines.join('\n');
      } else if (op.type === 'delete' && op.length) {
        const lines = content.split('\n');
        const line = lines[op.position.line] || '';
        const before = line.substring(0, op.position.column);
        const after = line.substring(op.position.column + op.length);
        lines[op.position.line] = before + after;
        content = lines.join('\n');
      }
    }
    return content;
  };

  const computeIndexForTime = (time: number): number => {
    if (timeline.length === 0) return -1;
    let idx = -1;
    for (let i = 0; i < timeline.length; i++) {
      if (timeline[i].relative <= time) {
        idx = i;
      } else {
        break;
      }
    }
    return idx;
  };

  const startLoop = () => {
    if (!timeline.length || duration <= 0) return;
    playStartWallRef.current = performance.now();
    playStartLogicalRef.current = currentTimeRef.current;
    isPlayingRef.current = true;

    const step = (now: number) => {
      if (!isPlayingRef.current) return;
      const elapsed = (now - playStartWallRef.current) * playbackSpeedRef.current;
      let t = playStartLogicalRef.current + elapsed;
      if (t >= duration) t = duration;

      currentTimeRef.current = t;
      setCurrentTime(t);

      const idx = computeIndexForTime(t);
      if (idx !== currentIndex) {
        const content = rebuildContentUpTo(idx);
        onContentChange(content);
        setCurrentIndex(idx);
      }

      if (t >= duration) {
        isPlayingRef.current = false;
        setIsPlaying(false);
        return;
      }

      rafIdRef.current = requestAnimationFrame(step);
    };

    rafIdRef.current = requestAnimationFrame(step);
  };

  const stopLoop = () => {
    isPlayingRef.current = false;
    if (rafIdRef.current !== null) {
      cancelAnimationFrame(rafIdRef.current);
      rafIdRef.current = null;
    }
  };

  const togglePlay = () => {
    if (!timeline.length || duration <= 0) return;
    if (isPlaying) {
      setIsPlaying(false);
      stopLoop();
      playStartLogicalRef.current = currentTimeRef.current;
    } else {
      playStartLogicalRef.current = currentTimeRef.current;
      setIsPlaying(true);
      startLoop();
    }
  };

  const seekTo = (time: number, keepPlaying?: boolean) => {
    const wasPlaying = keepPlaying ?? false;
    stopLoop();
    const t = Math.max(0, Math.min(time, duration));
    setCurrentTime(t);
    currentTimeRef.current = t;
    const idx = computeIndexForTime(t);
    const content = rebuildContentUpTo(idx);
    onContentChange(content);
    setCurrentIndex(idx);
    if (wasPlaying && t < duration) {
      playStartLogicalRef.current = t;
      setIsPlaying(true);
      startLoop();
    } else {
      isPlayingRef.current = false;
      setIsPlaying(false);
    }
  };

  const changeSpeed = (speed: number) => {
    setPlaybackSpeed(speed);
    playbackSpeedRef.current = speed;
    if (isPlayingRef.current) {
      stopLoop();
      playStartLogicalRef.current = currentTimeRef.current;
      startLoop();
    }
  };

  useEffect(() => {
    if (!timeline.length) {
      setCurrentTime(0);
      setCurrentIndex(-1);
      onContentChange(initialContent);
      return;
    }
    stopLoop();
    isPlayingRef.current = false;
    setCurrentTime(0);
    currentTimeRef.current = 0;
    setCurrentIndex(-1);
    playStartLogicalRef.current = 0;
    onContentChange(initialContent);
  }, [timeline, initialContent]);

  useEffect(() => {
    if (!autoPlay || !timeline.length || duration <= 0) return;
    setCurrentTime(0);
    currentTimeRef.current = 0;
    playStartLogicalRef.current = 0;
    setIsPlaying(true);
    startLoop();
  }, [autoPlay, timeline, duration]);

  const formatTime = (ms: number) => {
    const seconds = Math.floor(ms / 1000);
    const minutes = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${minutes}:${secs.toString().padStart(2, '0')}`;
  };

  return (
    <div className="replay-controller">
      <div className="replay-header">
        <h3>代码回放</h3>
        <div className="replay-stats">
          <span>{Math.max(0, currentIndex + 1)} / {timeline.length} 操作</span>
          <span>{formatTime(currentTime)} / {formatTime(duration)}</span>
        </div>
      </div>

      {frequencyData.length > 0 && (
        <div className="frequency-heatmap">
          <div className="heatmap-label">输入频率</div>
          <div className="heatmap-bars">
            {frequencyData.map((data, index) => {
              const width = 100 / frequencyData.length;
              const height = data.intensity * 100;
              return (
                <div
                  key={index}
                  className="heatmap-bar"
                  style={{
                    width: `${width}%`,
                    height: `${height}%`,
                    backgroundColor: `rgba(0, 122, 204, ${data.intensity})`
                  }}
                  title={`区段 ${index + 1}, 输入次数: ${data.count}`}
                />
              );
            })}
          </div>
        </div>
      )}

      <div className="progress-container">
        <input
          type="range"
          min="0"
          max={duration || 0}
          value={currentTime}
          onChange={(e) => seekTo(Number(e.target.value))}
          className="progress-slider"
        />
        <div className="progress-info">
          <span>{formatTime(currentTime)}</span>
          <span>{formatTime(duration)}</span>
        </div>
      </div>

      <div className="replay-controls">
        <button
          onClick={() => seekTo(Math.max(0, currentTimeRef.current - 5000), isPlayingRef.current)}
          className="control-btn"
          title="快退 5 秒"
        >
          ⏪
        </button>
        <button onClick={togglePlay} className="control-btn play-btn">
          {isPlaying ? '⏸️' : '▶️'}
        </button>
        <button
          onClick={() => seekTo(Math.min(duration, currentTimeRef.current + 5000), isPlayingRef.current)}
          className="control-btn"
          title="快进 5 秒"
        >
          ⏩
        </button>
        <div className="speed-controls">
          <span>速度:</span>
          {[0.5, 1, 1.5, 2].map(speed => (
            <button
              key={speed}
              onClick={() => changeSpeed(speed)}
              className={`speed-btn ${playbackSpeed === speed ? 'active' : ''}`}
            >
              {speed}x
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};

export default ReplayController;
