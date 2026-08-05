# RFC-0005 — Instalação de Packs e Snapshots

- **Status:** Draft

## Storage

```text
HANIRA_HOME/
├── packs/installed/<pack-id>/<version>/
├── packs/linked/registry.json
├── pack-cache/compiled/<hash>/
├── pack-cache/thumbnails/
└── index/
```

## Pipeline

```text
source
→ limites/path validation
→ manifest/catalog
→ mídia
→ compilar SVG/inspecionar raster
→ hashes
→ staging
→ índice
→ ativação atômica
```

Falha mantém versão anterior ativa.

## Copy

Instalação gerenciada e imutável. O source original deixa de ser usado.

## Link

Para autores:

- raiz absoluta aprovada no registry nativo;
- revalida mudanças;
- não sai da raiz;
- usa mesmas regras SVG;
- mostra estado local/dev;
- board ainda salva snapshot.

## Hashes

```text
sourceHash = hash dos bytes originais
compiledHash = hash da representação segura canônica
```

Snapshot vetorial usa `compiledHash`.

Versão do compiler fica no cache. Atualizar compiler não muda automaticamente boards salvos.

## Snapshot

Ao inserir:

1. resolver pack/asset;
2. resolver conteúdo compilado;
3. guardar proveniência;
4. marcar hash requerido.

Ao salvar:

1. verificar hashes;
2. copiar conteúdo canônico;
3. gerar metadata e notices;
4. falhar claramente se não houver conteúdo nem snapshot anterior.

## Sem pack instalado

- renderiza snapshot;
- mostra proveniência indisponível;
- permite export;
- permite replace;
- não bloqueia abertura.

## Atualização de asset

Usuário escolhe atualizar uma ou todas as instâncias. Operação mostra diferenças, preserva snapshot antigo em falha e vira command batch undoable.

## Notices

Gerar `THIRD_PARTY_NOTICES.txt` determinístico e sem duplicatas.

## Uninstall

Não remove snapshot salvo, recovery ou conteúdo usado por sessão aberta.

## CLI genérica

```bash
hanira-pack init ./my-pack
hanira-pack add ./icons --kind icon
hanira-pack validate ./my-pack
hanira-pack build ./my-pack --out my-pack.hanira-pack
```

O projeto oficial não deve distribuir scrapers específicos para coleções com licença incerta. Conversão local usa ferramentas genéricas e continua sujeita às licenças aplicáveis.
