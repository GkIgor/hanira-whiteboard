# RFC-0006 — Angular / Board Engine Integration

- **Status:** Draft

## Objetivo

Definir a fronteira entre a superfície Angular e a Board Engine para impedir que UI de aplicação entre no hot path do canvas.

## BoardFacade

```ts
interface BoardFacade {
  readonly uiState: ReadonlySignal<BoardUiState>;

  attach(canvas: HTMLCanvasElement): void;
  resize(viewport: Viewport): void;
  dispatch(command: BoardCommand): CommandResult;
  requestContextMenu(screenPoint: Point): ContextMenuRequest;
  worldToScreen(worldPoint: Point): Point;
  screenToWorld(screenPoint: Point): Point;
  destroy(): void;
}
```

A implementação Angular pode envolver a engine, mas a engine não conhece `Signal` nem Angular. O adapter converte eventos de domínio em um snapshot pequeno.

## BoardUiState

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

Não incluir:

- documento completo;
- mapa de entidades;
- posição transitória de cada shape;
- frame counter;
- pointer position por evento.

## Context menu

```ts
interface ContextMenuRequest {
  readonly screenPosition: Point;
  readonly target:
    | { readonly type: 'canvas' }
    | { readonly type: 'entity'; readonly entityIds: readonly EntityId[] }
    | { readonly type: 'connector'; readonly connectorId: EntityId };
  readonly actions: readonly ContextActionId[];
}
```

Fluxo:

1. evento `contextmenu` chega ao host do canvas;
2. engine executa hit-test;
3. façade devolve request;
4. Angular abre overlay;
5. ação escolhida é traduzida em comando;
6. engine valida e aplica.

Angular não lê diretamente `entitiesById` para decidir o menu.

## Overlay ancorado

O anchor é calculado pela engine em coordenadas de tela. O overlay deve fechar, reposicionar em frequência limitada ou congelar enquanto a câmera muda. Não receber update por frame sem requisito medido.

## Edição de texto

1. engine seleciona entidade e calcula bounds de tela;
2. Angular abre editor DOM temporário;
3. mudanças ficam locais ao editor;
4. confirmação despacha `text.update`;
5. cancelamento não altera documento;
6. overlay fecha e canvas volta a renderizar o texto.

## Ciclo de vida

- `attach` uma vez por canvas host;
- `resize` via `ResizeObserver`, agregado por frame;
- `destroy` remove listeners, observers e RAF;
- troca de documento não recria Angular inteiro;
- engine não mantém referência a componentes.

## Lazy loading

Features candidatas:

- gerenciador de packs;
- exportação avançada;
- configurações;
- painel textual/IA;
- galeria de templates.

Canvas host, bridge, toolbar essencial e documento ativo permanecem no caminho inicial.

## Testes

- engine funciona em harness sem Angular;
- menu usa resultado do hit-test;
- drag não emite estado por pixel;
- world/screen mapping é consistente;
- editor de texto comita um comando;
- destroy não deixa RAF/listeners ativos.
