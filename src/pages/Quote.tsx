import { useState, useRef, useEffect } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Loader2, Send, Phone, MessageSquare } from "lucide-react";
import Layout from "@/components/Layout";
import SEOHead from "@/components/SEOHead";
import { submitLead } from "@/lib/submit-lead";
import { trackEvent } from "@/lib/analytics";
import { serviceNavLinks } from "@/data/services";
import { locations } from "@/data/locations";
import { PHONE_NUMBER_TEL, PHONE_NUMBER_DISPLAY, SMS_NUMBER } from "@/data/contact";
import { publicMarketing } from "@/data/publicMarketing";
import { Button } from "@/components/ui/button";
import { toast } from "@/hooks/use-toast";

const Quote = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const renderTime = useRef(Date.now());
  const started = useRef(false);
  const [submitting, setSubmitting] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  const [ready, setReady] = useState(false);
  const sending = useRef(false);
  const source = searchParams.get("source") || "quote_page";
  const markStarted = () => {
    if (started.current) return;
    started.current = true;
    trackEvent("quote_request_started", { source });
  };
  useEffect(() => {
    const form = formRef.current;
    if (!form) return;
    // Keep anything the visitor or password manager already entered before hydration.
    for (const key of ["service", "message"]) {
      const input = form.elements.namedItem(key) as HTMLSelectElement | HTMLTextAreaElement;
      const prefill = searchParams.get(key);
      if (!input.value && prefill) input.value = prefill;
    }
    if (form.dataset.started) markStarted();
    setReady(true);
  }, [searchParams]);

  const onSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (sending.current || !ready) return;
    sending.current = true;
    setSubmitting(true);
    markStarted();
    const values = new FormData(e.currentTarget);
    const field = (name: string) => String(values.get(name) ?? "");

    const composedMessage = [
      field("address") ? `Address: ${field("address")}` : null,
      field("message") || null,
    ]
      .filter(Boolean)
      .join("\n");

    const result = await submitLead({
      name: field("name"),
      phone: field("phone"),
      email: field("email") || undefined,
      service: field("service") || undefined,
      location: field("location") || undefined,
      message: composedMessage || undefined,
      source: "quote_request_page",
      website: field("website"),
      formRenderTime: renderTime.current,
    });

    if (result.success) {
      // The single successful-submit event is recorded by submitLead.
      navigate("/thank-you");
    } else {
      toast({
        title: "Could not submit",
        description: result.error || "Please try again or call us directly.",
        variant: "destructive",
      });
      sending.current = false;
      setSubmitting(false);
    }
  };

  return (
    <Layout>
      <SEOHead
        title="Get a Free Tree Service & Palm Care Quote | Gulf Coast Palms"
        description="Request a free quote for tree removal, tree trimming, storm cleanup or palm care across the Emerald Coast. Call or text (850) 910-1290."
        canonicalUrl="/quote"
      />
      <section className="section-padding">
        <div className="container mx-auto max-w-2xl">
          <div className="text-center mb-8">
            <h1 className="font-display text-4xl md:text-5xl font-bold text-foreground mb-3">
              Get a Free Quote
            </h1>
            <p className="font-body text-base md:text-lg text-muted-foreground">
              {publicMarketing.quoteText}
            </p>
          </div>

          <div className="flex flex-col sm:flex-row gap-3 justify-center mb-6">
            <a
              href={PHONE_NUMBER_TEL}
              data-track-placement="quote_page"
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-primary text-primary-foreground font-body font-semibold text-sm"
            >
              <Phone className="w-4 h-4" /> Call {PHONE_NUMBER_DISPLAY}
            </a>
            <a
              href={SMS_NUMBER}
              data-track-placement="quote_page"
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg border-2 border-primary text-primary font-body font-semibold text-sm"
            >
              <MessageSquare className="w-4 h-4" /> Text Us a Photo
            </a>
          </div>

          <form
            ref={formRef}
            method="post"
            data-gcp-quote=""
            onInput={(event) => { if ((event.target as HTMLInputElement).name !== "website") markStarted(); }}
            onSubmit={onSubmit}
            className="bg-card border border-border rounded-2xl p-5 md:p-8 space-y-4 shadow-sm"
          >
            <noscript>Call or text {PHONE_NUMBER_DISPLAY} to request your quote.</noscript>
            {/* Honeypot */}
            <input
              type="text"
              name="website"
              tabIndex={-1}
              autoComplete="off"
              className="hidden"
              aria-hidden="true"
            />

            <div>
              <label htmlFor="q-name" className="block font-body text-sm font-medium text-foreground mb-1">
                Name <span className="text-destructive">*</span>
              </label>
              <input
                id="q-name"
                name="name"
                required
                className="w-full px-3 py-2.5 rounded-lg border border-input bg-background font-body text-base focus:outline-none focus:ring-2 focus:ring-ring"
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label htmlFor="q-phone" className="block font-body text-sm font-medium text-foreground mb-1">
                  Phone <span className="text-destructive">*</span>
                </label>
                <input
                  id="q-phone"
                  name="phone"
                  type="tel"
                  inputMode="tel"
                  required
                  className="w-full px-3 py-2.5 rounded-lg border border-input bg-background font-body text-base focus:outline-none focus:ring-2 focus:ring-ring"
                />
              </div>
              <div>
                <label htmlFor="q-email" className="block font-body text-sm font-medium text-foreground mb-1">
                  Email <span className="text-muted-foreground text-xs">(optional)</span>
                </label>
                <input
                  id="q-email"
                  name="email"
                  type="email"
                  inputMode="email"
                  className="w-full px-3 py-2.5 rounded-lg border border-input bg-background font-body text-base focus:outline-none focus:ring-2 focus:ring-ring"
                />
              </div>
            </div>

            <div>
              <label htmlFor="q-address" className="block font-body text-sm font-medium text-foreground mb-1">
                Property Address <span className="text-muted-foreground text-xs">(optional)</span>
              </label>
              <input
                id="q-address"
                name="address"
                placeholder="123 Main St, Navarre, FL"
                className="w-full px-3 py-2.5 rounded-lg border border-input bg-background font-body text-base focus:outline-none focus:ring-2 focus:ring-ring"
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label htmlFor="q-service" className="block font-body text-sm font-medium text-foreground mb-1">
                  Service Needed
                </label>
                <select
                  id="q-service"
                  name="service"
                  className="w-full px-3 py-2.5 rounded-lg border border-input bg-background font-body text-base focus:outline-none focus:ring-2 focus:ring-ring"
                >
                  <option value="">Select a service</option>
                  {serviceNavLinks.map((s) => (
                    <option key={s.to} value={s.label}>
                      {s.label}
                    </option>
                  ))}
                  <option value="Other / Not sure">Other / Not sure</option>
                </select>
              </div>
              <div>
                <label htmlFor="q-location" className="block font-body text-sm font-medium text-foreground mb-1">
                  Service Area
                </label>
                <select
                  id="q-location"
                  name="location"
                  className="w-full px-3 py-2.5 rounded-lg border border-input bg-background font-body text-base focus:outline-none focus:ring-2 focus:ring-ring"
                >
                  <option value="">Select your area</option>
                  {locations.map((loc) => (
                    <option key={loc.slug} value={`${loc.city}, ${loc.state}`}>
                      {loc.city}, {loc.state}
                    </option>
                  ))}
                  <option value="Other">Other / Not listed</option>
                </select>
              </div>
            </div>

            <div>
              <label htmlFor="q-message" className="block font-body text-sm font-medium text-foreground mb-1">
                Tell us about your trees or palms
              </label>
              <textarea
                id="q-message"
                name="message"
                rows={4}
                placeholder="Tree or palm species, work needed, approximate size, access notes…"
                className="w-full px-3 py-2.5 rounded-lg border border-input bg-background font-body text-base focus:outline-none focus:ring-2 focus:ring-ring resize-y"
              />
              <p className="mt-2 font-body text-xs text-muted-foreground">
                You can text a photo taken from a safe distance to{" "}
                <a href={SMS_NUMBER} className="text-primary font-semibold underline-offset-2 hover:underline">
                  {PHONE_NUMBER_DISPLAY}
                </a>
                .
              </p>
            </div>

            <Button
              type="submit"
              disabled={!ready || submitting}
              className="w-full inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-primary text-primary-foreground font-body font-bold text-base hover:bg-palm-light transition-colors disabled:opacity-60"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" /> Submitting…
                </>
              ) : (
                <>
                  <Send className="w-5 h-5" /> Request My Free Quote
                </>
              )}
            </Button>

            <p className="font-body text-xs text-muted-foreground text-center">
              By submitting you agree to be contacted about your request. We never share your info.
            </p>
          </form>
        </div>
      </section>
    </Layout>
  );
};

export default Quote;
