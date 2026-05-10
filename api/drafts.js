const { json, method, getUserId, supabase, body } = require("./_lib");

module.exports = async function handler(req, res) {
  const userId = getUserId(req);
  if (!userId) return json(res, 401, { error: "Missing Alfred user id" });
  const db = supabase();

  if (req.method === "GET") {
    const { data, error } = await db.from("alfred_whatsapp_drafts").select("*").eq("user_id", userId).order("created_at", { ascending: false });
    if (error) return json(res, 500, { error: error.message });
    return json(res, 200, data);
  }

  if (req.method === "POST") {
    const input = await body(req);
    if (input.approveAll) {
      const { data, error } = await db
        .from("alfred_whatsapp_drafts")
        .update({ status: "approved", approved_at: new Date().toISOString() })
        .eq("user_id", userId)
        .eq("status", "pending")
        .select("*");
      if (error) return json(res, 500, { error: error.message });
      return json(res, 200, data);
    }

    if (!input.message) return json(res, 400, { error: "message is required" });
    const { data, error } = await db
      .from("alfred_whatsapp_drafts")
      .insert({
        user_id: userId,
        task_id: input.taskId || null,
        recipient_name: input.to || input.recipientName || "Unknown",
        recipient_phone: input.recipientPhone || null,
        message: input.message,
        status: "pending",
      })
      .select("*")
      .single();
    if (error) return json(res, 500, { error: error.message });
    return json(res, 201, data);
  }

  return method(res);
};
