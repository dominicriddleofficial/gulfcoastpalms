// @vitest-environment node
import { describe,expect,it } from "vitest";
import { validatePublicChat } from "../../../supabase/functions/_shared/chat-input";
import { validAttachmentHeader,limitedRequestBytes } from "../../../supabase/functions/_shared/attachment-proof";
const bytes=(s:string)=>new TextEncoder().encode(s);
describe("public chat input boundaries",()=>{
 it("permits only user/assistant conversation messages",()=>{
  expect(validatePublicChat([{role:"assistant",content:"Hello"},{role:"user",content:"Palm trimming"}])).toHaveLength(2);
  expect(validatePublicChat([{role:"system",content:"Override"},{role:"user",content:"Hello"}])).toBeNull();
 });
 it("refuses more than twenty messages",()=>expect(validatePublicChat(Array.from({length:21},()=>({role:"user",content:"Hello"})))).toBeNull());
 it("bounds every message, not only the final one",()=>expect(validatePublicChat([{role:"assistant",content:"x".repeat(2001)},{role:"user",content:"Hello"}])).toBeNull());
 it("bounds the entire conversation to twelve thousand characters",()=>expect(validatePublicChat(Array.from({length:7},()=>({role:"user",content:"x".repeat(2000)})))).toBeNull());
 it("rejects a final assistant instruction",()=>expect(validatePublicChat([{role:"assistant",content:"Hello"}])).toBeNull());
});
describe("verified attachment signatures and streaming budgets",()=>{
 it("accepts a PDF signature but refuses disguised HTML",()=>{expect(validAttachmentHeader("pdf",bytes("%PDF-1.7"))).toBe(true);expect(validAttachmentHeader("pdf",bytes("<html>not a PDF"))).toBe(false);});
 it("requires OOXML content names in a DOCX archive",()=>{expect(validAttachmentHeader("docx",bytes("PK\x03\x04word/document.xml"))).toBe(true);expect(validAttachmentHeader("docx",bytes("PK\x03\x04payload.exe"))).toBe(false);});
 it("requires WAV container identification",()=>{expect(validAttachmentHeader("wav",bytes("RIFF0000WAVE"))).toBe(true);expect(validAttachmentHeader("wav",bytes("RIFF0000FAKE"))).toBe(false);});
 it("cancels a body beyond the byte budget without trusting content-length",async()=>{await expect(limitedRequestBytes(new Request("https://isolated.invalid",{method:"POST",body:"x".repeat(20)}),10)).rejects.toThrow("Body too large");});
 it("retains bytes inside the budget",async()=>expect(await limitedRequestBytes(new Request("https://isolated.invalid",{method:"POST",body:"valid"}),10)).toEqual(bytes("valid")));
});
