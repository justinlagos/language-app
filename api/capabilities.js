// Reports what the server can genuinely do right now. No secrets are returned.
const { providers } = require('./_lib/providers');
const { count } = require('./_lib/clips');

module.exports = (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.status(200).json({
    clips: count(),
    providers: providers.map((p) => ({
      id: p.id, label: p.label, role: p.role, configured: p.configured(),
      status: p.status || (p.configured() ? 'active' : 'not configured'),
      capabilities: p.capabilities()
    }))
  });
};
