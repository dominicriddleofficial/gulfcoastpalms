// @vitest-environment node
import { describe,it,expect } from "vitest";
import { readFileSync } from "node:fs";
import { transformSync } from "esbuild";
import { verifiedSessionMeetsMfa, PRIVATE_HEADERS,UUID_RE,normalizeEmail } from "../../../supabase/functions/_shared/security-policy";
const id="11111111-1111-4111-8111-111111111111";
function compile(path:string,name:string,args:string[]) { const source=readFileSync(path,"utf8").replace(/^import .*;$/gm,"").replace(/export /g,"");return new Function(...args,transformSync(source,{loader:"ts",format:"cjs"}).code+`\nreturn ${name};`); }
const emailFactory=compile("supabase/functions/_shared/document-email.ts","validateDocumentEmail",["createClient","Deno","PRIVATE_HEADERS","UUID_RE","normalizeEmail"]);
const crewFactory=compile("supabase/functions/_shared/crew-message.ts","authorizedCrewMessage",["createClient","Deno","UUID_RE","verifiedSessionMeetsMfa"]);
const env={env:{get:()=>"isolated-only"}};
const request=(body:unknown)=>new Request("https://isolated.invalid",{method:"POST",headers:{Authorization:"Bearer fixture"},body:JSON.stringify(body)});
function chain(data:unknown) {const result={data,error:null}; const value={select:()=>value,eq:()=>value,is:()=>value,limit:()=>value,maybeSingle:async()=>result,then:(resolve:(x:typeof result)=>unknown)=>Promise.resolve(result).then(resolve)};return value;}
describe("saved document email boundaries",()=>{
 const db={auth:{getUser:async()=>({data:{user:{email:"office@example.test"}},error:null})},from:()=>chain({customer_id:id,quote_number:"PPS-Q-1",total:100,platform_customers:{email:"customer@example.test"},businesses:{public_brand_name:"PPS",legal_name:"PPS",support_email:"office@example.test"}})};
 const verify=emailFactory(()=>db,env,PRIVATE_HEADERS,UUID_RE,normalizeEmail);
 const body={quoteId:id,quoteNumber:"PPS-Q-1",recipientEmail:"Customer@Example.Test",businessName:"PPS",quoteUrl:`https://gulfcoastpalmservices.com/quote/pps/${id}`};
 it("allows the saved customer and canonical document link",async()=>expect(await verify(request(body),{},"quote")).toBeNull());
 it("refuses another recipient even for an authorized staff caller",async()=>expect((await verify(request({...body,recipientEmail:"other@example.test"}),{},"quote"))?.status).toBe(403));
 it("refuses a phishing document link",async()=>expect((await verify(request({...body,quoteUrl:`https://attacker.invalid/${id}`}),{},"quote"))?.status).toBe(403));
 it("refuses a fabricated quote number",async()=>expect((await verify(request({...body,quoteNumber:"OTHER"}),{},"quote"))?.status).toBe(403));
 it("refuses an arbitrary copied recipient",async()=>expect((await verify(request({...body,ccEmail:"other@example.test"}),{},"quote"))?.status).toBe(403));
});
describe("assigned crew on-my-way messaging",()=>{
 function verify(assigned:boolean,role="crew") {
  const db={auth:{getUser:async()=>({data:{user:{id:"fixture-user"}},error:null})},rpc:async(name:string)=>({data:name==="is_restricted_climber"?false:role,error:null}),from:(table:string)=>chain(table==="jobber_jobs"?{id,business_id:id,client_name:"Customer",client_phone:"0000000000"}:assigned?[{id}]:[])};
  return crewFactory(()=>db,env,UUID_RE,verifiedSessionMeetsMfa);
 }
 const body={purpose:"on_my_way",jobber_job_id:id,eta_minutes:30,to:"attacker",message:"arbitrary text"};
 it("uses the saved recipient and controlled ETA message, not arbitrary body content",async()=>expect(await verify(true)(request(body))).toEqual({to:"0000000000",message:"Hi Customer, Gulf Coast Palms here — on our way to your property now. See you in about 30 min."}));
 it("refuses an unassigned crew job",async()=>expect(await verify(false)(request(body))).toBeNull());
 it("preserves owner dispatch without requiring crew assignment",async()=>expect(await verify(false,"owner")(request(body))).not.toBeNull());
 it("refuses an unapproved ETA",async()=>expect(await verify(true)(request({...body,eta_minutes:999}))).toBeNull());
});
