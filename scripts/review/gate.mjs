// Pembantu status gerbang bersama: tingkat keparahan per gerbang dari cfg.severity.
export function status(id, failing, cfg) {
  if (!failing) return 'PASS';
  return cfg.severity?.[id] === 'warn' ? 'WARN' : 'FAIL';
}

export function gate(id, title, failing, cfg, value, advice) {
  return { id, title, status: status(id, failing, cfg), value, advice: failing ? advice : '' };
}
