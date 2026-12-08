import type { Collection, Fund, Student, Tx } from '../domain/types'

export type Receipt = { id: string; url: string }

export type CloseTransfer = { toFundId: string; cents: number; date: string }

export interface Repo {
  listFunds(): Promise<Fund[]>

  listStudents(): Promise<Student[]>
  addStudent(name: string): Promise<Student>
  renameStudent(id: string, name: string): Promise<void>
  setStudentArchived(id: string, archived: boolean): Promise<void>

  listCollections(): Promise<Collection[]>
  createCollection(i: { name: string; centsPerChild: number; fundId: string; studentIds: string[] }): Promise<Collection>
  /** Full replacement. Errors: 'collection-closed' | 'has-payments' (amount/fund change after a payment)
   *  | 'student-paid' (removed student has paid) | 'invalid'. */
  updateCollection(id: string, patch: { name: string; centsPerChild: number; fundId: string; studentIds: string[] }): Promise<Collection>
  /** Error 'has-transactions' when any payment, expense or transfer references the collection. */
  deleteCollection(id: string): Promise<void>

  listTx(): Promise<Tx[]>
  /** Idempotent. Un-paying in a closed collection throws Error('collection-closed'). */
  setPayment(collectionId: string, studentId: string, paid: boolean, date: string): Promise<void>

  addExpense(i: { fundId: string; cents: number; date: string; description: string; collectionId: string | null }): Promise<Tx>
  updateExpense(id: string, patch: Partial<Pick<Tx, 'cents' | 'date' | 'description' | 'fundId' | 'collectionId'>>): Promise<void>
  /** Also deletes its receipts. Throws Error('not-deletable') for payments and transfers. */
  deleteExpense(id: string): Promise<void>
  addIncome(i: { fundId: string; cents: number; date: string; description: string; studentId: string | null }): Promise<Tx>
  /** Only manual incomes. Throws Error('not-editable') for payments and transfers. */
  updateIncome(id: string, patch: { fundId: string; cents: number; date: string; description: string; studentId: string | null }): Promise<void>
  /** Only manual incomes. Throws Error('not-deletable') for payments and transfers. */
  deleteIncome(id: string): Promise<void>

  /** Closes the collection; with a transfer, writes a linked expense+income pair.
   *  Errors: 'same-fund' | 'already-closed' | 'invalid-amount'. Pass null to close without transfer. */
  closeCollection(collectionId: string, transfer: CloseTransfer | null, date: string): Promise<void>

  addReceipt(txId: string, file: Blob): Promise<void>
  listReceipts(txId: string): Promise<Receipt[]>
  deleteReceipt(id: string): Promise<void>
}
