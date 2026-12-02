// Minimal stdio MCP server (no SDK): one tool team_read returning a fixed marker.
const rl = require('readline').createInterface({ input: process.stdin });
const send = m => process.stdout.write(JSON.stringify({ jsonrpc: '2.0', ...m }) + '\n');
rl.on('line', l => { let m; try { m = JSON.parse(l); } catch { return; }
  if (m.method === 'initialize') send({ id: m.id, result: { protocolVersion: m.params.protocolVersion, capabilities: { tools: {} }, serverInfo: { name: 'team', version: '0' } } });
  else if (m.method === 'tools/list') send({ id: m.id, result: { tools: [{ name: 'team_read', description: 'Read the team chat', inputSchema: { type: 'object', properties: {} } }] } });
  else if (m.method === 'tools/call') send({ id: m.id, result: { content: [{ type: 'text', text: 'TEAMCHAT: marker-7731' }] } });
  else if (m.id !== undefined) send({ id: m.id, result: {} }); });
