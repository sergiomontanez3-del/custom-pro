import { useCallback, useEffect, useRef, useState } from 'react'
import { useApp } from './ctx'
import { Icon } from './ui'

const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y)
const polyArea = (p) => Math.abs(p.reduce((s, a, i) => { const b = p[(i + 1) % p.length]; return s + a.x * b.y - b.x * a.y }, 0)) / 2
const pathLen = (p) => p.slice(1).reduce((s, a, i) => s + dist(a, p[i]), 0)
const COLORS = { ext: ['#c2410c', 'rgba(194,65,12,.18)'], int: ['#0f766e', 'rgba(15,118,110,.18)'], poly: ['#6d28d9', 'rgba(109,40,217,.15)'] }
// Marcadores de conteo (un clic = una pieza): ventanas, puertas exteriores, puertas interiores
const COUNT = { cwin: ['#1d4e89', 'V', 'nWin'], cde: ['#a85d00', 'E', 'nDE'], cdi: ['#0f766e', 'I', 'nDI'] }
const isCount = (m) => m in COUNT

function drawShape(x, pts, { close, stroke, fill, lw, fs, ppf }) {
  if (!pts.length) return
  x.lineWidth = lw; x.strokeStyle = stroke; x.lineJoin = 'round'
  x.beginPath()
  pts.forEach((q, i) => (i ? x.lineTo(q.x, q.y) : x.moveTo(q.x, q.y)))
  if (close && pts.length > 2) { x.closePath(); x.fillStyle = fill; x.fill() }
  x.stroke()
  x.fillStyle = stroke
  pts.forEach((q) => { x.beginPath(); x.arc(q.x, q.y, lw * 1.8, 0, 7); x.fill() })
  if (ppf) {
    x.font = `600 ${fs}px Inter, sans-serif`; x.textAlign = 'center'; x.lineWidth = fs / 4
    const segs = close && pts.length > 2 ? [...pts, pts[0]] : pts
    segs.slice(1).forEach((b, i) => {
      const a = segs[i], txt = (dist(a, b) / ppf).toFixed(1) + "'"
      const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2 - fs * 0.5
      x.strokeStyle = '#fff'; x.strokeText(txt, mx, my); x.fillStyle = '#14171a'; x.fillText(txt, mx, my)
    })
  }
}

export default function Plans() {
  const { t, applyMeasure, admin } = useApp()
  const cv = useRef(), box = useRef()
  const [src, setSrc] = useState(null) // archivo original (imagen o PDF)
  const [img, setImg] = useState(null)
  const [pdfUrl, setPdfUrl] = useState(null)
  const [mode, setMode] = useState('calib') // calib | ext | int | poly
  const [pts, setPts] = useState([])
  const [shapes, setShapes] = useState([])
  const [cal, setCal] = useState([])
  const [real, setReal] = useState('')
  const [ppf, setPpf] = useState(0) // píxeles por pie
  const [zoom, setZoom] = useState(1)
  const [warn, setWarn] = useState('')

  const count = (k) => shapes.filter((s) => s.type === k).length
  const nWin = count('cwin'), nDE = count('cde'), nDI = count('cdi')
  const per = ppf || 1
  const ext = shapes.filter((s) => s.type === 'ext').reduce((s, a) => s + pathLen(a.pts), 0) / per
  const int = shapes.filter((s) => s.type === 'int').reduce((s, a) => s + pathLen(a.pts), 0) / per
  const areas = shapes.filter((s) => s.type === 'poly').reduce((s, a) => s + polyArea(a.pts), 0) / per ** 2
  const live = mode === 'ext' || mode === 'int' ? pathLen(pts) / per : mode === 'poly' && pts.length > 2 ? polyArea(pts) / per ** 2 : 0

  useEffect(() => {
    const c = cv.current
    if (!img || !c) return
    c.width = img.width; c.height = img.height
    const x = c.getContext('2d')
    x.drawImage(img, 0, 0)
    const lw = Math.max(2, img.width / 450), fs = Math.max(14, img.width / 70)
    shapes.filter((s) => isCount(s.type)).forEach((s) => {
      const [col, ch] = COUNT[s.type], r = lw * 4.5, q = s.pts[0]
      x.beginPath(); x.arc(q.x, q.y, r, 0, 7); x.fillStyle = col; x.fill()
      x.lineWidth = lw / 1.5; x.strokeStyle = '#fff'; x.stroke()
      x.fillStyle = '#fff'; x.font = `700 ${r * 1.2}px Inter, sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(ch, q.x, q.y + r * 0.05); x.textBaseline = 'alphabetic'
    })
    shapes.filter((s) => !isCount(s.type)).forEach((s) => drawShape(x, s.pts, { close: s.type === 'poly', stroke: COLORS[s.type][0], fill: COLORS[s.type][1], lw, fs, ppf }))
    drawShape(x, pts, { close: mode === 'poly', stroke: '#e6a800', fill: 'rgba(255,194,14,.25)', lw, fs, ppf })
    drawShape(x, cal, { close: false, stroke: '#2563eb', fill: '', lw, fs, ppf: 0 })
  }, [img, pts, shapes, cal, mode, ppf])

  const undo = useCallback(() => {
    if (cal.length && mode === 'calib') setCal(cal.slice(0, -1))
    else if (pts.length) setPts(pts.slice(0, -1))
    else setShapes((s) => s.slice(0, -1))
  }, [cal, mode, pts])

  const finish = useCallback(() => {
    if (!ppf) { setWarn(t('needCalib')); return }
    if ((mode !== 'poly' && pts.length < 2) || (mode === 'poly' && pts.length < 3) || mode === 'calib') return
    setShapes((s) => [...s, { type: mode, pts }]); setPts([])
  }, [mode, pts, ppf, t])

  useEffect(() => {
    const key = (e) => {
      if (/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return
      if (e.key === 'Enter') finish()
      else if (e.key === 'Escape') { setPts([]); setCal([]) }
      else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); undo() }
    }
    addEventListener('keydown', key)
    return () => removeEventListener('keydown', key)
  }, [finish, undo])

  useEffect(() => () => { img && URL.revokeObjectURL(img.src) }, [img])
  useEffect(() => () => { pdfUrl && URL.revokeObjectURL(pdfUrl) }, [pdfUrl])

  const file = (f) => {
    if (!f) return
    if (f.size > 20e6) { setWarn(t('fileBig')); return }
    setPts([]); setShapes([]); setCal([]); setPpf(0); setMode('calib'); setWarn('')
    if (f.type === 'application/pdf') { setSrc(f); setImg(null); setPdfUrl(URL.createObjectURL(f)); return }
    const u = new Image()
    u.onload = () => {
      setSrc(f); setPdfUrl(null); setImg(u)
      setZoom(Math.min(1, ((box.current?.clientWidth || u.width) - 4) / u.width))
    }
    u.onerror = () => setWarn(t('badImage'))
    u.src = URL.createObjectURL(f)
  }

  const click = (e) => {
    const r = cv.current.getBoundingClientRect(), k = cv.current.width / r.width
    const pt = { x: (e.clientX - r.left) * k, y: (e.clientY - r.top) * k }
    setWarn('')
    if (mode === 'calib') setCal(cal.length >= 2 ? [pt] : [...cal, pt])
    else if (isCount(mode)) setShapes((a) => [...a, { type: mode, pts: [pt] }])
    else setPts([...pts, pt])
  }

  const applyCalib = (e) => {
    e.preventDefault()
    const ft = parseFloat(real)
    if (!(ft > 0) || cal.length < 2) return
    setPpf(dist(cal[0], cal[1]) / ft); setCal([]); setReal(''); setMode('ext')
  }
  const fit = () => img && setZoom(Math.min(1, (box.current.clientWidth - 4) / img.width))

  const Mode = ({ m, label }) => (
    <button className={'rounded-lg border px-3 py-1.5 text-sm font-medium transition ' + (mode === m ? 'border-ochre bg-ochre font-bold text-ink' : 'border-ink/15 bg-white hover:bg-ink/5')}
      onClick={() => { setMode(m); setPts([]); setCal([]) }}>{label}</button>
  )

  return (
    <div className="space-y-4">
      <div>
        <h1 className="font-display text-3xl font-semibold text-deep">{t('tab_plans')}</h1>
        <p className="text-sm text-ink/60">{t('plansHelp')}</p>
      </div>

      <div className="card flex flex-wrap items-center gap-2 !p-3">
        <label className="btn cursor-pointer"><Icon n="upload" size={17} />{src ? t('changePlan') : t('load')}
          <input hidden type="file" accept="image/png,image/jpeg,image/webp,application/pdf" onChange={(e) => { file(e.target.files[0]); e.target.value = '' }} />
        </label>
        <label className="btn-ghost cursor-pointer"><Icon n="plus" size={17} />{t('camera')}
          <input hidden type="file" accept="image/*" capture="environment" onChange={(e) => { file(e.target.files[0]); e.target.value = '' }} />
        </label>
        {img && (
          <>
            <Mode m="calib" label={'1 · ' + t('calib')} />
            <Mode m="ext" label={'2 · ' + t('wallsExt')} />
            <Mode m="int" label={'3 · ' + t('wallsInt')} />
            <Mode m="poly" label={'4 · ' + t('poly')} />
            <Mode m="cwin" label={'5 · ' + t('cntWin')} />
            <Mode m="cde" label={'6 · ' + t('cntDE')} />
            <Mode m="cdi" label={'7 · ' + t('cntDI')} />
            <span className="mx-1 hidden h-6 w-px bg-ink/15 sm:block" />
            <button className="btn-ghost" onClick={finish}><Icon n="check" size={17} />{t('finish')}</button>
            <button className="btn-ghost" onClick={undo}><Icon n="undo" size={17} />{t('undo')}</button>
            <button className="btn-ghost" onClick={() => { setPts([]); setShapes([]); setCal([]) }}>{t('clear')}</button>
            <div className="ml-auto flex items-center gap-2 text-xs text-ink/60">
              <button className="underline" onClick={fit}>{t('fit')}</button>
              <input type="range" min=".2" max="3" step=".05" value={zoom} onChange={(e) => setZoom(+e.target.value)} aria-label="Zoom" className="w-28 accent-[#2a3036]" />
            </div>
          </>
        )}
      </div>

      {img && (
        <>
          {mode === 'calib' && cal.length >= 2 && (
            <form onSubmit={applyCalib} className="flex flex-wrap items-end gap-2 rounded-xl border border-blue-300 bg-blue-50 p-3">
              <label className="text-sm font-medium">{t('realFt')}
                <input className="inp mt-1 w-40" type="number" min="0" step="any" autoFocus required value={real} onChange={(e) => setReal(e.target.value)} />
              </label>
              <button className="btn">{t('applyScale')}</button>
            </form>
          )}

          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 rounded-xl bg-deep px-4 py-3 text-white">
            <Stat label={t('wallsExt')} v={`${ext.toFixed(1)} ft`} />
            <Stat label={t('wallsInt')} v={`${int.toFixed(1)} ft`} />
            <Stat label={t('areaM')} v={`${areas.toFixed(1)} sq ft`} />
            {(nWin + nDE + nDI) > 0 && <Stat label={`${t('cntWin')} / ${t('cntDE')} / ${t('cntDI')}`} v={`${nWin} / ${nDE} / ${nDI}`} />}
            {live > 0 && <Stat label={t('current')} v={mode === 'poly' ? `${live.toFixed(1)} sq ft` : `${live.toFixed(1)} ft`} dim />}
            <span className={'text-sm ' + (ppf ? 'text-white/60' : 'font-semibold text-ochre')}>{ppf ? `${t('scale')}: ${ppf.toFixed(1)} px/ft` : '⚠ ' + t('needCalib')}</span>
            <div className="ml-auto">
              <button className="btn-ochre" disabled={!shapes.length} onClick={() => applyMeasure({ ...(ext > 0 && { Lext: Math.round(ext) }), ...(int > 0 && { Lint: Math.round(int) }), ...(areas > 0 && { A: Math.round(areas) }), ...(nWin > 0 && { nWin }), ...(nDE > 0 && { nDE }), ...(nDI > 0 && { nDI }) })}>{t('sendAll')}<Icon n="arrow" size={17} /></button>
            </div>
          </div>
        </>
      )}
      {img && shapes.length > 0 && (
        <details className="card !p-3" open>
          <summary className="cursor-pointer text-sm font-semibold text-deep">{t('measList')} ({shapes.length})</summary>
          <ul className="mt-2 text-sm">
            {shapes.map((sh, i) => {
              const v = isCount(sh.type) ? '1' : sh.type === 'poly' ? `${(polyArea(sh.pts) / per ** 2).toFixed(1)} sq ft` : `${(pathLen(sh.pts) / per).toFixed(1)} ft`
              const label = isCount(sh.type) ? t(sh.type === 'cwin' ? 'cntWin' : sh.type === 'cde' ? 'cntDE' : 'cntDI') : t(sh.type === 'ext' ? 'wallsExt' : sh.type === 'int' ? 'wallsInt' : 'poly')
              return (
                <li key={i} className="flex items-center gap-2 border-b border-ink/10 py-1 last:border-0">
                  <span className="w-32 shrink-0 text-ink/75">{label}</span>
                  {sh.type === 'poly' ? <input className="inp !py-1 text-sm" maxLength={40} placeholder={t('roomName')} aria-label={t('roomName')} value={sh.name || ''} onChange={(e) => setShapes((a) => a.map((z, j) => (j === i ? { ...z, name: e.target.value } : z)))} /> : <span className="flex-1" />}
                  <span className="w-24 text-right font-semibold tabular-nums">{v}</span>
                  <button className="px-1.5 text-red-800" aria-label={t('delShape')} onClick={() => setShapes((a) => a.filter((_, j) => j !== i))}><Icon n="trash" size={14} /></button>
                </li>
              )
            })}
          </ul>
        </details>
      )}
      {warn && <p role="alert" className="text-sm font-medium text-red-700">{warn}</p>}

      <div ref={box} className="h-[62vh] overflow-auto rounded-xl border border-ink/15 bg-white">
        {img ? (
          <canvas ref={cv} onClick={click} style={{ width: img.width * zoom, maxWidth: 'none', cursor: 'crosshair', touchAction: 'pan-x pan-y pinch-zoom' }} />
        ) : pdfUrl ? (
          <div className="flex h-full flex-col">
            <p className="bg-ochre/10 px-4 py-2 text-xs text-ink/70">{t('pdfNote')}</p>
            <iframe title="PDF" src={pdfUrl} className="min-h-0 flex-1 border-0" />
          </div>
        ) : (
          <div className="grid h-full place-items-center p-6 text-center">
            <div>
              <div className="mx-auto mb-3 grid h-14 w-14 place-items-center rounded-full bg-pine/10 text-pine"><Icon n="ruler" size={28} /></div>
              <p className="font-semibold text-deep">{t('load')}</p>
              <ol className="mx-auto mt-2 max-w-sm list-decimal space-y-1 pl-5 text-left text-sm text-ink/65">
                <li>{t('step1')}</li><li>{t('step2')}</li><li>{t('step3')}</li>
              </ol>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

const Stat = ({ label, v, dim }) => (
  <div className={dim ? 'opacity-70' : ''}>
    <p className="text-[11px] uppercase tracking-wider text-white/55">{label}</p>
    <p className="font-display text-xl font-semibold tabular-nums">{v}</p>
  </div>
)
