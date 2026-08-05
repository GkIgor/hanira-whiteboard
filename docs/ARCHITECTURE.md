# Arquitetura — Hanira

## 1. Visão geral

Hanira possui três blocos lógicos:

1. superfície da aplicação em Angular 22;
2. Board Engine TypeScript independente de framework;
3. core nativo Rust dentro do Tauri 2.

Angular controla UI de aplicação. A engine controla o documento, as interações de baixa latência e o canvas. Rust controla integração com o sistema operacional e entradas não confiáveis.

```text
┌────────────────────────────────────────────────────────────────────┐
│                         System WebView                             │
│                                                                    │
│  Angular 22 — Application Surface                                  │
│  shell | toolbar | sidebar | inspector | dialogs | overlays        │
│  context menu | command palette | settings | active text editor    │
│                         │ façade/events tipados                     │
│                         ▼                                          │
│  Board Engine — Document Surface                                   │
│  document | commands | tools | interaction | layout | routing      │
│  scene | spatial index | selection | transient state | Canvas 2D   │
│                         │ gateway Tauri tipado                      │
└─────────────────────────┼──────────────────────────────────────────┘
                          │ commands/events
┌─────────────────────────▼──────────────────────────────────────────┐
│                           Rust / Tauri 2                           │
│ persistence | packs | security | export | paths | archive | hash  │
└────────────────────────────────────────────────────────────────────┘
```

Não existe IPC, atualização Angular ou serialização canônica por frame.

## 2. Regra de ownership

### Board Engine + Canvas

Pertence à engine quando o elemento:

- faz parte do documento;
- acompanha câmera, pan ou zoom;
- participa de hit-test;
- aparece na exportação;
- aparece em grande quantidade;
- precisa responder dentro do frame.

Inclui shapes, assets, texto persistente, containers, conectores, labels, seleção, handles, anchors, guides, marquee e previews transitórios.

### Angular

Pertence ao Angular quando o elemento:

- é UI da aplicação;
- precisa de foco, acessibilidade ou formulário;
- é modal, dialog, menu, popover ou painel;
- não deve aparecer na exportação;
- pode ser carregado por feature.

Inclui shell, sidebar, toolbar, inspector, menu de contexto, command palette, configurações, exportação, Asset Packs, painel textual/IA e overlay temporário de edição de texto.

### Rust

- diálogos nativos;
- paths;
- abrir e salvar;
- archives;
- journal de recuperação;
- instalação de packs;
- sanitização/compilação de SVG;
- hashing;
- limites;
- export nativo quando necessário;
- capabilities e permissões.

## 3. Estrutura esperada

```text
apps/
└── desktop/
    ├── src/
    │   └── app/
    │       ├── core/
    │       │   ├── board-bridge/
    │       │   ├── tauri/
    │       │   ├── workspace/
    │       │   └── settings/
    │       ├── shell/
    │       ├── features/
    │       │   ├── board/
    │       │   ├── assets/
    │       │   ├── export/
    │       │   ├── text-editor/
    │       │   └── ai/
    │       └── shared/
    └── src-tauri/
        ├── capabilities/
        ├── permissions/
        └── src/
            ├── commands/
            ├── persistence/
            ├── asset_packs/
            ├── security/
            ├── export/
            └── paths/

packages/
├── board-engine/
│   ├── commands/
│   ├── document/
│   ├── geometry/
│   ├── input/
│   ├── interaction/
│   ├── layout/
│   ├── renderer/
│   ├── routing/
│   ├── scene/
│   ├── selection/
│   ├── spatial/
│   └── tools/
└── contracts/
    ├── schemas/
    └── generated/
```

`packages/board-engine` não importa `@angular/*`, Tauri nem APIs de filesystem.

## 4. Angular 22

- componentes standalone;
- zoneless por padrão;
- Signals para estado pequeno da UI;
- `@defer` e lazy routes por feature relevante;
- build oficial Angular CLI/esbuild;
- Vite permanece encapsulado no dev server oficial;
- sem SSR ou hydration no desktop;
- sem componente por entidade do quadro.

Estado publicado para Angular deve ser pequeno:

```ts
interface BoardUiState {
  readonly selectedIds: readonly EntityId[];
  readonly activeTool: ToolId;
  readonly zoom: number;
  readonly canUndo: boolean;
  readonly canRedo: boolean;
  readonly dirty: boolean;
}
```

O documento completo não é Signal. `effect()` não substitui command flow.

## 5. Board bridge

Angular acessa a engine por façade/adapters tipados:

```ts
interface BoardFacade {
  readonly uiState: ReadonlySignal<BoardUiState>;

  attach(canvas: HTMLCanvasElement): void;
  resize(viewport: Viewport): void;
  dispatch(command: BoardCommand): CommandResult;
  requestContextMenu(screen: Point): ContextMenuRequest;
  worldToScreen(point: Point): Point;
  destroy(): void;
}
```

A façade converte eventos da engine em Signals pequenos. Ela não expõe setters do documento.

## 6. Fluxo de interação

### Drag

```text
pointermove
  ↓
InteractionController atualiza preview transitório
  ↓
invalida requestAnimationFrame
  ↓
Canvas redesenha
```

Angular não é notificado por pixel.

```text
pointerup
  ↓
MoveEntitiesCommand
  ↓
reducer transacional
  ↓
document + inverse + change set
  ↓
UI state pequeno atualizado
```

### Menu de contexto

```text
contextmenu no canvas
  ↓
engine.hitTest(screenPoint)
  ↓
ContextMenuRequest tipado
  ↓
Angular abre overlay
  ↓
ação escolhida
  ↓
command dispatcher
```

Angular não executa hit-test nem calcula câmera.

### Popover ancorado

A engine fornece coordenadas de tela. Angular apenas posiciona o overlay. Durante pan/zoom, o overlay pode fechar ou receber atualização explícita em frequência controlada; ele nunca participa do renderer.

## 7. Documento canônico

Estrutura normalizada:

```text
BoardDocument
├── metadata
├── pages
├── entitiesById
├── root order por página
├── snapshots por hash
├── styles
└── extensions
```

Entidades não são objetos recursivos. Elas usam IDs, `parentId` e listas ordenadas de filhos.

Filhos armazenam transform local. Transform mundial é derivado pela composição dos ancestrais.

## 8. Pipeline de comandos

```text
Angular / ferramenta / DSL / IA / importer
                     │
                     ▼
              schema validation
                     │
                     ▼
           semantic validation
                     │
                     ▼
          preconditions + dry-run
                     │
                     ▼
           transactional reducer
                     │
          ┌──────────┼───────────┐
          ▼          ▼           ▼
      document    inverse     change set
```

Gestos usam preview transitório e comitam comando ou lote apenas no final.

## 9. Cena e renderer

Renderer não consome documento cru.

```text
document + camera + tema + cache + transient
                       │
                       ▼
                  RenderScene
```

A cena resolve transforms mundiais, bounds, estilos, assets compilados, texto, rotas, z-order e seleção.

Canvas 2D é a primeira implementação. DOM fica restrito à superfície da aplicação e à edição ativa de texto.

```ts
interface Renderer {
  resize(viewport: Viewport): void;
  beginFrame(frame: RenderFrame): void;
  drawScene(scene: RenderScene): void;
  endFrame(): void;
}
```

WebGL/WebGPU exige benchmark e ADR.

## 10. Índice espacial e routing

O índice espacial é usado por hit-test, marquee, culling, smart guides e obstáculos de conectores.

Começar com R-tree ou quadtree atrás de interface. Atualização incremental usa change sets.

Routing ortogonal deve existir atrás de interface. A* pode ser adotado quando obstáculos e métricas estiverem definidos, com testes determinísticos e limite de custo.

## 11. Containers

Container é entidade real com frame, título, padding, layout, filhos ordenados, estado collapsed e coordenadas locais.

Layout é função determinística e produz proposta/comandos; nunca altera o documento diretamente.

## 12. Asset subsystem

```text
pasta/ZIP
   ↓
limites e path validation
   ↓
manifest/catalog schema
   ↓
media inspection
   ├─ SVG allowlist compiler
   └─ raster validation
   ↓
cache compilado por hash
   ↓
índice de busca
```

Identidade lógica: `packId:assetId`. Identidade de conteúdo: `sha256:<digest>`.

O documento guarda proveniência e snapshot.

## 13. Persistência

```text
diagram.hanira
├── manifest.json
├── document.json
├── assets/
│   └── sha256-<hash>.asset.json|png|webp
└── notices/
    └── THIRD_PARTY_NOTICES.txt
```

```text
HANIRA_HOME/
├── recovery/<session>/
├── packs/
├── pack-cache/
├── index/
└── settings/
```

Save valida, escreve archive temporário, fecha, substitui o destino e só então limpa recovery antigo.

## 14. Gateway nativo

Componentes Angular não chamam `invoke` diretamente. Gateways tipados concentram documentos, packs, exportação, paths e erros.

Não existe comando genérico de leitura arbitrária.

## 15. Segurança

- WebView sem filesystem arbitrário;
- capabilities por janela;
- CSP;
- comandos explícitos;
- asset protocol com escopo;
- packs tratados como hostis;
- SVG compilado;
- limites de memória e archive;
- nenhum `file://` arbitrário.

## 16. IA

```text
agente
  ↓
command batch
  ↓
schema + semântica
  ↓
dry-run + diff
  ↓
approval policy
  ↓
commit transacional
```

O MVP implementa protocolo e DSL, não um chat ou fornecedor.

## 17. Referências

- https://angular.dev/guide/zoneless
- https://angular.dev/guide/signals
- https://angular.dev/guide/templates/defer
- https://angular.dev/tools/cli/build-system-migration
- https://v2.tauri.app/start/
- https://v2.tauri.app/develop/calling-rust/
- https://v2.tauri.app/security/capabilities/
- https://v2.tauri.app/security/permissions/
- https://v2.tauri.app/security/csp/
- https://spdx.org/licenses/
