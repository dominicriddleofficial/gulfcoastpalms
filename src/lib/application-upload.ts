/** Uploads only through the bounded server endpoint; returned capability is redeemed on submission. */
export async function uploadApplicationFile(file: File, kind: string): Promise<string> {
  const form = new FormData();
  form.set("file", file); form.set("kind", kind);
  const response = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/application-upload`, {
    method: "POST", headers: { apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY }, body: form,
  });
  const result = await response.json();
  if (!response.ok || typeof result.attachment !== "string") throw new Error("Attachment could not be uploaded. Please try again.");
  return result.attachment;
}
