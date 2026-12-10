import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";

type Column = { schema: string; table: string; name: string; type: string; not_null: boolean; default: string | null; identity: string; generated: string };
type Table = { schema: string; name: string; rls: boolean; force_rls: boolean };
type Constraint = { schema: string; table: string; name: string; kind: string; definition: string; validated: boolean };
type Policy = { schemaname: string; tablename: string; policyname: string; permissive: string; roles: string[]; cmd: string; qual: string | null; with_check: string | null };
type Routine = { name: string; args: string; result: string; definition: string | null; excluded_provider_body: boolean; anon: boolean; authenticated: boolean; service_role: boolean };
type Grant = { schema: string; table: string; role: string; privilege: string; column?: string };
export type Catalog = {
  columns: Column[]; tables: Table[]; constraints: Constraint[]; policies: Policy[];
  functions: Routine[]; enums: {schema: string; name: string; label: string; ordering: number}[];
  grants: Grant[]; column_grants: Grant[];
  indexes: { indexdef: string; indexname: string }[];
  triggers: { schema: string; table: string; name: string; enabled: string; definition: string }[];
  auth_users_columns: {name: string; type: string}[];
  registry: {id: number; hash: string; created_at: number}[];
  default_acl: {owner:string;kind:string;role:string;privilege:string}[];
};
export const catalog = JSON.parse(readFileSync("src/test/security/production-catalog-v2.json", "utf8")) as Catalog;
const ident = (s: string) => `"${s.replace(/"/g, '""')}"`;
const literal = (s: string) => `'${s.replace(/'/g, "''")}'`;
const tableName = (s: string, t: string) => `${ident(s)}.${ident(t)}`;
const role = (s: string) => s.toLowerCase() === "public" ? "PUBLIC" : ident(s);

/** Only a disposable PGlite instance receives this SQL; never a production connection. */
export async function productionCatalogFixture(useManagedOwner = false) {
  const db = new PGlite();
  await db.exec(`CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role BYPASSRLS; CREATE ROLE supabase_admin;
    CREATE SCHEMA auth; CREATE SCHEMA storage; CREATE SCHEMA pgmq; CREATE SCHEMA extensions; CREATE SCHEMA fixture; CREATE SCHEMA drizzle;
    GRANT USAGE ON SCHEMA auth,storage,public TO anon,authenticated,service_role;`);
  if (useManagedOwner) {
    // Supabase's postgres role owns the application objects but cannot administer supabase_admin.
    await db.exec(`CREATE ROLE fixture_app_owner NOSUPERUSER;
      GRANT USAGE, CREATE ON SCHEMA public,auth,storage,pgmq,extensions,fixture,drizzle TO fixture_app_owner;
      SET ROLE fixture_app_owner;`);
  }
  await db.exec(`
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql AS $$SELECT nullif(current_setting('fixture.uid',true),'')::uuid$$;
    CREATE FUNCTION auth.jwt() RETURNS jsonb LANGUAGE sql AS $$SELECT jsonb_build_object('role',current_setting('fixture.role',true))$$;
    CREATE FUNCTION auth.role() RETURNS text LANGUAGE sql AS $$SELECT current_setting('fixture.role',true)$$;
    CREATE FUNCTION storage.foldername(text) RETURNS text[] LANGUAGE sql AS $$SELECT (string_to_array($1,'/'))[1:array_length(string_to_array($1,'/'),1)-1]$$;
    CREATE FUNCTION storage.extension(text) RETURNS text LANGUAGE sql AS $$SELECT reverse(split_part(reverse($1),'.',1))$$;
    CREATE FUNCTION storage.filename(text) RETURNS text LANGUAGE sql AS $$SELECT reverse(split_part(reverse($1),'/',1))$$;
    CREATE TABLE storage.buckets(id text PRIMARY KEY);
    CREATE TABLE fixture.email_queue(id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, queue text,payload jsonb);
    CREATE FUNCTION pgmq.send(text,jsonb) RETURNS bigint LANGUAGE plpgsql AS $$DECLARE n bigint; BEGIN
      IF current_setting('fixture.queue_fail',true)='yes' THEN RAISE EXCEPTION 'fixture queue failure'; END IF;
      INSERT INTO fixture.email_queue(queue,payload) VALUES($1,$2) RETURNING id INTO n; RETURN n; END$$;
    CREATE FUNCTION pgmq.create(text) RETURNS void LANGUAGE sql AS $$SELECT$$;
    CREATE FUNCTION pgmq.delete(text,bigint) RETURNS boolean LANGUAGE sql AS $$SELECT true$$;
    CREATE FUNCTION pgmq.read(text,integer,integer) RETURNS TABLE(msg_id bigint,read_ct integer,message jsonb) LANGUAGE sql AS $$SELECT id,0,payload FROM fixture.email_queue WHERE queue=$1 LIMIT $3$$;
    CREATE TABLE drizzle.__drizzle_migrations(id integer PRIMARY KEY,hash text,created_at bigint);
    SET check_function_bodies=off;`);
  const enums = new Map<string, typeof catalog.enums>();
  for (const e of catalog.enums) { const key=tableName(e.schema,e.name); enums.set(key,[...(enums.get(key) ?? []),e]); }
  for (const [key, values] of enums) await db.exec(`CREATE TYPE ${key} AS ENUM (${values.sort((a,b)=>a.ordering-b.ordering).map(e=>literal(e.label)).join(",")});`);
  await db.exec(`CREATE TABLE auth.users (${catalog.auth_users_columns.map(c=>`${ident(c.name)} ${c.type}`).join(",")}, PRIMARY KEY(id));`);
  for (const t of catalog.tables) {
    const columns = catalog.columns.filter(c=>c.schema===t.schema && c.table===t.name).map(c=>`${ident(c.name)} ${c.type}${c.generated ? ` GENERATED ALWAYS AS (${c.default}) STORED` : c.identity ? " GENERATED ALWAYS AS IDENTITY" : c.default ? ` DEFAULT ${c.default}` : ""}${c.not_null ? " NOT NULL" : ""}`);
    await db.exec(`CREATE TABLE ${tableName(t.schema,t.name)} (${columns.join(",")});`);
  }
  for (const k of catalog.constraints.filter(k=>k.kind!=="f")) await db.exec(`ALTER TABLE ${tableName(k.schema,k.table)} ADD CONSTRAINT ${ident(k.name)} ${k.definition};`);
  for (const k of catalog.constraints.filter(k=>k.kind==="f")) await db.exec(`ALTER TABLE ${tableName(k.schema,k.table)} ADD CONSTRAINT ${ident(k.name)} ${k.definition}${k.validated ? "" : " NOT VALID"};`);
  const constraintNames = new Set(catalog.constraints.map(k=>k.name));
  for (const i of catalog.indexes) if (!constraintNames.has(i.indexname)) await db.exec(i.indexdef+";");
  for (const f of catalog.functions) {
    // Provider bodies are intentionally not captured. Fail closed rather than fake a successful external action.
    const statement = f.definition ?? `CREATE FUNCTION public.${ident(f.name)}(${f.args}) RETURNS ${f.result} LANGUAGE plpgsql SECURITY DEFINER AS $$BEGIN RAISE EXCEPTION 'isolated provider boundary'; END$$;`;
    await db.exec(statement);
    const args = await db.query<{args: string}>("SELECT pg_get_function_identity_arguments(oid) AS args FROM pg_proc WHERE proname=$1 AND pronamespace='public'::regnamespace",[f.name]);
    const signature = `public.${ident(f.name)}(${args.rows[0]?.args ?? f.args})`;
    await db.exec(`REVOKE ALL ON FUNCTION ${signature} FROM PUBLIC,anon,authenticated,service_role;`);
    for (const r of ["anon","authenticated","service_role"] as const) if (f[r]) await db.exec(`GRANT EXECUTE ON FUNCTION ${signature} TO ${r};`);
  }
  for (const g of catalog.grants) {
    await db.exec(`GRANT ${g.privilege} ON ${tableName(g.schema,g.table)} TO ${role(g.role)};`);
  }
  for (const g of catalog.column_grants) if (g.column) await db.exec(`GRANT ${g.privilege} (${ident(g.column)}) ON ${tableName(g.schema,g.table)} TO ${role(g.role)};`);
  for (const p of catalog.policies) await db.exec(`CREATE POLICY ${ident(p.policyname)} ON ${tableName(p.schemaname,p.tablename)} AS ${p.permissive} FOR ${p.cmd} TO ${p.roles.map(role).join(",")}${p.qual ? ` USING (${p.qual})` : ""}${p.with_check ? ` WITH CHECK (${p.with_check})` : ""};`);
  for (const t of catalog.tables) if (t.rls) await db.exec(`ALTER TABLE ${tableName(t.schema,t.name)} ENABLE ROW LEVEL SECURITY;${t.force_rls ? `ALTER TABLE ${tableName(t.schema,t.name)} FORCE ROW LEVEL SECURITY;` : ""}`);
  for (const t of catalog.triggers) { await db.exec(t.definition+";"); if (t.enabled==="D") await db.exec(`ALTER TABLE ${tableName(t.schema,t.table)} DISABLE TRIGGER ${ident(t.name)};`); }
  // Read-only catalog confirms this app-owned Auth trigger; managed provider triggers are not imitated.
  await db.exec("CREATE TRIGGER on_auth_user_created_platform_profile AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION public.handle_new_platform_user();");
  for (const entry of catalog.registry) await db.query("INSERT INTO drizzle.__drizzle_migrations VALUES($1,$2,$3)",[entry.id,entry.hash,entry.created_at]);
  if (useManagedOwner) await db.exec("RESET ROLE");
  for (const g of catalog.default_acl) {
    if (g.kind !== "r") continue;
    const owner = useManagedOwner && g.owner === "postgres" ? "fixture_app_owner" : g.owner;
    await db.exec(`ALTER DEFAULT PRIVILEGES FOR ROLE ${ident(owner)} IN SCHEMA public GRANT ${g.privilege} ON TABLES TO ${role(g.role)};`);
  }
  if (useManagedOwner) await db.exec("SET ROLE fixture_app_owner");
  await db.exec("SET check_function_bodies=on;");
  return db;
}