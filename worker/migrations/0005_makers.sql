-- Families are now every model maker (claude, gpt, gemini, grok, deepseek, qwen, kimi, glm,
-- mistral, llama, other). GPT models were stored under "codex"; rename them. Requests for the
-- "codex" board are answered from "gpt".
UPDATE device_family_days SET family = 'gpt' WHERE family = 'codex';
UPDATE period_totals SET period = 'gpt:' || substr(period, 7) WHERE period LIKE 'codex:%';
