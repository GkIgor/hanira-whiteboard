# Application shell

## 1. Objetivo

O shell organiza a estação de trabalho sem competir com o canvas. Ele deve permanecer estável enquanto features são carregadas, painéis são recolhidos e overlays são abertos.

## 2. Estrutura canônica

```text
app-root
├── top-bar
├── workspace
│   ├── tool-rail
│   ├── optional-left-dock
│   ├── board-host
│   │   └── canvas
│   └── inspector-dock
├── status-bar
└── overlay-root
```

CSS grid conceitual:

```text
rows:    40px minmax(0, 1fr) 24px
columns: 48px [left dock optional] minmax(0, 1fr) [inspector]
```

## 3. Dimensões

| Região | Padrão | Limites |
|---|---:|---:|
| Top bar | 40px | fixa |
| Tool rail | 48px | fixa |
| Left dock | 280px | 240–420px |
| Inspector | 304px | 260–480px |
| Status bar | 24px | fixa |
| Janela | 1280×800 | alvo principal |
| Janela mínima | 960×640 | MVP desktop |

Os tamanhos redimensionáveis são preferências locais e não pertencem ao documento.

## 4. Comportamento responsivo desktop

### `>= 1280px`

- inspector dockado por padrão;
- left dock pode coexistir com inspector;
- top bar exibe ações principais e labels curtas.

### `1080px–1279px`

- inspector permanece dockado, mas pode iniciar em 280px;
- painéis secundários abrem um por vez;
- labels não essenciais podem virar apenas ícone + tooltip.

### `960px–1079px`

- inspector pode abrir como overlay dockado temporário;
- left dock e inspector não ficam abertos simultaneamente por padrão;
- ações menos frequentes migram para menu overflow.

Abaixo de 960×640 não existe garantia de UX no MVP. Tauri deve aplicar tamanho mínimo quando a plataforma permitir.

## 5. Board host

O `board-host`:

- ocupa todo espaço restante;
- não possui padding visual em volta do canvas;
- usa `ResizeObserver` e informa viewport/DPR à engine;
- não remonta o canvas quando docks mudam;
- não aplica `transform` CSS no canvas para simular câmera;
- mantém overlays Angular fora do subtree transformado.

## 6. Top bar

Conteúdo esperado:

```text
[app/menu] [arquivo + dirty] [undo redo]       [zoom/view] [export/share local]
```

Regras:

- altura 40px;
- ações de arquivo ficam à esquerda;
- ações relacionadas à câmera podem ficar próximas ao centro/direita;
- não duplicar ferramentas da rail;
- nome do arquivo truncado preserva extensão em tooltip;
- estado `dirty` precisa de texto acessível, não apenas ponto colorido.

## 7. Tool rail

- 48px de largura;
- tool buttons de 32px centralizados;
- ícone 18px ou 20px;
- groups separados por divider e spacing, não por cards;
- ferramenta ativa usa surface + border/accent;
- atalho aparece em tooltip;
- não rolar horizontalmente.

## 8. Inspector

O inspector é orientado à seleção e usa seções recolhíveis.

```text
Inspector
├── header da seleção
├── transform
├── appearance
├── layout/container
├── connector
└── metadata
```

- largura padrão 304px;
- property rows compactas;
- labels à esquerda e controles à direita quando couber;
- campos numéricos usam mono;
- mudanças contínuas podem produzir preview, mas o commit segue o protocolo de comandos;
- seleção múltipla mostra mixed values explicitamente.

## 9. Status bar

Informações de baixa prioridade e alta utilidade:

- ferramenta ativa;
- coordenada do cursor;
- zoom;
- snap/grid;
- quantidade selecionada;
- status de save local;
- diagnóstico resumido.

Não usar toasts para informações que cabem persistentemente na status bar.

## 10. Overlay root

Stack conceitual:

```text
0   canvas
100 docks e chrome
200 floating toolbar / anchored popover
300 context menu / command palette
400 modal backdrop / dialog
500 toast / critical notification
600 drag preview controlado
```

O overlay root:

- é irmão do workspace;
- não fica dentro de `overflow: hidden`;
- não herda transform do canvas;
- controla focus trap, escape e restore de foco;
- recebe coordenadas de tela da engine para anchors do canvas.

## 11. Design Lab

Criar rota apenas em desenvolvimento:

```text
/dev/design-lab
```

Ela deve renderizar:

- foundations e tokens;
- primitives e variantes;
- estados interativos;
- overlays;
- shell em diferentes larguras;
- canvas chrome com zoom e DPR diferentes;
- cenários de contraste e reduced motion.

Uma primitive não é considerada pronta antes de existir no Design Lab.
