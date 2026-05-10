create table if not exists public.alfred_memory_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.alfred_profiles(id) on delete cascade,
  event_type text not null default 'observation',
  subject text,
  detail text not null,
  source text not null default 'Alfred',
  importance int not null default 50 check (importance between 0 and 100),
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.alfred_person_patterns (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.alfred_profiles(id) on delete cascade,
  person_name text not null,
  pattern text not null,
  confidence int not null default 50 check (confidence between 0 and 100),
  last_evidence text,
  last_seen_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, person_name, pattern)
);

create table if not exists public.alfred_followup_rules (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.alfred_profiles(id) on delete cascade,
  name text not null,
  trigger text not null,
  action text not null,
  escalation_after_minutes int,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_alfred_memory_events_user_created on public.alfred_memory_events(user_id, created_at desc);
create index if not exists idx_alfred_person_patterns_user_person on public.alfred_person_patterns(user_id, person_name);
create index if not exists idx_alfred_followup_rules_user_active on public.alfred_followup_rules(user_id, active);

alter table public.alfred_memory_events enable row level security;
alter table public.alfred_person_patterns enable row level security;
alter table public.alfred_followup_rules enable row level security;

drop policy if exists "memory events own all" on public.alfred_memory_events;
drop policy if exists "person patterns own all" on public.alfred_person_patterns;
drop policy if exists "followup rules own all" on public.alfred_followup_rules;

create policy "memory events own all" on public.alfred_memory_events
  for all using (
    exists (
      select 1 from public.alfred_profiles p
      where p.id = alfred_memory_events.user_id and p.auth_user_id = auth.uid()
    )
  );

create policy "person patterns own all" on public.alfred_person_patterns
  for all using (
    exists (
      select 1 from public.alfred_profiles p
      where p.id = alfred_person_patterns.user_id and p.auth_user_id = auth.uid()
    )
  );

create policy "followup rules own all" on public.alfred_followup_rules
  for all using (
    exists (
      select 1 from public.alfred_profiles p
      where p.id = alfred_followup_rules.user_id and p.auth_user_id = auth.uid()
    )
  );

insert into public.alfred_followup_rules (user_id, name, trigger, action, escalation_after_minutes)
values
  ('00000000-0000-0000-0000-000000000001', 'Proof required for site claims', 'task source is Norven and priority is high', 'Ask for photo, document, vehicle number, or timestamped evidence before closing.', 60),
  ('00000000-0000-0000-0000-000000000001', 'Ignored WhatsApp follow-up', 'draft sent and no reply received', 'Escalate to project manager and add item to morning brief.', 120)
on conflict do nothing;

insert into public.alfred_person_patterns (user_id, person_name, pattern, confidence, last_evidence)
values
  ('00000000-0000-0000-0000-000000000001', 'Ramesh', 'Responds faster before 9:30 AM', 75, 'Seed memory: early follow-ups work better.'),
  ('00000000-0000-0000-0000-000000000001', 'Suresh', 'Needs evidence-based follow-up for equipment idle issues', 65, 'Seed task: Excavator 2 idle check.')
on conflict do nothing;
