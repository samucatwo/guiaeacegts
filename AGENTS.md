# Regras do Workspace — GUIA EACE

Ao concluir qualquer implementação, correção de bug ou alteração de arquivos neste repositório:

1. Leia e siga a skill [eace-release-and-commit](./.agents/skills/eace-release-and-commit/SKILL.md).
2. Sempre sugira ao final da resposta:
   - O **versionamento SemVer (`MAJOR.MINOR.PATCH`)** adequado com base em `APP_VERSION` (`src/data/appVersion.js`) e, quando aplicável à aplicação, o texto/SQL pronto para `public.app_updates`.
   - A **sugestão de commit semântico** (Conventional Commits em português, opção curta e opção detalhada) baseada no `git status --short` real.
