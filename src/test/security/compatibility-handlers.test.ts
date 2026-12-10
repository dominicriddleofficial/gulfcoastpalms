// @vitest-environment node
import {describe,it,expect} from 'vitest';
import {transformSync} from 'esbuild';
import {readFileSync} from 'node:fs';
import {z} from 'zod';
import {relayShortcode,relayCredential,RELAY_BUSINESSES} from '../../../supabase/functions/_shared/external-lead-contract';
import {verifiedSessionMeetsMfa,PRIVATE_HEADERS} from '../../../supabase/functions/_shared/security-policy';
function handler(file:string,db:unknown,provider?:()=>Promise<Response>){
 let handle: ((r:Request)=>Promise<Response>) | undefined;
 const code=transformSync(readFileSync(file,'utf8').replace(/^import .*;$/gm,'').replace(/export /g,''),{loader:'ts',format:'cjs',target:'es2022'}).code;
 const env: Record<string,string>={EXTERNAL_LEAD_API_KEY:'synthetic-partner',SUPABASE_URL:'https://fixture.invalid',SUPABASE_SERVICE_ROLE_KEY:'synthetic-service',SUPABASE_ANON_KEY:'synthetic-public'};
 new Function('verifiedSessionMeetsMfa','createClient','z','Deno','relayShortcode','relayCredential','RELAY_BUSINESSES','PRIVATE_HEADERS','exports','fetch',code)(verifiedSessionMeetsMfa,()=>db,z,{env:{get:(name:string)=>env[name]},serve:(fn:(r:Request)=>Promise<Response>)=>{handle=fn;}},relayShortcode,relayCredential,RELAY_BUSINESSES,PRIVATE_HEADERS,{},provider??(()=>{throw new Error("No external requests in tests");}));
 if(!handle)throw new Error('Handler not registered');return handle;
}
function relayDb(){const calls: Array<{table:string;field?:string;value?:unknown}>=[];let inserts=0;
 const db={from:(table:string)=>{calls.push({table});const result={data:table==='businesses'?{id:RELAY_BUSINESSES.PPS,shortcode:'PPS'}:[],error:null};
 const chain={select:()=>chain,eq:(field:string,value:unknown)=>{calls.push({table,field,value});return chain;},gte:()=>chain,limit:async()=>result,maybeSingle:async()=>result,insert:()=>{inserts++;return chain;},single:async()=>({data:{id:'synthetic-lead'},error:null})};return chain;}};
 return {db,calls,inserts:()=>inserts};}
describe('relay handler with mocked database only',()=>{
 it.each(['header','dual','legacy'])('accepts the PPS %s contract without messaging',async mode=>{const f=relayDb();const run=handler('supabase/functions/receive-external-lead/index.ts',f.db);const r=await run(new Request('https://fixture.invalid',{method:'POST',headers:mode==='legacy'?{}:{'x-api-key':'synthetic-partner'},body:JSON.stringify({business_shortcode:' pps ',api_key:mode==='header'?undefined:'synthetic-partner',inquiry_name:'Synthetic relay'})}));expect(r.status).toBe(200);expect(f.inserts()).toBe(1);expect(f.calls).toContainEqual({table:'businesses',field:'id',value:RELAY_BUSINESSES.PPS});expect(f.calls).toContainEqual({table:'businesses',field:'shortcode',value:'PPS'});});
 it('rejects conflicting keys before any database query',async()=>{const f=relayDb();const run=handler('supabase/functions/receive-external-lead/index.ts',f.db);const r=await run(new Request('https://fixture.invalid',{method:'POST',headers:{'x-api-key':'synthetic-partner'},body:JSON.stringify({business_shortcode:'PPS',api_key:'different',inquiry_name:'Synthetic'})}));expect(r.status).toBe(401);expect(f.calls).toHaveLength(0);expect(f.inserts()).toBe(0);});
});
function passwordDb(failure:string){let flags=0,updates=0;const db={auth:{getUser:async()=>({data:{user:failure==='identity'?null:{id:'synthetic-user'}},error:null}),updateUser:async()=>{updates++;return {data:{user:failure==='provider'?null:{id:'synthetic-user'}},error:failure==='provider'?new Error('private-provider-error'):null};}},from:()=>{const chain={select:()=>chain,eq:()=>chain,maybeSingle:async()=>({data:{user_id:'synthetic-user'},error:null}),update:(value:unknown)=>{expect(value).toEqual({must_change_password:false});flags++;return chain;},single:async()=>({data:failure==='flag'?null:{user_id:'synthetic-user'},error:failure==='flag'?new Error('private-db-error'):null})};return chain;}};return{db,flags:()=>flags,updates:()=>updates,provider:async()=>{updates++;return new Response(JSON.stringify({id:"synthetic-user"}),{status:failure==="provider"?400:200});}};}
describe('managed password handler with synthetic provider',()=>{
 it('only clears the own flag after a confirmed password update',async()=>{const f=passwordDb('');const run=handler('supabase/functions/change-staff-password/index.ts',f.db,f.provider);const r=await run(new Request('https://fixture.invalid',{method:'POST',headers:{Authorization:'Bearer synthetic-session'},body:JSON.stringify({password:'SyntheticPassword!123'})}));expect(r.status).toBe(200);expect(f.flags()).toBe(1);expect(f.updates()).toBe(1);});
 it.each(['identity','provider','flag'])('fails closed on %s failure',async failure=>{const f=passwordDb(failure);const run=handler('supabase/functions/change-staff-password/index.ts',f.db,f.provider);const r=await run(new Request('https://fixture.invalid',{method:'POST',headers:{Authorization:'Bearer synthetic-session'},body:JSON.stringify({password:'SyntheticPassword!123'})}));expect(r.status).not.toBe(200);if(failure!=='flag')expect(f.flags()).toBe(0);expect(await r.text()).not.toContain('private-');});
});
