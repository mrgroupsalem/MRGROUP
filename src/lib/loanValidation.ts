import { Loan, Collection } from '@/types'
import { calculateEMI, getPendingDueBreakdown } from './pendingBreakdown'

export interface LoanCloseValidationResult {
  canClose: boolean
  totalPayable: number
  totalCollected: number
  balance: number
  pendingDuesCount: number
  reason?: string
}

/**
 * Calculates total payable for a loan using the canonical application formula:
 * weekly_emi = round((amount * COALESCE(interest_rate, 8.33)) / 100)
 * total_payable = weekly_emi * number_of_weeks
 */
export function calculateLoanTotalPayable(loan: Partial<Loan>): number {
  const emi = calculateEMI(loan)
  const weeks = loan.number_of_weeks || 15
  return emi * weeks
}

/**
 * Validates whether a loan is eligible to be marked as 'closed'.
 *
 * Rules:
 * 1. Total collected must be >= (Total Payable - 5) [₹5 tolerance to match DB trigger].
 * 2. All past due installments (due_date <= today in IST) must be fully paid (0 pending dues).
 * 3. If balance remains, calculates exact remaining unpaid dues across tenure.
 */
export function canCloseLoan(
  loan: Partial<Loan> & { id: string; amount?: number; interest_rate?: string; number_of_weeks?: number },
  collections: Collection[] = [],
  referenceDate: Date = new Date()
): LoanCloseValidationResult {
  const emi = calculateEMI(loan)
  const weeks = loan.number_of_weeks || 15
  const totalPayable = emi * weeks

  // Sum collections for this specific loan
  const loanColls = (collections || []).filter((c) => c && c.loan_id === loan.id)
  const totalCollected = loanColls.reduce(
    (sum, c) => sum + (Number(c.amount_collected) || 0),
    0
  )

  const balance = Math.max(0, totalPayable - totalCollected)

  // Rs. 5 tolerance strictly mirrors the PostgreSQL trigger validate_loan_closure
  const isPaidInFull = totalCollected >= totalPayable - 5

  // Dues that are currently overdue or due today with remaining unpaid amount
  const pastPendingDues = isPaidInFull
    ? []
    : getPendingDueBreakdown(loan, collections, referenceDate)

  // Unpaid dues across the remaining schedule
  const unpaidTenureDues =
    isPaidInFull || emi <= 0
      ? 0
      : Math.ceil(Math.max(0, totalPayable - 5 - totalCollected) / emi)

  // The number of dues pending is the maximum between unpaid tenure dues and overdue dues
  const pendingDuesCount = Math.max(unpaidTenureDues, pastPendingDues.length)

  const canClose = isPaidInFull && pendingDuesCount === 0

  let reason: string | undefined
  if (!canClose) {
    reason = `Cannot close. Total payable ₹${totalPayable.toLocaleString('en-IN')} · Collected ₹${totalCollected.toLocaleString('en-IN')} · Balance ₹${balance.toLocaleString('en-IN')} · ${pendingDuesCount} ${pendingDuesCount === 1 ? 'due' : 'dues'} pending`
  }

  return {
    canClose,
    totalPayable,
    totalCollected,
    balance,
    pendingDuesCount,
    reason,
  }
}
