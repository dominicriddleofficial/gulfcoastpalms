import { afterEach,beforeEach,describe,expect,it,vi } from "vitest";
import { readPortalCredential,savePortalSession } from "@/lib/portal-session";
const token="a".repeat(64);
beforeEach(()=>{sessionStorage.clear();history.replaceState(null,"","/portal");});
afterEach(()=>{vi.restoreAllMocks();history.replaceState(null,"","/");});
describe("portal credentials never stay in navigation URLs",()=>{
 it("takes a magic link out of the location before requesting redemption",()=>{history.replaceState(null,"",`/portal?token=${token}`);expect(readPortalCredential()).toEqual({kind:"link",token});expect(location.search).toBe("");});
 it("restores a separate unexpired session after refresh",()=>{savePortalSession(token,new Date(Date.now()+60000).toISOString());expect(readPortalCredential()).toEqual({kind:"session",token});expect(location.href).not.toContain(token);});
 it("does not restore an expired session",()=>{savePortalSession(token,new Date(Date.now()-1).toISOString());expect(readPortalCredential()).toBeNull();});
 it("still clears a link when storage is blocked",()=>{vi.spyOn(Storage.prototype,"getItem").mockImplementation(()=>{throw new Error("blocked");});history.replaceState(null,"",`/portal?token=${token}`);expect(readPortalCredential()?.kind).toBe("link");expect(location.search).toBe("");});
});
