// @vitest-environment node
import { readFileSync } from "node:fs";
import { transformSync } from "esbuild";
import { expect, it, vi } from "vitest";
import { IntakeRefusal, publicJson } from "../../../supabase/functions/_shared/public-intake";

const source=readFileSync("supabase/functions/_shared/scheduled-request.ts","utf8").replace(/^import .*;$/gm,"").replace("export async function","async function");
const compiled=transformSync(source,{loader:"ts",format:"cjs"}).code;
function fixture(returned: boolean, error: null | Error = null) {
  const normal=vi.fn(async()=>new Response(null,{status:401}));
  const rpc=vi.fn(async()=>({data:returned,error}));
  const db=()=>({rpc});
  const run=new Function("authorizeRequest","createClient","Deno","IntakeRefusal","publicJson",compiled+"\nreturn authorizeScheduledRequest;")
    (normal,db,{env:{get:()=>"synthetic"}},IntakeRefusal,publicJson);
  return {run,normal,rpc};
}
const proof="ab".repeat(32);
const request=(header?:string, body='{"stage":"fixture"}')=>new Request("https://fixture.invalid",{method:"POST",headers:header?{"x-gcp-scheduled-run":header}:{},body});
it("passes a pre-existing caller through its original authorization rules", async()=>{
  const f=fixture(false);
  expect((await f.run(request(),"eod-nudge",{},{internalOnly:true})).status).toBe(401);
  expect(f.normal).toHaveBeenCalledOnce(); expect(f.rpc).not.toHaveBeenCalled();
});
it("consumes the expected worker and payload before granting access",async()=>{
  const f=fixture(true); const r=request(proof);
  expect(await f.run(r,"eod-nudge",{},{internalOnly:true})).toBeNull();
  expect(f.rpc).toHaveBeenCalledWith("gcp_consume_scheduled_request",{p_worker:"eod-nudge",p_body:{stage:"fixture"},p_proof:proof});
  expect(await r.json()).toEqual({stage:"fixture"}); expect(f.normal).not.toHaveBeenCalled();
});
it("rejects malformed, oversized, unrecognized and unavailable credentials without falling back",async()=>{
  const f=fixture(false);
  expect((await f.run(request("invalid"),"eod-nudge",{},{})).status).toBe(403);
  expect((await f.run(request(proof," ".repeat(17000)),"eod-nudge",{},{})).status).toBe(413);
  expect(f.rpc).not.toHaveBeenCalled();
  expect((await f.run(request(proof),"eod-nudge",{},{})).status).toBe(403);
  expect(f.normal).not.toHaveBeenCalled();
  const offline=fixture(false,new Error("offline"));
  expect((await offline.run(request(proof),"eod-nudge",{},{})).status).toBe(503);
});
