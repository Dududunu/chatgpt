begin;
create table public.family_members (
 user_id uuid primary key references auth.users(id) on delete cascade,
 display_name text not null check (char_length(display_name) between 1 and 80),
 active boolean not null default true
);
create table public.family_tasks (
 id uuid primary key default gen_random_uuid(),
 day date not null,
 title text not null check (char_length(btrim(title)) between 1 and 160),
 notes text not null default '' check (char_length(notes)<=2000),
 assignee text not null default '' check (char_length(assignee)<=80),
 time time,
 category text not null default 'Dom' check (category in ('Dom','Zakupy','Rodzina','Wizyta','Inne')),
 done boolean not null default false,
 created_by uuid default auth.uid() references auth.users(id) on delete set null,
 created_at timestamptz not null default now()
);
create index family_tasks_day_idx on public.family_tasks(day);
alter table public.family_members enable row level security;
alter table public.family_tasks enable row level security;
revoke all on public.family_members,public.family_tasks from public,anon,authenticated;
grant select on public.family_members to authenticated;
grant select,delete on public.family_tasks to authenticated;
grant insert(day,title,notes,assignee,time,category) on public.family_tasks to authenticated;
grant update(title,notes,assignee,time,category,done) on public.family_tasks to authenticated;
create policy member_read_self on public.family_members for select to authenticated using (user_id=(select auth.uid()) and active);
create policy family_task_read on public.family_tasks for select to authenticated using (exists(select 1 from public.family_members where user_id=(select auth.uid()) and active));
create policy family_task_insert on public.family_tasks for insert to authenticated with check (created_by=(select auth.uid()) and exists(select 1 from public.family_members where user_id=(select auth.uid()) and active));
create policy family_task_update on public.family_tasks for update to authenticated using (exists(select 1 from public.family_members where user_id=(select auth.uid()) and active)) with check (exists(select 1 from public.family_members where user_id=(select auth.uid()) and active));
create policy family_task_delete on public.family_tasks for delete to authenticated using (exists(select 1 from public.family_members where user_id=(select auth.uid()) and active));
commit;