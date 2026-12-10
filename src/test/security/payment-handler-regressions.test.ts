// @vitest-environment node
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { transformSync } from 'esbuild';
import { PGlite } from '@electric-sql/pglite';
import * as policy from '../../../supabase/functions/_shared/security-policy';
import * as deposits from '../../../supabase/functions/create-checkout/deposit-policy';
import * as locations from '../../../supabase/functions/terminal-connection-token/location';
const B = '11111111-1111-4111-8111-111111111111';
const C = '22222222-2222-4222-8222-222222222222';
const I = '33333333-3333-4333-8333-333333333333';
const Q = '44444444-4444-4444-8444-444444444444';
const OTHER = '55555555-5555-4555-8555-555555555555';
type Handle = (request: Request) => Promise<Response>;
function evaluate(file: string, scope: Record<string, unknown>): Record<string, unknown> {
  const source = readFileSync(file, 'utf8').replace(/^import .*;$/gm, '');
  const code = transformSync(source, { loader: 'ts', format: 'cjs', target: 'es2022' }).code;
  const injected = Object.entries(scope).filter(([name]) => !new RegExp(`(?:const|function|class)\\s+${name}\\b`).test(source));
  const module = { exports: {} as Record<string, unknown> };
  new Function(...injected.map(([name]) => name), 'exports', 'module', code)(...injected.map(([, value]) => value), module.exports, module);
  return module.exports;
}
function fixture() {
  const quote: deposits.DepositQuote = { id: Q, business_id: B, customer_id: C, status: 'won', deposit_required_flag: true,
    accepted_snapshot: { total: 10875, deposit_amount: 2718.75 }, businesses: { shortcode: 'PPS' } };
  const invoice = { id: I, business_id: B, customer_id: C, quote_id: Q, status: 'draft', deleted_at: null as string | null,
    total: 10875, balance_due: 10875, amount_paid: 0, deposit_required: true, deposit_amount: 2718.75, deposit_paid: false,
    businesses: { shortcode: 'PPS', public_brand_name: 'Fixture business' }, platform_customers: { display_name: 'Fixture' } };
  const state = { quote, invoice, collection: true, access: true, signedIn: true, rpcFailure: '', rpcCalls: 0,
    rpcAmount: null as number | null, pending: false, sessions: 0, tokens: [] as Array<{ location: string }>,
    records: [] as Array<{ table: string; value: Record<string, unknown> }>, assignments: [{ id: 'tml_fixture', metadata: { business_id: B } }], pages: false,
    snapshotRpc: undefined as undefined | (() => Promise<unknown>) };
  const db = { auth: { getUser: async () => ({ data: { user: state.signedIn ? { id: C } : null }, error: null }) },
    rpc: async (name: string) => {
      if (name === 'is_restricted_climber') return { data: false, error: null };
      if (name === 'has_business_access') return { data: state.access, error: null };
      if (name === 'quote_deposit_checkout_target') {
        state.rpcCalls++;
        if (state.rpcFailure) return { data: null, error: { message: state.rpcFailure } };
        return { data: state.snapshotRpc ? await state.snapshotRpc() : { invoice_id: I, charge_cents: state.rpcAmount ?? Math.round((invoice.deposit_amount - invoice.amount_paid) * 100) }, error: null };
      }
      throw new Error(`Unexpected RPC: ${name}`);
    },
    from: (table: string) => {
      let excludeDraft = false;
      const result = () => ({ data: table === 'platform_quotes' ? quote : table === 'platform_invoices' ? (excludeDraft && invoice.status === 'draft' ? null : invoice)
        : table === 'platform_user_profiles' ? { must_change_password: false }
        : table === 'user_business_access' ? (state.access ? [{ business_id: B, role_name: 'crew', can_manage_payments: state.collection }] : [])
        : table === 'businesses' ? [] : table === 'payment_intents' ? (state.pending ? [{ provider_session_id: 'cs_fixture', amount: 2718.75, metadata_json: { payment_type: 'deposit' } }] : [])
        : table === 'business_settings' ? null : [], error: null });
      const chain = { select: () => chain, eq: () => chain, is: () => chain, lt: () => chain, gte: () => chain, order: () => chain, limit: () => chain,
        not: (_field: string, _op: string, value: string) => { excludeDraft = value.includes('draft'); return chain; }, delete: () => chain,
        update: () => chain, insert: (value: Record<string, unknown>) => { state.records.push({ table, value }); return chain; },
        maybeSingle: async () => table === 'rate_limit_counters' ? { data: null, error: null } : result(), single: async () => result(),
        then: (resolve: (value: ReturnType<typeof result>) => unknown) => Promise.resolve(result()).then(resolve) };
      return chain;
    } };
  const stripe = { checkout: { sessions: {
    create: async (params: { line_items: Array<{ price_data: { unit_amount: number } }>; metadata: Record<string, string> }) => {
      state.sessions++; expect(params.line_items[0].price_data.unit_amount).toBeGreaterThan(0);
      state.records.push({ table: 'provider', value: params }); return { id: 'cs_fixture', url: 'https://fixture.invalid/checkout', metadata: params.metadata };
    }, retrieve: async () => ({ id: 'cs_fixture', status: 'open', url: 'https://fixture.invalid/checkout' }), expire: async () => ({}) } },
    terminal: { locations: {
      retrieve: async (id: string) => state.assignments.find(location => location.id === id) ?? { id, metadata: { business_id: OTHER } },
      list: async () => ({ data: state.assignments, has_more: state.pages }) },
      connectionTokens: { create: async (params: { location: string }) => { state.tokens.push(params); return { secret: 'synthetic-token' }; } } } };
  const env: Record<string, string> = { STRIPE_SECRET_KEY: 'synthetic-key', SUPABASE_URL: 'https://fixture.invalid', SUPABASE_SERVICE_ROLE_KEY: 'synthetic-service' };
  const scope = { ...policy, ...deposits, ...locations, createClient: () => db, Stripe: function () { return stripe; }, Deno: { env: { get: (key: string) => env[key] } }, console: { log: () => {} } };
  const auth = evaluate('supabase/functions/_shared/authorize.ts', scope).authorizeRequest;
  function handler(file: string): Handle {
    let registered: Handle | undefined;
    evaluate(file, { ...scope, authorizeRequest: auth, serve: (fn: Handle) => { registered = fn; } });
    if (!registered) throw new Error('Handler not registered');
    return registered;
  }
  const request = (body: Record<string, unknown>) => new Request('https://fixture.invalid', { method: 'POST', headers: { Authorization: 'Bearer synthetic-session' }, body: JSON.stringify(body) });
  return { state, run: (body: Record<string, unknown>) => handler('supabase/functions/create-checkout/index.ts')(request(body)),
    read: () => handler('supabase/functions/get-invoice-public/index.ts')(request({ invoice_id: I, shortcode: 'pps' })),
    token: (body: Record<string, unknown>) => handler('supabase/functions/terminal-connection-token/index.ts')(request(body)) };
}
describe('actual checkout handler, synthetic database/provider only', () => {
  it('pays the exact 25% saved deposit on the draft full invoice created by real 0017 SQL', async () => {
    const db = new PGlite();
    try {
      await db.exec(`CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
        CREATE TABLE businesses(id uuid,shortcode text); INSERT INTO businesses VALUES('${B}','PPS');
        CREATE TABLE platform_quotes(id uuid,business_id uuid,customer_id uuid,property_id uuid,deleted_at timestamptz,accepted_snapshot jsonb,deposit_required_flag boolean,public_notes text,quote_number text,billing_name text,status text);
        CREATE TABLE platform_invoices(id uuid DEFAULT gen_random_uuid(),business_id uuid,invoice_number text,customer_id uuid,property_id uuid,quote_id uuid,status text,issue_date date,due_date date,terms text,subtotal numeric,tax_rate numeric,tax_total numeric,discount_total numeric,total numeric,balance_due numeric,amount_paid numeric,public_notes text,internal_notes text,billing_name text,deposit_required boolean,deposit_amount numeric,deposit_paid boolean,deleted_at timestamptz,created_at timestamptz DEFAULT now());
        CREATE TABLE platform_invoice_line_items(business_id uuid,invoice_id uuid,description text,quantity numeric,unit text,unit_price numeric,taxable_flag boolean,line_total numeric,sort_order integer);
        CREATE FUNCTION generate_next_number(uuid,text) RETURNS text LANGUAGE sql AS $$ SELECT 'FIXTURE-1' $$;
        INSERT INTO platform_quotes(id,business_id,customer_id,accepted_snapshot,deposit_required_flag,status) VALUES('${Q}','${B}','${C}','{"subtotal":10875,"tax_rate":0,"tax_total":0,"discount_total":0,"total":10875,"deposit_amount":2718.75,"lines":[]}',true,'approved');`);
      await db.exec(readFileSync('drizzle/migrations/0017_pps_option_deposit_same_invoice.sql', 'utf8'));
      const f = fixture();
      f.state.snapshotRpc = async () => {
        const result = (await db.query<{ target: { invoice_id: string; charge_cents: number } }>(`SELECT public.quote_deposit_checkout_target('${Q}') AS target`)).rows[0].target;
        const saved = (await db.query<Record<string, unknown>>('SELECT * FROM platform_invoices')).rows[0];
        Object.assign(f.state.invoice, saved);
        expect(saved.status).toBe('draft'); expect(Number(saved.total)).toBe(10875);
        return result;
      };
      const response = await f.run({ quote_id: Q }); expect(response.status).toBe(200);
      const provider = f.state.records.find(row => row.table === 'provider');
      expect(provider?.value).toMatchObject({ line_items: [{ price_data: { unit_amount: 271875 } }], metadata: { payment_type: 'deposit', quote_id: Q, business_id: B, customer_id: C } });
      expect(f.state.records.filter(row => row.table === 'payment_intents')).toHaveLength(1);
    } finally { await db.close(); }
  });
  it('refuses direct public draft checkout and read, even when quote_id is also supplied', async () => {
    const f = fixture(); expect((await f.run({ invoice_id: I, quote_id: Q })).status).toBe(400);
    expect((await f.read()).status).toBe(404); expect(f.state.rpcCalls).toBe(0); expect(f.state.sessions).toBe(0);
  });
  it('reuses an open same-amount deposit session without creating another', async () => {
    const f = fixture(); f.state.pending = true;
    expect((await f.run({ quote_id: Q })).status).toBe(200); expect(f.state.sessions).toBe(0);
  });
  it('caps the saved still-owed deposit to the current balance', async () => {
    const f = fixture(); f.state.invoice.balance_due = 100;
    expect((await f.run({ quote_id: Q })).status).toBe(200);
    expect(f.state.records.find(row => row.table === 'provider')?.value).toMatchObject({ line_items: [{ price_data: { unit_amount: 10000 } }] });
  });
  it.each(['paid', 'void', 'closed', 'cancelled', 'archived'])('refuses a %s invoice before provider creation', async status => {
    const f = fixture(); f.state.invoice.status = status;
    expect((await f.run({ quote_id: Q })).status).toBe(400); expect(f.state.sessions).toBe(0);
  });
  it.each(['zero', 'deposit-paid', 'amount-paid', 'deleted', 'business', 'customer', 'quote', 'total', 'deposit', 'rpc-amount'])('rejects %s target mismatch/state', async failure => {
    const f = fixture();
    if (failure === 'zero') f.state.invoice.balance_due = 0;
    if (failure === 'deposit-paid') f.state.invoice.deposit_paid = true;
    if (failure === 'amount-paid') f.state.invoice.amount_paid = 2718.75;
    if (failure === 'deleted') f.state.invoice.deleted_at = '2026-12-10';
    if (failure === 'business') f.state.invoice.business_id = OTHER;
    if (failure === 'customer') f.state.invoice.customer_id = OTHER;
    if (failure === 'quote') f.state.invoice.quote_id = OTHER;
    if (failure === 'total') f.state.invoice.total = 9000;
    if (failure === 'deposit') f.state.invoice.deposit_amount = 3000;
    if (failure === 'rpc-amount') f.state.rpcAmount = 1;
    expect((await f.run({ quote_id: Q })).status).toBe(400); expect(f.state.sessions).toBe(0);
  });
  it.each(['draft', 'declined', 'expired', 'closed'])('does not invoke the deposit RPC for a %s quote', async status => {
    const f = fixture(); f.state.quote.status = status;
    expect((await f.run({ quote_id: Q })).status).toBe(400); expect(f.state.rpcCalls).toBe(0);
  });
  it('returns the post-payment invoice receipt and refuses a second quote deposit', async () => {
    const f = fixture(); expect((await f.run({ quote_id: Q })).status).toBe(200);
    // Model the recorded result of reconciliation, without invoking any live webhook.
    Object.assign(f.state.invoice, { status: 'partial', amount_paid: 2718.75, balance_due: 8156.25, deposit_paid: true });
    const receipt = await f.read(); expect(receipt.status).toBe(200);
    expect(await receipt.json()).toMatchObject({ total: 10875, balance_due: 8156.25, deposit_paid: true, status: 'partial' });
    expect((await f.run({ quote_id: Q })).status).toBe(400); expect(f.state.sessions).toBe(1);
  });
  it('rejects a changed accepted snapshot after RPC resolution', async () => {
    const f = fixture();
    f.state.snapshotRpc = async () => {
      f.state.quote.accepted_snapshot = { total: 10875, deposit_amount: 3000 };
      return { invoice_id: I, charge_cents: 271875 };
    };
    expect((await f.run({ quote_id: Q })).status).toBe(400); expect(f.state.sessions).toBe(0);
  });
  it.each(['deleted', 'foreign-brand', 'no-customer'])('refuses a %s quote before calling the invoice-building RPC', async failure => {
    const f = fixture();
    if (failure === 'deleted') f.state.quote.deleted_at = '2026-12-10';
    if (failure === 'foreign-brand') f.state.quote.businesses = { shortcode: 'GCP' };
    if (failure === 'no-customer') f.state.quote.customer_id = null;
    expect((await f.run({ quote_id: Q })).status).toBe(400); expect(f.state.rpcCalls).toBe(0);
  });
});
describe('actual Terminal handler including positive collection authorization', () => {
  it.each([false, true])('supports location explicit=%s and records the assigned token scope', async explicit => {
    const f = fixture(); const response = await f.token({ business_id: B, ...(explicit ? { location_id: 'tml_fixture' } : {}) });
    expect(response.status).toBe(200); expect(await response.json()).toEqual({ secret: 'synthetic-token' });
    expect(f.state.tokens).toEqual([{ location: 'tml_fixture' }]);
    expect(f.state.records).toContainEqual({ table: 'terminal_sessions', value: expect.objectContaining({ business_id: B, location_id: 'tml_fixture' }) });
  });
  it.each(['none', 'duplicates', 'foreign', 'permission', 'tenant', 'identity', 'invalid', 'scan'])('fails closed for %s without issuing a token', async failure => {
    const f = fixture(); let explicit: string | undefined;
    if (failure === 'none') f.state.assignments = [];
    if (failure === 'duplicates') f.state.assignments.push({ id: 'tml_second', metadata: { business_id: B } });
    if (failure === 'foreign') explicit = 'tml_other';
    if (failure === 'permission') f.state.collection = false;
    if (failure === 'tenant') f.state.access = false;
    if (failure === 'identity') f.state.signedIn = false;
    if (failure === 'invalid') explicit = '';
    if (failure === 'scan') f.state.pages = true;
    const response = await f.token({ business_id: B, ...(explicit != null ? { location_id: explicit } : {}) });
    expect(response.status).not.toBe(200); expect(f.state.tokens).toHaveLength(0);
    if (failure === 'none') expect(await response.json()).toEqual({ error: 'No terminal location is assigned to this business.' });
    if (failure === 'duplicates') expect(await response.json()).toEqual({ error: 'Multiple terminal locations are assigned; select a location.' });
  });
  it('checks all provider pages before selecting a unique business assignment', async () => {
    const calls: unknown[] = [];
    const id = await locations.resolveAssignedLocation({ retrieve: async () => { throw new Error('Unexpected retrieval'); },
      list: async params => { calls.push(params); return params.starting_after
        ? { data: [{ id: 'tml_assigned', metadata: { business_id: B } }], has_more: false }
        : { data: [{ id: 'tml_foreign', metadata: { business_id: OTHER } }], has_more: true }; } }, B, undefined);
    expect(id).toBe('tml_assigned'); expect(calls).toEqual([{ limit: 100 }, { limit: 100, starting_after: 'tml_foreign' }]);
  });
  it('rejects assignments duplicated across provider pages', async () => {
    await expect(locations.resolveAssignedLocation({ retrieve: async () => { throw new Error('Unexpected retrieval'); },
      list: async params => ({ data: [{ id: params.starting_after ? 'tml_second' : 'tml_first', metadata: { business_id: B } }], has_more: !params.starting_after }) }, B, undefined)).rejects.toThrow('Multiple terminal locations');
  });
});
