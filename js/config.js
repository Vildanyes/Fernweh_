// ─────────────────────────────────────────────────────────────
//  Verbindung zu Supabase
//  Die Werte stehen im Supabase-Dashboard unter
//  Project Settings → API (bzw. „Connect“ oben im Dashboard).
//
//  Der „anon public“- bzw. „Publishable“-Schlüssel darf öffentlich
//  sein: Die Zugriffsregeln (Row Level Security) in der Datenbank
//  schützen die Daten. Den „service_role“- bzw. „Secret“-Schlüssel
//  hier NIEMALS eintragen!
// ─────────────────────────────────────────────────────────────
export const SUPABASE_URL = 'https://zdmzmwbufatqwnykxzvj.supabase.co';
export const SUPABASE_ANON_KEY = 'sb_publishable_FGe7tVtOEQLAXj6Tt3LnRQ_tKj4Utwp';