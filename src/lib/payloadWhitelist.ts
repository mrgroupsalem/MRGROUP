/**
 * Database Table Payload Whitelists & Sanitizer
 * Prevents PostgREST schema cache errors by ensuring only real, confirmed database columns are updated.
 */

// Confirmed columns of public.loans (as verified against live schema)
export const ALLOWED_LOAN_COLUMNS = [
  'amount',
  'interest_rate',
  'number_of_weeks',
  'number_of_members', // Pending migration
  'team_leader_id',
  'weekly_batch',
  'loan_purpose',
  'start_date',
  'end_date',
  'status',
  'updated_at',
  'customer_bank_name',
  'account_number',
  'ifsc_code',
  'loan_id_display',
  'photo_url',
  'previous_loan_id',
  'renewal_notes',
  'renewed_at',
] as const

export type AllowedLoanColumn = (typeof ALLOWED_LOAN_COLUMNS)[number]

// Confirmed columns of public.customers (as verified against live schema)
export const ALLOWED_CUSTOMER_COLUMNS = [
  'name',
  'phone',
  'customer_id_display',
  'relationship',
  'aadhaar_number',
  'pan_number',
  'address',
  'latitude',
  'longitude',
  'additional_mobile_1',
  'additional_mobile_1_name',
  'additional_mobile_1_relationship',
  'additional_mobile_2',
  'additional_mobile_2_name',
  'additional_mobile_2_relationship',
  'photo_url',
  'updated_at',
  'is_verified',
  'is_mobile_verified',
] as const

export type AllowedCustomerColumn = (typeof ALLOWED_CUSTOMER_COLUMNS)[number]

/**
 * Strips all keys not in the allowedColumns whitelist.
 * Undefined values are omitted to avoid overwriting existing values.
 */
export function sanitizePayload<T extends Record<string, any>>(
  source: Record<string, any>,
  allowedColumns: readonly string[]
): Partial<T> {
  const sanitized: Record<string, any> = {}
  for (const col of allowedColumns) {
    if (source[col] !== undefined) {
      sanitized[col] = source[col]
    }
  }
  return sanitized as Partial<T>
}

/**
 * Extracts failing column name from Postgres/PostgREST error messages if any.
 */
export function extractFailingColumnFromError(error: any): string | null {
  if (!error) return null
  const msg = error.message || String(error)
  const match =
    msg.match(/Could not find the '([^']+)' column/) ||
    msg.match(/column [^.]+?\.([a-zA-Z0-9_]+) does not exist/) ||
    msg.match(/column "([a-zA-Z0-9_]+)" of relation/)
  return match ? match[1] : null
}

