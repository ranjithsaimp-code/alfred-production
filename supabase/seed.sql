-- Replace this id with the profile id you use as ALFRED_OWNER_ID in Vercel.
insert into public.alfred_profiles (id, display_name, company_name)
values ('00000000-0000-0000-0000-000000000001', 'Sir', 'Norven')
on conflict (id) do nothing;

insert into public.alfred_tasks (user_id, title, owner, project, priority, source, due_text)
values
  ('00000000-0000-0000-0000-000000000001', 'Get cement delivery proof from Lotus site', 'Ramesh', 'Lotus Villas', 'high', 'Norven', 'Today 10:00 AM'),
  ('00000000-0000-0000-0000-000000000001', 'Follow up RA bill approval with client', 'You', 'Highway Package', 'medium', 'WhatsApp', 'Today 12:30 PM'),
  ('00000000-0000-0000-0000-000000000001', 'Check why Excavator 2 was idle yesterday', 'Suresh', 'Canal Works', 'high', 'Norven', 'Today 11:00 AM');

insert into public.alfred_memories (user_id, memory, memory_type, importance)
values
  ('00000000-0000-0000-0000-000000000001', 'Ramesh replies faster before 9:30 AM. Send critical site follow-ups early.', 'people', 80),
  ('00000000-0000-0000-0000-000000000001', 'Steel vendor delays increased after advance payment. Ask for dispatch proof before release.', 'vendor', 85),
  ('00000000-0000-0000-0000-000000000001', 'User prefers one-page morning briefs with money risks first, then site protocol gaps.', 'preference', 90);

insert into public.alfred_startup_actions (user_id, title, text, stage, rank)
values
  ('00000000-0000-0000-0000-000000000001', 'Fix Norven voice capture reliability', 'Use Agora Cloud Recording so two-way call audio is captured without compromise.', 'Must do before pilots', 1),
  ('00000000-0000-0000-0000-000000000001', 'Add Sarvam production transcription', 'Test Indian-language calls and mixed-language site conversations.', 'Voice moat', 2),
  ('00000000-0000-0000-0000-000000000001', 'Build WATI follow-up loop', 'Approved Alfred/Norven tasks should create WhatsApp messages and track replies.', 'CEO workflow', 3),
  ('00000000-0000-0000-0000-000000000001', 'Create ROI case study', 'Use your own company pilot to prove reduced missed decisions and idle cost.', 'Sales asset', 4);

insert into public.alfred_followup_rules (user_id, name, trigger, action, escalation_after_minutes)
values
  ('00000000-0000-0000-0000-000000000001', 'Proof required for site claims', 'task source is Norven and priority is high', 'Ask for photo, document, vehicle number, or timestamped evidence before closing.', 60),
  ('00000000-0000-0000-0000-000000000001', 'Ignored WhatsApp follow-up', 'draft sent and no reply received', 'Escalate to project manager and add item to morning brief.', 120);

insert into public.alfred_person_patterns (user_id, person_name, pattern, confidence, last_evidence)
values
  ('00000000-0000-0000-0000-000000000001', 'Ramesh', 'Responds faster before 9:30 AM', 75, 'Seed memory: early follow-ups work better.'),
  ('00000000-0000-0000-0000-000000000001', 'Suresh', 'Needs evidence-based follow-up for equipment idle issues', 65, 'Seed task: Excavator 2 idle check.');
