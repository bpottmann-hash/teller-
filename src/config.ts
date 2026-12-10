/**
 * Supabase-Zugang (kostenloser Tarif). Der anon/publishable key ist absichtlich
 * öffentlich – die Daten schützen die Row-Level-Security-Regeln in supabase/schema.sql.
 * Leer lassen = App läuft nur lokal ohne Login, Sync und Apple Health.
 */
export const SUPABASE_URL = 'https://wxcjbezljihqlxgaoiol.supabase.co';
export const SUPABASE_ANON_KEY = 'sb_publishable_c7oKJcuq7Cv44fOSZdk5tg_x3i0nzYc';

export const cloudEnabled = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);

/** Anzeige im Profil und im Fehlerprotokoll */
export const APP_VERSION = '0.9';
