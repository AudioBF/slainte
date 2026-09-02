# Evolução corporal (Sprint 3)

## Modelo

- `BodyProfile` (colunas em `profiles`): `heightCm`, `targetWeightKg`, `targetDirection`.
- `BodyProgressEntry` (tabela `body_progress_entries`): um registro por `(user_id, date_iso)`.
- `startingWeight` = primeiro registro cronológico (não persistido).
- `currentWeight` = último registro cronológico (não persistido).
- Datas civis **Europe/Dublin**.
- `recompose` é placeholder de UI — sem lógica extra.

## Sync

Não usa o blob `user_sync`. Pull/push dedicado. Falha de gravação não finge sync.

## Isolamento

Reset do slice se `ownerUserId` / `entry.userId` ≠ conta autenticada, **incluindo cold start**. BL-002 global permanece aberto.

## Flag

`EXPO_PUBLIC_USE_BODY_PROGRESS`: só `"true"` = ON. OFF esconde a seção e redireciona `/progress`.

## Privacidade

Peso e medidas não entram em prompts Gemini (`analyze-meal`, `generate-meal-plan`, recipe, shopping). Teste: `src/services/ai/body-progress-ai.regression.test.ts`.

## Testes

- Unit: `src/domain/body-progress/body-progress.test.ts`
- E2E isolado: `npm run test:e2e:sprint3`
- RLS remoto: `node scripts/qa-sprint3-rls.mjs`
