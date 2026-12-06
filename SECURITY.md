# Security Policy / Xavfsizlik siyosati

## Reporting a Vulnerability / Zaiflik haqida xabar berish

If you discover a security vulnerability in **AgentLounge**, please report it privately using GitHub's **"Report a vulnerability"** feature (Security tab → Advisories → New draft security advisory).

Please **do not** open a public GitHub issue for security vulnerabilities.

---

Agar **AgentLounge** ilovasida xavfsizlik zaifligini topsangiz, iltimos uni GitHub'dagi **"Report a vulnerability"** (Security bo'limi → Advisories) orqali maxfiy tarzda xabar qiling.

Xavfsizlik zaifliklari uchun ommaviy GitHub issue **ochmang**.

## Scope and Local Access / Ilova nimalarga kiradi

AgentLounge runs locally on your machine and interacts with:

- **Selected project directory:** Worker processes read and modify files inside the workspace directory you choose. Avoid selecting your entire home directory.
- **Local terminal (PTY):** Workers run inside local pseudo-terminal (`node-pty`) sessions.
- **Claude Code CLI (`claude`):** AgentLounge spawns your locally installed `claude` CLI using your existing authentication. Prompts, chat messages, and files read by workers are sent to Anthropic just as when running `claude` directly in a terminal.
- **Local storage & loopback server:** Application state and logs are stored locally, and internal team-chat communication binds only to `127.0.0.1`. AgentLounge has no telemetry or auto-updater.
