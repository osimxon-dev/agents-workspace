// Q4b: does --allowedTools mcp__team__team_read skip the MCP permission prompt (no PermissionRequest hook)?
const { start, sleep } = require('./h'); const fs = require('fs'), path = require('path');
const runDir = path.join(__dirname, 'runs', 'q4'); fs.rmSync(runDir, { recursive: true, force: true });
const proj = path.join(runDir, 'proj'); fs.mkdirSync(proj, { recursive: true });
const mcp = path.join(runDir, 'mcp.json');
fs.writeFileSync(mcp, JSON.stringify({ mcpServers: { team: { command: 'node', args: [path.join(__dirname, '..', 'claude-cli', 'mcp-team.js')] } } }));
(async () => {
  const s = await start({ cwd: proj, runDir, args: ['--permission-mode', 'default', '--mcp-config', mcp, '--strict-mcp-config', '--allowedTools', 'mcp__team__team_read'] });
  await sleep(3000); s.say('Use the team_read tool and tell me exactly what it returned.');
  await s.waitEvent('Stop', 90000);
  console.log(s.events.map(e => `${(e.t/1000).toFixed(1)}s ${e.event}${e.payload.tool_name ? ':' + e.payload.tool_name : ''}`).join('\n'));
  console.log('answer:', JSON.stringify(s.events.find(e => e.event === 'Stop').payload.last_assistant_message));
  s.stop(); process.exit(0);
})().catch(e => { console.log('ERR', e.message); process.exit(1); });
