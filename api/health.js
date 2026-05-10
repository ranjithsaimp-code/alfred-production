const { json } = require("./_lib");

module.exports = async function handler(req, res) {
  return json(res, 200, {
    ok: true,
    service: "alfred-api",
    time: new Date().toISOString(),
  });
};
