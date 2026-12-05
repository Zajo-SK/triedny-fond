import { collectionSummary, fundBalance } from '../../src/domain/ledger'
import type { Repo } from '../../src/data/repo'

const D = '2026-12-04'

export function runRepoContract(label: string, make: () => Promise<Repo> | Repo) {
  describe(`Repo contract: ${label}`, () => {
    async function setup(kids = 3) {
      const repo = await make()
      const [a, b] = await repo.listFunds()
      const students = []
      for (let i = 0; i < kids; i++) students.push(await repo.addStudent(`Žiak ${i}`))
      const c = await repo.createCollection({
        name: 'Výlet', centsPerChild: 750, fundId: b.id, studentIds: students.map((s) => s.id),
      })
      return { repo, trFund: a, teFund: b, students, c }
    }

    test('collections carry a createdAt and later ones sort after earlier ones', async () => {
      const { repo, trFund, students } = await setup(1)
      await repo.createCollection({ name: 'Druhá', centsPerChild: 100, fundId: trFund.id, studentIds: [students[0].id] })
      const list = await repo.listCollections()
      expect(list.every((c) => typeof c.createdAt === 'string' && c.createdAt.length > 0)).toBe(true)
      const sorted = [...list].sort((a, b) => a.createdAt.localeCompare(b.createdAt))
      expect(sorted.map((c) => c.name)).toEqual(['Výlet', 'Druhá'])
    })

    test('has two funds', async () => {
      const repo = await make()
      expect((await repo.listFunds()).map((f) => f.name)).toEqual(['Tr. fond', 'Terénne dni'])
    })

    test('setPayment twice creates exactly one income', async () => {
      const { repo, students, c } = await setup()
      await repo.setPayment(c.id, students[0].id, true, D)
      await repo.setPayment(c.id, students[0].id, true, D)
      const txs = (await repo.listTx()).filter((t) => t.collectionId === c.id)
      expect(txs).toHaveLength(1)
      expect(txs[0]).toMatchObject({ kind: 'income', cents: 750, source: 'payment', studentId: students[0].id })
    })

    test('unticking removes the income', async () => {
      const { repo, students, c } = await setup()
      await repo.setPayment(c.id, students[0].id, true, D)
      await repo.setPayment(c.id, students[0].id, false, D)
      expect(await repo.listTx()).toHaveLength(0)
    })

    test('unticking in a closed collection throws collection-closed', async () => {
      const { repo, students, c } = await setup()
      await repo.setPayment(c.id, students[0].id, true, D)
      await repo.closeCollection(c.id, null, D)
      await expect(repo.setPayment(c.id, students[0].id, false, D)).rejects.toThrow('collection-closed')
    })

    async function spec() {
      const s = await setup(20)
      for (const st of s.students) await s.repo.setPayment(s.c.id, st.id, true, D)
      await s.repo.addExpense({ fundId: s.teFund.id, cents: 14000, date: D, description: 'Vstupné', collectionId: s.c.id })
      return s
    }

    test('closing with transfer keeps both fund balances consistent', async () => {
      const { repo, c, trFund, teFund } = await spec()
      await repo.closeCollection(c.id, { toFundId: trFund.id, cents: 1000, date: D }, D)
      const txs = await repo.listTx()
      expect(fundBalance(txs, teFund.id)).toBe(0)
      expect(fundBalance(txs, trFund.id)).toBe(1000)
      const pair = txs.filter((t) => t.source === 'transfer')
      expect(pair).toHaveLength(2)
      expect(pair[0].transferId).toBe(pair[1].transferId)
      expect(pair[0].transferId).not.toBeNull()
      const cc = (await repo.listCollections())[0]
      expect(cc.closedAt).not.toBeNull()
      expect(collectionSummary(cc, txs).surplus).toBe(1000)
    })

    test('transfer to the same fund throws same-fund', async () => {
      const { repo, c, teFund } = await spec()
      await expect(repo.closeCollection(c.id, { toFundId: teFund.id, cents: 1000, date: D }, D)).rejects.toThrow('same-fund')
    })

    test('transfer above surplus or non-positive throws invalid-amount', async () => {
      const { repo, c, trFund } = await spec()
      await expect(repo.closeCollection(c.id, { toFundId: trFund.id, cents: 1001, date: D }, D)).rejects.toThrow('invalid-amount')
      await expect(repo.closeCollection(c.id, { toFundId: trFund.id, cents: 0, date: D }, D)).rejects.toThrow('invalid-amount')
    })

    test('closing twice throws already-closed', async () => {
      const { repo, c, trFund } = await spec()
      await repo.closeCollection(c.id, { toFundId: trFund.id, cents: 1000, date: D }, D)
      await expect(repo.closeCollection(c.id, null, D)).rejects.toThrow('already-closed')
    })

    test('failed close leaves collection open and writes nothing', async () => {
      const { repo, c, trFund } = await spec()
      const before = (await repo.listTx()).length
      await expect(repo.closeCollection(c.id, { toFundId: trFund.id, cents: 5000, date: D }, D)).rejects.toThrow()
      expect((await repo.listTx()).length).toBe(before)
      expect((await repo.listCollections())[0].closedAt).toBeNull()
    })

    test('deleteExpense removes its receipts too', async () => {
      const { repo, teFund } = await setup()
      const e = await repo.addExpense({ fundId: teFund.id, cents: 500, date: D, description: 'Lístky', collectionId: null })
      await repo.addReceipt(e.id, new Blob(['x']))
      expect(await repo.listReceipts(e.id)).toHaveLength(1)
      await repo.deleteExpense(e.id)
      expect(await repo.listReceipts(e.id)).toHaveLength(0)
      expect(await repo.listTx()).toHaveLength(0)
    })

    test('payments and transfers are not deletable as expenses', async () => {
      const { repo, students, c, trFund } = await spec()
      await repo.closeCollection(c.id, { toFundId: trFund.id, cents: 1000, date: D }, D)
      const protectedTx = (await repo.listTx()).filter((t) => t.source !== 'manual')
      for (const t of protectedTx) await expect(repo.deleteExpense(t.id)).rejects.toThrow('not-deletable')
      expect(students.length).toBe(20)
    })

    test('archived student who paid stays in collection totals', async () => {
      const { repo, students, c } = await setup()
      await repo.setPayment(c.id, students[0].id, true, D)
      await repo.setStudentArchived(students[0].id, true)
      const cc = (await repo.listCollections())[0]
      const s = collectionSummary(cc, await repo.listTx())
      expect(s.paidIds).toEqual([students[0].id])
      expect((await repo.listStudents()).find((x) => x.id === students[0].id)?.archived).toBe(true)
    })

    test('manual income with a student name is stored', async () => {
      const { repo, trFund, students } = await setup()
      const t = await repo.addIncome({ fundId: trFund.id, cents: 2000, date: D, description: 'Príspevok', studentId: students[0].id })
      expect(t).toMatchObject({ kind: 'income', source: 'manual', studentId: students[0].id })
    })
    describe('updateCollection / deleteCollection', () => {
      const patchOf = (c: { name: string; centsPerChild: number; fundId: string; studentIds: string[] }) => ({
        name: c.name, centsPerChild: c.centsPerChild, fundId: c.fundId, studentIds: c.studentIds,
      })

      test('renames and adds a student even after payments', async () => {
        const { repo, students, c } = await setup(2)
        await repo.setPayment(c.id, students[0].id, true, D)
        const extra = await repo.addStudent('Nový')
        const u = await repo.updateCollection(c.id, { ...patchOf(c), name: 'Výlet 2', studentIds: [...c.studentIds, extra.id] })
        expect(u.name).toBe('Výlet 2')
        const [stored] = await repo.listCollections()
        expect(stored.studentIds).toHaveLength(3)
      })

      test('changing amount or fund after a payment is rejected (has-payments)', async () => {
        const { repo, students, c, trFund } = await setup(2)
        await repo.setPayment(c.id, students[0].id, true, D)
        await expect(repo.updateCollection(c.id, { ...patchOf(c), centsPerChild: 800 })).rejects.toThrow('has-payments')
        await expect(repo.updateCollection(c.id, { ...patchOf(c), fundId: trFund.id })).rejects.toThrow('has-payments')
        expect((await repo.listCollections())[0].centsPerChild).toBe(750)
      })

      test('changing amount with no payments works and expected follows', async () => {
        const { repo, c } = await setup(2)
        await repo.updateCollection(c.id, { ...patchOf(c), centsPerChild: 800 })
        const cc = (await repo.listCollections())[0]
        expect(collectionSummary(cc, await repo.listTx()).expected).toBe(1600)
      })

      test('removing a paid student is rejected, an unpaid one works', async () => {
        const { repo, students, c } = await setup(3)
        await repo.setPayment(c.id, students[0].id, true, D)
        await expect(repo.updateCollection(c.id, { ...patchOf(c), studentIds: [students[1].id, students[2].id] })).rejects.toThrow('student-paid')
        await repo.updateCollection(c.id, { ...patchOf(c), studentIds: [students[0].id, students[1].id] })
        expect((await repo.listCollections())[0].studentIds.sort()).toEqual([students[0].id, students[1].id].sort())
      })

      test('closed collection cannot be edited', async () => {
        const { repo, c } = await setup(2)
        await repo.closeCollection(c.id, null, D)
        await expect(repo.updateCollection(c.id, { ...patchOf(c), name: 'X' })).rejects.toThrow('collection-closed')
      })

      test('invalid input is rejected', async () => {
        const { repo, c } = await setup(2)
        await expect(repo.updateCollection(c.id, { ...patchOf(c), name: '  ' })).rejects.toThrow('invalid')
        await expect(repo.updateCollection(c.id, { ...patchOf(c), centsPerChild: 0 })).rejects.toThrow('invalid')
        await expect(repo.updateCollection(c.id, { ...patchOf(c), studentIds: [] })).rejects.toThrow('invalid')
      })

      test('deleteCollection removes an empty collection', async () => {
        const { repo, c } = await setup(2)
        await repo.deleteCollection(c.id)
        expect(await repo.listCollections()).toHaveLength(0)
      })

      test('deleteCollection is rejected with a payment, an expense or a transfer', async () => {
        const a = await setup(2)
        await a.repo.setPayment(a.c.id, a.students[0].id, true, D)
        await expect(a.repo.deleteCollection(a.c.id)).rejects.toThrow('has-transactions')

        const b = await setup(2)
        await b.repo.addExpense({ fundId: b.teFund.id, cents: 500, date: D, description: 'Lístky', collectionId: b.c.id })
        await expect(b.repo.deleteCollection(b.c.id)).rejects.toThrow('has-transactions')

        const t = await setup(2)
        await t.repo.setPayment(t.c.id, t.students[0].id, true, D)
        await t.repo.closeCollection(t.c.id, { toFundId: t.trFund.id, cents: 100, date: D }, D)
        await expect(t.repo.deleteCollection(t.c.id)).rejects.toThrow('has-transactions')
        expect(await t.repo.listCollections()).toHaveLength(1)
      })
    })
  })
}
