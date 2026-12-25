import { useMemo, useState } from 'react'
import { useApp } from './ctx'
import { CONV, NOMINAL, SCALES, boardFeet, concrete, convert, fmtFtIn, parseDim, roof, stairMaterials, stairs } from './calcs'
import { Card, Field, Icon } from './ui'

const TABS = [
  ['stairs', 'Escaleras', 'Stairs'], ['tape', 'Pies y pulgadas', 'Feet & inches'], ['concrete', 'Concreto y relleno', 'Concrete & fill'],
  ['roof', 'Techo y madera', 'Roof & lumber'], ['scale', 'Escala de planos', 'Plan scale'], ['convert', 'Conversiones', 'Conversions'],
]

export default function Calculators() {
  const { lang } = useApp()
  const [tab, setTab] = useState('stairs')
  const L = (es, en) => (lang === 'es' ? es : en)
  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-3xl font-semibold text-deep">{L('Calculadoras', 'Calculators')}</h1>
        <p className="text-sm text-ink/60">{L('Escaleras, medidas en pies y pulgadas, concreto, techo y más. Escribe medidas como 9\'-0", 108 o 2.75 m.', 'Stairs, feet-and-inches math, concrete, roofing and more. Type measures like 9\'-0", 108 or 2.75 m.')}</p>
      </div>
      <div className="flex flex-wrap gap-1.5" role="tablist">
        {TABS.map(([k, es, en]) => (
          <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)}
            className={'rounded-full border px-4 py-1.5 text-sm font-semibold transition ' + (tab === k ? 'border-deep bg-deep text-white' : 'border-ink/15 bg-white hover:bg-ink/5')}>{L(es, en)}</button>
        ))}
      </div>
      {tab === 'stairs' && <Stairs L={L} />}
      {tab === 'tape' && <Tape L={L} />}
      {tab === 'concrete' && <Concrete L={L} />}
      {tab === 'roof' && <Roof L={L} />}
      {tab === 'scale' && <Scale L={L} />}
      {tab === 'convert' && <Convert L={L} />}
    </div>
  )
}

// Campo de medida: acepta pies-pulgadas-fracciones, pulgadas, mm, cm o m. Muestra cómo lo entendió.
const Dim = ({ label, value, onChange, hint, placeholder }) => {
  const v = parseDim(value)
  return (
    <Field label={label} hint={hint}>
      <input className="inp tabular-nums" value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} inputMode="text" />
      {value && <span className={'mt-1 block text-xs ' + (Number.isFinite(v) ? 'text-pine' : 'text-red-700')}>{Number.isFinite(v) ? '= ' + fmtFtIn(v) : '?'}</span>}
    </Field>
  )
}
const Tile = ({ label, value, sub }) => (
  <div className="rounded-xl bg-pine/8 px-4 py-3">
    <p className="text-[11px] uppercase tracking-wider text-ink/70">{label}</p>
    <p className="font-display text-xl font-semibold tabular-nums text-deep">{value}</p>
    {sub && <p className="text-xs text-ink/70">{sub}</p>}
  </div>
)

// ---------------------------------------------------------------- Escaleras
function Stairs({ L }) {
  const { lang, admin, addTagged, setTab } = useApp()
  const [f, setF] = useState({ rise: `9'-0"`, riser: `7 1/4"`, run: '', avail: '', width: `3'-0"`, floor: `12 1/2"`, code: 'private' })
  const set = (k) => (v) => setF((x) => ({ ...x, [k]: v }))
  const S = useMemo(() => {
    const rise = parseDim(f.rise)
    return stairs({
      totalRise: rise, targetRiser: parseDim(f.riser) || 7.25, treadRun: parseDim(f.run) || 0, runAvailable: parseDim(f.avail) || 0,
      width: parseDim(f.width) || 36, code: f.code, floorThickness: parseDim(f.floor) || 12.5,
    })
  }, [f])
  const names = { rise: L('Altura de contrahuella', 'Riser height'), run: L('Huella (run)', 'Run'), tread: L('Profundidad del peldaño', 'Tread depth'), width: L('Ancho de la escalera', 'Stair width'), flight: L('Altura del tramo', 'Flight height'), throat: L('Garganta de la zanca', 'Stringer throat') }

  return (
    <div className="grid gap-5 lg:grid-cols-[340px_1fr]">
      <Card title={L('Datos', 'Inputs')}>
        <div className="space-y-3">
          <Dim label={L('Altura total (piso terminado a piso terminado)', 'Total rise (finished floor to finished floor)')} value={f.rise} onChange={set('rise')} />
          <Dim label={L('Contrahuella deseada', 'Target riser')} value={f.riser} onChange={set('riser')} hint={L('Se ajusta para que todas sean iguales', 'Adjusted so all risers are equal')} />
          <Dim label={L('Huella (run) — opcional', 'Run — optional')} value={f.run} onChange={set('run')} placeholder={L('automática', 'automatic')} hint={L('Vacío = regla de confort 2R + T ≈ 25"', 'Blank = comfort rule 2R + T ≈ 25"')} />
          <Dim label={L('Largo disponible — opcional', 'Available length — optional')} value={f.avail} onChange={set('avail')} hint={L('Si hay poco espacio, calcula la huella que cabe', 'If space is tight, finds the run that fits')} />
          <Dim label={L('Ancho', 'Width')} value={f.width} onChange={set('width')} />
          <Dim label={L('Espesor del piso superior', 'Upper floor thickness')} value={f.floor} onChange={set('floor')} hint={L('Viguetas + subpiso + acabado', 'Joists + subfloor + finish')} />
          <Field label={L('Tipo de escalera', 'Stair type')}>
            <select className="inp" value={f.code} onChange={(e) => set('code')(e.target.value)}>
              <option value="private">{L('Privada (dentro de una vivienda)', 'Private (inside a dwelling)')}</option>
              <option value="common">{L('Uso común / multifamiliar', 'Common / multi-unit')}</option>
            </select>
          </Field>
        </div>
      </Card>

      <div className="space-y-5">
        {!S ? <Card><p className="text-sm text-ink/60">{L('Escribe la altura total para calcular.', 'Enter the total rise to calculate.')}</p></Card> : (
          <>
            <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
              <Tile label={L('Contrahuellas', 'Risers')} value={`${S.n} × ${fmtFtIn(S.riser, 32)}`} sub={`${S.riser.toFixed(3)}" · ${Math.round(S.riser * 25.4)} mm`} />
              <Tile label={L('Peldaños', 'Treads')} value={`${S.treads} × ${fmtFtIn(S.run, 32)}`} sub={`${L('con vuelo', 'with nosing')}: ${fmtFtIn(S.treadDepth, 16)}`} />
              <Tile label={L('Largo total (run)', 'Total run')} value={fmtFtIn(S.totalRun, 8)} sub={`${(S.totalRun * 0.0254).toFixed(2)} m`} />
              <Tile label={L('Ángulo', 'Angle')} value={`${S.angle.toFixed(1)}°`} sub={`2R+T = ${S.comfort.toFixed(1)}"`} />
              <Tile label={L('Largo de zanca', 'Stringer length')} value={fmtFtIn(S.stringerLen, 8)} sub={`${L('compra', 'buy')} 2x12 × ${S.stock / 12}'`} />
              <Tile label={L('Zancas', 'Stringers')} value={S.nStringers} sub={L('a 16" de centro', 'at 16" o.c.')} />
              <Tile label={L('Abertura mínima en piso', 'Min. floor opening')} value={fmtFtIn(S.opening, 8)} sub={L('para 6\'-5" de altura libre', 'for 6\'-5" headroom')} />
              <Tile label={L('Pasamanos', 'Handrail')} value={fmtFtIn(S.handrailLen, 8)} sub={`${S.balusters} ${L('balaustres', 'balusters')}`} />
            </div>

            <Card title={L('Verificación de código', 'Code check')} action={<span className={'pill ' + (S.ok ? '' : '!bg-red-100 !text-red-800')}>{S.ok ? L('Cumple', 'Passes') : L('No cumple', 'Fails')}</span>}>
              <ul className="divide-y divide-ink/8 text-sm">
                {S.checks.map((c) => (
                  <li key={c.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                    <span className="flex items-center gap-2"><span className={'grid h-5 w-5 place-items-center rounded-full text-white ' + (c.ok ? 'bg-pine' : 'bg-red-600')}><Icon n={c.ok ? 'check' : 'x'} size={12} /></span>{names[c.id]}: <b className="tabular-nums">{c.value}</b></span>
                    <span className="text-xs text-ink/70">{c.rule}</span>
                  </li>
                ))}
              </ul>
              <p className="mt-3 text-xs text-ink/70">{L('Referencia: Código Nacional de Construcción de Canadá (NBC 2020), Parte 9. Cada provincia adopta su propio código (OBC, BCBC…): confirma con tu autoridad local. También exigen pasamanos (34"–38"), guardas y espacio libre de cabeza.', 'Reference: National Building Code of Canada (NBC 2020), Part 9. Each province adopts its own code (OBC, BCBC…): confirm with your local authority. Handrails (34"–38"), guards and headroom are also required.')}</p>
            </Card>

            <Card title={L('Corte lateral', 'Side view')}><StairSVG S={S} /></Card>

            <Card title={L('Materiales de la escalera', 'Stair materials')}
              action={admin && <button className="btn" onClick={() => { addTagged('stairs', stairMaterials(S, lang)); setTab('mat') }}><Icon n="plus" size={17} />{L('Agregar a la obra', 'Add to job')}</button>}>
              <ul className="space-y-1 text-sm">
                {stairMaterials(S, lang).map((m, i) => <li key={i} className="flex justify-between gap-3"><span>{m.name}</span><b className="tabular-nums">{m.q} {m.unit}</b></li>)}
              </ul>
              <p className="mt-2 text-xs text-ink/70">{L('Los descansos, postes adicionales, herrajes y acabados no están incluidos. Cantidades con ~1" extra de corte por pieza.', 'Landings, extra posts, hardware and finishes are not included. Quantities include ~1" extra cut per piece.')}</p>
            </Card>
          </>
        )}
      </div>
    </div>
  )
}

function StairSVG({ S }) {
  const pad = 36
  const W = S.totalRun + S.run + pad * 2, H = S.totalRise + pad * 2
  const x0 = pad, yb = S.totalRise + pad
  let d = `M ${x0} ${yb}`
  for (let i = 0; i < S.n; i++) {
    const x = x0 + (i === 0 ? 0 : i * S.run), y = yb - i * S.riser
    d += ` L ${x} ${y - S.riser}`
    if (i < S.n - 1) d += ` L ${x + S.run} ${y - S.riser}`
  }
  d += ` L ${x0 + S.totalRun + S.run} ${yb - S.totalRise} L ${x0 + S.totalRun + S.run} ${yb} Z`
  const fs = Math.max(8, W / 55)
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full max-w-2xl" role="img" aria-label="stairs side view">
      <path d={d} fill="#e8dcc2" stroke="#14171a" strokeWidth={Math.max(1, W / 400)} strokeLinejoin="round" />
      <line x1={x0} y1={yb + 14} x2={x0 + S.totalRun} y2={yb + 14} stroke="#6b4308" strokeWidth={Math.max(.8, W / 500)} />
      <text x={x0 + S.totalRun / 2} y={yb + 14 + fs * 1.3} textAnchor="middle" fontSize={fs} fill="#14171a" fontFamily="Inter, sans-serif">{fmtFtIn(S.totalRun, 8)}</text>
      <line x1={x0 + S.totalRun + S.run + 14} y1={yb} x2={x0 + S.totalRun + S.run + 14} y2={yb - S.totalRise} stroke="#6b4308" strokeWidth={Math.max(.8, W / 500)} />
      <text x={x0 + S.totalRun + S.run + 14 + fs * .4} y={yb - S.totalRise / 2} fontSize={fs} fill="#14171a" fontFamily="Inter, sans-serif">{fmtFtIn(S.totalRise, 8)}</text>
      <line x1={x0} y1={yb} x2={x0 + S.totalRun + S.run} y2={yb - S.totalRise} stroke="#e6a800" strokeWidth={Math.max(.8, W / 500)} strokeDasharray={`${W / 80} ${W / 120}`} />
    </svg>
  )
}

// ---------------------------------------------------------------- Calculadora de pies y pulgadas (cinta)
function Tape({ L }) {
  const [rows, setRows] = useState([{ op: '+', v: `12'-6 1/2"` }, { op: '+', v: `3'-4 3/4"` }, { op: '×', v: '2' }])
  const setRow = (i, p) => setRows((r) => r.map((x, j) => (j === i ? { ...x, ...p } : x)))
  let acc = 0, err = ''
  rows.forEach((r, i) => {
    if (!r.v.trim()) return
    const scalar = r.op === '×' || r.op === '÷'
    const v = scalar ? parseFloat(r.v) : parseDim(r.v)
    if (!Number.isFinite(v)) { err = L('Revisa la fila ', 'Check row ') + (i + 1); return }
    if (i === 0) acc = v
    else if (r.op === '+') acc += v
    else if (r.op === '−') acc -= v
    else if (r.op === '×') acc *= v
    else if (r.op === '÷') { if (v === 0) err = L('División entre cero', 'Division by zero'); else acc /= v }
  })
  return (
    <div className="grid gap-5 lg:grid-cols-[1fr_340px]">
      <Card title={L('Cinta de cálculo', 'Calculation tape')}>
        <div className="space-y-2">
          {rows.map((r, i) => (
            <div key={i} className="flex gap-2">
              {i === 0 ? <span className="grid w-16 place-items-center text-sm text-ink/60">{L('inicio', 'start')}</span> : (
                <select className="inp !w-16 !px-2" value={r.op} onChange={(e) => setRow(i, { op: e.target.value })} aria-label="op">{['+', '−', '×', '÷'].map((o) => <option key={o}>{o}</option>)}</select>
              )}
              <input className="inp tabular-nums" value={r.v} onChange={(e) => setRow(i, { v: e.target.value })} placeholder={r.op === '×' || r.op === '÷' ? L('número', 'number') : `5'-6 1/2"`} />
              {rows.length > 1 && <button className="btn-ghost !px-2.5" aria-label="delete" onClick={() => setRows((x) => x.filter((_, j) => j !== i))}><Icon n="trash" size={16} /></button>}
            </div>
          ))}
        </div>
        <div className="mt-3 flex gap-2">
          <button className="btn-ghost" onClick={() => setRows([...rows, { op: '+', v: '' }])}><Icon n="plus" size={16} />{L('Agregar fila', 'Add row')}</button>
          <button className="btn-ghost" onClick={() => setRows([{ op: '+', v: '' }])}>{L('Limpiar', 'Clear')}</button>
        </div>
      </Card>
      <Card title={L('Resultado', 'Result')}>
        {err ? <p className="text-sm text-red-700">{err}</p> : (
          <div className="space-y-2">
            <p className="font-display text-3xl font-semibold tabular-nums text-deep">{fmtFtIn(acc, 16)}</p>
            <p className="text-sm tabular-nums text-ink/70">{acc.toFixed(3)} in · {(acc / 12).toFixed(3)} ft</p>
            <p className="text-sm tabular-nums text-ink/70">{(acc * 25.4).toFixed(1)} mm · {(acc * 0.0254).toFixed(3)} m</p>
          </div>
        )}
        <p className="mt-3 text-xs text-ink/70">{L('Fracciones hasta 1/16". Sumas y restas con medidas; × y ÷ con números.', 'Fractions to 1/16". Add and subtract measures; multiply and divide by numbers.')}</p>
      </Card>
      <Layout L={L} />
    </div>
  )
}

// Replanteo: marcas a cada X pulgadas de centro (montantes, viguetas, balaustres)
function Layout({ L }) {
  const [len, setLen] = useState(`24'-0"`), [oc, setOc] = useState('16')
  const total = parseDim(len), s = parseFloat(oc)
  const marks = Number.isFinite(total) && s > 0 ? Array.from({ length: Math.floor(total / s) + 1 }, (_, i) => i * s) : []
  const count = Number.isFinite(total) && s > 0 ? Math.ceil(total / s) + 1 : 0
  return (
    <Card title={L('Replanteo (centro a centro)', 'Layout (on center)')} className="lg:col-span-2">
      <div className="grid gap-3 sm:grid-cols-2">
        <Dim label={L('Largo del muro / tramo', 'Wall / run length')} value={len} onChange={setLen} />
        <Field label={L('Separación (pulgadas)', 'Spacing (inches)')}><input className="inp" type="number" value={oc} onChange={(e) => setOc(e.target.value)} /></Field>
      </div>
      {marks.length > 0 && (
        <>
          <p className="mt-3 text-sm"><b>{count}</b> {L('piezas (incluye la pieza final)', 'pieces (includes the end piece)')}</p>
          <p className="mt-2 break-words text-xs tabular-nums text-ink/70">{marks.map((m) => fmtFtIn(m, 8)).join('  ·  ')}</p>
        </>
      )}
    </Card>
  )
}

// ---------------------------------------------------------------- Concreto
function Concrete({ L }) {
  const { admin, addTagged, setTab, lang } = useApp()
  const [shape, setShape] = useState('slab')
  const [f, setF] = useState({ L: `24'-0"`, W: `20'-0"`, T: '4"', dia: '12"', H: `4'-0"`, n: '4', waste: '10', rebar: '12', gravel: '4"' })
  const set = (k) => (v) => setF((x) => ({ ...x, [k]: v }))
  const R = concrete({ shape, L: parseDim(f.L) || 0, W: parseDim(f.W) || 0, T: parseDim(f.T) || 0, dia: parseDim(f.dia) || 0, H: parseDim(f.H) || 0, n: +f.n || 1, waste: +f.waste || 0, rebarSpacing: +f.rebar || 12, gravel: parseDim(f.gravel) || 4 })
  const items = [
    { name: L('Concreto premezclado', 'Ready-mix concrete'), q: +R.yd3.toFixed(2), unit: 'yd³', stage: 0 },
    ...(R.rebar20 ? [{ name: L('Varilla 10M (20\')', '10M rebar (20\')'), q: R.rebar20, unit: 'pc', stage: 0 }] : []),
    ...(R.gravelYd ? [{ name: L('Grava base', 'Gravel base'), q: +R.gravelYd.toFixed(2), unit: 'yd³', stage: 0 }] : []),
    ...(R.poly ? [{ name: L('Poly 6 mil bajo losa', '6 mil poly under slab'), q: R.poly, unit: 'sq ft', stage: 0 }] : []),
  ]
  return (
    <div className="grid gap-5 lg:grid-cols-[340px_1fr]">
      <Card title={L('Datos', 'Inputs')}>
        <div className="space-y-3">
          <Field label={L('Elemento', 'Element')}>
            <select className="inp" value={shape} onChange={(e) => setShape(e.target.value)}>
              <option value="slab">{L('Losa', 'Slab')}</option><option value="footing">{L('Zapata / cimiento corrido', 'Footing / strip')}</option><option value="column">{L('Columnas (sonotubo)', 'Columns (Sonotube)')}</option>
            </select>
          </Field>
          {shape !== 'column' && <><Dim label={shape === 'slab' ? L('Largo', 'Length') : L('Largo total', 'Total length')} value={f.L} onChange={set('L')} /><Dim label={L('Ancho', 'Width')} value={f.W} onChange={set('W')} /><Dim label={L('Espesor / profundidad', 'Thickness / depth')} value={f.T} onChange={set('T')} /></>}
          {shape === 'column' && <><Dim label={L('Diámetro', 'Diameter')} value={f.dia} onChange={set('dia')} /><Dim label={L('Altura', 'Height')} value={f.H} onChange={set('H')} /><Field label={L('Cantidad', 'Count')}><input className="inp" type="number" min="1" value={f.n} onChange={(e) => set('n')(e.target.value)} /></Field></>}
          <Field label={L('Desperdicio %', 'Waste %')}><input className="inp" type="number" value={f.waste} onChange={(e) => set('waste')(e.target.value)} /></Field>
          {shape === 'slab' && <><Field label={L('Varilla cada (pulgadas, ambos sentidos)', 'Rebar every (in, both ways)')}><input className="inp" type="number" value={f.rebar} onChange={(e) => set('rebar')(e.target.value)} /></Field><Dim label={L('Espesor de grava', 'Gravel thickness')} value={f.gravel} onChange={set('gravel')} /></>}
        </div>
      </Card>
      <div className="space-y-5">
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <Tile label={L('Volumen', 'Volume')} value={`${R.yd3.toFixed(2)} yd³`} sub={`${R.m3.toFixed(2)} m³ (${L('con desperdicio', 'with waste')})`} />
          <Tile label={L('Sacos 80 lb', '80 lb bags')} value={R.bags80} sub={`${R.bags30} ${L('de 30 kg', 'of 30 kg')}`} />
          <Tile label={L('Área', 'Area')} value={`${R.area.toFixed(0)} sq ft`} sub={`${(R.area * 0.0929).toFixed(1)} m²`} />
          {R.rebarFt > 0 && <Tile label={L('Varilla', 'Rebar')} value={`${R.rebarFt} ft`} sub={`${R.rebar20} × 20'`} />}
          {R.gravelYd > 0 && <Tile label={L('Grava', 'Gravel')} value={`${R.gravelYd.toFixed(2)} yd³`} sub={`≈ ${R.gravelT.toFixed(1)} t`} />}
        </div>
        <Card title={L('Pedido', 'Order')} action={admin && <button className="btn" onClick={() => { addTagged('concrete', items); setTab('mat') }}><Icon n="plus" size={17} />{L('Agregar a la obra', 'Add to job')}</button>}>
          <ul className="space-y-1 text-sm">{items.map((m, i) => <li key={i} className="flex justify-between"><span>{m.name}</span><b className="tabular-nums">{m.q} {m.unit}</b></li>)}</ul>
          <p className="mt-2 text-xs text-ink/70">{L('Pide siempre un poco más y confirma con la planta de concreto. Los sacos rinden ≈ 0.6 ft³ (80 lb) y ≈ 0.5 ft³ (30 kg).', 'Always order a little extra and confirm with the batch plant. Bags yield ≈ 0.6 ft³ (80 lb) and ≈ 0.5 ft³ (30 kg).')}</p>
        </Card>
      </div>
    </div>
  )
}

// ---------------------------------------------------------------- Techo y madera
function Roof({ L }) {
  const [f, setF] = useState({ run: `14'-0"`, pitch: '6', over: `1'-0"` })
  const R = roof({ run: (parseDim(f.run) || 0) / 12, pitch: +f.pitch || 0, overhang: (parseDim(f.over) || 0) / 12 })
  const [b, setB] = useState({ nom: '2x10', len: '16', n: '10', price: '' })
  const nom = NOMINAL.find((x) => x[0] === b.nom), bf = boardFeet({ T: +b.nom.split('x')[0], W: +b.nom.split('x')[1], L: +b.len || 0, n: +b.n || 0 })
  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <Card title={L('Cabio / cercha', 'Rafter')}>
        <div className="grid grid-cols-2 gap-3">
          <Dim label={L('Run horizontal (mitad del ancho)', 'Horizontal run (half span)')} value={f.run} onChange={(v) => setF({ ...f, run: v })} />
          <Field label={L('Pendiente (in por pie)', 'Pitch (in per ft)')}><input className="inp" type="number" value={f.pitch} onChange={(e) => setF({ ...f, pitch: e.target.value })} /></Field>
          <Dim label={L('Alero', 'Overhang')} value={f.over} onChange={(v) => setF({ ...f, over: v })} />
        </div>
        <div className="mt-4 grid grid-cols-2 gap-3">
          <Tile label={L('Largo del cabio', 'Rafter length')} value={fmtFtIn(R.rafter * 12, 8)} sub={`${L('compra', 'buy')} ${R.stock}'`} />
          <Tile label={L('Altura (rise)', 'Rise')} value={fmtFtIn(R.rise * 12, 8)} />
          <Tile label={L('Ángulo', 'Angle')} value={`${R.angle.toFixed(1)}°`} />
          <Tile label={L('Factor de pendiente', 'Pitch factor')} value={R.pf.toFixed(4)} sub={L('área de techo = huella × factor', 'roof area = footprint × factor')} />
        </div>
      </Card>
      <Card title={L('Pies tabla (board feet)', 'Board feet')}>
        <div className="grid grid-cols-3 gap-3">
          <Field label={L('Escuadría', 'Size')}><select className="inp" value={b.nom} onChange={(e) => setB({ ...b, nom: e.target.value })}>{NOMINAL.map((x) => <option key={x[0]}>{x[0]}</option>)}</select></Field>
          <Field label={L('Largo (ft)', 'Length (ft)')}><input className="inp" type="number" value={b.len} onChange={(e) => setB({ ...b, len: e.target.value })} /></Field>
          <Field label={L('Piezas', 'Pieces')}><input className="inp" type="number" value={b.n} onChange={(e) => setB({ ...b, n: e.target.value })} /></Field>
        </div>
        <div className="mt-4 grid grid-cols-2 gap-3">
          <Tile label={L('Pies tabla', 'Board feet')} value={bf.toFixed(1)} sub={L('con medida nominal', 'nominal size')} />
          <Tile label={L('Medida real', 'Actual size')} value={`${nom[1]}" × ${nom[2]}"`} sub={`${(nom[1] * 25.4).toFixed(0)} × ${(nom[2] * 25.4).toFixed(0)} mm`} />
        </div>
        <Field label={L('Precio por MBF (mil pies tabla) — opcional', 'Price per MBF — optional')} className="mt-3">
          <input className="inp" type="number" value={b.price} onChange={(e) => setB({ ...b, price: e.target.value })} />
        </Field>
        {+b.price > 0 && <p className="mt-2 text-sm">{L('Costo estimado', 'Estimated cost')}: <b>${((bf / 1000) * b.price).toFixed(2)}</b></p>}
      </Card>
    </div>
  )
}

// ---------------------------------------------------------------- Escala de planos
function Scale({ L }) {
  const [sc, setSc] = useState(2) // índice 1/4" = 1'
  const [paper, setPaper] = useState('1 1/2"'), [real, setReal] = useState(`10'-0"`)
  const f = SCALES[sc][1]
  const isMetric = SCALES[sc][0].includes(':')
  const p = parseDim(paper), r = parseDim(real)
  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <Card title={L('Del papel a la realidad', 'Paper to real')}>
        <Field label={L('Escala del plano', 'Drawing scale')} className="mb-3">
          <select className="inp" value={sc} onChange={(e) => setSc(+e.target.value)}>{SCALES.map((s, i) => <option key={s[0]} value={i}>{s[0]}</option>)}</select>
        </Field>
        <Dim label={L('Medida sobre el papel', 'Measured on paper')} value={paper} onChange={setPaper} hint={L('Con regla; para mm escribe 25mm', 'With a ruler; for mm type 25mm')} />
        {Number.isFinite(p) && <p className="mt-3 text-sm">{L('Real', 'Real')}: <b className="font-display text-2xl text-deep">{fmtFtIn(p * f, 8)}</b> <span className="text-ink/60">· {(p * f * 0.0254).toFixed(3)} m</span></p>}
      </Card>
      <Card title={L('De la realidad al papel', 'Real to paper')}>
        <Dim label={L('Medida real', 'Real measure')} value={real} onChange={setReal} />
        {Number.isFinite(r) && <p className="mt-3 text-sm">{L('En el papel', 'On paper')}: <b className="font-display text-2xl text-deep">{isMetric ? `${((r / f) * 25.4).toFixed(1)} mm` : fmtFtIn(r / f, 32)}</b> <span className="text-ink/60">· {((r / f) * 25.4).toFixed(1)} mm</span></p>}
        <p className="mt-4 text-xs text-ink/70">{L('Si el plano dice "do not scale" (no medir a escala), usa solo las cotas escritas.', 'If the plan says "do not scale", use the written dimensions only.')}</p>
      </Card>
    </div>
  )
}

// ---------------------------------------------------------------- Conversiones
function Convert({ L }) {
  const KINDS = { length: L('Longitud', 'Length'), area: L('Área', 'Area'), volume: L('Volumen', 'Volume'), weight: L('Peso', 'Weight') }
  const [kind, setKind] = useState('length'), [v, setV] = useState('10')
  const units = Object.keys(CONV[kind])
  const [from, setFrom] = useState('ft')
  const val = parseFloat(v)
  return (
    <Card title={L('Conversiones', 'Conversions')}>
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label={L('Tipo', 'Type')}><select className="inp" value={kind} onChange={(e) => { setKind(e.target.value); setFrom(Object.keys(CONV[e.target.value])[0]) }}>{Object.entries(KINDS).map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select></Field>
        <Field label={L('Valor', 'Value')}><input className="inp tabular-nums" type="number" value={v} onChange={(e) => setV(e.target.value)} /></Field>
        <Field label={L('Unidad', 'Unit')}><select className="inp" value={units.includes(from) ? from : units[0]} onChange={(e) => setFrom(e.target.value)}>{units.map((u) => <option key={u}>{u}</option>)}</select></Field>
      </div>
      {Number.isFinite(val) && (
        <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-3">
          {units.filter((u) => u !== (units.includes(from) ? from : units[0])).map((u) => <Tile key={u} label={u} value={Number(convert(val, kind, units.includes(from) ? from : units[0], u).toPrecision(6)).toLocaleString('en-CA')} />)}
        </div>
      )}
    </Card>
  )
}
