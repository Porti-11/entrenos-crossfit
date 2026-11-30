-- WODIA · Activar el envío automático de avisos (solo en Supabase, una vez)
-- 1) Extensiones para hacer llamadas web desde la base de datos y para tareas cada minuto
create extension if not exists pg_net;
create extension if not exists pg_cron;
-- 2) Guardar en Vault (cifrado) la clave API de Brevo y el correo remitente aprobado en Brevo:
--    select vault.create_secret('<clave API de Brevo>', 'brevo_api_key');
--    select vault.create_secret('<correo remitente>', 'brevo_remitente');
--    (No pongas nunca estos valores en este archivo ni en el repositorio.)
-- 3) Tarea de cada minuto: prepara los recordatorios y manda la cola
select cron.schedule('wodia-avisos', '* * * * *', $$select public.avisos_programar(); select public.avisos_enviar();$$);
