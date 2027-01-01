-- Hưng chạy sau khi duyệt PR, trước khi bật V172_INBOX.
begin;
create table public.v172_inbox (
  seq bigint generated always as identity primary key,
  id uuid not null unique,
  created_at timestamptz not null default now(),
  kind text not null check (kind in ('request','feedback')),
  subject text not null check (length(subject) between 1 and 180),
  body text not null check (length(body) between 1 and 10000),
  email text not null check (length(email) <= 254)
);
alter table public.v172_inbox enable row level security;
revoke all on public.v172_inbox from public, anon, authenticated;
grant select, insert on public.v172_inbox to service_role;
grant usage on sequence public.v172_inbox_seq_seq to service_role;
commit;
