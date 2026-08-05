# Inventário de componentes

## 1. Regra

Features compõem primitives existentes. Elas não criam versões locais de botão, menu, input, dialog ou tooltip.

Uma nova primitive exige:

1. necessidade não atendida;
2. API proposta;
3. estados completos;
4. acessibilidade;
5. entrada no Design Lab;
6. atualização deste inventário.

## 2. Foundations

- `HIcon` — wrapper do conjunto oficial de ícones da application surface;
- `HText` — papéis tipográficos quando necessário;
- `HDivider`;
- `HFocusRing` como comportamento, não decoração livre;
- utilities de visually hidden e truncation.

O conjunto inicial de chrome deve usar uma única família linear. A escolha inicial é Lucide, encapsulada por `HIcon` para permitir troca sem espalhar imports.

## 3. Actions

### `HButton`

Variantes:

- `primary`;
- `secondary`;
- `ghost`;
- `danger`.

Tamanhos:

- `compact` 28px;
- `standard` 32px.

### `HIconButton`

- `compact` 28px;
- `standard` 32px;
- tooltip obrigatório quando não houver accessible label visível.

### `HToolButton`

Especializado para tool rail:

- estado selected distinto de pressed;
- badge opcional;
- atalho em tooltip.

## 4. Fields

- `HTextField`;
- `HNumberField`;
- `HSearchField`;
- `HTextArea`;
- `HSelect`;
- `HComboBox`;
- `HCheckbox`;
- `HSwitch`;
- `HRadioGroup`;
- `HSegmentedControl`;
- `HColorField`;
- `HSlider` somente quando leitura exata não for requisito primário.

Todos suportam:

- label;
- description;
- error;
- disabled;
- read-only quando aplicável;
- focus-visible;
- accessible name.

`HNumberField` usa mono e permite step via teclado.

## 5. Navigation e structure

- `HTabs`;
- `HToolbar`;
- `HBreadcrumb`;
- `HPanel`;
- `HPanelHeader`;
- `HInspectorSection`;
- `HPropertyRow`;
- `HSplitter`;
- `HTree` / `HTreeRow`;
- `HList` / `HListRow`;
- `HStatusBar` / `HStatusItem`.

Não existe `HCard` genérico no núcleo. Onboarding pode usar um componente específico aprovado.

## 6. Overlays

- `HTooltip` — texto curto, não interativo;
- `HPopover` — conteúdo interativo ancorado;
- `HMenu` / `HContextMenu`;
- `HDialog`;
- `HAlertDialog`;
- `HCommandPalette`;
- `HToast`;
- `HFloatingToolbar`.

Requisitos comuns:

- focus management;
- escape;
- restore de foco;
- posicionamento dentro da viewport;
- suporte a keyboard navigation;
- overlay root canônico.

## 7. Feedback

- `HBadge` — metadata curta;
- `HInlineMessage` — info/warning/error junto do contexto;
- `HProgressBar`;
- `HSpinner` para espera indeterminada realmente necessária;
- `HEmptyState`;
- `HSkeleton` apenas para carregamentos perceptíveis, não como decoração;
- `HShortcutHint`.

## 8. Feature components autorizados

Estes não são primitives, mas devem compor as anteriores:

- `AppShell`;
- `TopBar`;
- `ToolRail`;
- `InspectorDock`;
- `AssetPicker`;
- `AssetPackManager`;
- `ExportDialog`;
- `SettingsDialog`;
- `CommandPalette`;
- `AiCommandPanel`;
- `TextEditingOverlay`;
- `BoardContextMenu`.

## 9. Densidade

| Componente | Altura preferida |
|---|---:|
| context/menu row | 28px |
| tree/list row | 24–28px |
| compact button/input | 28px |
| standard button/input | 32px |
| inspector section header | 32px |
| top bar | 40px |

## 10. API visual

Evitar inputs como:

```ts
@Input() color = '#5CC8D7';
@Input() radius = 7;
```

Preferir variantes semânticas:

```ts
type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';
type ControlDensity = 'compact' | 'standard';
```

Escape hatch visual exige justificativa, especialmente em primitives.
