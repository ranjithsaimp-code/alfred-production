const { json, method, getUserId, supabase } = require("./_lib");

module.exports = async function handler(req, res) {
  if (req.method !== "GET") return method(res);
  const userId = getUserId(req);
  if (!userId) return json(res, 401, { error: "Missing Alfred user id" });

  const db = supabase();
  const [tasks, memories, drafts, briefings, startup] = await Promise.all([
    db.from("alfred_tasks").select("*").eq("user_id", userId).order("created_at", { ascending: false }),
    db.from("alfred_memories").select("*").eq("user_id", userId).order("created_at", { ascending: false }),
    db.from("alfred_whatsapp_drafts").select("*").eq("user_id", userId).order("created_at", { ascending: false }),
    db.from("alfred_briefings").select("*").eq("user_id", userId).order("created_at", { ascending: false }).limit(10),
    db.from("alfred_startup_actions").select("*").eq("user_id", userId).order("rank", { ascending: true }),
  ]);

  const error = tasks.error || memories.error || drafts.error || briefings.error || startup.error;
  if (error) return json(res, 500, { error: error.message });

  return json(res, 200, {
    tasks: tasks.data,
    memories: memories.data,
    drafts: drafts.data,
    briefings: briefings.data,
    startup: startup.data,
  });
};
