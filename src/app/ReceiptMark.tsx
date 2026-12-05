import { useEffect, useState } from 'react'
import { useRepo } from './RepoContext'

export function ReceiptMark({ txId }: { txId: string }) {
  const repo = useRepo()
  const [has, setHas] = useState(false)
  useEffect(() => { void repo.listReceipts(txId).then((r) => setHas(r.length > 0)) }, [repo, txId])
  return has ? <span aria-label="Má doklad" role="img">📎</span> : null
}
