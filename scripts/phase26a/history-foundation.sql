-- Synthetic original-0001 fixtures; no production or staging data.
INSERT INTO auth.users(id,email) VALUES
 ('90000000-0000-4000-8000-000000000001','historical-owner@example.invalid'),
 ('90000000-0000-4000-8000-000000000002','historical-member@example.invalid');
INSERT INTO public.businesses(id,name,slug) VALUES ('90000000-0000-4000-8000-000000000100','Historical tenant','phase26a-history');
INSERT INTO public.business_users(business_id,user_id,role) VALUES
 ('90000000-0000-4000-8000-000000000100','90000000-0000-4000-8000-000000000001','owner'),
 ('90000000-0000-4000-8000-000000000100','90000000-0000-4000-8000-000000000002','member');
INSERT INTO public.recommendations(id,business_id,title,reason,evidence,confidence,status) VALUES
 ('90000000-0000-4000-8000-000000000201','90000000-0000-4000-8000-000000000100','Unicode café ☕','Historical reason','{"old":"object","nested":{"value":2}}',NULL,'accepted'),
 ('90000000-0000-4000-8000-000000000202','90000000-0000-4000-8000-000000000100','Reviewed title','Old reviewed','{}',NULL,'reviewed'),
 ('90000000-0000-4000-8000-000000000203','90000000-0000-4000-8000-000000000100','New title','Old new','{"legacy":true}',NULL,'new'),
 ('90000000-0000-4000-8000-000000000204','90000000-0000-4000-8000-000000000100','Dismissed title','Old dismissal','[]',55,'dismissed');
INSERT INTO public.products(id,business_id,name,sku,unit_cost,selling_price) VALUES
 ('90000000-0000-4000-8000-000000000301','90000000-0000-4000-8000-000000000100','Historical tracked','HIST',3,10),
 ('90000000-0000-4000-8000-000000000302','90000000-0000-4000-8000-000000000100','Unknown cost and stock','UNKNOWN',NULL,NULL);
INSERT INTO public.suppliers(id,business_id,name) VALUES ('90000000-0000-4000-8000-000000000401','90000000-0000-4000-8000-000000000100','Historical supplier');
INSERT INTO public.expenses(id,business_id,category,amount,expense_date,description) VALUES
 ('90000000-0000-4000-8000-000000000501','90000000-0000-4000-8000-000000000100','legacy/unusual',0,'2020-01-01',NULL);
