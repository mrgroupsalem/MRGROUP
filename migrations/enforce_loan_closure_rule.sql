-- Migration: Enforce Loan Close Rule on Database Level
-- A loan cannot have status = 'closed' unless total collected >= total payable (with Rs. 5 tolerance).
-- Safe: Does NOT affect existing closed loans. Allows reopening (closed -> active/pending) anytime.

CREATE OR REPLACE FUNCTION public.validate_loan_closure()
RETURNS TRIGGER AS $$
DECLARE
    v_emi NUMERIC;
    v_total_payable NUMERIC;
    v_total_collected NUMERIC;
BEGIN
    -- 1. ONLY enforce when status changes TO 'closed' from a non-closed status
    -- Reopening (closed -> active/pending) or updating other fields on already closed loans is ALWAYS allowed
    IF NEW.status = 'closed' AND (OLD.status IS DISTINCT FROM 'closed') THEN
        -- Formula matches the application: weekly_emi = round((amount * interest_rate) / 100)
        -- total_payable = weekly_emi * number_of_weeks
        v_emi := ROUND((NEW.amount * COALESCE(NULLIF(NEW.interest_rate, '')::NUMERIC, 8.33)) / 100);
        v_total_payable := v_emi * COALESCE(NEW.number_of_weeks, 15);

        -- Sum all collected payments for this loan
        SELECT COALESCE(SUM(amount_collected), 0)
        INTO v_total_collected
        FROM public.collections
        WHERE loan_id = NEW.id;

        -- Enforce with Rs. 5 tolerance to account for any fractional rounding
        IF v_total_collected < (v_total_payable - 5) THEN
            RAISE EXCEPTION 'Cannot close loan %: Total collected (₹%) is less than Total Payable (₹%). Outstanding balance: ₹%',
                COALESCE(NEW.loan_id_display, NEW.id::text),
                v_total_collected,
                v_total_payable,
                (v_total_payable - v_total_collected);
        END IF;
    END IF;

    -- 2. Audit timestamp when status changes
    IF NEW.status IS DISTINCT FROM OLD.status THEN
        NEW.updated_at := NOW();
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Re-create trigger safely
DROP TRIGGER IF EXISTS trg_validate_loan_closure ON public.loans;

CREATE TRIGGER trg_validate_loan_closure
    BEFORE UPDATE OF status ON public.loans
    FOR EACH ROW
    EXECUTE FUNCTION public.validate_loan_closure();

