import { render } from '@testing-library/react'
import type { ReactElement } from 'react'
import { createMemoryRepo } from '../../src/data/memoryRepo'
import type { Repo } from '../../src/data/repo'
import { RepoProvider } from '../../src/app/RepoContext'

export function renderWithRepo(ui: ReactElement, repo: Repo = createMemoryRepo()) {
  return { repo, ...render(<RepoProvider repo={repo}>{ui}</RepoProvider>) }
}
