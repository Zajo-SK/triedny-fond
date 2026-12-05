import { useState } from 'react'
import { buildExportZip, defaultFetchBytes, type FetchBytes } from '../data/exporter'
import { today } from '../domain/date'
import { useRepo } from './RepoContext'

export function browserDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 10000)
}

export function Settings(props: {
  onSignOut: () => void
  download?: (blob: Blob, filename: string) => void
  fetchBytes?: FetchBytes
}) {
  const repo = useRepo()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function exportAll() {
    setBusy(true)
    setError('')
    try {
      const bytes = await buildExportZip(repo, props.fetchBytes ?? defaultFetchBytes)
      ;(props.download ?? browserDownload)(new Blob([bytes as BlobPart], { type: 'application/zip' }), `triedny-fond-${today()}.zip`)
    } catch {
      setError('Export sa nepodaril.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <section aria-label="Nastavenia">
      <h1>Nastavenia</h1>
      <p>Záloha: stiahne tabuľky pohybov a žiakov a všetky fotky dokladov v jednom súbore.</p>
      <button onClick={exportAll} disabled={busy}>Stiahnuť všetky údaje</button>
      {error && <p role="alert" className="error">{error}</p>}
      <h2>Účet</h2>
      <button className="danger" onClick={props.onSignOut}>Odhlásiť</button>
    </section>
  )
}
