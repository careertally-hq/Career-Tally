-- Synthetic Beta Fixtures (Zero PII / Zero Real Employer Data)
BEGIN;

INSERT INTO public.beta_feedback (tester_id, stage, rating, category, notes)
VALUES
  ('tester-alpha', 'intake', 5, 'ux', 'Synthetic onboarding smoke check passed.'),
  ('tester-beta',  'render', 4, 'pdf', 'Synthetic Onyx layout verified clean.');

COMMIT;
