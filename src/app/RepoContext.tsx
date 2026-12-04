import { createContext, useContext, type ReactNode } from 'react'
import type { Repo } from '../data/repo'

const Ctx = createContext<Repo | null>(null)

export function RepoProvider({ repo, children }: { repo: Repo; children: ReactNode }) {
  return <Ctx.Provider value={repo}>{children}</Ctx.Provider>
}

export function useRepo(): Repo {
  const r = useContext(Ctx)
  if (!r) throw new Error('RepoProvider missing')
  return r
}
