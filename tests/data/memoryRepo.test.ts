import { createMemoryRepo } from '../../src/data/memoryRepo'
import { runRepoContract } from './contract'

runRepoContract('memory', () => createMemoryRepo())
