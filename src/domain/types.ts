export type Tx = {
  id: string
  fundId: string
  kind: 'income' | 'expense'
  cents: number
  date: string // YYYY-MM-DD
  description: string
  studentId: string | null
  collectionId: string | null
  source: 'payment' | 'manual' | 'transfer'
  transferId: string | null
}

export type Student = { id: string; name: string; archived: boolean }

export type Collection = {
  id: string
  name: string
  centsPerChild: number
  fundId: string
  closedAt: string | null
  createdAt: string // ISO timestamp
  studentIds: string[]
}

export type Fund = { id: string; name: string }
