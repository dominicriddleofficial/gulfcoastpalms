// @vitest-environment node
import { verifiedSessionMeetsMfa } from "../../../supabase/functions/_shared/security-policy";
import { it,describe,expect } from "vitest";
import { readFileSync } from "node:fs";
import { transformSync } from "esbuild";
const job="11111111-1111-4111-8111-111111111111";
const other="22222222-2222-4222-8222-222222222222";
const business="33333333-3333-4333-8333-333333333333";
const source=readFileSync("supabase/functions/update-visit-status/index.ts","utf8").replace(/^import .*;$/gm,"");
const code=transformSync(source,{loader:"ts",format:"cjs"}).code;
async function run(visitBusiness:string,visitJob:string) {
 let handler: ((r:Request)=>Promise<Response>) | undefined;
 let writes=0;
 const db={auth:{getUser:async()=>({data:{user:{id:"fixture-user"}},error:null})},rpc:async()=>({data:true,error:null}),from:(table:string)=>{
  const data=table==="jobber_jobs" ? {id:job,business_id:business,visit_status:"scheduled"} : table==="platform_jobs" ? {id:job,business_id:business} : {id:other,business_id:visitBusiness,job_id:visitJob};
  const chain={select:()=>chain,eq:()=>chain,maybeSingle:async()=>({data,error:null}),update:()=>{writes++;return chain;},then:(resolve:(v:unknown)=>unknown)=>Promise.resolve({data,error:null}).then(resolve)};return chain;
 }};
 new Function("verifiedSessionMeetsMfa","createClient","Deno",code)(verifiedSessionMeetsMfa,()=>db,{env:{get:()=>"isolated-only"},serve:(fn:(r:Request)=>Promise<Response>)=>{handler=fn;}});
 if(!handler) throw new Error("Handler missing");
 const response=await handler(new Request("https://isolated.invalid",{method:"POST",headers:{Authorization:"Bearer fixture"},body:JSON.stringify({jobber_job_id:job,visit_id:other,action:"start_visit"})}));
 return {status:response.status,writes};
}
describe("actual visit handler, synthetic sessions and rows",()=>{
 it("refuses another business's supplied visit before any writes",async()=>expect(await run(other,job)).toEqual({status:403,writes:0}));
 it("refuses another job's visit in the same business before any writes",async()=>expect(await run(business,other)).toEqual({status:403,writes:0}));
});
