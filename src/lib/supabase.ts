import { createClient } from '@supabase/supabase-js';

function cleanEnvValue(val: any): string {
  if (typeof val !== 'string') return '';
  let cleaned = val.trim();
  while (cleaned.startsWith('"') || cleaned.startsWith("'")) {
    cleaned = cleaned.substring(1);
  }
  while (cleaned.endsWith('"') || cleaned.endsWith("'")) {
    cleaned = cleaned.substring(0, cleaned.length - 1);
  }
  return cleaned.trim();
}

const env = (import.meta as { env?: Record<string, unknown> }).env;
const supabaseUrl = cleanEnvValue(env?.VITE_SUPABASE_URL) || (!env ? 'https://unit-test.invalid' : '');
const supabaseAnonKey = cleanEnvValue(env?.VITE_SUPABASE_ANON_KEY) || (!env ? 'unit-test-anon-key' : '');

export const supabase = createClient(supabaseUrl, supabaseAnonKey);
