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

create index if not exists idx_alfred_tasks_user_status on public.alfred_tasks(user_id, status);
create index if not exists idx_alfred_tasks_user_priority on public.alfred_tasks(user_id, priority);
create index if not exists idx_alfred_memories_user_created on public.alfred_memories(user_id, created_at desc);
create index if not exists idx_alfred_drafts_user_status on public.alfred_whatsapp_drafts(user_id, status);
create index if not exists idx_alfred_startup_user_rank on public.alfred_startup_actions(user_id, rank);

alter table public.alfred_profiles enable row level security;
alter table public.alfred_tasks enable row level security;
alter table public.alfred_memories enable row level security;
alter table public.alfred_whatsapp_drafts enable row level security;
alter table public.alfred_briefings enable row level security;
alter table public.alfred_startup_actions enable row level security;
alter table public.alfred_integrations enable row level security;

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
