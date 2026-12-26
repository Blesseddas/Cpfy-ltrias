-- Proyecto Supabase de QHLN. Aplicar una sola vez como migración administrativa.
-- Solo el proceso de publicación escribe documentos en este bucket.
begin;
do $$
begin
  if exists (select 1 from storage.buckets where id='qhln-privado' and public) then
    raise exception 'Ya existe un bucket público con ese nombre. No se reutiliza.';
  end if;
end $$;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('qhln-privado','qhln-privado',false,5242880,array['text/html'])
on conflict (id) do nothing;

create schema if not exists qhln_privado;
revoke all on schema qhln_privado from public, anon, authenticated;
grant usage on schema qhln_privado to authenticated;

-- No publicar este esquema en la Data API. La función solo responde sí/no
-- para el llamante actual y no acepta identificadores de otros usuarios.
create or replace function qhln_privado.cuenta_valida()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
 select coalesce((auth.jwt()->>'is_anonymous')::boolean,false) = false
   and auth.role() = 'authenticated'
   and exists (
     select 1 from auth.sessions s
     join auth.users u on u.id=s.user_id
     where s.id::text = auth.jwt()->>'session_id'
       and u.id=auth.uid()
       and u.email is not null and u.email_confirmed_at is not null
       and not coalesce(u.is_anonymous,false)
       and u.deleted_at is null and (u.banned_until is null or u.banned_until<=now())
       and (s.not_after is null or s.not_after>now())
   );
$$;
revoke all on function qhln_privado.cuenta_valida() from public, anon, authenticated;
grant execute on function qhln_privado.cuenta_valida() to authenticated;

-- Estas restricciones también cubren posibles reglas permisivas adicionales.
create policy "QHLN sin lectura publica" on storage.objects as restrictive
for select to anon using (bucket_id<>'qhln-privado');
create policy "QHLN comprobar cuenta" on storage.objects as restrictive
for select to authenticated
using (bucket_id<>'qhln-privado' or (
  (select storage.allow_only_operation('storage.object.get_authenticated'))
  and (select qhln_privado.cuenta_valida())
));
create policy "QHLN descargar vistas" on storage.objects
for select to authenticated using (
  bucket_id='qhln-privado' and name ~ '^(app|dashboard)-[0-9a-f]{64}[.]html$'
  and (select qhln_privado.cuenta_valida())
);
create policy "QHLN prohibir altas desde el navegador" on storage.objects as restrictive
for insert to anon,authenticated with check (bucket_id<>'qhln-privado');
create policy "QHLN prohibir cambios desde el navegador" on storage.objects as restrictive
for update to anon,authenticated using (bucket_id<>'qhln-privado') with check (bucket_id<>'qhln-privado');
create policy "QHLN prohibir borrado desde el navegador" on storage.objects as restrictive
for delete to anon,authenticated using (bucket_id<>'qhln-privado');
commit;
