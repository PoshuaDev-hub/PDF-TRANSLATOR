import { useState, useRef, useEffect } from 'react';
import './index.css';

// Configuración de la URL del Backend (Local o Producción)
const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000';

const LANGUAGES = [
  { code: 'auto', name: 'Detectar Idioma' },
  { code: 'en', name: 'Inglés' },
  { code: 'es', name: 'Español' },
  { code: 'fr', name: 'Francés' },
  { code: 'de', name: 'Alemán' },
  { code: 'zh-CN', name: 'Chino Simplificado' },
  { code: 'ja', name: 'Japonés' },
  { code: 'pt', name: 'Portugués' },
  { code: 'it', name: 'Italiano' },
  { code: 'ru', name: 'Ruso' },
];

function App() {
  const [file, setFile] = useState(null);
  const [sourceLang, setSourceLang] = useState('auto');
  const [targetLang, setTargetLang] = useState('es');
  const [isTranslating, setIsTranslating] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const [toasts, setToasts] = useState([]);
  
  // Estado del progreso de traducción
  const [progress, setProgress] = useState(0);
  const [eta, setEta] = useState(null);

  const fileInputRef = useRef(null);
  const pollIntervalRef = useRef(null);

  // Limpiar el intervalo de sondeo al desmontar el componente
  useEffect(() => {
    return () => {
      if (pollIntervalRef.current) clearInterval(pollIntervalRef.current);
    };
  }, []);

  const addToast = (message, type = 'info') => {
    const id = Date.now();
    setToasts(prev => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts(prev => prev.filter(t => t.id !== id));
    }, 4000);
  };

  const handleDrag = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setDragActive(true);
    } else if (e.type === 'dragleave') {
      setDragActive(false);
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      const selectedFile = e.dataTransfer.files[0];
      handleFileSelection(selectedFile);
    }
  };

  const handleChange = (e) => {
    e.preventDefault();
    if (e.target.files && e.target.files[0]) {
      handleFileSelection(e.target.files[0]);
    }
  };

  const handleFileSelection = (selectedFile) => {
    if (selectedFile.type !== 'application/pdf') {
      addToast('Solo puedes subir archivos PDF.', 'error');
      return;
    }
    setFile(selectedFile);
    addToast('Archivo cargado correctamente.', 'success');
  };

  const onBtnClick = () => {
    fileInputRef.current?.click();
  };

  const formatEta = (seconds) => {
    if (seconds === null || seconds === undefined) return '';
    if (seconds < 60) return `${Math.ceil(seconds)} segundos restantes`;
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins} min ${secs} seg restantes`;
  };

  const pollJobStatus = async (jobId) => {
    try {
      const response = await fetch(`${API_BASE_URL}/api/status/${jobId}`);
      if (!response.ok) throw new Error('Error al verificar estado');
      
      const data = await response.json();
      
      if (data.status === 'processing') {
        setProgress(data.progress);
        setEta(data.eta);
      } else if (data.status === 'completed') {
        setProgress(100);
        setEta(0);
        clearInterval(pollIntervalRef.current);
        
        // Disparar descarga del PDF traducido
        addToast('Descargando archivo traducido...', 'success');
        const downloadUrl = `${API_BASE_URL}/api/download/${jobId}`;
        const link = document.createElement('a');
        link.href = downloadUrl;
        link.download = `translated_${file.name}`;
        link.click();
        
        setIsTranslating(false);
      } else if (data.status === 'error') {
        clearInterval(pollIntervalRef.current);
        setIsTranslating(false);
        throw new Error(data.error_msg || 'Ocurrió un error en la traducción.');
      }
    } catch (err) {
      clearInterval(pollIntervalRef.current);
      setIsTranslating(false);
      addToast(err.message, 'error');
    }
  };

  const handleTranslate = async () => {
    if (!file) {
      addToast('Por favor sube un archivo PDF primero.', 'error');
      return;
    }
    
    setIsTranslating(true);
    setProgress(0);
    setEta(null);
    addToast('Iniciando traducción. Analizando documento...', 'info');
    
    const formData = new FormData();
    formData.append('file', file);
    formData.append('source_lang', sourceLang);
    formData.append('target_lang', targetLang);

    try {
      // 1. Iniciar trabajo
      const response = await fetch(`${API_BASE_URL}/api/translate`, {
        method: 'POST',
        body: formData,
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.detail || 'Ocurrió un error al enviar el trabajo.');
      }

      const { job_id } = await response.json();
      
      // 2. Empezar a sondear el estado cada 1 segundo
      pollIntervalRef.current = setInterval(() => {
        pollJobStatus(job_id);
      }, 1000);

    } catch (error) {
      setIsTranslating(false);
      addToast(error.message, 'error');
    }
  };

  return (
    <div className="container">
      <header>
        <h1>PDF Traductor</h1>
        <p className="subtitle">Traduce tus documentos sin perder el formato ni las imágenes</p>
      </header>

      <main className="glass-panel">
        <div style={{ padding: '2rem' }}>
          
          {/* Zona de Arrastrar y Soltar (Upload Zone) */}
          <div 
            className={`upload-zone ${dragActive ? 'drag-active' : ''}`}
            onDragEnter={handleDrag}
            onDragLeave={handleDrag}
            onDragOver={handleDrag}
            onDrop={handleDrop}
            onClick={!isTranslating ? onBtnClick : undefined}
            style={{ cursor: isTranslating ? 'not-allowed' : 'pointer' }}
          >
            <input 
              ref={fileInputRef}
              type="file" 
              accept=".pdf" 
              onChange={handleChange}
              style={{ display: 'none' }} 
              disabled={isTranslating}
            />
            <div className="upload-icon">📄</div>
            {file ? (
              <div className="file-badge" title={file.name}>
                <span className="file-name">{file.name}</span>
                <span style={{flexShrink: 0}}>({(file.size / 1024 / 1024).toFixed(2)} MB)</span>
              </div>
            ) : (
              <div>
                <h3>Arrastra tu PDF aquí o haz clic para subir</h3>
                <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem', marginTop: '0.5rem' }}>Solo archivos soportados: .pdf</p>
              </div>
            )}
          </div>

          {/* Controles de Idioma */}
          <div className="controls-grid">
            <div className="control-group">
              <label className="control-label">Idioma Origen</label>
              <div className="select-wrapper">
                <select 
                  value={sourceLang} 
                  onChange={(e) => setSourceLang(e.target.value)}
                  disabled={isTranslating}
                >
                  {LANGUAGES.map(lang => (
                    <option key={`source-${lang.code}`} value={lang.code}>
                      {lang.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="control-group">
              <label className="control-label">Idioma Destino</label>
              <div className="select-wrapper">
                <select 
                  value={targetLang} 
                  onChange={(e) => setTargetLang(e.target.value)}
                  disabled={isTranslating}
                >
                  {LANGUAGES.filter(l => l.code !== 'auto').map(lang => (
                    <option key={`target-${lang.code}`} value={lang.code}>
                      {lang.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* Área de Acción (Botones y Progreso) */}
          <div className="action-row">
            {!isTranslating ? (
              <button className="btn" onClick={handleTranslate} disabled={!file}>
                🪄 Traducir Documento
              </button>
            ) : (
              <div className="progress-container">
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.5rem', fontWeight: 600 }}>
                  <span>{eta === null ? 'Analizando estructura del PDF...' : 'Traduciendo reescribiendo...'}</span>
                  <span style={{ color: 'var(--primary)' }}>{progress}%</span>
                </div>
                
                <div className="progress-bar-bg">
                  <div className="progress-bar-fill" style={{ width: `${progress}%` }}></div>
                </div>
                
                <div style={{ marginTop: '0.75rem', fontSize: '0.9rem', color: 'var(--text-muted)', display: 'flex', justifyContent: 'space-between' }}>
                  <span>{eta !== null ? formatEta(eta) : 'Contando páginas y párrafos...'}</span>
                  <span>Evitando bloqueos de IP 🛡️</span>
                </div>
              </div>
            )}
          </div>

        </div>
      </main>

      {/* Notificaciones (Toasts) */}
      <div className="toast-container">
        {toasts.map(toast => (
          <div key={toast.id} className={`toast ${toast.type}`}>
            {toast.type === 'error' ? '❌' : toast.type === 'success' ? '✅' : 'ℹ️'}
            <span>{toast.message}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export default App;
