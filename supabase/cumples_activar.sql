-- WODIA · Cumpleaños: tarea de cada día (solo en Supabase, una vez, después de instalar wodia.sql)
-- Cada 15 minutos mira si alguien cumple años hoy y, desde las 9:00 (hora de Madrid), le felicita
-- en la campanita y al móvil. A cada persona solo le llega una vez al día.
select cron.schedule('wodia-cumples', '*/15 * * * *', $$select public.cumples_avisar();$$);
