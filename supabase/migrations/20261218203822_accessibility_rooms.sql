create table public.accessibility_rooms (
    id text primary key check (id ~ '^[0-9a-f]{16}$'),
    owner_id text not null,
    kind text not null check (kind in ('queue', 'bell', 'announcements')),
    title text not null check (char_length(title) between 1 and 60),
    writer_hash text not null unique,
    expires_at timestamptz not null,
    latest_at timestamptz,
    sequence integer not null default 0,
    events jsonb not null default '[]'::jsonb
);
create index accessibility_rooms_expiry on public.accessibility_rooms (expires_at);
create index accessibility_rooms_owner on public.accessibility_rooms (owner_id, expires_at);
alter table public.accessibility_rooms enable row level security;
revoke all on table public.accessibility_rooms from public, anon, authenticated;
grant select, insert, update, delete on public.accessibility_rooms to service_role;

create function public.send_accessibility_event(capability_hash text, event_text text)
returns boolean language sql security invoker set search_path = '' as $$
    with sent as (
        update public.accessibility_rooms
        set sequence = sequence + 1,
            latest_at = now(),
            events = (case when jsonb_array_length(events) >= 40 then events - 0 else events end)
                || jsonb_build_array(jsonb_build_object('sequence', sequence + 1, 'message',
                    case kind when 'queue' then 'Your turn: ' || title
                              when 'bell' then 'Someone is at the door.'
                              else event_text end))
        where writer_hash = capability_hash and expires_at > now()
          and (latest_at is null or latest_at <= now() - case when kind = 'bell'
              then interval '20 seconds' else interval '2 seconds' end)
          and (kind <> 'announcements' or char_length(trim(event_text)) between 1 and 240)
        returning 1
    )
    select exists(select 1 from sent);
$$;
revoke all on function public.send_accessibility_event(text, text) from public, anon, authenticated;
grant execute on function public.send_accessibility_event(text, text) to service_role;
