-- WODIA · Informe del mes: tarea programada (solo en Supabase, una vez, después de instalar wodia.sql)
-- Cada 30 minutos mira si toca mandar el informe del mes anterior a la cuenta de cada box.
-- Solo hace algo del día 1 (desde las 9:00, hora de Madrid) al día 3; a cada box le llega una vez al mes.
select cron.schedule('wodia-informe', '*/30 * * * *', $$select public.informes_enviar();$$);
