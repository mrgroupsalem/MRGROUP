import {
  ALLOWED_LOAN_COLUMNS,
  ALLOWED_CUSTOMER_COLUMNS,
  sanitizePayload,
  extractFailingColumnFromError,
} from '../payloadWhitelist'

console.log('--- Running Payload Whitelist & Sanitizer Tests ---')

// Test 1: Sanitize loans payload filters extraneous keys
const dirtyLoanData = {
  amount: 25000,
  interest_rate: '8.33',
  number_of_weeks: 15,
  number_of_members: 1,
  weekly_batch: 'tuesday',
  start_date: '2026-10-06',
  status: 'active',
  // Extraneous keys that do not belong to loans table:
  customer_name: 'John Doe',
  mobile_number: '9876543210',
  photoPreview: 'blob://...',
  isSaving: true,
  otpCode: '1234',
  randomField: 'forbidden',
}

const sanitizedLoan = sanitizePayload(dirtyLoanData, ALLOWED_LOAN_COLUMNS)

if ('customer_name' in sanitizedLoan || 'randomField' in sanitizedLoan || 'otpCode' in sanitizedLoan) {
  throw new Error('Test 1 Failed: Sanitizer failed to strip extraneous loan fields')
}
if (sanitizedLoan.amount !== 25000 || sanitizedLoan.status !== 'active') {
  throw new Error('Test 1 Failed: Allowed fields were not preserved')
}
console.log('✓ Test 1 Passed: Loan payload sanitizer correctly stripped all non-whitelisted keys')

// Test 2: Sanitize customers payload
const dirtyCustomerData = {
  name: 'Rani K',
  phone: '9876543210',
  address: 'No 12 Anna Nagar',
  aadhaar_number: '1234-5678-9012',
  // Extraneous keys
  amount: 20000,
  weekly_batch: 'tuesday',
  isVerifiedUI: true,
}

const sanitizedCust = sanitizePayload(dirtyCustomerData, ALLOWED_CUSTOMER_COLUMNS)

if ('amount' in sanitizedCust || 'weekly_batch' in sanitizedCust || 'isVerifiedUI' in sanitizedCust) {
  throw new Error('Test 2 Failed: Sanitizer failed to strip non-customer fields')
}
if (sanitizedCust.name !== 'Rani K' || sanitizedCust.phone !== '9876543210') {
  throw new Error('Test 2 Failed: Allowed customer fields were not preserved')
}
console.log('✓ Test 2 Passed: Customer payload sanitizer correctly preserved only customer columns')

// Test 3: Error parser correctly extracts missing column name
const error1 = { message: "Could not find the 'number_of_members' column of 'loans' in the schema cache" }
const col1 = extractFailingColumnFromError(error1)
if (col1 !== 'number_of_members') {
  throw new Error(`Test 3 Failed: Expected 'number_of_members', got '${col1}'`)
}

const error2 = { message: 'column loans.disbursement_date does not exist' }
const col2 = extractFailingColumnFromError(error2)
if (col2 !== 'disbursement_date') {
  throw new Error(`Test 3 Failed: Expected 'disbursement_date', got '${col2}'`)
}
console.log('✓ Test 3 Passed: Error parser extracted exact failing column names')

console.log('=== ALL PAYLOAD WHITELIST TESTS PASSED SUCCESSFULLY! ===')

