// To switch providers, change LLM_PROVIDER in Supabase secrets.
// Add the new provider's API key. No other code changes needed.

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const ANTHROPIC_API_KEY = Deno.env.get("ANTHROPIC_API_KEY")!;
const LLM_PROVIDER = Deno.env.get("LLM_PROVIDER") || "anthropic";
const LLM_MODEL = Deno.env.get("LLM_MODEL") || "claude-haiku-4-5-20251001";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, content-type",
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  // The anon key is public (it sits in config.js on GitHub), so it must not be
  // able to spend the Anthropic credit. The gateway has already verified the
  // JWT signature (verify_jwt is on); here we only allow a signed-in user or
  // the service role used by the other edge functions.
  const auth = req.headers.get("authorization") || "";
  const isServer = auth === `Bearer ${Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")}`;
  const role = jwtRole(auth);
  if (!isServer && role !== "authenticated" && role !== "service_role") {
    return new Response(JSON.stringify({ error: "Sign in required" }), {
      status: 401,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  try {
    const { prompt, systemPrompt, maxTokens } = await req.json();

    let text = "";

    if (LLM_PROVIDER === "anthropic") {
      const res = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-api-key": ANTHROPIC_API_KEY,
          "anthropic-version": "2023-06-01",
        },
        body: JSON.stringify({
          model: LLM_MODEL,
          max_tokens: maxTokens || 1024,
          system: systemPrompt || "You are a helpful assistant.",
          messages: [{ role: "user", content: prompt }],
        }),
      });

      const data = await res.json();
      text = data.content?.[0]?.text || "";
    } else {
      text = "Provider not supported: " + LLM_PROVIDER;
    }

    return new Response(JSON.stringify({ text }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    return new Response(JSON.stringify({ error: e.message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});

function jwtRole(authHeader: string): string | null {
  try {
    const payload = authHeader.replace(/^Bearer\s+/i, "").split(".")[1];
    const b64 = payload.replace(/-/g, "+").replace(/_/g, "/");
    const json = atob(b64 + "=".repeat((4 - (b64.length % 4)) % 4));
    return JSON.parse(json).role ?? null;
  } catch {
    return null;
  }
}
