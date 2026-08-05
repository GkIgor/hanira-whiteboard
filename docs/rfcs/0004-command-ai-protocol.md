# RFC-0004 — Command e AI Protocol

- **Status:** Draft
- **Schema:** `schemas/command-batch.schema.json`

## Batch

```json
{
  "protocolVersion": 1,
  "id": "batch-1",
  "documentId": "board-1",
  "baseRevision": 42,
  "idempotencyKey": "agent-run-123",
  "dryRun": true,
  "commands": [],
  "metadata": {
    "source": "ai",
    "description": "Add Redis cache"
  }
}
```

## Regras

- valida tudo antes;
- verifica preconditions;
- aplica atomicamente;
- vira um undo;
- incrementa revision uma vez;
- retorna change summary;
- dry-run não comita.

## Preconditions

```json
{
  "entityExists": ["api"],
  "entityDoesNotExist": ["redis"],
  "entityType": { "backend": "container" },
  "parentIs": { "api": "backend" }
}
```

## Diagnóstico

```json
{
  "ok": false,
  "revision": 42,
  "errors": [{
    "code": "COMMAND_PARENT_NOT_FOUND",
    "commandId": "cmd-2",
    "path": "/commands/1/payload/parentId",
    "message": "Parent not found",
    "details": { "entityId": "backend" }
  }]
}
```

Código é estável; mensagem é humana.

## Commands iniciais

- page create/rename;
- entity create/delete/move/resize/rotate;
- style/text;
- reparent/reorder;
- connector create/routing;
- container layout/collapse;
- asset replace.

## Queries para agentes

- `document.summary`
- `entity.get`
- `entity.search`
- `entity.children`
- `entity.ancestors`
- `connector.neighbors`
- `asset.search`
- `selection.get`
- `viewport.get`

Queries não alteram estado e retornam IDs, semântica, hierarchy e bounds.

## Dry-run

Retorna:

- erros e warnings;
- revision proposta;
- IDs criados/alterados/movidos/deletados;
- impacto de bounds;
- assets não resolvidos;
- resumo humano;
- preview opcional.

## Idempotência

Mesma key + mesmo conteúdo retorna resultado anterior. Mesma key + conteúdo diferente é erro.

## Approval policy

Fora do reducer:

- comandos locais seguros podem ser automáticos;
- deletes e lotes grandes de IA pedem confirmação;
- limites por source.

Policy nunca torna comando inválido em válido.

## DSL

```text
container backend "Backend" layout vertical {
  service api "API"
  database postgres "PostgreSQL"
  api -> postgres
}
```

Parser:

1. AST;
2. resolução de IDs;
3. resolução de assets;
4. command batch;
5. dry-run;
6. diagnostics com source span.

## Segurança

- sem shell;
- sem filesystem;
- sem URL arbitrária;
- limite de batch;
- command desconhecido rejeitado;
- IA não ganha privilégio.

## Limites iniciais

- 10.000 commands;
- 20 MB;
- delete acima de 1.000 entidades exige confirmação;
- depth máximo 64.
