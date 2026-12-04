import { useCallback, useEffect, useState } from 'react'
import type { Collection, Fund, Student, Tx } from '../domain/types'
import { useRepo } from './RepoContext'

export type Data = { funds: Fund[]; students: Student[]; collections: Collection[]; txs: Tx[] }

export function useData() {
  const repo = useRepo()
  const [data, setData] = useState<Data | null>(null)
  const reload = useCallback(async () => {
    const [funds, students, collections, txs] = await Promise.all([
      repo.listFunds(), repo.listStudents(), repo.listCollections(), repo.listTx(),
    ])
    setData({ funds, students, collections, txs })
  }, [repo])
  useEffect(() => { void reload() }, [reload])
  return { data, reload }
}
