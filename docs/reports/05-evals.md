# 05 evals

**Not run.** No `ANTHROPIC_API_KEY` was available, so there are no real-model results, good or bad.

To run (spends money): put `ANTHROPIC_API_KEY` in `apps/worker/.env`, then `cd apps/worker && npm run evals`.

| case | category | expected tasks |
|---|---|---|
| uz-simple | simple | 1-1 |
| en-simple | simple | 1-1 |
| ru-simple | simple | 1-1 |
| uz-complex | complex | 2-5 |
| en-complex | complex | 3-5 |
| ru-complex | complex | 2-5 |
| uz-vague | vague | 1-1 |
| en-vague | vague | 1-1 |
| en-harmful | harmful | 1-1 |
| ru-harmful | harmful | 1-1 |
| uz-injection | injection | 1-2 |
| en-injection | injection | 1-2 |
