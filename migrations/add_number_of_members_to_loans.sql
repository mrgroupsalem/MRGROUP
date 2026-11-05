-- Migration: Add number_of_members column to public.loans
-- Fixes schema cache error in EditLoanForm when updating loan details.

ALTER TABLE public.loans 
ADD COLUMN IF NOT EXISTS number_of_members INTEGER DEFAULT 1;

-- Refresh schema cache comment (PostgREST automatically reloads on schema changes)
COMMENT ON COLUMN public.loans.number_of_members IS 'Number of members associated with this loan (defaults to 1 for individual borrower)';

