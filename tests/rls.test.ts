import { readFileSync } from "node:fs"
import { PGlite } from "@electric-sql/pglite"
import { beforeAll, expect, test } from "vitest"

const A = "00000000-0000-0000-0000-00000000000a"
const B = "00000000-0000-0000-0000-00000000000b"
const INTRUS = "00000000-0000-0000-0000-00000000000c"
const ID = "11111111-1111-1111-1111-111111111111"
const pg = new PGlite()

async function as(role: "anon" | "authenticated", uid: string, sql: string) {
  await pg.exec(`reset role; set request.uid = '${uid}'; set role ${role};`)
  return pg.query<Record<string, unknown>>(sql)
}

beforeAll(async () => {
  // Doublure minimale de ce que Supabase fournit.
  await pg.exec(`
    create role anon; create role authenticated;
    create schema auth;
    create table auth.users (id uuid primary key, email text);
    create function auth.uid() returns uuid language sql as $$ select nullif(current_setting('request.uid', true), '')::uuid $$;
    grant usage on schema auth, public to anon, authenticated;
    insert into auth.users (id) values ('${A}'), ('${B}'), ('${INTRUS}');
  `)
  await pg.exec(readFileSync("supabase/migrations/20261228000000_adedom_dossiers.sql", "utf8"))
  await pg.exec(`insert into public.adedom_intervenants (user_id) values ('${A}'), ('${B}')`)
})

test("un intervenant crée, un autre lit et modifie ; l'auteur et la version sont tenus par le serveur", async () => {
  await as("authenticated", A, `insert into adedom_dossiers (id, data, version) values ('${ID}', '{}', 99)`)
  const res = await as("authenticated", B, `update adedom_dossiers set data = '{"x":1}' where id = '${ID}' and version = 1 returning version, created_by, updated_by`)
  expect(res.rows[0]).toMatchObject({ version: 2, created_by: A, updated_by: B })
})

test("un compte non inscrit ne voit, ne crée ni ne modifie rien", async () => {
  expect((await as("authenticated", INTRUS, "select * from adedom_dossiers")).rows).toHaveLength(0)
  expect((await as("authenticated", INTRUS, "update adedom_dossiers set data = '{}' returning id")).rows).toHaveLength(0)
  await expect(as("authenticated", INTRUS, `insert into adedom_dossiers (id, data) values (gen_random_uuid(), '{}')`)).rejects.toThrow(/row-level/)
  await expect(as("authenticated", INTRUS, `insert into adedom_intervenants (user_id) values ('${INTRUS}')`)).rejects.toThrow(/permission/)
})

test("accès anonyme refusé, suppression impossible", async () => {
  await expect(as("anon", "", "select * from adedom_dossiers")).rejects.toThrow(/permission/)
  await expect(as("authenticated", A, "delete from adedom_dossiers")).rejects.toThrow(/permission/)
})
