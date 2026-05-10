const { json, method, getUserId, supabase, body } = require("./_lib");

module.exports = async function handler(req, res) {
  const userId = getUserId(req);
  if (!userId) return json(res, 401, { error: "Missing Alfred user id" });
  const db = supabase();

  if (req.method === "GET") {
    const { data, error } = await db.from("alfred_tasks").select("*").eq("user_id", userId).order("created_at", { ascending: false });
    if (error) return json(res, 500, { error: error.message });
    return json(res, 200, data);
  }

  if (req.method === "POST") {
    const input = await body(req);
    const payload = {
      user_id: userId,
      title: input.title,
      owner: input.owner || "You",
      project: input.project || "CEO Desk",
      priority: input.priority || "medium",
      source: input.source || "Alfred",
      due_text: input.dueText || input.due || "Today",
      status: "open",
    };
    if (!payload.title) return json(res, 400, { error: "title is required" });
    const { data, error } = await db.from("alfred_tasks").insert(payload).select("*").single();
    if (error) return json(res, 500, { error: error.message });
    return json(res, 201, data);
  }

  if (req.method === "PATCH") {
    const input = await body(req);
    if (!input.id) return json(res, 400, { error: "id is required" });
    const payload = {
      status: input.status,
      priority: input.priority,
      owner: input.owner,
      due_text: input.dueText,
      updated_at: new Date().toISOString(),
    };
    Object.keys(payload).forEach((key) => payload[key] === undefined && delete payload[key]);
    const { data, error } = await db.from("alfred_tasks").update(payload).eq("id", input.id).eq("user_id", userId).select("*").single();
    if (error) return json(res, 500, { error: error.message });
    return json(res, 200, data);
  }

  return method(res);
};
