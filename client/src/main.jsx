import React from 'react';
import { createRoot } from 'react-dom/client';
import './style.css';
function App() {
  return <main className="local-shell">
    <iframe title="ZOO TEAM！ 本地工作区" src="/login.html" />
  </main>;
}
createRoot(document.getElementById('root')).render(<App />);
