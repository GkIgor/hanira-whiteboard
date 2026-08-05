# Wireframes dos fluxos-chave

Os wireframes são estruturais. Eles definem hierarquia e áreas, não acabamento pixel-perfect.

## 1. Board vazio

```text
┌────────────────────────────────────────────────────────────────────────┐
│ Hanira  untitled.hanira •      ↶ ↷                    100%   Export    │
├────┬──────────────────────────────────────────────────────────┬────────┤
│ V  │                                                          │        │
│ R  │                                                          │ No     │
│ T  │             Start drawing                                │ select │
│ C  │      [Open assets]  [Ctrl+K commands]                     │        │
│    │                                                          │        │
│    │                         · · · grid                        │        │
│    │                                                          │        │
├────┴──────────────────────────────────────────────────────────┴────────┤
│ Select  x: 0  y: 0     Snap: on                         Saved locally  │
└────────────────────────────────────────────────────────────────────────┘
```

O empty state é pequeno, desaparece após a primeira entidade e não bloqueia o canvas.

## 2. Seleção + inspector

```text
┌────────────────────────────────────────────────────────────────────────┐
│ Hanira  architecture.hanira •  ↶ ↷                    82%    Export    │
├────┬───────────────────────────────────────────────────────┬───────────┤
│ V  │                                                       │ API       │
│ R  │       ┌──────────── Backend ─────────────┐            ├───────────┤
│ T  │       │                                  │            │ Transform │
│ C  │       │     □──────────────□             │            │ X    420  │
│    │       │     │     API      │             │            │ Y    180  │
│    │       │     □──────────────□             │            │ W    220  │
│    │       │        selection cyan            │            │ H    100  │
│    │       └──────────────────────────────────┘            ├───────────┤
│    │                                                       │ Appearance│
├────┴───────────────────────────────────────────────────────┴───────────┤
│ Select  1 selected   x:420 y:180   Snap:on                   Unsaved   │
└────────────────────────────────────────────────────────────────────────┘
```

## 3. Menu de contexto

```text
                          ┌────────────────────────────┐
                          │ Rename                F2   │
                          │ Duplicate          Ctrl+D │
                          │ Group              Ctrl+G │
                          ├────────────────────────────┤
                          │ Bring forward             │
                          │ Send backward              │
                          ├────────────────────────────┤
                          │ Delete              Del   │
                          └────────────────────────────┘
```

- 28px por row;
- grupos por divider;
- ações contextuais vêm do `ContextMenuRequest`;
- menu permanece dentro da viewport.

## 4. Command palette

```text
                 ┌─────────────────────────────────────────────┐
                 │ > connect api to postgres                   │
                 ├─────────────────────────────────────────────┤
                 │ Commands                                    │
                 │  Create connector: API → PostgreSQL    ↵    │
                 │  Select API                                 │
                 │                                             │
                 │ Assets                                      │
                 │  PostgreSQL · simple-icons                  │
                 └─────────────────────────────────────────────┘
```

- largura de referência 560–680px;
- resultado selecionado possui descrição curta;
- comando textual/IA pode abrir preview antes de aplicar.

## 5. Asset picker

```text
┌──────────────────────────────────────────────────────────────────────┐
│ Assets                                                        ×     │
├──────────────────────────────────────────────────────────────────────┤
│ [Search assets, tags, providers...]                                 │
│ Packs: [Official] [Installed] [Local]                               │
├───────────────────┬──────────────────────────────────────────────────┤
│ Categories        │ Infrastructure                                  │
│ ▸ Compute         │  [server] [container] [function] [browser]      │
│ ▸ Database        │                                                  │
│ ▸ Network         │ Databases                                       │
│ ▸ Providers       │  [postgres] [redis] [sqlite] [generic db]       │
│                   │                                                  │
├───────────────────┴──────────────────────────────────────────────────┤
│ Pack: Hanira Core · license verified                         Insert │
└──────────────────────────────────────────────────────────────────────┘
```

Pode ser dock ou dialog grande. Drag para o canvas usa preview da engine.

## 6. Inspector de múltipla seleção

```text
┌──────────────────────────────┐
│ 3 items selected             │
├──────────────────────────────┤
│ Align                        │
│ [left][center][right]        │
│ [top ][middle][bottom]       │
├──────────────────────────────┤
│ Appearance                   │
│ Fill      — mixed —          │
│ Stroke    #879395            │
├──────────────────────────────┤
│ Container                    │
│ Layout    not applicable     │
└──────────────────────────────┘
```

Mixed values não são vazios silenciosos.

## 7. Edição textual / painel de comandos

```text
┌──────────────────────────────────────────────────────────────────────┐
│ Text / Commands                                                ×    │
├──────────────────────────────────────────────────────────────────────┤
│ container backend "Backend" {                                     │
│   service api "API" [Go]                                           │
│   database postgres "PostgreSQL"                                   │
│   api -> postgres                                                   │
│ }                                                                   │
├──────────────────────────────────────────────────────────────────────┤
│ 3 commands · valid · no destructive changes            Preview Apply│
└──────────────────────────────────────────────────────────────────────┘
```

Preview destaca no canvas sem mutar o documento. Apply envia lote transacional.

## 8. Dialog de exportação

```text
┌──────────────────────────────────────────────┐
│ Export                                      │
├──────────────────────────────────────────────┤
│ Format      [ SVG                      ▾ ]   │
│ Scope       (•) Board  ( ) Selection         │
│ Background  [✓] Include document background │
│ Scale       [ 1x                       ▾ ]   │
│                                              │
│ Path         ~/Documents/architecture.svg    │
├──────────────────────────────────────────────┤
│                               Cancel  Export │
└──────────────────────────────────────────────┘
```
