-- WODIA · «Cómo me he sentido»: tarea cada 5 minutos (solo en Supabase, una vez, después de instalar wodia.sql)
-- A quien acaba de terminar una clase le llega «¿Qué tal la clase?» en la campanita y al móvil, para puntuar su esfuerzo.
select cron.schedule('wodia-esfuerzo', '*/5 * * * *', $$select public.esfuerzo_avisar();$$);
