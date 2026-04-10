import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import StudentHomePage from './pages/StudentHomePage';
import StudentEditorPage from './pages/StudentEditorPage';
import StudentReplayPage from './pages/StudentReplayPage';
import './App.css';

function App() {
  return (
    <Router>
      <div className="app">
        <Routes>
          <Route path="/" element={<StudentHomePage />} />
          <Route path="/session/:sessionId" element={<StudentEditorPage />} />
          <Route path="/replay/:sessionId" element={<StudentReplayPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </div>
    </Router>
  );
}

export default App;
