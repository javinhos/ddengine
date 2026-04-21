import { useState, useRef, useEffect, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import axios from 'axios'
import Navbar from '../components/Navbar'

const VERDICT_STYLE = {
  'ALTO RIESGO':  'text-red-400 bg-red-500/10 border-red-500/20',
  'RIESGO MEDIO': 'text-amber-400 bg-amber-500/10 border-amber-500/20',
  'BAJO RIESGO':  'text-green-400 bg-green-500/10 border-green-500/20',
}

function HistoryCard({ a, onClick }) {
  const v = a.verdict || ''
  const vs = VERDICT_STYLE[v] || 'text-dim bg-surface border-border'
  const date = new Date(a.created_at).toLocaleDateString('es-ES', { day: '2-digit', month: 'short', year: 'numeric' })

  return (
    <button
      onClick={onClick}
      className="w-full text-left p-4 rounded-xl border border-border bg-card hover:border-border2 hover:bg-card/80 transition-all group"
    >
      <div className="flex items-start justify-between gap-3 mb-3">
        <div className="flex items-center gap-2 min-w-0">
          <svg className="w-4 h-4 text-muted flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5}
              d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
          </svg>
          <span className="text-sm font-medium text-text truncate">{a.company || a.filename}</span>
        </div>
        <span className={`text-[10px] font-mono px-2 py-0.5 rounded border flex-shrink-0 ${vs}`}>{v}</span>
      </div>
      <div className="flex items-center justify-between">
        <span className="text-xs font-mono text-muted">{date}</span>
        <svg className="w-4 h-4 text-muted group-hover:text-text transition-colors"
          fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
        </svg>
      </div>
    </button>
  )
}

function ProgressView({ steps, progress, filename }) {
  return (
    <div className="fade-in py-8">
      <div className="flex items-center gap-3 mb-6">
        <div className="w-5 h-5 rounded-full border-2 border-gold border-t-transparent spinner" />
        <span className="text-sm font-medium text-text">Analizando <span className="text-gold">{filename}</span></span>
      </div>
      <div className="w-full bg-surface rounded-full h-0.5 mb-6 overflow-hidden border border-border">
        <div className="h-full bg-gold rounded-full transition-all duration-500"
             style={{ width: `${progress}%` }} />
      </div>
      <div className="space-y-3">
        {steps.map((s, i) => (
          <div key={i} className="flex items-center gap-3 text-sm">
            {s.state === 'done' && (
              <svg className="w-4 h-4 text-green-500 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
              </svg>
            )}
            {s.state === 'active' && (
              <span className="w-4 h-4 flex items-center justify-center flex-shrink-0">
                <span className="w-2 h-2 rounded-full bg-gold pulsedot" />
              </span>
            )}
            {s.state === 'pending' && (
              <span className="w-4 h-4 flex items-center justify-center flex-shrink-0">
                <span className="w-1.5 h-1.5 rounded-full bg-muted" />
              </span>
            )}
            <span className={s.state === 'done' ? 'text-dim' : s.state === 'active' ? 'text-text' : 'text-muted'}>
              {s.msg}
            </span>
          </div>
        ))}
      </div>
    </div>
  )
}

export default function Dashboard() {
  const { user }    = useAuth()
  const navigate    = useNavigate()
  const fileRef     = useRef()
  const [file,      setFile]     = useState(null)
  const [dragging,  setDragging] = useState(false)
  const [analyzing, setAnalyzing]= useState(false)
  const [steps,     setSteps]    = useState([])
  const [progress,  setProgress] = useState(0)
  const [history,   setHistory]  = useState([])
  const [loadingH,  setLoadingH] = useState(true)
  const [error,     setError]    = useState('')

  useEffect(() => {
    axios.get('/api/analyses')
      .then(r => setHistory(r.data))
      .catch(() => {})
      .finally(() => setLoadingH(false))
  }, [])

  const onFile = useCallback(f => {
    if (!f?.name.endsWith('.pdf')) { setError('Solo se aceptan archivos PDF.'); return }
    setFile(f); setError('')
  }, [])

  const analyze = async () => {
    if (!file) return
    setAnalyzing(true); setSteps([]); setProgress(0); setError('')

    const fd = new FormData()
    fd.append('file', file)

    try {
      const token = localStorage.getItem('token')
      const res = await fetch('/api/analyze', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: fd,
      })
      const reader = res.body.getReader()
      const dec    = new TextDecoder()
      let buf = ''

      while (true) {
        const { done, value } = await reader.read()
        if (done) break
        buf += dec.decode(value, { stream: true })
        const lines = buf.split('\n')
        buf = lines.pop()

        for (const line of lines) {
          if (!line.startsWith('data: ')) continue
          const payload = JSON.parse(line.slice(6))

          if (payload.type === 'progress') {
            setSteps(prev => [...prev.map(s => ({ ...s, state: 'done' })), { msg: payload.msg, state: 'active' }])
            setProgress(Math.round((payload.step / 9) * 100))
          }
          if (payload.type === 'result') {
            setSteps(prev => prev.map(s => ({ ...s, state: 'done' })))
            setProgress(100)
            await new Promise(r => setTimeout(r, 400))
            navigate(`/analysis/${payload.analysis_id}`)
          }
          if (payload.type === 'error') {
            setError(payload.msg)
            setAnalyzing(false)
          }
        }
      }
    } catch(e) {
      setError('Error de conexión: ' + e.message)
      setAnalyzing(false)
    }
  }

  return (
    <div className="min-h-screen bg-bg">
      <Navbar />

      <div className="max-w-6xl mx-auto px-6 py-10">
        <div className="grid grid-cols-1 lg:grid-cols-5 gap-8">

          {/* LEFT — Upload */}
          <div className="lg:col-span-3">
            <div className="mb-6">
              <h1 className="text-xl font-semibold text-text mb-1">
                Bienvenido, <span className="text-gold">{user?.name}</span>
              </h1>
              <p className="text-sm text-dim">Sube un estado financiero para detectar red flags automáticamente.</p>
            </div>

            {analyzing ? (
              <div className="rounded-2xl border border-border bg-card p-6">
                <ProgressView steps={steps} progress={progress} filename={file?.name} />
              </div>
            ) : (
              <div className="rounded-2xl border border-border bg-card p-6">

                {/* Drop zone */}
                <div
                  onDragOver={e => { e.preventDefault(); setDragging(true) }}
                  onDragLeave={() => setDragging(false)}
                  onDrop={e => { e.preventDefault(); setDragging(false); onFile(e.dataTransfer.files[0]) }}
                  onClick={() => fileRef.current.click()}
                  className={`rounded-xl border-2 border-dashed p-10 text-center cursor-pointer transition-all mb-4
                    ${dragging ? 'border-gold bg-gold/5' : 'border-border hover:border-border2 hover:bg-surface/50'}`}
                >
                  <input ref={fileRef} type="file" accept=".pdf" className="hidden"
                    onChange={e => onFile(e.target.files[0])} />

                  <div className="w-12 h-12 rounded-xl bg-surface border border-border flex items-center justify-center mx-auto mb-4">
                    <svg className="w-6 h-6 text-muted" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5}
                        d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
                    </svg>
                  </div>

                  {file ? (
                    <div>
                      <p className="text-sm font-medium text-text mb-1">{file.name}</p>
                      <p className="text-xs text-dim">{(file.size / 1024).toFixed(0)} KB · Listo</p>
                    </div>
                  ) : (
                    <div>
                      <p className="text-sm text-dim mb-1">Arrastra tu PDF o haz clic para seleccionar</p>
                      <p className="text-xs text-muted">P&L · Balance · Estados financieros · CIMs</p>
                    </div>
                  )}
                </div>

                {error && (
                  <div className="mb-4 flex items-center gap-2 text-sm text-red-400 bg-red-500/10 border border-red-500/20 rounded-xl px-4 py-3">
                    <svg className="w-4 h-4 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                    {error}
                  </div>
                )}

                <button
                  onClick={analyze}
                  disabled={!file}
                  className="w-full py-3 bg-gold hover:bg-gold/90 disabled:opacity-30 disabled:cursor-not-allowed text-bg text-sm font-semibold rounded-xl transition-all"
                >
                  Analizar documento
                </button>
              </div>
            )}

            {/* Stats */}
            <div className="grid grid-cols-3 gap-3 mt-4">
              {[
                { label: 'Análisis realizados', value: history.length },
                { label: 'Alto riesgo',  value: history.filter(a => a.verdict?.includes('ALTO')).length },
                { label: 'Bajo riesgo',  value: history.filter(a => a.verdict?.includes('BAJO')).length },
              ].map((s, i) => (
                <div key={i} className="rounded-xl border border-border bg-card p-4 text-center">
                  <p className="text-2xl font-semibold text-gold">{s.value}</p>
                  <p className="text-[11px] font-mono text-muted mt-1">{s.label}</p>
                </div>
              ))}
            </div>
          </div>

          {/* RIGHT — History */}
          <div className="lg:col-span-2">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-sm font-semibold text-text">Historial</h2>
              <span className="text-xs font-mono text-muted">{history.length} análisis</span>
            </div>

            {loadingH ? (
              <div className="space-y-3">
                {[1,2,3].map(i => (
                  <div key={i} className="h-20 rounded-xl skeleton" />
                ))}
              </div>
            ) : history.length === 0 ? (
              <div className="rounded-xl border border-border bg-card p-8 text-center">
                <p className="text-sm text-dim">Aún no hay análisis.</p>
                <p className="text-xs text-muted mt-1">Sube tu primer PDF para empezar.</p>
              </div>
            ) : (
              <div className="space-y-2 max-h-[600px] overflow-y-auto pr-1">
                {history.map(a => (
                  <HistoryCard key={a.id} a={a} onClick={() => navigate(`/analysis/${a.id}`)} />
                ))}
              </div>
            )}
          </div>

        </div>
      </div>
    </div>
  )
}
