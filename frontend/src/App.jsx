import { useState, useEffect } from 'react';

function App() {
  const [status, setStatus] = useState('Đang kiểm tra kết nối...');

  useEffect(() => {
    fetch('/api/health')
      .then((res) => res.json())
      .then((data) => setStatus(`✅ Backend OK: ${JSON.stringify(data)}`))
      .catch((err) => setStatus(`❌ Lỗi kết nối: ${err.message}`));
  }, []);

  return (
    <div style={{ padding: '40px', fontFamily: 'sans-serif' }}>
      <h1>NihonGo AI — Test Nginx Proxy</h1>
      <p>{status}</p>
    </div>
  );
}

export default App;