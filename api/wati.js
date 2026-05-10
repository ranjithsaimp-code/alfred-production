const { json, method, getUserId, supabase, body, requireEnv } = require("./_lib");

module.exports = async function handler(req, res) {
  if (req.method !== "POST") return method(res);
  const userId = getUserId(req);
  if (!userId) return json(res, 401, { error: "Missing Alfred user id" });
  const input = await body(req);
  if (!input.draftId && (!input.to || !input.message)) {
    return json(res, 400, { error: "draftId or to/message is required" });
  }

  const db = supabase();
  let draft = null;
  if (input.draftId) {
    const found = await db
      .from("alfred_whatsapp_drafts")
      .select("*")
      .eq("id", input.draftId)
      .eq("user_id", userId)
      .single();
    if (found.error) return json(res, 404, { error: found.error.message });
    draft = found.data;
  }

  const phone = input.to || draft?.recipient_phone;
  const message = input.message || draft?.message;
  if (!phone) return json(res, 400, { error: "recipient phone is required before sending via WATI" });

  try {
    const baseUrl = requireEnv("WATI_API_URL");
    const token = requireEnv("WATI_API_KEY");
    const response = await fetch(`${baseUrl.replace(/\/$/, "")}/api/v1/sendSessionMessage/${encodeURIComponent(phone)}?messageText=${encodeURIComponent(message)}`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
    });
    const provider = await response.json().catch(() => ({}));
    if (!response.ok) return json(res, 502, { error: "WATI send failed", provider });

    if (draft?.id) {
      await db
        .from("alfred_whatsapp_drafts")
        .update({ status: "sent", sent_at: new Date().toISOString(), provider_message_id: provider.id || provider.messageId || null })
        .eq("id", draft.id)
        .eq("user_id", userId);
    }

    return json(res, 200, { ok: true, provider });
  } catch (error) {
    return json(res, error.statusCode || 500, {
      error: error.message,
      setup: "Add WATI_API_URL and WATI_API_KEY in Vercel to enable live WhatsApp sending.",
    });
  }
};
