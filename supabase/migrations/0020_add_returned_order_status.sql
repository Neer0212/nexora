-- Migration 0020: Add 'returned' value to order_status enum
-- ============================================================
-- PostgreSQL restriction: ALTER TYPE ... ADD VALUE cannot be used inside
-- a transaction that also uses the new value in the same statement.
-- This migration must therefore be a standalone DDL statement.
--
-- Idempotent: IF NOT EXISTS prevents failure on re-run.

ALTER TYPE public.order_status ADD VALUE IF NOT EXISTS 'returned';
