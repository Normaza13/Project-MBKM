import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App.jsx';

class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    console.error('Zahir Portal React Runtime Error:', error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '2rem', textAlign: 'center', fontFamily: 'system-ui, sans-serif', backgroundColor: '#0b0f17', color: '#f8fafc' }}>
          <div style={{ width: 50, height: 50, borderRadius: 12, backgroundColor: '#c8102e', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.6rem', fontWeight: 800, marginBottom: '1rem', boxShadow: '0 4px 14px rgba(200, 16, 46, 0.4)' }}>Z</div>
          <h2 style={{ fontSize: '1.3rem', fontWeight: 800, marginBottom: '0.5rem' }}>Terjadi Kendala Memuat Data</h2>
          <p style={{ fontSize: '0.85rem', color: '#94a3b8', maxWidth: 460, marginBottom: '1.5rem', lineHeight: 1.5 }}>
            {this.state.error?.message || 'Sistem mendeteksi kendala pada pembaruan sesi. Silakan muat ulang halaman.'}
          </p>
          <button
            type="button"
            onClick={() => {
              this.setState({ hasError: false });
              window.location.reload();
            }}
            style={{ padding: '0.65rem 1.4rem', backgroundColor: '#c8102e', color: '#fff', border: 'none', borderRadius: 8, fontWeight: 700, cursor: 'pointer', fontSize: '0.9rem' }}
          >
            Muat Ulang Halaman
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </React.StrictMode>
);
