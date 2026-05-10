const { json, method, getUserId, supabase, body } = require("./_lib");

module.exports = async function handler(req, res) {
  const userId = getUserId(req);
  if (!userId) return json(res, 401, { error: "Missing Alfred user id" });
  const db = supabase();

  if (req.method === "GET") {
    const { data, error } = await db.from("alfred_memories").select("*").eq("user_id", userId).order("created_at", { ascending: false });
    if (error) return json(res, 500, { error: error.message });
    return json(res, 200, data);
  }

  if (req.method === "POST") {
    const input = await body(req);
    if (!input.memory) return json(res, 400, { error: "memory is required" });
    const { data, error } = await db
      .from("alfred_memories")
      .insert({
        user_id: userId,
        memory: input.memory,
        memory_type: input.memoryType || "business",
        importance: input.importance || 50,
      })
      .select("*")
      .single();
    if (error) return json(res, 500, { error: error.message });
    return json(res, 201, data);
  }

  return method(res);
};
