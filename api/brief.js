const { json, method, getUserId, supabase, openai } = require("./_lib");

module.exports = async function handler(req, res) {
  if (req.method !== "GET" && req.method !== "POST") return method(res);
  const userId = getUserId(req);
  if (!userId) return json(res, 401, { error: "Missing Alfred user id" });

  const db = supabase();
  const [tasks, memories, drafts] = await Promise.all([
    db.from("alfred_tasks").select("*").eq("user_id", userId).eq("status", "open").order("created_at", { ascending: false }).limit(20),
    db.from("alfred_memories").select("*").eq("user_id", userId).order("created_at", { ascending: false }).limit(10),
    db.from("alfred_whatsapp_drafts").select("*").eq("user_id", userId).eq("status", "pending").order("created_at", { ascending: false }).limit(10),
  ]);
  const error = tasks.error || memories.error || drafts.error;
  if (error) return json(res, 500, { error: error.message });

  const urgent = tasks.data.filter((task) => task.priority === "high");
  const fallback = {
    title: "Morning Command Brief",
    summary: `You have ${tasks.data.length} open tasks, ${urgent.length} urgent items, and ${drafts.data.length} WhatsApp drafts awaiting approval.`,
    focus: urgent[0]?.title || tasks.data[0]?.title || "No urgent task is pending.",
    recommendation: "Close money risk and site execution blockers before taking new project calls.",
  };

  const generated = await openai([
    {
      role: "system",
      content: "You are Alfred, a private CEO assistant. Produce a short morning command brief with summary, focus, and recommendation. Be direct and operational.",
    },
    {
      role: "user",
      content: JSON.stringify({ tasks: tasks.data, memories: memories.data, drafts: drafts.data }),
    },
  ]);

  const briefing = {
    user_id: userId,
    title: fallback.title,
    summary: generated || fallback.summary,
    focus: fallback.focus,
    recommendation: fallback.recommendation,
  };

  const { data, error: insertError } = await db.from("alfred_briefings").insert(briefing).select("*").single();
  if (insertError) return json(res, 500, { error: insertError.message });
  return json(res, 200, data);
};
