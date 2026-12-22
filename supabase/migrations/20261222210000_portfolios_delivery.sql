create table public.portfolios (
 user_id uuid primary key references auth.users on delete cascade,
 revision integer not null check (revision>0),
 payload jsonb not null check (jsonb_typeof(payload)='object' and payload ?& array['current','plan'] and jsonb_typeof(payload->'current')='array' and jsonb_typeof(payload->'plan')='array')
);
alter table public.portfolios enable row level security;
revoke all on public.portfolios from anon, public;
grant select,insert,update,delete on public.portfolios to authenticated;
create policy portfolios_owner on public.portfolios for all to authenticated
 using (auth.uid()=user_id) with check (auth.uid()=user_id);

create table public.push_retry (
 alert_id uuid references public.price_alerts(id) on delete cascade,
 user_id uuid not null,
 endpoint text not null,
 payload jsonb not null,
 attempts integer not null default 0,
 due timestamptz not null default now()+interval '1 minute',
 expires timestamptz not null default now()+interval '30 minutes',
 primary key(alert_id,endpoint),
 foreign key(user_id,endpoint) references public.push_subscriptions(user_id,endpoint) on delete cascade
);
alter table public.push_retry enable row level security;
revoke all on public.push_retry from public,anon,authenticated;
grant all on public.push_retry to service_role;
create index retry_due on public.push_retry(due);
create function public.take_push_retries() returns setof public.push_retry
 language plpgsql security invoker set search_path='' as $$
begin
 delete from public.push_retry where expires<=now() or (attempts>=4 and due<=now());
 return query with jobs as (
 select r.alert_id,r.endpoint from public.push_retry r
 where due<=now() and attempts<4 order by due limit 10 for update skip locked
 )
 update public.push_retry r set attempts=r.attempts+1,
 due=now()+interval '2 minutes'*(1<<r.attempts)
 from jobs j where r.alert_id=j.alert_id and r.endpoint=j.endpoint returning r.*;
end $$;
revoke all on function public.take_push_retries() from public,anon,authenticated;
grant execute on function public.take_push_retries() to service_role;
