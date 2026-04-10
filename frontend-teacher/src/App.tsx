import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import SessionListPage from './pages/SessionListPage';
import EditorPage from './pages/EditorPage';
import ReplayPage from './pages/ReplayPage';
import './App.css';

function App() {
  return (
    <Router>
      <div className="app">
        <Routes>
          <Route path="/" element={<SessionListPage />} />
          <Route path="/editor/:sessionId" element={<EditorPage />} />
          <Route path="/replay/:sessionId" element={<ReplayPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </div>
    </Router>
  );
}

export default App;
