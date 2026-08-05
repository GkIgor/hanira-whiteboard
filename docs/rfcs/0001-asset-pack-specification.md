# RFC-0001 — Asset Pack Specification

- **Status:** Draft
- **Schema:** `schemas/asset-pack.schema.json`

## Objetivo

Definir bibliotecas offline declarativas, pesquisáveis, versionadas e seguras.

## Layout

```text
pack/
├── manifest.json
├── catalog.json
├── assets/
├── templates/
├── LICENSES/
└── README.md
```

Pack pequeno pode declarar `assets` no manifest. Pack grande usa `catalog.json`.

## IDs

Pack ID global e estável:

```text
org.example.infrastructure
```

Asset ID interno:

```text
database/postgresql
```

Referência canônica:

```text
org.example.infrastructure:database/postgresql
```

IDs usam ASCII lowercase, números, `.`, `_`, `-` e `/` quando permitido. Labels não são IDs.

## Manifest mínimo

```json
{
  "schemaVersion": 1,
  "id": "org.example.infrastructure",
  "name": "Example Infrastructure",
  "version": "1.0.0",
  "license": {
    "spdxExpression": "Apache-2.0",
    "licenseFiles": ["LICENSES/PACK.txt"],
    "redistributionReviewed": true,
    "attributionRequired": true
  },
  "catalog": "catalog.json"
}
```

Usar SPDX quando possível. Termos customizados usam `LicenseRef-*` e incluem texto.

## Asset

```json
{
  "id": "database/postgresql",
  "name": "PostgreSQL",
  "kind": "icon",
  "source": "assets/postgresql.svg",
  "mediaType": "image/svg+xml",
  "category": "Databases",
  "tags": ["sql", "database", "postgres"],
  "aliases": ["pgsql"],
  "semantic": {
    "entityType": "database",
    "provider": "postgresql",
    "capabilities": ["relational-storage", "sql"]
  }
}
```

## Kinds

- `icon`
- `shape`
- `container`
- `template`
- `illustration`

Nenhum kind executa código.

## Mídias

- SVG
- PNG
- WebP
- template JSON validado

Extensão e MIME declarado não são confiáveis.

## Templates

Template é fragmento de documento:

- IDs temporários remapeados na inserção;
- sem scripts;
- sem caminhos externos;
- assets namespaced;
- inserção vira command batch.

## Paths

- relativos;
- `/` como separador serializado;
- sem path absoluto;
- sem drive/UNC;
- sem `..`;
- sem escape por symlink;
- dentro da raiz do pack.

Uma violação rejeita a instalação.

## Limites iniciais

- archive comprimido: 256 MB;
- tamanho lógico: 1 GB;
- asset individual: 20 MB;
- manifest: 2 MB;
- catálogo: 100 MB;
- assets: 100.000;
- profundidade: 16;
- path: 512 bytes;
- SVG elements: 100.000;
- path data SVG: 10 MB;
- sem archives aninhados.

## Trust states

- `official`
- `community`
- `local`
- `unverified`

Trust não relaxa segurança.

## Instalação

- `copy`
- `archive`
- `link` para desenvolvimento

Link é revalidado ao mudar e continua sujeito ao compilador SVG.

## Versionamento

SemVer. Atualizar pack não altera board salvo. Instâncias usam snapshot por hash.

## Busca

Indexar ID, name, category, tags, aliases, entityType, provider e capabilities.

## Licença

Pack oficial exige revisão humana. O app exibe declarações, inclui notices e avisa sobre metadados ausentes, mas não promete verificação jurídica automática.

## Resultado de validação

```json
{
  "valid": false,
  "errors": [{
    "code": "PACK_PATH_TRAVERSAL",
    "path": "assets/../../secret.svg",
    "message": "Path escapes pack root"
  }],
  "warnings": [{
    "code": "PACK_LICENSE_UNVERIFIED",
    "message": "Redistribution review not declared"
  }]
}
```

Códigos são estáveis; mensagens podem ser localizadas.
