import React, { useEffect, useRef } from 'react';
import { createRoot } from 'react-dom/client';
import './style.css';

function App() {
  const frameRef = useRef(null);

  useEffect(() => {
    const frame = frameRef.current;
    const favicon = document.querySelector('link[rel="icon"]');
    const defaultIcon = favicon.href;
    let observer;

    function followFrameIcon() {
      observer?.disconnect();
      const frameIcon = frame.contentDocument?.querySelector('link[rel="icon"]');
      const syncIcon = () => {
        const href = frameIcon?.href || defaultIcon;
        if (favicon.href !== href) favicon.href = href;
      };
      syncIcon();
      if (frameIcon) {
        observer = new MutationObserver(syncIcon);
        observer.observe(frameIcon, { attributes: true, attributeFilter: ['href'] });
      }
    }

    frame.addEventListener('load', followFrameIcon);
    followFrameIcon();
    return () => {
      frame.removeEventListener('load', followFrameIcon);
      observer?.disconnect();
    };
  }, []);

  return <main className="local-shell">
    <iframe ref={frameRef} title="ZOO TEAM！ 本地工作区" src="/login.html" />
  </main>;
}

createRoot(document.getElementById('root')).render(<App />);
