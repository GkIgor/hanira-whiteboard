# RFC-0002 — Board Document e `.hanira`

- **Status:** Draft
- **Schema:** `schemas/board.schema.json`

## Archive

```text
board.hanira
├── manifest.json
├── document.json
├── assets/
└── notices/
```

## Documento

Campos principais:

- `schemaVersion`
- `id`
- `title`
- `revision`
- timestamps
- `pages`
- `entities`
- `assets`
- `styles`
- `extensions`

## Página

```json
{
  "id": "page-main",
  "name": "Architecture",
  "rootEntityIds": ["production"],
  "background": { "type": "solid", "color": "#0f172a" }
}
```

## Entidade base

```json
{
  "id": "api",
  "type": "shape",
  "pageId": "page-main",
  "parentId": "backend",
  "transform": {
    "x": 24,
    "y": 64,
    "rotation": 0,
    "scaleX": 1,
    "scaleY": 1
  },
  "size": { "width": 180, "height": 80 },
  "visible": true,
  "locked": false
}
```

Coordenadas são locais ao pai.

## Tipos iniciais

- `shape`
- `text`
- `asset`
- `container`
- `connector`

## Container

```json
{
  "type": "container",
  "childIds": ["api", "postgres"],
  "layout": {
    "mode": "free",
    "padding": { "top": 48, "right": 24, "bottom": 24, "left": 24 },
    "gap": 16,
    "alignment": "start"
  },
  "collapsed": false
}
```

`childIds` e `parentId` devem concordar.

## Connector

```json
{
  "type": "connector",
  "from": { "kind": "entity", "entityId": "api", "anchor": "right" },
  "to": { "kind": "entity", "entityId": "postgres", "anchor": "left" },
  "routing": { "mode": "orthogonal", "waypoints": [] }
}
```

## Asset

```json
{
  "type": "asset",
  "asset": {
    "source": {
      "packId": "org.example.infrastructure",
      "assetId": "database/postgresql",
      "packVersion": "1.0.0"
    },
    "snapshotHash": "sha256:..."
  }
}
```

Board portátil exige snapshot.

## Invariantes

- IDs únicos;
- page existe;
- pai existe, é container e está na mesma page;
- sem ciclo;
- child order e parent concordam;
- entidade aparece uma vez na raiz ou em um pai;
- connector targets existem;
- números são finitos;
- tamanho não negativo;
- snapshots referenciados existem;
- hash e byte length conferem.

## JSON canônico

Para hashing e testes:

- UTF-8;
- chaves ordenadas;
- sem whitespace irrelevante;
- números JSON normalizados;
- arrays preservam ordem semântica.

## Migration

```text
validate v1 -> migrate v1-v2 -> validate v2
```

Nunca sobrescrever original antes de sucesso. Versão futura desconhecida falha claramente.

## Projeção textual

O archive é canônico, mas pode exportar `board.hanira.txt` para Git. A projeção textual não inclui binários e só altera documento quando importada por comandos.
