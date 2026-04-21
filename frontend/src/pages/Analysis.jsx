import { useState, useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import axios from 'axios'
import Navbar from '../components/Navbar'
import FlagCard from '../components/FlagCard'

const VERDICT_STYLE = {
  'ALTO RIESGO':  'text-red-400 bg-red-500/10 border-red-500/20',
  'RIESGO MEDIO': 'text-amber-400 bg-amber-500/10 border-amber-500/20',
  'BAJO RIESGO':  'text-green-400 bg-green-500/10 border-green-500/20',
}

function Metric({ label, value, sub }) {
  return (
    <div className="bg-card rounded-xl border border-border p-4">
      <p className="text-[11px] font-mono text-muted uppercase tracking-wider mb-2">{label}</p>
      <p className="text-lg font-semibold text-gold">{value || '—'}</p>
      {sub && <p className="text-[11px] text-muted mt-1">{sub}</p>}
    </div>
  )
}

export default function Analysis() {
  const { id }       = useParams()
  const navigate     = useNavigate()
  const [data,     setData]     = useState(null)
  const [loading,  setLoading]  = useState(true)
  const [exporting,setExporting]= useState(false)
  const [error,    setError]    = useState('')

  useEffect(() => {
    axios.get(`/api/analyses/${id}`)
      .then(r => setData(r.data))
      .catch(() => setError('Análisis no encontrado'))
      .finally(() => setLoading(false))
  }, [id])

  const exportPDF = async () => {
    setExporting(true)
    try {
      const token = localStorage.getItem('token')
      const res   = await fetch(`/api/analyses/${id}/export`, {
        headers: { Authorization: `Bearer ${token}` }
      })
      const blob  = await res.blob()
      const url   = URL.createObjectURL(blob)
      const a     = document.createElement('a')
      a.href      = url
      a.download  = `DD_Report_${data?.result?.company || id}.pdf`
      a.click()
      URL.revokeObjectURL(url)
    } catch(e) {
      alert('Error exportando PDF')
    } finally {
      setExporting(false)
    }
  }

  if (loading) return (
    <div className="min-h-screen bg-bg">
      <Navbar />
      <div className="max-w-3xl mx-auto px-6 py-12 space-y-4">
        {[1,2,3].map(i => <div key={i} className="h-24 rounded-xl skeleton" />)}
      </div>
    </div>
  )

  if (error) return (
    <div className="min-h-screen bg-bg">
      <Navbar />
      <div className="max-w-3xl mx-auto px-6 py-12 text-center">
        <p className="text-dim">{error}</p>
        <button onClick={() => navigate('/')} className="mt-4 text-gold text-sm hover:text-gold/80">← Volver</button>
      </div>
    </div>
  )

  const result  = data?.result || {}
  const flags   = result.flags || []
  const high    = flags.filter(f => f.severity === 'ALTA').length
  const medium  = flags.filter(f => f.severity === 'MEDIA').length
  const low     = flags.filter(f => f.severity === 'BAJA').length
  const verdict = result.verdict || ''
  const vs      = VERDICT_STYLE[verdict] || 'text-dim bg-surface border-border'
  const date    = data?.created_at
    ? new Date(data.created_at).toLocaleDateString('es-ES', { day: '2-digit', month: 'long', year: 'numeric' })
    : ''

  return (
    <div className="min-h-screen bg-bg">
      <Navbar />

      <div className="max-w-3xl mx-auto px-6 py-10">

        {/* Back */}
        <button onClick={() => navigate('/')}
          className="flex items-center gap-2 text-sm text-muted hover:text-text transition-colors mb-8">
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
          </svg>
          Volver al dashboard
        </button>

        {/* Header */}
        <div className="flex items-start justify-between gap-4 mb-6">
          <div>
            <p className="text-xs font-mono text-muted mb-2 uppercase tracking-wider">{date} · {data?.filename}</p>
            <h1 className="text-2xl font-semibold text-text mb-2">{result.company}</h1>
            <p className="text-sm text-dim leading-relaxed max-w-xl">{result.summary}</p>
          </div>
          <div className="flex flex-col items-end gap-3 flex-shrink-0">
            <span className={`text-xs font-mono px-3 py-1.5 rounded-lg border font-medium ${vs}`}>
              {verdict}
            </span>
            <button
              onClick={exportPDF}
              disabled={exporting}
              className="flex items-center gap-2 text-xs font-mono px-3 py-1.5 rounded-lg border border-border2 text-dim hover:text-text hover:border-gold/30 transition-all disabled:opacity-50"
            >
              {exporting
                ? <><div className="w-3 h-3 border border-muted border-t-text rounded-full spinner" /> Exportando...</>
                : <>
                    <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                    </svg>
                    Exportar PDF
                  </>
              }
            </button>
          </div>
        </div>

        {/* Metrics */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-8">
          <Metric label="Crecimiento" value={result.metrics?.revenue_growth} sub="vs año anterior" />
          <Metric label="EBITDA margin" value={result.metrics?.ebitda_margin} sub="último ejercicio" />
          <Metric label="DFN / EBITDA" value={result.metrics?.net_debt_ebitda} sub="apalancamiento" />
          <Metric label="Calidad ingresos" value={result.metrics?.revenue_quality} />
        </div>

        {/* Flags header */}
        <div className="flex items-center gap-3 mb-4">
          <span className="text-xs font-mono text-muted uppercase tracking-wider">
            {flags.length} red flags
          </span>
          <div className="flex gap-2">
            {high   > 0 && <span className="text-[11px] font-mono bg-red-500/10 text-red-400 border border-red-500/20 px-2 py-0.5 rounded">{high} alta</span>}
            {medium > 0 && <span className="text-[11px] font-mono bg-amber-500/10 text-amber-400 border border-amber-500/20 px-2 py-0.5 rounded">{medium} media</span>}
            {low    > 0 && <span className="text-[11px] font-mono bg-green-500/10 text-green-400 border border-green-500/20 px-2 py-0.5 rounded">{low} baja</span>}
          </div>
          <div className="flex-1 h-px bg-border" />
        </div>

        {/* Flags */}
        <div className="space-y-2">
          {flags.map((f, i) => (
            <FlagCard key={i} flag={f} index={i} defaultOpen={i === 0} />
          ))}
        </div>

      </div>
    </div>
  )
}
