create extension if not exists pgcrypto;

create table if not exists public.alfred_profiles (
  id uuid primary key default gen_random_uuid(),
  auth_user_id uuid unique,
  display_name text not null default 'Sir',
  company_name text,
  default_tone text not null default 'direct',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.alfred_tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.alfred_profiles(id) on delete cascade,
  title text not null,
  owner text not null default 'You',
  project text not null default 'CEO Desk',
  priority text not null default 'medium' check (priority in ('low', 'medium', 'high')),
  source text not null default 'Alfred',
  due_text text,
  status text not null default 'open' check (status in ('open', 'done', 'cancelled')),
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.alfred_memories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.alfred_profiles(id) on delete cascade,
  memory text not null,
  memory_type text not null default 'business',
  importance int not null default 50 check (importance between 0 and 100),
  created_at timestamptz not null default now()
);

create table if not exists public.alfred_whatsapp_drafts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.alfred_profiles(id) on delete cascade,
  task_id uuid references public.alfred_tasks(id) on delete set null,
  recipient_name text not null,
  recipient_phone text,
  message text not null,
  status text not null default 'pending' check (status in ('pending', 'approved', 'sent', 'failed')),
  approved_at timestamptz,
  sent_at timestamptz,
  provider_message_id text,
  created_at timestamptz not null default now()
);

create table if not exists public.alfred_briefings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.alfred_profiles(id) on delete cascade,
  title text not null,
  summary text not null,
  focus text,
  recommendation text,
  created_at timestamptz not null default now()
);

create table if not exists public.alfred_startup_actions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.alfred_profiles(id) on delete cascade,
  title text not null,
  text text not null,
  stage text not null default 'Next',
  rank int not null default 100,
  status text not null default 'open' check (status in ('open', 'done', 'paused')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.alfred_integrations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.alfred_profiles(id) on delete cascade,
  provider text not null,
  status text not null default 'planned' check (status in ('planned', 'connected', 'disabled', 'error')),
  config jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, provider)
);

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

create index if not exists idx_alfred_tasks_user_status on public.alfred_tasks(user_id, status);
create index if not exists idx_alfred_tasks_user_priority on public.alfred_tasks(user_id, priority);
create index if not exists idx_alfred_memories_user_created on public.alfred_memories(user_id, created_at desc);
create index if not exists idx_alfred_drafts_user_status on public.alfred_whatsapp_drafts(user_id, status);
create index if not exists idx_alfred_startup_user_rank on public.alfred_startup_actions(user_id, rank);
create index if not exists idx_alfred_memory_events_user_created on public.alfred_memory_events(user_id, created_at desc);
create index if not exists idx_alfred_person_patterns_user_person on public.alfred_person_patterns(user_id, person_name);
create index if not exists idx_alfred_followup_rules_user_active on public.alfred_followup_rules(user_id, active);

alter table public.alfred_profiles enable row level security;
alter table public.alfred_tasks enable row level security;
alter table public.alfred_memories enable row level security;
alter table public.alfred_whatsapp_drafts enable row level security;
alter table public.alfred_briefings enable row level security;
alter table public.alfred_startup_actions enable row level security;
alter table public.alfred_integrations enable row level security;
alter table public.alfred_memory_events enable row level security;
alter table public.alfred_person_patterns enable row level security;
alter table public.alfred_followup_rules enable row level security;

create policy "profiles own read" on public.alfred_profiles
  for select using (auth.uid() = auth_user_id);

create policy "profiles own update" on public.alfred_profiles
  for update using (auth.uid() = auth_user_id) with check (auth.uid() = auth_user_id);

create policy "tasks own all" on public.alfred_tasks
  for all using (
    exists (
      select 1 from public.alfred_profiles p
      where p.id = alfred_tasks.user_id and p.auth_user_id = auth.uid()
    )
  );

create policy "memories own all" on public.alfred_memories
  for all using (
    exists (
      select 1 from public.alfred_profiles p
      where p.id = alfred_memories.user_id and p.auth_user_id = auth.uid()
    )
  );

create policy "drafts own all" on public.alfred_whatsapp_drafts
  for all using (
    exists (
      select 1 from public.alfred_profiles p
      where p.id = alfred_whatsapp_drafts.user_id and p.auth_user_id = auth.uid()
    )
  );

create policy "briefings own all" on public.alfred_briefings
  for all using (
    exists (
      select 1 from public.alfred_profiles p
      where p.id = alfred_briefings.user_id and p.auth_user_id = auth.uid()
    )
  );

create policy "startup own all" on public.alfred_startup_actions
  for all using (
    exists (
      select 1 from public.alfred_profiles p
      where p.id = alfred_startup_actions.user_id and p.auth_user_id = auth.uid()
    )
  );

create policy "integrations own all" on public.alfred_integrations
  for all using (
    exists (
      select 1 from public.alfred_profiles p
      where p.id = alfred_integrations.user_id and p.auth_user_id = auth.uid()
    )
  );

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
