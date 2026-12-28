---
name: eace-release-and-commit
description: >-
  Define e sugere automaticamente a próxima versão SemVer (MAJOR.MINOR.PATCH),
  o texto/SQL de atualização para a tabela public.app_updates no Supabase e a
  mensagem de commit semântico (Conventional Commits) em português ao final de
  qualquer implementação, correção ou atualização no projeto GUIA EACE. Use esta
  skill após finalizar alterações de código ou quando o usuário pedir versão,
  update ou sugestão de commit.
---

# Release, Versionamento e Commit Semântico — GUIA EACE

Esta skill padroniza como qualquer agente de IA deve sugerir o **versionamento**, o **aviso de atualização no Supabase** e o **commit semântico** ao concluir alterações no **GUIA EACE**.

---

## 1. Quando aplicar

Execute este checklist **ao final de toda tarefa que modifique arquivos do projeto** (novas funcionalidades, correções de bug, melhorias visuais, refatorações, configurações ou scripts SQL) ou sempre que o usuário solicitar sugestão de versão/commit.

---

## 2. Etapas obrigatórias

1. **Consultar o estado atual do repositório e versão:**
   - Ler `APP_VERSION` em `src/data/appVersion.js` (ex.: `1.0.0`).
   - Executar `git status --short` para listar apenas os arquivos efetivamente criados/alterados na entrega atual.

2. **Classificar o incremento de versão (SemVer `MAJOR.MINOR.PATCH`):**
   - **PATCH (`x.y.Z` → ex.: `1.0.1`)**: correções de bugs, ajustes de responsividade/CSS, correção de permissões ou pequenos refinamentos sem nova funcionalidade.
   - **MINOR (`x.Y.0` → ex.: `1.1.0`)**: novas funcionalidades, novos módulos, novos recursos em páginas existentes ou melhorias compatíveis com a versão atual.
   - **MAJOR (`X.0.0` → ex.: `2.0.0`)**: mudança estrutural grande, redesign completo ou quebra de compatibilidade importante no banco/fluxos.
   - *(Observação: alterações exclusivas de documentação, skills ou regras de agente sem mudança na aplicação não exigem novo deploy/update em `app_updates`, a menos que o usuário peça.)*

3. **Gerar o bloco de atualização para o Supabase (`public.app_updates`):**
   Sempre que houver mudança visível ou funcional para a equipe, sugerir:
   - Se `APP_VERSION` em `src/data/appVersion.js` deve ser atualizado para a nova versão antes do deploy na Vercel;
   - Se `force_reload` deve ser `true` (alteração estrutural/funcional importante ou correção crítica) ou `false` (melhoria discreta);
   - O **título**, o **texto formatado em bullets (`• ...`)** e o **SQL `INSERT` pronto** para rodar no Supabase após o deploy da Vercel concluir:

   ```sql
   INSERT INTO public.app_updates (version, title, message, force_reload)
   VALUES (
     '<NOVA_VERSAO>',
     '<Título curto do update>',
     E'• <Mudança 1>\n• <Mudança 2>',
     <true|false>
   );
   ```

4. **Gerar a sugestão de Commit Semântico (Conventional Commits em português):**
   Seguir o padrão adotado no repositório:
   - **Tipos permitidos:**
     - `feat`: nova funcionalidade ou módulo
     - `fix`: correção de bug ou erro
     - `style`: ajustes visuais/CSS sem alterar regra de negócio
     - `refactor`: reorganização de código sem mudar comportamento
     - `docs`: documentação, README, skills ou regras
     - `chore`: configurações, scripts auxiliares, manutenção
     - `build`: build, dependências, Vite
   - **Formato:** `<tipo>(<escopo-opcional>): <descrição curta no imperativo/presente em minúsculas>`
   - **Sempre fornecer duas opções:**
     1. **Opção curta (recomendada)** em 1 linha.
     2. **Opção detalhada** com título + corpo em bullets (`- ...`) resumindo as principais mudanças observadas.

---

## 3. Formato padrão na resposta final

Incluir ao final da resposta estas duas seções claras:

```markdown
### Sugestão de versionamento
- **Versão atual:** `vX.Y.Z` → **Sugerida:** `vX.Y.Z` *(motivo: PATCH / MINOR / MAJOR)*
- *(Quando aplicável)* SQL/dados prontos para `public.app_updates` (`version`, `title`, `message`, `force_reload`).

### Sugestão de commit
**Opção curta (recomendada):**
`feat(escopo): resumo objetivo da alteração`

**Opção detalhada:**
`feat(escopo): resumo objetivo da alteração`
`- Detalhe 1`
`- Detalhe 2`
```
