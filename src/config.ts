/**
 * Supabase-Zugang (kostenloser Tarif). Der anon/publishable key ist absichtlich
 * öffentlich – die Daten schützen die Row-Level-Security-Regeln in supabase/schema.sql.
 * Leer lassen = App läuft nur lokal ohne Login, Sync und Apple Health.
 */
export const SUPABASE_URL = '';
export const SUPABASE_ANON_KEY = '';

export const cloudEnabled = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);
