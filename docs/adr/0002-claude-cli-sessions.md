# 0002: haqiqiy `claude` CLI sessiyalari

**Holat:** qabul qilingan (2026-12-02).  
**Manba:** PR #9 (spike), PR #11 ([`docs/roadmap/00-yagona-reja.md`](../roadmap/00-yagona-reja.md) §3–§4, [`docs/reports/runtime-A.md`](../reports/runtime-A.md)).

## Kontekst

Dastlabki shartnomada (`docs/CONTRACT.md` §2–§4) ilova ichida o'z LLM mijozini (Anthropic API/Ollama) va o'z fayl/buyruq asboblarini yozish rejalashtirilgan edi. Biroq maqsad foydalanuvchining mavjud Claude Code muhiti va akkaunti bilan to'g'ri ishlaydigan, ortiqcha API xarajatisiz haqiqiy terminal sessiyalarini boshqarish edi.

## Qaror

- Har bir ishchi — alohida haqiqiy `claude` CLI jarayoni (`--session-id <uuid>` yoki tiklashda `--resume <uuid>`).
- Har ishchiga sessiyaga xos `--settings`, `--mcp-config`, `--permission-mode` va `--append-system-prompt` argumentlari beriladi; foydalanuvchining global `~/.claude/settings.json` fayliga tegilmaydi.
- Muhitdan `CLAUDE_CODE_*`, `CLAUDECODE` va `AI_AGENT` o'zgaruvchilari tozalanadi (`env.ts`), aks holda Claude Code ichki sessiya sifatida transkript yozmaydi.
- Boshqa CLI yoki Ollama uchun adapter imkoniyati kelajakka qoldirildi, hozir faqat `claude` qo'llab-quvvatlanadi.

## Oqibatlar

- Foydalanuvchi o'zining o'rnatilgan va kirilgan Claude Code hisobidan foydalanadi; AgentLounge alohida API kalit saqlamaydi.
- Ishchining har bir xatti-harakati haqiqiy CLI sessiyasidan keladi (`smoke:agent`, `smoke:reopen`).
- Xotira chegarasi sababli bir vaqtda parallel ishchilar soni cheklangan (`LIMITS.maxWorkers = 3`).
- Yangi papkada Claude'ning "Do you trust this folder?" ekrani va toza profildagi birinchi ochilish ekrani foydalanuvchi tomonidan terminalda tasdiqlanishi kerak.
