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
| **Status** | **Cliente LIVE em produção** (`fec7fe7`, 2026-12-17) — isolamento de storage/sessão implantado; ver `docs/private/SPRINT_R2_FINAL_CLOSURE_REPORT.md`. Contaminação histórica e clientes legados = itens separados abaixo. |

### Notas

- Day targets: na troca de conta, `shouldResetDayTargetsOnUserChange` limpa templates/agenda/overrides locais (mitigação 2A). Cold start (`previousUserId === null`) **não** limpa — residual conhecido.
- Sprint 3 isola o slice corporal (incluindo cold start por `ownerUserId` / `entry.userId`). **Não** resolve BL-002 para meals/perfil/compras.
- Sprint R2: namespaces `@slainte/app-state/v2/user/{id}` e `.../guest`, session epoch, sync ownership guards, legacy quarantine. Ver `docs/private/SPRINT_R2_IMPLEMENTATION_REPORT.md`.
- Sprint R2.1: auto-migração autenticada por `profile.id` **desativada** (insuficiente após contaminação BL-002); multi-tab BroadcastChannel + visibility reconcile. Ver `docs/private/SPRINT_R2_1_SECURITY_VALIDATION_REPORT.md`.
- Sprint R2.2: Supabase local isolado, matriz real-auth 20/20, multi-tab A–F, RLS A/B local, regressões verdes. Shell V2 vazio não sobrescreve cloud. Ver `docs/private/SPRINT_R2_2_RELEASE_VALIDATION_REPORT.md`.
- Sprint R2.3 / Final: merge FF `fec7fe7` → `master`, Production Vercel deploy `8648765253`, tag `stable-post-r2-account-isolation-live`. Body Progress permanece OFF. **Não** afirmar que dados históricos nunca foram expostos.

---

## BL-003 — Avaliação de contaminação histórica na nuvem (pós BL-002)

| Campo | Valor |
|-------|--------|
| **Descrição** | O cliente corrigido **não** repara automaticamente contaminação histórica em snapshots/cloud causada pelo padrão device-wide pré-R2. É necessária avaliação operacional (escopo, impacto, possível remediação) sem inspecionar/exportar dados de usuários reais sem mandato explícito. |
| **Classificação** | Segurança / dados — residual pós-release |
| **Prioridade** | P1 |
| **Bloqueante** | Não para o client fix LIVE; sim para qualquer afirmação de “dados nunca expostos” |
| **Origem** | R2 final production release (2026-12-17) |
| **Status** | Aberto — item separado do client fix |
| **Candidato a** | Sprint de remediação de dados (aprovação owner + procedimento) |

---

## BL-004 — Contenção de clientes legados (tabs / PWA / bundles antigos)

| Campo | Valor |
|-------|--------|
| **Descrição** | Tabs abertas, PWAs instaladas e caches podem continuar a servir o cliente vulnerável. Utilizadores devem refrescar/reabrir a app. Storage V1/V2/quarantine deve ser preservado. Rollback para a versão vulnerável **não** é seguro. Preferir forward-fix validado. |
| **Classificação** | Operacional / contenção |
| **Prioridade** | P1 |
| **Bloqueante** | Não para o deploy LIVE; sim para assumir 100% da frota no cliente corrigido |
| **Origem** | R2 final production release (2026-12-17) |
| **Status** | Aberto — comunicação / monitorização |
| **Candidato a** | Nota de release / força de atualização controlada (sem restaurar cliente vulnerável) |
