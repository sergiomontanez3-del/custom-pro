import { useMemo, useRef, useState } from 'react'
import { useApp } from './ctx'
import { Card, Empty, Field, Icon } from './ui'
import { DAYS, DEFAULTS, OT_BY_PROV, addDays, mondayOf, n, weekRows } from './payrollcalc'
import { payrollXlsx } from './exports'
import { csv, payrollSummaryRows, quickbooksHoursRows } from './qb'
import { download } from './lib'
import { PROV } from './data'

const dstr = (s, lang) => new Date(s + 'T12:00:00').toLocaleDateString(lang === 'es' ? 'es-CA' : 'en-CA', { day: 'numeric', month: 'short' })

export default function Payroll() {
  const { lang, money, payReady, employees, entries, paySet, saveEmployee, deleteEmployee, saveEntry, savePayroll, prof, toast, ask } = useApp()
  const L = (a, b) => (lang === 'es' ? a : b)
  const [sub, setSub] = useState('time')
  const [week, setWeek] = useState(mondayOf())
  const [stub, setStub] = useState(null)
  const S = useMemo(() => ({ ...DEFAULTS, ...paySet }), [paySet])
  const rows = useMemo(() => weekRows(employees, entries, week, S), [employees, entries, week, S])
  const sum = (k) => rows.reduce((a, r) => a + n(r.c[k]), 0)
  const company = prof?.companies?.name

  if (!payReady) {
    return (
      <div className="space-y-4">
        <h1 className="font-display text-3xl font-semibold text-deep">{L('Nómina', 'Payroll')}</h1>
        <Card>
          <p className="font-semibold text-deep">{L('Falta activar la nómina en tu base de datos', 'Payroll needs to be enabled in your database')}</p>
          <p className="mt-1 text-sm text-ink/70">{L('Ejecuta el archivo supabase/migration_v4.sql en el SQL Editor de Supabase y recarga la app.', 'Run supabase/migration_v4.sql in the Supabase SQL Editor, then reload the app.')}</p>
        </Card>
      </div>
    )
  }

  const exportX = async () => {
    try {
      const blob = await payrollXlsx({ rows, S, week, company, lang })
      download(`nomina-${week}.xlsx`, blob, blob.type)
    } catch (e) { toast(String(e.message || e), 'err') }
  }

  const exportQB = () => download(`quickbooks-horas-${week}.csv`, csv(quickbooksHoursRows({ rows, week, lang })), 'text/csv;charset=utf-8')
  const exportSum = () => download(`nomina-resumen-${week}.csv`, csv(payrollSummaryRows({ rows, week, lang })), 'text/csv;charset=utf-8')

  if (stub) return <Stub r={stub} week={week} company={company} S={S} onClose={() => setStub(null)} {...{ lang, money, L }} />

  const subs = [['time', L('Horas y pago', 'Hours & pay')], ['emps', L('Empleados', 'Employees')], ['params', L('Parámetros', 'Settings')]]
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-semibold text-deep">{L('Nómina', 'Payroll')}</h1>
          <p className="text-sm text-ink/60">{L('Horas, extras, CPP, EI, recibos y Excel.', 'Hours, overtime, CPP, EI, pay stubs and Excel.')}</p>
        </div>
        <div className="flex gap-1 rounded-xl bg-ink/5 p-1" role="tablist">
          {subs.map(([k, v]) => (
            <button key={k} role="tab" aria-selected={sub === k} onClick={() => setSub(k)} className={'rounded-lg px-3 py-1.5 text-sm font-medium ' + (sub === k ? 'bg-white text-pine shadow-sm' : 'text-ink/65')}>{v}</button>
          ))}
        </div>
      </div>

      <div role="note" className="rounded-lg border-l-4 border-ochre bg-ochre/10 px-4 py-3 text-sm text-ink/85">
        <b className="text-deep">{L('Estimación de referencia, no nómina certificada.', 'Reference estimate, not certified payroll.')}</b>{' '}
        {L('Esta sección es un simulador de costo laboral. Los cálculos de CPP, CPP2, EI, WCB/WSIB e impuesto sobre la renta son aproximados y no constituyen un sistema de nómina certificado ni reemplazan a tu contador oficial. Confirma cada año los parámetros con la CRA y con la junta de compensación de tu provincia antes de pagar o remitir.', 'This section is a labour-cost simulator. CPP, CPP2, EI, WCB/WSIB and income-tax figures are approximate; they are not a certified payroll system and do not replace your official accountant. Confirm the parameters each year with the CRA and your provincial workers\' compensation board before paying or remitting.')}
      </div>

      {sub === 'time' && (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <button className="btn-ghost" onClick={() => setWeek(addDays(week, -7))} aria-label={L('Semana anterior', 'Previous week')}><Icon n="arrow" size={16} className="rotate-180" /></button>
            <div className="min-w-[10rem] text-center font-semibold text-deep">{dstr(week, lang)} – {dstr(addDays(week, 6), lang)}</div>
            <button className="btn-ghost" onClick={() => setWeek(addDays(week, 7))} aria-label={L('Semana siguiente', 'Next week')}><Icon n="arrow" size={16} /></button>
            <button className="btn-ghost" onClick={() => setWeek(mondayOf())}>{L('Esta semana', 'This week')}</button>
            <div className="ml-auto flex flex-wrap gap-2">
              <button className="btn-ghost" onClick={exportQB} disabled={!rows.length} title={L('Nombre de empleado, Fecha, Horas', 'Employee name, Date, Hours')}><Icon n="download" size={17} />{L('CSV horas QuickBooks', 'QuickBooks hours CSV')}</button>
              <button className="btn-ghost" onClick={exportSum} disabled={!rows.length}><Icon n="download" size={17} />{L('CSV resumen', 'Summary CSV')}</button>
              <button className="btn-ochre" onClick={exportX} disabled={!rows.length}><Icon n="table" size={17} />{L('Exportar a Excel', 'Export to Excel')}</button>
            </div>
          </div>

          {!rows.length ? (
            <Empty icon="users2" title={L('Aún no hay empleados', 'No employees yet')}>
              <button className="btn mt-3" onClick={() => setSub('emps')}><Icon n="plus" size={17} />{L('Agregar empleado', 'Add employee')}</button>
            </Empty>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
                {[[L('Bruto', 'Gross'), sum('gross')], [L('Deducciones', 'Deductions'), sum('cpp') + sum('cpp2') + sum('ei') + sum('tax') + sum('ded')], [L('Neto a pagar', 'Net pay'), sum('net')], [L('Costo para la empresa', 'Cost to company'), sum('cost')]].map(([a, b], i) => (
                  <div key={i} className={'rounded-xl p-4 ' + (i === 2 ? 'bg-pine text-white' : 'bg-white shadow-soft')}>
                    <p className={'text-xs font-medium ' + (i === 2 ? 'text-white/75' : 'text-ink/60')}>{a}</p>
                    <p className="font-display text-2xl font-semibold tabular-nums">{money(b)}</p>
                  </div>
                ))}
              </div>

              <Card className="!p-0 overflow-x-auto">
                <table className="w-full min-w-[900px] text-sm">
                  <thead>
                    <tr className="border-b border-ink/10 text-left text-xs uppercase tracking-wide text-ink/70">
                      <th className="px-2.5 py-2.5">{L('Empleado', 'Employee')}</th>
                      {DAYS.map((d, i) => <th key={i} className="w-12 px-0.5 py-2.5 text-center">{d[lang === 'es' ? 0 : 1]}<span className="block text-[10px] normal-case text-ink/60">{addDays(week, i).slice(8)}</span></th>)}
                      <th className="px-1.5 text-right">{L('Horas', 'Hours')}</th>
                      <th className="px-1.5 text-right">{L('Extra', 'OT')}</th>
                      <th className="w-16 px-1.5">{L('Otros $', 'Other $')}</th>
                      <th className="w-16 px-1.5">{L('Deduc. $', 'Deduct. $')}</th>
                      <th className="px-1.5 text-right">{L('Bruto', 'Gross')}</th>
                      <th className="px-1.5 text-right">{L('Neto', 'Net')}</th>
                      <th className="px-2" />
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((r) => (
                      <tr key={r.e.id} className="border-b border-ink/5 last:border-0">
                        <td className="px-2.5 py-2"><p className="font-semibold text-deep">{r.e.name}</p><p className="text-xs text-ink/70">{money(r.e.rate)}/h</p></td>
                        {r.hours.map((h, i) => (
                          <td key={i} className="px-0.5"><Num value={h} step="0.25" max="24" aria-label={DAYS[i][0]} onCommit={(v) => { const hs = [...r.hours]; hs[i] = v; saveEntry(r.e.id, week, { hours: hs }) }} /></td>
                        ))}
                        <td className="px-1.5 text-right tabular-nums font-semibold">{r.c.total.toFixed(2)}</td>
                        <td className={'px-2 text-right tabular-nums ' + (r.c.ot ? 'font-semibold text-rust' : 'text-ink/60')}>{r.c.ot.toFixed(2)}</td>
                        <td className="px-1.5"><Num value={n(r.en.extra)} onCommit={(v) => saveEntry(r.e.id, week, { extra: v })} /></td>
                        <td className="px-1.5"><Num value={n(r.en.ded)} onCommit={(v) => saveEntry(r.e.id, week, { ded: v })} /></td>
                        <td className="px-1.5 text-right tabular-nums">{money(r.c.gross)}</td>
                        <td className="px-1.5 text-right tabular-nums font-semibold text-pine">{money(r.c.net)}</td>
                        <td className="px-1.5"><button className="btn-ghost !px-2 !py-1.5" onClick={() => setStub(r)} title={L('Recibo de pago', 'Pay stub')}><Icon n="file" size={16} /></button></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </Card>

              <Card title={L('Remesas al gobierno (estimadas)', 'Government remittances (estimate)')}>
                <dl className="grid gap-x-8 gap-y-1 text-sm sm:grid-cols-2">
                  {[
                    [L('CPP/CPP2 empleado', 'Employee CPP/CPP2'), sum('cpp') + sum('cpp2')], [L('CPP/CPP2 empleador', 'Employer CPP/CPP2'), sum('erCpp')],
                    [L('EI empleado', 'Employee EI'), sum('ei')], [L('EI empleador', 'Employer EI'), sum('erEi')],
                    [L('Impuesto retenido (estimado)', 'Income tax withheld (est.)'), sum('tax')], [L('WCB/WSIB', 'WCB/WSIB'), sum('wcb')],
                  ].map(([a, b], i) => <div key={i} className="flex justify-between border-b border-ink/5 py-1"><dt className="text-ink/70">{a}</dt><dd className="tabular-nums font-medium">{money(b)}</dd></div>)}
                </dl>
                <p className="mt-3 flex justify-between border-t border-ink/10 pt-2 font-semibold text-deep"><span>{L('Total a remitir a la CRA (CPP + EI + impuesto)', 'Total to remit to CRA (CPP + EI + tax)')}</span><span className="tabular-nums">{money(sum('cpp') + sum('cpp2') + sum('erCpp') + sum('ei') + sum('erEi') + sum('tax'))}</span></p>
              </Card>
            </>
          )}
        </>
      )}

      {sub === 'emps' && <Employees {...{ employees, saveEmployee, deleteEmployee, money, L, toast, ask }} />}
      {sub === 'params' && <Params {...{ S, paySet, savePayroll, prof, L }} />}
    </div>
  )
}

// Campo numérico que guarda al salir (evita escribir en la base de datos en cada tecla).
function Num({ value, onCommit, ...rest }) {
  const [v, setV] = useState(null)
  return (
    <input className="inp !px-1.5 !py-1.5 text-center tabular-nums" type="number" inputMode="decimal" min="0" placeholder="0"
      value={v ?? (value || '')} onChange={(e) => setV(e.target.value)}
      onBlur={() => { if (v !== null) { onCommit(v === '' ? 0 : Math.max(0, +v)); setV(null) } }} {...rest} />
  )
}

function Employees({ employees, saveEmployee, deleteEmployee, money, L, toast, ask }) {
  const formRef = useRef(null)
  const blank = { name: '', role: '', rate: '', tax_pct: 15, ytd_gross: '', ytd_cpp: '', ytd_ei: '' }
  const [f, setF] = useState(blank)
  const [edit, setEdit] = useState(null)
  const up = (k) => (e) => setF({ ...f, [k]: e.target.value })
  const submit = async (ev) => {
    ev.preventDefault()
    if (!f.name.trim()) return
    const ok = await saveEmployee({ ...f, id: edit, name: f.name.trim(), rate: +f.rate || 0, tax_pct: +f.tax_pct || 0, ytd_gross: +f.ytd_gross || 0, ytd_cpp: +f.ytd_cpp || 0, ytd_ei: +f.ytd_ei || 0 })
    if (ok) { setF(blank); setEdit(null) }
  }
  return (
    <div className="grid gap-5 lg:grid-cols-[1fr_1.1fr]">
      <Card title={edit ? L('Editar empleado', 'Edit employee') : L('Nuevo empleado', 'New employee')}>
        <form ref={formRef} onSubmit={submit} className="grid gap-3 sm:grid-cols-2">
          <Field label={L('Nombre', 'Name')} className="sm:col-span-2"><input className="inp" value={f.name} onChange={up('name')} required /></Field>
          <Field label={L('Puesto', 'Role')}><input className="inp" value={f.role || ''} onChange={up('role')} placeholder={L('Carpintero', 'Carpenter')} /></Field>
          <Field label={L('Tarifa por hora ($)', 'Hourly rate ($)')}><input className="inp" type="number" inputMode="decimal" min="0" step="0.01" value={f.rate} onChange={up('rate')} required /></Field>
          <Field label={L('Impuesto retenido (%)', 'Income tax withheld (%)')} hint={L('Estimado. Usa la calculadora de la CRA para el valor exacto.', 'Estimate. Use the CRA calculator for the exact value.')} className="sm:col-span-2"><input className="inp" type="number" inputMode="decimal" min="0" max="60" step="0.1" value={f.tax_pct} onChange={up('tax_pct')} /></Field>
          <details className="sm:col-span-2">
            <summary className="cursor-pointer text-sm font-medium text-pine">{L('Acumulado del año antes de usar la app (opcional)', 'Year-to-date before using the app (optional)')}</summary>
            <div className="mt-2 grid grid-cols-3 gap-2">
              <Field label={L('Bruto', 'Gross')}><input className="inp" type="number" min="0" value={f.ytd_gross} onChange={up('ytd_gross')} /></Field>
              <Field label="CPP"><input className="inp" type="number" min="0" value={f.ytd_cpp} onChange={up('ytd_cpp')} /></Field>
              <Field label="EI"><input className="inp" type="number" min="0" value={f.ytd_ei} onChange={up('ytd_ei')} /></Field>
            </div>
            <p className="mt-1 text-xs text-ink/70">{L('Sirve para respetar los máximos anuales de CPP y EI.', 'Used to respect the annual CPP and EI maximums.')}</p>
          </details>
          <p className="text-xs text-ink/70 sm:col-span-2">{L('No guardes el número de seguro social (SIN) aquí.', 'Do not store Social Insurance Numbers (SIN) here.')}</p>
          <div className="flex gap-2 sm:col-span-2">
            <button className="btn"><Icon n={edit ? 'check' : 'plus'} size={17} />{edit ? L('Guardar', 'Save') : L('Agregar', 'Add')}</button>
            {edit && <button type="button" className="btn-ghost" onClick={() => { setEdit(null); setF(blank) }}>{L('Cancelar', 'Cancel')}</button>}
          </div>
        </form>
      </Card>
      <Card title={L('Equipo', 'Crew')}>
        {!employees.length ? <p className="text-sm text-ink/60">{L('Sin empleados todavía.', 'No employees yet.')}</p> : (
          <ul className="divide-y divide-ink/10">
            {employees.map((x) => (
              <li key={x.id} className="flex items-center gap-3 py-2.5">
                <div className="min-w-0 flex-1">
                  <p className={'truncate font-semibold ' + (x.active === false ? 'text-ink/60 line-through' : 'text-deep')}>{x.name}{x.active === false && <span className="ml-2 rounded-full bg-sand px-2 py-0.5 text-xs font-semibold no-underline">{L('En pausa', 'Paused')}</span>}</p>
                  <p className="text-xs text-ink/70">{x.role ? x.role + ' · ' : ''}{money(x.rate)}/h · {x.tax_pct}%</p>
                </div>
                <button className="btn-ghost !px-2.5 !py-1.5 text-xs" onClick={async () => { if (await saveEmployee({ ...x, active: x.active === false })) toast(x.active === false ? L(x.name + ' activado', x.name + ' activated') : L(x.name + ' en pausa: no aparece en la nómina', x.name + ' paused: hidden from payroll')) }}>{x.active === false ? L('Activar', 'Activate') : L('Pausar', 'Pause')}</button>
                <button className="btn-ghost !px-2.5 !py-1.5" aria-label={L('Editar', 'Edit')} onClick={() => { setEdit(x.id); setF({ ...x, rate: x.rate, tax_pct: x.tax_pct, ytd_gross: x.ytd_gross || '', ytd_cpp: x.ytd_cpp || '', ytd_ei: x.ytd_ei || '' }); setTimeout(() => { formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' }); formRef.current?.querySelector('input')?.focus() }, 50) }}><Icon n="sliders" size={16} /></button>
                <button className="btn-ghost !px-2.5 !py-1.5 text-red-700" aria-label={L('Eliminar', 'Delete')} onClick={async () => { if (await ask(L('¿Eliminar a ' + x.name + ' y todas sus horas?', 'Delete ' + x.name + ' and all their hours?'), L('Eliminar', 'Delete'))) { if (await deleteEmployee(x.id)) toast(L(x.name + ' eliminado', x.name + ' deleted')) } }}><Icon n="trash" size={16} /></button>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  )
}

function Params({ S, paySet, savePayroll, prof, L }) {
  const [s, setS] = useState({ ...S })
  const [pv, setPv] = useState(prof?.companies?.prov || 'BC')
  const f = (k, label, hint, step = 'any') => (
    <Field label={label} hint={hint}><input className="inp tabular-nums" type="number" inputMode="decimal" step={step} min="0" value={s[k]} onChange={(e) => setS({ ...s, [k]: e.target.value === '' ? '' : +e.target.value })} /></Field>
  )
  return (
    <div className="space-y-5">
      <Card title={L('Horas extra y vacaciones', 'Overtime & vacation')}
        action={<button className="btn" onClick={() => savePayroll(s)}><Icon n="check" size={17} />{L('Guardar', 'Save')}</button>}>
        <div className="mb-3 flex flex-wrap items-end gap-2">
          <Field label={L('Aplicar valores de partida de la provincia', 'Apply province starting values')}>
            <select className="inp" value={pv} onChange={(e) => setPv(e.target.value)}>{Object.keys(PROV).map((k) => <option key={k}>{k}</option>)}</select>
          </Field>
          <button className="btn-ghost" onClick={() => setS({ ...s, otWeekly: OT_BY_PROV[pv] })}>{L('Usar', 'Use')} {OT_BY_PROV[pv]} h</button>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {f('otWeekly', L('Horas por semana antes de extra', 'Weekly hours before overtime'), L('BC y AB también pagan extra por día; aquí solo se aplica el límite semanal.', 'BC and AB also pay OT daily; only the weekly limit is applied here.'))}
          {f('otMult', L('Multiplicador de extra', 'Overtime multiplier'))}
          {f('vacPct', L('Vacaciones (%)', 'Vacation pay (%)'), L('4% = 2 semanas · 6% = 3 semanas.', '4% = 2 weeks · 6% = 3 weeks.'))}
          <Field label={L('Vacaciones', 'Vacation')}>
            <select className="inp" value={s.vacMode} onChange={(e) => setS({ ...s, vacMode: e.target.value })}>
              <option value="pay">{L('Se pagan en cada cheque', 'Paid on each cheque')}</option>
              <option value="accrue">{L('Se acumulan', 'Accrued')}</option>
            </select>
          </Field>
        </div>
      </Card>
      <Card title={L('Deducciones del gobierno', 'Government deductions')} action={<span className="text-xs text-ink/70">{L('Año', 'Year')} {s.year}</span>}>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {f('year', L('Año de los parámetros', 'Parameter year'), null, '1')}
          {f('periods', L('Pagos por año', 'Pay periods per year'), L('52 = semanal', '52 = weekly'), '1')}
          {f('cppRate', 'CPP (%)')}{f('cppExempt', L('CPP exención anual ($)', 'CPP annual exemption ($)'))}
          {f('cppMax', L('CPP máximo anual ($)', 'CPP annual max ($)'))}{f('ympe', 'YMPE ($)')}
          {f('cpp2Rate', 'CPP2 (%)')}{f('yampe', 'YAMPE ($)')}
          {f('eiRate', L('EI empleado (%)', 'EI employee (%)'))}{f('eiMax', L('EI máximo anual ($)', 'EI annual max ($)'))}
          {f('eiEr', L('EI empleador (múltiplo)', 'EI employer (multiple)'))}{f('wcbPct', L('WCB/WSIB empresa (%)', 'WCB/WSIB employer (%)'), L('Según tu clasificación.', 'Per your classification.'))}
        </div>
        <p className="mt-3 text-xs text-ink/60">{L('Valores de partida para 2026, sujetos a cambio. Quebec (QPP/QPIP) no está soportado. Revisa cada enero en canada.ca → "Payroll deductions".', 'Starting values for 2026, subject to change. Quebec (QPP/QPIP) is not supported. Review each January at canada.ca → "Payroll deductions".')}</p>
        <button className="btn-ghost mt-3" onClick={() => setS({ ...DEFAULTS })}>{L('Restablecer valores de partida', 'Reset to starting values')}</button>
      </Card>
    </div>
  )
}

function Stub({ r, week, company, S, onClose, lang, money, L }) {
  const c = r.c
  const line = (a, b, neg) => b ? <tr className="border-b border-ink/10"><td className="py-1.5">{a}</td><td className={'py-1.5 text-right tabular-nums ' + (neg ? 'text-ink/70' : '')}>{neg ? '−' : ''}{money(b)}</td></tr> : null
  return (
    <div className="space-y-4">
      <div className="flex gap-2 print:hidden">
        <button className="btn-ghost" onClick={onClose}><Icon n="arrow" size={16} className="rotate-180" />{L('Volver', 'Back')}</button>
        <button className="btn" onClick={() => window.print()}><Icon n="print" size={17} />{L('Imprimir / guardar PDF', 'Print / save PDF')}</button>
      </div>
      <article className="mx-auto max-w-xl rounded-xl bg-white p-8 shadow-soft print:shadow-none">
        <header className="mb-5 flex items-start justify-between border-b-2 border-pine pb-3">
          <div><p className="font-display text-2xl font-semibold text-deep">{company}</p><p className="text-sm text-ink/60">{L('Recibo de pago', 'Pay stub')}</p></div>
          <p className="text-right text-sm text-ink/70">{L('Semana del', 'Week of')}<br /><b>{week}</b> → {addDays(week, 6)}</p>
        </header>
        <p className="text-lg font-semibold">{r.e.name}</p>
        <p className="mb-4 text-sm text-ink/60">{r.e.role} {r.e.role ? '·' : ''} {money(r.e.rate)}/h</p>
        <table className="w-full text-sm">
          <tbody>
            <tr><td colSpan="2" className="pb-1 pt-2 text-xs font-bold uppercase tracking-wide text-pine">{L('Ingresos', 'Earnings')}</td></tr>
            {line(`${L('Horas regulares', 'Regular hours')} (${c.reg.toFixed(2)})`, c.regPay)}
            {line(`${L('Horas extra', 'Overtime')} (${c.ot.toFixed(2)} × ${S.otMult})`, c.otPay)}
            {line(L('Otros ingresos', 'Other earnings'), c.extra)}
            {line(`${L('Vacaciones', 'Vacation pay')} ${S.vacPct}%`, c.vacPaid)}
            <tr className="font-semibold"><td className="py-2">{L('Bruto', 'Gross')}</td><td className="py-2 text-right tabular-nums">{money(c.gross)}</td></tr>
            <tr><td colSpan="2" className="pb-1 pt-3 text-xs font-bold uppercase tracking-wide text-pine">{L('Deducciones', 'Deductions')}</td></tr>
            {line('CPP', c.cpp, 1)}{line('CPP2', c.cpp2, 1)}{line('EI', c.ei, 1)}
            {line(`${L('Impuesto sobre la renta (est.)', 'Income tax (est.)')} ${r.e.tax_pct}%`, c.tax, 1)}
            {line(L('Otras deducciones', 'Other deductions'), c.ded, 1)}
            <tr className="bg-pine/10 text-base font-bold text-deep"><td className="px-2 py-3">{L('PAGO NETO', 'NET PAY')}</td><td className="px-2 py-3 text-right tabular-nums">{money(c.net)}</td></tr>
          </tbody>
        </table>
        {S.vacMode === 'accrue' && <p className="mt-3 text-xs text-ink/60">{L('Vacaciones acumuladas esta semana', 'Vacation accrued this week')}: {money(c.vac)}</p>}
        <p className="mt-6 text-[11px] leading-snug text-ink/65">{L('Documento interno generado con Custom Pro. Estimación de referencia (simulador de costo laboral): no es nómina certificada, no sustituye los registros oficiales ni los T4 y no reemplaza a tu contador.', 'Internal document generated with Custom Pro. Reference estimate (labour-cost simulator): not certified payroll, not a substitute for official records or T4s, and does not replace your accountant.')}</p>
      </article>
    </div>
  )
}
