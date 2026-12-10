-- Enable Supabase Realtime change events on public.qr_records so
-- destination_url, scan_count, and last_scanned_at updates stream live.
alter table public.qr_records replica identity full;

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (
       select 1
       from pg_publication_tables
       where pubname = 'supabase_realtime'
         and schemaname = 'public'
         and tablename = 'qr_records'
     ) then
    alter publication supabase_realtime add table public.qr_records;
  end if;
end $$;
