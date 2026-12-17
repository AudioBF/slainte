# Backlog — itens residuais

Itens fora do escopo das sprints em curso. Não implementar automaticamente.

---

## BL-001 — Clique “Abrir perfil” interceptado na tela Mercados

| Campo | Valor |
|-------|--------|
| **Descrição** | Na tela Mercados, o clique em “Abrir perfil” pode ser interceptado pelo header (elemento não interativo sobreposto), exigindo navegação alternativa (ex.: rota `/profile`). |
| **Severidade** | Baixa |
| **Bloqueante** | Não |
| **Escopo Sprint 1** | Fora — não bloqueou GO de produção |
| **Origem** | Smoke pós-deploy Sprint 1 (Production, 2026-07-30) |
| **Candidato a** | Fix isolado futuro (`fix/markets-profile-header-hit-target` ou similar) |
| **Status** | Aberto |

### Notas

- Demais abas e a rota `/profile` funcionaram no smoke.
- Não misturar esta correção com o Sprint 2 (tipos de dia / metas dinâmicas).

---

## BL-002 — Persistência local pode permanecer após logout / troca de conta

| Campo | Valor |
|-------|--------|
| **Descrição** | Perfil, refeições e demais dados persistidos podem permanecer no AsyncStorage após logout/troca de conta. O store Zustand usa uma chave única por dispositivo, sem isolamento por `user_id`. |
| **Classificação** | Risco pré-existente; segurança / isolamento de sessão |
| **Prioridade** | P0 (release blocker) |
| **Bloqueante** | Sim — gate para fitness / novos dados sensíveis |
| **Escopo Sprint 2A** | Fora — o 2A só mitigou day targets na troca de conta (`resetDayTargets`); meals/perfil/compras continuam no padrão antigo |
| **Origem** | Revisão final Sprint 2A (produção `ec52ba3`, 2026-08-01); reclassificado no R0 audit (2026-12-16) |
| **Candidato a** | `fix/account-storage-isolation` (Sprint R2) |
| **Status** | Implementado + validado em Supabase local (R2.2) — aguarda aprovação do owner para release de produção |

### Notas

- Day targets: na troca de conta, `shouldResetDayTargetsOnUserChange` limpa templates/agenda/overrides locais (mitigação 2A). Cold start (`previousUserId === null`) **não** limpa — residual conhecido.
- Sprint 3 isola o slice corporal (incluindo cold start por `ownerUserId` / `entry.userId`). **Não** resolve BL-002 para meals/perfil/compras.
- Sprint R2: namespaces `@slainte/app-state/v2/user/{id}` e `.../guest`, session epoch, sync ownership guards, legacy quarantine. Ver `docs/private/SPRINT_R2_IMPLEMENTATION_REPORT.md`.
- Sprint R2.1: auto-migração autenticada por `profile.id` **desativada** (insuficiente após contaminação BL-002); multi-tab BroadcastChannel + visibility reconcile. Ver `docs/private/SPRINT_R2_1_SECURITY_VALIDATION_REPORT.md`.
- Sprint R2.2: Supabase local isolado, matriz real-auth 20/20, multi-tab A–F, RLS A/B local, regressões verdes. Shell V2 vazio não sobrescreve cloud. Ver `docs/private/SPRINT_R2_2_RELEASE_VALIDATION_REPORT.md`. **Produção ainda NO-GO** até aprovação explícita do owner (push/merge/deploy).
