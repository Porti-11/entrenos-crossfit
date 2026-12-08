-- WODIA · Wodia Plus: tarea de cada día (solo en Supabase, una vez, después de instalar wodia.sql)
-- Cada día a las 03:20 (hora del servidor, UTC) borra los entrenos de 30 días o más de quien no guarda todo
-- y manda el correo de aviso. No hace nada mientras Wodia Plus esté apagado en el panel de administrador.
select cron.schedule('wodia-plus', '20 3 * * *', $$select public.plus_tarea();$$);
