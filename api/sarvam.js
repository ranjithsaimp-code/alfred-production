const { json, method, getUserId, supabase, body, requireEnv } = require("./_lib");

module.exports = async function handler(req, res) {
  if (req.method !== "POST") return method(res);
  const userId = getUserId(req);
  if (!userId) return json(res, 401, { error: "Missing Alfred user id" });
  const input = await body(req);

  if (!input.audioUrl && !input.text) {
    return json(res, 400, { error: "audioUrl or text is required" });
  }

  if (input.text) {
    return saveTranscript(userId, input.text, "manual_text", res);
  }

  try {
    const apiKey = requireEnv("SARVAM_API_KEY");
    return json(res, 501, {
      error: "Sarvam audio transcription endpoint is prepared but needs provider-specific multipart upload wiring.",
      setup: "SARVAM_API_KEY exists, now connect audio upload format from the chosen Sarvam STT endpoint.",
      apiKeyPresent: Boolean(apiKey),
    });
  } catch (error) {
    return json(res, error.statusCode || 500, {
      error: error.message,
      setup: "Add SARVAM_API_KEY in Vercel to enable Indian-language transcription.",
    });
  }
};

async function saveTranscript(userId, text, source, res) {
  const db = supabase();
  const { data, error } = await db
    .from("alfred_memory_events")
    .insert({
      user_id: userId,
      event_type: "voice_transcript",
      subject: "Voice input",
      detail: text,
      source,
      importance: 60,
    })
    .select("*")
    .single();
  if (error) return json(res, 500, { error: error.message });
  return json(res, 200, { transcript: text, event: data });
}
