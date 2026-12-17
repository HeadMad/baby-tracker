-- Supabase выдаёт default privileges на функции схемы public ролям anon/authenticated,
-- поэтому одного revoke from public недостаточно: закрываем RPC явно.

revoke all on function public.bt_push_update(text, uuid, jsonb, text, integer, integer)
  from anon, authenticated;
revoke all on function public.bt_archive_stale_updates(integer)
  from anon, authenticated;

grant execute on function public.bt_push_update(text, uuid, jsonb, text, integer, integer)
  to service_role;
grant execute on function public.bt_archive_stale_updates(integer)
  to service_role;
