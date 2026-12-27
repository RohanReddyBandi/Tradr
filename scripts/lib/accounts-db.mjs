import { readFileSync } from 'node:fs'
import { PGlite } from '@electric-sql/pglite'

// A real Postgres database, running inside Node, set up the way a Supabase
// project is and then given supabase/setup.sql. The tests use it to check who
// can reach what, and `npm run accounts-local` uses it to try accounts out on
// this computer.

// The parts of Supabase that setup.sql relies on: its two kinds of visitor, its
// table of users, its log of sign-ins, and auth.uid(), which says who is asking.
const SUPABASE = `
  create role anon nologin;
  create role authenticated nologin;
  create schema auth;
  create table auth.users (id uuid primary key default gen_random_uuid(), email text unique not null);
  create table auth.audit_log_entries (id uuid primary key default gen_random_uuid(), payload json);
  create function auth.uid() returns uuid language sql stable as
    $$ select (nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub')::uuid $$;
  grant usage on schema auth to anon, authenticated;
  -- Older projects open every new table and function to everyone. setup.sql has to close them itself.
  alter default privileges in schema public grant all on tables to anon, authenticated;
  alter default privileges in schema public grant execute on functions to anon, authenticated;
`

export const setup = readFileSync(new URL('../../supabase/setup.sql', import.meta.url), 'utf8')

export async function openDatabase() {
  const db = new PGlite()
  await db.exec(SUPABASE)
  await db.exec(setup)

  return {
    db,
    // A new account, as signing in for the first time makes one.
    addUser: async (email) => (await db.query('insert into auth.users (email) values ($1) returning id', [email])).rows[0].id,
    // Runs something the way Supabase would for this visitor (null: not signed in).
    as: (user, sql, values = []) =>
      db.transaction(async (tx) => {
        await tx.query("select set_config('request.jwt.claims', $1, true)", [user ? JSON.stringify({ sub: user }) : ''])
        await tx.exec(`set local role ${user ? 'authenticated' : 'anon'}`)
        return (await tx.query(sql, values)).rows
      }),
  }
}
