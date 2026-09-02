# Encerramento oficial — Sprint 2 (Tipos de dia, metas dinâmicas, Dieta multi-meta)

**Data:** 2026-09-02  
**Status:** Concluído e aprovado em produção (LIVE)  
**Produção (Vercel):** https://slainte-sigma.vercel.app

---

## Resultado

O Sprint 2 (metas nutricionais por tipo de dia + cardápio multi-meta V2) foi **concluído**, mergeado em `master`, implantado em Production com flags ON e validado com smoke pós-rollout **PASS**.

| Item | Valor |
|------|--------|
| App / `origin/master` | `861358794aab63fbe8cedf4242ca267da8a83226` |
| Merge Sprint 2C.3 | `8613587` — `merge: complete Sprint 2C.3 multi-target meal planning` |
| Edge | `generate-meal-plan` **v8** (V1 + V2 retrocompatível, JWT on) |
| Production flags | `EXPO_PUBLIC_USE_DAY_TARGETS=true` · `EXPO_PUBLIC_USE_MULTI_TARGET_MEAL_PLAN=true` · `EXPO_PUBLIC_USE_EDGE_MEAL_PLAN=true` |
| Checkpoint LIVE | `stable-post-sprint-2c3-live` / `backup/stable-post-sprint-2c3-live` → `8613587` |
| Rollback de app | Deployment Vercel para o mesmo commit; flags DAY/MULTI OFF se necessário |

---

## Entregas por slice

### Sprint 2A — concluído

- Domínio `src/domain/day-targets/` (`types`, `getEffectiveTargetForDate`, `getDublinDateISO`, `getDublinWeekday`, `getWeekCivilDates`, validação Atwater)
- Templates, `weeklySchedule`, `dailyTargetOverrides`
- Datas civis **Europe/Dublin** (Mon–Sun)
- Persistência **device-local** (`DAY_TARGETS_SYNC_STATUS = device_local_only`)
- Mitigação troca de conta: `shouldResetDayTargetsOnUserChange` + `resetDayTargets()` em `useCloudSync.ts`

### Sprint 2B — concluído

- Rota `/schedule` (`app/schedule.tsx`)
- CRUD tipos de dia (`DayTypeTemplateFormModal`, `DayTypeTemplateCard`, `WeeklyScheduleEditor`)
- Agenda semanal Mon–Sun com draft + **Salvar agenda**
- Seed opcional (`createPersonalDayTargetSeed`) — **nunca** auto-aplicado
- Docs: `docs/day-targets-schedule-ui.md` · E2E: `npm run test:e2e:sprint2b`

### Sprint 2C — concluído (LIVE)

- Hoje/Semana consomem meta efetiva por data (`app/(tabs)/index.tsx`, selectors em `src/store/selectors/dayTargets/`)
- Ausência ≠ zero; futuro excluído do realizado; semana Dublin Mon–Sun
- Flag: `EXPO_PUBLIC_USE_DAY_TARGETS`
- Docs: `docs/day-targets-today-week.md` · E2E: `npm run test:e2e:sprint2c`

### Sprint 2C.3 — concluído e LIVE

- Contrato V2: `src/domain/meal-plan-targets/`
- Edge V1/V2: `supabase/functions/generate-meal-plan/`, `_shared/meal-plan-targets.ts`
- Dieta multi-meta + snapshot `mealPlanGenerationMeta` (device-local)
- Compras/receitas compatíveis
- Flags: `EXPO_PUBLIC_USE_MULTI_TARGET_MEAL_PLAN` (+ DAY + EDGE)
- Docs: `docs/meal-plan-multi-target.md` · E2E/smokes Sprint 2C.3

---

## Riscos abertos (não bloqueiam o encerramento)

| Risco | Notas |
|-------|--------|
| Latência V2 ~60–90s | Esperado no canary; UX de espera já existente |
| 504 intermitente na geração V2 | Timeout Edge; retry manual |
| E2E `sprint2c3-qa-on` instável | Infra local `ERR_ABORTED`; não flake funcional |
| Smoke remoto multiusuário A→B | Não executado no rollout 2C.3 |
| day-targets + `mealPlanGenerationMeta` | Device-local; não viajam em `user_sync` |
| BL-002 | AsyncStorage sem isolamento por `user_id` (`docs/backlog.md`) |

---

## O que não foi alterado no Sprint 2

- Nenhuma migration de banco / RLS de produção
- Tabelas `body_*` / Evolução (`/progress`) — Sprint 3
- Fix amplo BL-001 / BL-002

---

## Próximo passo

Sprint 3 — Evolução corporal: `docs/sprint-3-plan.md` e `docs/body-progress.md`.
