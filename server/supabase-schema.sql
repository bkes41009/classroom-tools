create table if not exists public.app_state (
  scope text not null,
  state_key text not null,
  payload jsonb,
  updated_at timestamptz not null default now(),
  primary key (scope, state_key)
);

create index if not exists idx_app_state_scope_updated_at
  on public.app_state (scope, updated_at desc);
