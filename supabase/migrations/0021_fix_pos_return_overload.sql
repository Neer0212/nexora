-- Migration 0021: Remove obsolete 3-arg process_pos_return overload
-- ==================================================================
-- Background:
--   0007_pos_hardening.sql  created: process_pos_return(uuid, uuid, text)
--   0014_harden_returns.sql created: process_pos_return(uuid, uuid, text DEFAULT ..., uuid DEFAULT NULL)
--
-- The 3-arg signature is a strict subset of the 4-arg signature. When PostgREST
-- (or any caller) invokes process_pos_return with 3 positional arguments, the
-- planner sees two matching overloads and raises:
--   "Could not choose a best candidate function between: ..."
-- This breaks the POS returns API endpoint entirely.
--
-- Fix: drop the original 3-arg version; keep the canonical 4-arg (0014) version
-- which accepts 2–4 arguments via its DEFAULT clauses and is therefore fully
-- backward-compatible.
--
-- Idempotent: DROP FUNCTION IF EXISTS is safe on re-run.

DROP FUNCTION IF EXISTS public.process_pos_return(uuid, uuid, text);

-- Harden the surviving 4-arg function: explicit ownership, grants, and
-- a fixed search_path to prevent search-path injection.
ALTER FUNCTION public.process_pos_return(uuid, uuid, text, uuid)
  SET search_path = public, pg_catalog;

-- Ensure only authenticated callers may execute it (revoke from PUBLIC first
-- to clear any implicit grants, then grant to authenticated role).
REVOKE ALL ON FUNCTION public.process_pos_return(uuid, uuid, text, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.process_pos_return(uuid, uuid, text, uuid) TO authenticated;
