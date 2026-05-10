const { json, method, getUserId, supabase, body, openai } = require("./_lib");

module.exports = async function handler(req, res) {
  if (req.method !== "POST") return method(res);
  const userId = getUserId(req);
  if (!userId) return json(res, 401, { error: "Missing Alfred user id" });
  const input = await body(req);
  if (!input.message) return json(res, 400, { error: "message is required" });

  const db = supabase();
  const [tasks, memories, startup, drafts, briefings, events, patterns, rules] = await Promise.all([
    db.from("alfred_tasks").select("*").eq("user_id", userId).eq("status", "open").order("created_at", { ascending: false }).limit(12),
    db.from("alfred_memories").select("*").eq("user_id", userId).order("created_at", { ascending: false }).limit(12),
    db.from("alfred_startup_actions").select("*").eq("user_id", userId).order("rank", { ascending: true }).limit(8),
    db.from("alfred_whatsapp_drafts").select("*").eq("user_id", userId).order("created_at", { ascending: false }).limit(12),
    db.from("alfred_briefings").select("*").eq("user_id", userId).order("created_at", { ascending: false }).limit(8),
    db.from("alfred_memory_events").select("*").eq("user_id", userId).order("created_at", { ascending: false }).limit(20),
    db.from("alfred_person_patterns").select("*").eq("user_id", userId).order("confidence", { ascending: false }).limit(20),
    db.from("alfred_followup_rules").select("*").eq("user_id", userId).eq("active", true).limit(20),
  ]);
  const error = tasks.error || memories.error || startup.error || drafts.error || briefings.error || events.error || patterns.error || rules.error;
  if (error) return json(res, 500, { error: error.message });

  const answer =
    (await openai([
      {
        role: "system",
        content:
          "You are Alfred, the private AI chief-of-staff for a construction CEO and startup founder. Be concise, strategic, practical, and task-oriented. When useful, suggest the next concrete action.",
      },
      {
        role: "user",
        content: JSON.stringify({
          question: input.message,
          openTasks: tasks.data,
          memories: memories.data,
          startupActions: startup.data,
          whatsappDrafts: drafts.data,
          briefings: briefings.data,
          memoryEvents: events.data,
          personPatterns: patterns.data,
          followupRules: rules.data,
        }),
      },
    ])) || localAnswer(input.message, tasks.data);

  return json(res, 200, { answer });
};

function localAnswer(message, tasks) {
  const lower = message.toLowerCase();
  const urgent = tasks.filter((task) => task.priority === "high");
  if (lower.includes("today")) {
    return `Sir, you have ${tasks.length} open tasks. First close: ${urgent[0]?.title || tasks[0]?.title || "no urgent item"}.`;
  }
  if (lower.includes("norven")) {
    return "Norven priority: make voice capture uncompromised first, then WATI follow-up tracking, then enterprise reporting.";
  }
  return "I would turn this into a tracked task with one owner, one deadline, and one automatic follow-up.";
}
