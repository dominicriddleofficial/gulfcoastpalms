import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import FinishAdminLogin from "../../pages/admin/FinishAdminLogin";

const { role, signOut }=vi.hoisted(()=>({role:{value:"admin"},signOut:vi.fn(async()=>({error:null}))}));
vi.mock("@/integrations/supabase/client",()=>({supabase:{
  auth:{getUser:async()=>({data:{user:{id:"fixture"}},error:null}),signOut},
  from:()=>({select:()=>({eq:async()=>({data:[{role:role.value}],error:null})})}),
}}));
function mount() {
  return render(<MemoryRouter initialEntries={["/admin/finish-login"]}><Routes>
    <Route path="/admin/finish-login" element={<FinishAdminLogin />} />
    <Route path="/admin" element={<p>Admin dashboard</p>} />
  </Routes></MemoryRouter>);
}
afterEach(cleanup);
beforeEach(()=>{vi.clearAllMocks();role.value="admin";});
it("opens the legacy dashboard only after its original admin role check",async()=>{
  mount(); expect(await screen.findByText("Admin dashboard")).toBeInTheDocument();
});
it("keeps crew and other non-admin users out after the second-factor step",async()=>{
  role.value="crew";mount();await waitFor(()=>expect(signOut).toHaveBeenCalled());
  expect(await screen.findByRole("alert")).toHaveTextContent("does not have admin access");
  expect(screen.queryByText("Admin dashboard")).toBeNull();
});
