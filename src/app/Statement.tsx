import { useState } from 'react'
import { buildStatementCsv } from '../data/exporter'
import { today } from '../domain/date'
import { formatEur } from '../domain/money'
import { buildStatement, formatDateSk } from '../domain/statement'
import { browserDownload } from './Settings'
import { useData } from './useData'

export function Statement(props: { download?: (blob: Blob, filename: string) => void; print?: () => void }) {
  const { data } = useData()
  const [fundId, setFundId] = useState('')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')

  if (!data) return <p>Načítavam…</p>
  const bad = !!from && !!to && from > to
  const shown = fundId ? data.funds.filter((f) => f.id === fundId) : data.funds
  const statements = shown.map((f) => ({ fund: f, st: buildStatement(data.txs, data.students, f.id, from, bad ? '' : to) }))
  const period = from || to ? `${from ? formatDateSk(from) : 'začiatok'} – ${to ? formatDateSk(to) : 'dnes'}` : 'všetky pohyby'

  function csv() {
    for (const { fund, st } of statements) {
      const name = fund.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
      const blob = new Blob([buildStatementCsv(st, fund.name)], { type: 'text/csv;charset=utf-8' })
      ;(props.download ?? browserDownload)(blob, `vypis-${name}-${today()}.csv`)
    }
  }

  return (
    <section aria-label="Výpis na tlač" className="statement">
      <h1 className="no-print">Výpis na tlač</h1>
      <div className="filters no-print">
        <label>Fond
          <select value={fundId} onChange={(e) => setFundId(e.target.value)}>
            <option value="">oba fondy</option>
            {data.funds.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
          </select>
        </label>
        <span />
        <label>Od<input type="date" value={from} onChange={(e) => setFrom(e.target.value)} /></label>
        <label>Do<input type="date" value={to} onChange={(e) => setTo(e.target.value)} /></label>
      </div>
      {bad && <p role="alert" className="error no-print">Dátum „Od“ musí byť skôr ako „Do“.</p>}
      <div className="actions no-print">
        <button onClick={() => (props.print ?? (() => window.print()))()}>Vytlačiť / uložiť ako PDF</button>
        <button className="secondary" onClick={csv}>Stiahnuť pre Excel</button>
      </div>
      <p className="muted no-print">Tip: v okne tlače vyber „Uložiť ako PDF“ alebo tlačiareň.</p>

      <div className="print-title">
        <h1>Triedny fond – výpis pohybov</h1>
        <p>Obdobie: {period} · vytvorené {formatDateSk(today())}</p>
      </div>

      {statements.map(({ fund, st }) => (
        <div key={fund.id} className="stmt-fund" aria-label={`Výpis ${fund.name}`} role="group">
          <h2>{fund.name}</h2>
          <table>
            <thead>
              <tr><th>Dátum</th><th>Popis</th><th className="num">Príjem</th><th className="num">Výdavok</th><th className="num">Zostatok</th></tr>
            </thead>
            <tbody>
              {from && (
                <tr className="open"><td>{formatDateSk(from)}</td><td>Počiatočný stav</td><td /><td /><td className="num">{formatEur(st.opening)}</td></tr>
              )}
              {st.rows.map((r) => (
                <tr key={r.id}>
                  <td>{formatDateSk(r.date)}</td>
                  <td>{r.description}</td>
                  <td className="num">{r.income ? formatEur(r.income) : ''}</td>
                  <td className="num">{r.expense ? formatEur(r.expense) : ''}</td>
                  <td className="num">{formatEur(r.balance)}</td>
                </tr>
              ))}
              {st.rows.length === 0 && <tr><td colSpan={5} className="empty">Žiadne pohyby v tomto období.</td></tr>}
            </tbody>
            <tfoot>
              <tr><td /><td>Spolu</td><td className="num">{formatEur(st.totalIncome)}</td><td className="num">{formatEur(st.totalExpense)}</td><td className="num">{formatEur(st.closing)}</td></tr>
            </tfoot>
          </table>
        </div>
      ))}

      <div className="signatures">
        <span>Vypracoval(a): ____________________</span>
        <span>Skontroloval(a): ____________________</span>
      </div>
    </section>
  )
}
