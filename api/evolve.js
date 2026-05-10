const { json, method, getUserId, supabase, openai } = require("./_lib");

module.exports = async function handler(req, res) {
  if (req.method !== "POST" && req.method !== "GET") return method(res);
  const userId = getUserId(req);
  if (!userId) return json(res, 401, { error: "Missing Alfred user id" });

  const db = supabase();
  const [tasks, memories, events, patterns, rules] = await Promise.all([
    db.from("alfred_tasks").select("*").eq("user_id", userId).order("created_at", { ascending: false }).limit(30),
    db.from("alfred_memories").select("*").eq("user_id", userId).order("created_at", { ascending: false }).limit(30),
    db.from("alfred_memory_events").select("*").eq("user_id", userId).order("created_at", { ascending: false }).limit(60),
    db.from("alfred_person_patterns").select("*").eq("user_id", userId).order("confidence", { ascending: false }).limit(30),
    db.from("alfred_followup_rules").select("*").eq("user_id", userId).eq("active", true).limit(20),
  ]);
  const error = tasks.error || memories.error || events.error || patterns.error || rules.error;
  if (error) return json(res, 500, { error: error.message });

  const insight =
    (await openai([
      {
        role: "system",
        content:
          "You are Alfred's memory evolution engine. Find repeated behavior, risk patterns, and better follow-up rules. Return concise operational insights.",
      },
      {
        role: "user",
        content: JSON.stringify({
          tasks: tasks.data,
          memories: memories.data,
          events: events.data,
          patterns: patterns.data,
          rules: rules.data,
        }),
      },
    ])) || fallbackInsight(tasks.data, patterns.data, rules.data);

  const { data, error: insertError } = await db
    .from("alfred_memory_events")
    .insert({
      user_id: userId,
      event_type: "evolution",
      subject: "Alfred memory evolution",
      detail: insight,
      source: "Alfred",
      importance: 80,
    })
    .select("*")
    .single();

  if (insertError) return json(res, 500, { error: insertError.message });
  return json(res, 200, { insight, event: data });
};

function fallbackInsight(tasks, patterns, rules) {
  const urgent = tasks.filter((task) => task.status === "open" && task.priority === "high");
  return [
    `You have ${urgent.length} high-priority open items.`,
    patterns[0] ? `Strongest people pattern: ${patterns[0].person_name} - ${patterns[0].pattern}.` : "No strong people pattern yet.",
    rules[0] ? `Best active follow-up rule: ${rules[0].name}.` : "Create follow-up rules for proof and escalation.",
  ].join(" ");
}
