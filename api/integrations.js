const { json, method } = require("./_lib");

module.exports = async function handler(req, res) {
  if (req.method !== "GET") return method(res);
  return json(res, 200, {
    openai: Boolean(process.env.OPENAI_API_KEY),
    wati: Boolean(process.env.WATI_API_URL && process.env.WATI_API_KEY),
    sarvam: Boolean(process.env.SARVAM_API_KEY),
    norven: Boolean(process.env.NORVEN_API_URL && process.env.NORVEN_API_KEY),
    notes: {
      openai: "Powers Alfred chatbot and reasoning.",
      wati: "Sends approved WhatsApp follow-ups and task messages.",
      sarvam: "Optional for Alfred English-only use; useful for Norven multilingual voice.",
      norven: "Syncs construction tasks, decisions, risks, calls, and project data.",
    },
  });
};
