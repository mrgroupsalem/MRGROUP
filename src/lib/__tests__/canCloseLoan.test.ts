import { canCloseLoan, calculateLoanTotalPayable } from '../loanValidation'
import { generateDueSchedule } from '../dueSchedule'
import { Loan, Collection } from '@/types'

// Mock minimal loan matching the user request
const mockLoan: Partial<Loan> & { id: string } = {
  id: 'loan-123',
  loan_id_display: 'LN-00123',
  customer_id: 'cust-456',
  amount: 20000,
  interest_rate: '8.33',
  number_of_weeks: 15,
  weekly_batch: 'tuesday',
  start_date: '2026-10-06',
  status: 'active',
}

console.log('--- Running canCloseLoan unit tests ---')

// Test 1: Total payable calculation
const totalPayable = calculateLoanTotalPayable(mockLoan)
// emi = round(20000 * 8.33 / 100) = round(1666) = 1666.
// totalPayable = 1666 * 15 = 24990.
if (totalPayable !== 24990) {
  throw new Error(`Test 1 Failed: Expected totalPayable 24990, got ${totalPayable}`)
}
console.log('✓ Test 1 Passed: Total payable correctly calculated as ₹24,990')

// Test 2: User prompt exact scenario - ₹1,666 collected, ₹23,324 balance, 14 dues pending
const singleCollection: Collection[] = [
  {
    id: 'coll-1',
    loan_id: 'loan-123',
    customer_id: 'cust-456',
    amount_collected: 1666,
    due_date: '2026-10-13',
    collection_date: '2026-10-13',
    status: 'completed',
    created_at: '2026-10-13T10:00:00Z',
  } as Collection,
]

const result1 = canCloseLoan(mockLoan, singleCollection, new Date('2026-11-05'))
if (result1.canClose !== false) {
  throw new Error('Test 2 Failed: Loan with 14 dues pending should not be closable')
}
if (result1.totalPayable !== 24990) {
  throw new Error(`Test 2 Failed: Expected totalPayable 24990, got ${result1.totalPayable}`)
}
if (result1.totalCollected !== 1666) {
  throw new Error(`Test 2 Failed: Expected totalCollected 1666, got ${result1.totalCollected}`)
}
if (result1.balance !== 23324) {
  throw new Error(`Test 2 Failed: Expected balance 23324, got ${result1.balance}`)
}
if (result1.pendingDuesCount !== 14) {
  throw new Error(`Test 2 Failed: Expected pendingDuesCount 14, got ${result1.pendingDuesCount}`)
}
const expectedReason = 'Cannot close. Total payable ₹24,990 · Collected ₹1,666 · Balance ₹23,324 · 14 dues pending'
if (result1.reason !== expectedReason) {
  throw new Error(`Test 2 Failed: Reason mismatch.\nExpected: "${expectedReason}"\nGot:      "${result1.reason}"`)
}
console.log('✓ Test 2 Passed: Exact prompt scenario blocked with precise reason string')

// Test 3: Fully paid loan - balance 0
const schedule = generateDueSchedule('2026-10-06', 'tuesday', 15)
const fullCollections: Collection[] = schedule.map((dueDate, i) => ({
  id: `coll-${i + 1}`,
  loan_id: 'loan-123',
  customer_id: 'cust-456',
  amount_collected: 1666,
  due_date: dueDate,
  collection_date: dueDate,
  status: 'completed',
  created_at: '2026-10-13T10:00:00Z',
} as Collection))

const resultFull = canCloseLoan(mockLoan, fullCollections, new Date('2027-02-01'))
if (resultFull.canClose !== true) {
  throw new Error(`Test 3 Failed: Fully paid loan should be closable, reason: ${resultFull.reason}`)
}
if (resultFull.balance !== 0) {
  throw new Error(`Test 3 Failed: Expected balance 0, got ${resultFull.balance}`)
}
console.log('✓ Test 3 Passed: Fully paid loan is allowed to close')

// Test 4: ₹5 tolerance - ₹24,986 collected (difference is ₹4 <= ₹5 tolerance)
const toleranceCollections: Collection[] = [
  {
    id: 'coll-tol',
    loan_id: 'loan-123',
    customer_id: 'cust-456',
    amount_collected: 24986,
    due_date: '2026-10-13',
    collection_date: '2026-10-13',
    status: 'completed',
    created_at: '2026-10-13T10:00:00Z',
  } as Collection,
]

const resultTol = canCloseLoan(mockLoan, toleranceCollections, new Date('2026-10-13'))
if (resultTol.canClose !== true) {
  throw new Error(`Test 4 Failed: ₹24,986 collected (within ₹5 of ₹24,990) should be closable`)
}
console.log('✓ Test 4 Passed: ₹5 tolerance allows closing')

// Test 5: Outside tolerance - ₹24,980 collected (difference is ₹10 > ₹5)
const outsideTolCollections: Collection[] = [
  {
    id: 'coll-out',
    loan_id: 'loan-123',
    customer_id: 'cust-456',
    amount_collected: 24980,
    due_date: '2026-10-13',
    collection_date: '2026-10-13',
    status: 'completed',
    created_at: '2026-10-13T10:00:00Z',
  } as Collection,
]

const resultOut = canCloseLoan(mockLoan, outsideTolCollections, new Date('2026-10-13'))
if (resultOut.canClose !== false) {
  throw new Error('Test 5 Failed: ₹10 difference should NOT be closable')
}
console.log('✓ Test 5 Passed: Outside ₹5 tolerance is strictly blocked')

console.log('=== ALL 5 canCloseLoan UNIT TESTS PASSED SUCCESSFULLY! ===')
