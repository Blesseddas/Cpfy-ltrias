-- Storage comprueba primero los metadatos del mismo objeto y después lo sirve.
-- Conserva la comprobación de cuenta y sesión en ambas operaciones.
alter policy "QHLN comprobar cuenta" on storage.objects
using (bucket_id<>'qhln-privado' or (
  name ~ '^(app|dashboard)-[0-9a-f]{64}[.]html$'
  and (select qhln_privado.cuenta_valida())
  and (select storage.allow_only_operation('storage.object.get_authenticated')
            or storage.allow_only_operation('storage.object.get_authenticated_info'))
));
