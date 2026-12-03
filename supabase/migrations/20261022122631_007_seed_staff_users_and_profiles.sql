-- 1. Insert staff into auth.users
INSERT INTO auth.users (
  instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, is_super_admin, created_at, updated_at
) VALUES
  ('00000000-0000-0000-0000-000000000000', '757946e1-ad09-42ee-ae90-e3961dc2ec6b', 'authenticated', 'authenticated', 'zbs.sports@gmail.com', '$2a$10$90hq4IkfnPkfTkiZfALp2.sDpv0nVzpwdahg8KehKcOqkG27QnY4.', now(), '{"provider":"email","providers":["email"]}'::jsonb, '{"full_name":"Muhammad Hafeez","email_verified":true}'::jsonb, false, now(), now()),
  ('00000000-0000-0000-0000-000000000000', '3fc87ef4-6d51-48b3-9354-c8bc86fc47cf', 'authenticated', 'authenticated', 'shafiqh862@gmail.com', '$2a$10$u97FMLGDf5PKa7K6UxBguOtY1Ifv4NSpgKgLjuqYkfW2pdbNKnJum', now(), '{"provider":"email","providers":["email"]}'::jsonb, '{"full_name":"Hamza","email_verified":true}'::jsonb, false, now(), now()),
  ('00000000-0000-0000-0000-000000000000', '332956b9-3ed6-4903-90a8-6d1128a15505', 'authenticated', 'authenticated', 'usmannaeem0700016@gmail.com', '$2a$10$QtNJxKs9FcDuug2WqSSYjOHWoPUpZkCrKXYGh5eMZkIWtMTcfEthy', now(), '{"provider":"email","providers":["email"]}'::jsonb, '{"full_name":"Usman","email_verified":true}'::jsonb, false, now(), now()),
  ('00000000-0000-0000-0000-000000000000', '370233b1-095c-4a7d-817f-99365d7037f9', 'authenticated', 'authenticated', 'khanirtaza786@gmail.com', '$2a$10$Q6hZRbNPqA4039BAdg.4Beoz12od7fC7Rppxb1bBwC5icPT9v3liG', now(), '{"provider":"email","providers":["email"]}'::jsonb, '{"full_name":"Muhammad Umair","email_verified":true}'::jsonb, false, now(), now()),
  ('00000000-0000-0000-0000-000000000000', '27f37d24-e376-4349-8bf9-9df1a0d92b37', 'authenticated', 'authenticated', 'mi1810638@gmail.com', '$2a$10$VZNlQjA4L7htfARB3ZGLPuGm2e9nNdYyyivI33QlJ6zkXZneoVBVG', now(), '{"provider":"email","providers":["email"]}'::jsonb, '{"full_name":"Mubasher","email_verified":true}'::jsonb, false, now(), now()),
  ('00000000-0000-0000-0000-000000000000', '358625de-a670-4fb7-aa2f-b8f237f5fb39', 'authenticated', 'authenticated', 'ashfaq@gmail.com', '$2a$10$TBSbNALyxWKblcWEScJvM.tD0tg.n0dB2RsvzzBKBEHtmwsx9LibO', now(), '{"provider":"email","providers":["email"]}'::jsonb, '{"full_name":"Ashfaq","email_verified":true}'::jsonb, false, now(), now()),
  ('00000000-0000-0000-0000-000000000000', '77ff6ccf-e822-4e50-947c-0f9f594cf66d', 'authenticated', 'authenticated', 'alosabi300@gmail.com', '$2a$10$S5Y2IdFiubLD3f2c8tOYVO7a/QGDJYyqDsa5A3WT26N4naOrZxnGe', now(), '{"provider":"email","providers":["email"]}'::jsonb, '{"full_name":"Shahzaib","email_verified":true}'::jsonb, false, now(), now()),
  ('00000000-0000-0000-0000-000000000000', '19431ba9-397a-4131-99e6-c5cdc5c43d27', 'authenticated', 'authenticated', 'faizanumer3@gmail.com', '$2a$10$wsiFUbTVGa4hpEGLVb0UT.nDROBgqCY01yrf8kV0QsxUry9TYBruO', now(), '{"provider":"email","providers":["email"]}'::jsonb, '{"full_name":"Faizan","email_verified":true}'::jsonb, false, now(), now()),
  ('00000000-0000-0000-0000-000000000000', '8bd37771-69c7-498a-8927-b31a1b3e4e8c', 'authenticated', 'authenticated', 'hr834613@gmail.com', '$2a$10$XpD9HLy1L9STZloG/ms/K.0POvR/j/4EsUwZei.hBYascf0JTsm3a', now(), '{"provider":"email","providers":["email"]}'::jsonb, '{"full_name":"Hassan","email_verified":true}'::jsonb, false, now(), now())
ON CONFLICT (id) DO NOTHING;

-- 2. Insert into auth.identities (omitting generated 'email' column)
INSERT INTO auth.identities (id, provider_id, user_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
VALUES
  ('4eb3215e-2339-4f73-a79a-007ce580090b', '757946e1-ad09-42ee-ae90-e3961dc2ec6b', '757946e1-ad09-42ee-ae90-e3961dc2ec6b', '{"sub":"757946e1-ad09-42ee-ae90-e3961dc2ec6b","email":"zbs.sports@gmail.com"}'::jsonb, 'email', now(), now(), now()),
  ('e9029651-3af7-43ad-b5a6-c48746d7e2b5', '3fc87ef4-6d51-48b3-9354-c8bc86fc47cf', '3fc87ef4-6d51-48b3-9354-c8bc86fc47cf', '{"sub":"3fc87ef4-6d51-48b3-9354-c8bc86fc47cf","email":"shafiqh862@gmail.com"}'::jsonb, 'email', now(), now(), now()),
  ('5661f8f4-3a94-4ad1-b3c0-0e591d8a38e3', '332956b9-3ed6-4903-90a8-6d1128a15505', '332956b9-3ed6-4903-90a8-6d1128a15505', '{"sub":"332956b9-3ed6-4903-90a8-6d1128a15505","email":"usmannaeem0700016@gmail.com"}'::jsonb, 'email', now(), now(), now()),
  ('b00c017f-94c3-44bc-903e-c3432a1b3aec', '370233b1-095c-4a7d-817f-99365d7037f9', '370233b1-095c-4a7d-817f-99365d7037f9', '{"sub":"370233b1-095c-4a7d-817f-99365d7037f9","email":"khanirtaza786@gmail.com"}'::jsonb, 'email', now(), now(), now()),
  ('9d03fa40-88a9-49f6-b0e3-c769c0a50a89', '27f37d24-e376-4349-8bf9-9df1a0d92b37', '27f37d24-e376-4349-8bf9-9df1a0d92b37', '{"sub":"27f37d24-e376-4349-8bf9-9df1a0d92b37","email":"mi1810638@gmail.com"}'::jsonb, 'email', now(), now(), now()),
  ('b1db2fa3-6f36-4acc-8e56-4ca5fda35e10', '358625de-a670-4fb7-aa2f-b8f237f5fb39', '358625de-a670-4fb7-aa2f-b8f237f5fb39', '{"sub":"358625de-a670-4fb7-aa2f-b8f237f5fb39","email":"ashfaq@gmail.com"}'::jsonb, 'email', now(), now(), now()),
  ('a7d6f7cd-30db-4445-bdd8-7c89d67bf85f', '77ff6ccf-e822-4e50-947c-0f9f594cf66d', '77ff6ccf-e822-4e50-947c-0f9f594cf66d', '{"sub":"77ff6ccf-e822-4e50-947c-0f9f594cf66d","email":"alosabi300@gmail.com"}'::jsonb, 'email', now(), now(), now()),
  ('c826c5a9-924c-4f9a-b60b-942b566dc21e', '19431ba9-397a-4131-99e6-c5cdc5c43d27', '19431ba9-397a-4131-99e6-c5cdc5c43d27', '{"sub":"19431ba9-397a-4131-99e6-c5cdc5c43d27","email":"faizanumer3@gmail.com"}'::jsonb, 'email', now(), now(), now()),
  ('c2ec2a12-fba4-4e79-afa3-3d36456794b3', '8bd37771-69c7-498a-8927-b31a1b3e4e8c', '8bd37771-69c7-498a-8927-b31a1b3e4e8c', '{"sub":"8bd37771-69c7-498a-8927-b31a1b3e4e8c","email":"hr834613@gmail.com"}'::jsonb, 'email', now(), now(), now())
ON CONFLICT (id) DO NOTHING;

-- 3. Upsert staff into public.profiles
INSERT INTO public.profiles (id, email, full_name, role, active, department, title, home_role, allowed_roles)
VALUES
  ('757946e1-ad09-42ee-ae90-e3961dc2ec6b', 'zbs.sports@gmail.com', 'Muhammad Hafeez', 'owner', true, 'Executive Management', 'Owner & CEO', 'owner', ARRAY['owner', 'hamza', 'usman', 'umair', 'mubasher', 'ashfaq', 'supervisor', 'admin']::text[]),
  ('3fc87ef4-6d51-48b3-9354-c8bc86fc47cf', 'shafiqh862@gmail.com', 'Hamza', 'hamza', true, 'Operations & Planning', 'Operations Coordinator', 'hamza', ARRAY['hamza', 'supervisor']::text[]),
  ('332956b9-3ed6-4903-90a8-6d1128a15505', 'usmannaeem0700016@gmail.com', 'Usman', 'usman', true, 'Textile CAD Design', 'Design & Order Desk', 'usman', ARRAY['usman']::text[]),
  ('370233b1-095c-4a7d-817f-99365d7037f9', 'khanirtaza786@gmail.com', 'Muhammad Umair', 'umair', true, 'Commercials & Finance', 'Accounts & Commercials', 'umair', ARRAY['umair']::text[]),
  ('27f37d24-e376-4349-8bf9-9df1a0d92b37', 'mi1810638@gmail.com', 'Mubasher', 'mubasher', true, 'Manufacturing Plant', 'Production In-Charge', 'mubasher', ARRAY['mubasher', 'supervisor']::text[]),
  ('358625de-a670-4fb7-aa2f-b8f237f5fb39', 'ashfaq@gmail.com', 'Ashfaq', 'ashfaq', true, 'Quality Assurance', 'Quality Department Lead', 'ashfaq', ARRAY['ashfaq']::text[]),
  ('77ff6ccf-e822-4e50-947c-0f9f594cf66d', 'alosabi300@gmail.com', 'Shahzaib', 'usman', true, 'Design Department', 'CAD Pattern Designer', 'usman', ARRAY['usman']::text[]),
  ('19431ba9-397a-4131-99e6-c5cdc5c43d27', 'faizanumer3@gmail.com', 'Faizan', 'usman', true, 'Design Department', 'Design Specialist', 'usman', ARRAY['usman']::text[]),
  ('8bd37771-69c7-498a-8927-b31a1b3e4e8c', 'hr834613@gmail.com', 'Hassan', 'owner', true, 'Executive Management', 'Operations Director', 'owner', ARRAY['owner', 'hamza', 'usman', 'umair', 'mubasher', 'ashfaq', 'supervisor', 'admin']::text[])
ON CONFLICT (id) DO UPDATE SET
  full_name = EXCLUDED.full_name,
  role = EXCLUDED.role,
  active = EXCLUDED.active,
  department = EXCLUDED.department,
  title = EXCLUDED.title,
  home_role = EXCLUDED.home_role,
  allowed_roles = EXCLUDED.allowed_roles;

-- 4. Seed default notification rules
INSERT INTO public.notification_rules (event_type, target_role, enabled) VALUES
  ('emergency', 'hamza', true),
  ('emergency', 'owner', true),
  ('target_missed', 'hamza', true),
  ('target_missed', 'owner', true),
  ('qc_reject', 'mubasher', true),
  ('qc_reject', 'ashfaq', true),
  ('printing_complete', 'heatpress', true),
  ('heatTransfer_complete', 'cutter', true),
  ('cutting_complete', 'mubasher', true),
  ('stitching_complete', 'ashfaq', true),
  ('quality_complete', 'mubasher', true),
  ('dispatch_complete', 'umair', true)
ON CONFLICT (event_type, target_role) DO NOTHING;

-- 5. Seed default HRSG settings
INSERT INTO public.hrsg_settings (key, value) VALUES
  ('emergency_auto_alert', 'true'),
  ('sla_first_response_hours', '8'),
  ('sla_quote_validity_hours', '24')
ON CONFLICT (key) DO NOTHING;
