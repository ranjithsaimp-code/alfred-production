const { json, method, getUserId, supabase, requireEnv } = require("./_lib");

module.exports = async function handler(req, res) {
  if (req.method !== "POST" && req.method !== "GET") return method(res);
  const userId = getUserId(req);
  if (!userId) return json(res, 401, { error: "Missing Alfred user id" });

  try {
    const baseUrl = requireEnv("NORVEN_API_URL");
    const token = requireEnv("NORVEN_API_KEY");
    const response = await fetch(`${baseUrl.replace(/\/$/, "")}/api/alfred-sync`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const payload = await response.json();
    if (!response.ok) return json(res, 502, { error: "Norven sync failed", payload });

    const db = supabase();
    const events = Array.isArray(payload.events) ? payload.events : [];
    if (events.length) {
      await db.from("alfred_memory_events").insert(
        events.map((event) => ({
          user_id: userId,
          event_type: event.type || "norven_sync",
          subject: event.subject || "Norven",
          detail: event.detail || JSON.stringify(event),
          source: "Norven",
          importance: event.importance || 70,
          metadata: event,
        }))
      );
    }

    return json(res, 200, { ok: true, importedEvents: events.length, payload });
  } catch (error) {
    return json(res, error.statusCode || 500, {
      error: error.message,
      setup: "Add NORVEN_API_URL and NORVEN_API_KEY in Vercel after Norven exposes /api/alfred-sync.",
    });
  }
};
