# Design tokens

## 1. Objetivo

Tokens são o contrato entre design, Angular e Board Engine. Eles eliminam valores locais e permitem que o mesmo tema produza CSS para a superfície da aplicação e objetos TypeScript para o canvas chrome.

## 2. Camadas

### 2.1 Core tokens

Valores brutos e estáveis:

```text
color.neutral.950
space.1
radius.control
font.size.body
motion.fast
```

Não devem ser consumidos diretamente por features, salvo dentro da geração de tokens semânticos.

### 2.2 Semantic application tokens

Papéis usados pela aplicação:

```text
color.background.app
color.surface.panel
color.surface.control
color.text.primary
color.border.subtle
color.action.primary
color.status.error
```

### 2.3 Component aliases

Usados quando um componente exige papel mais específico:

```text
button.primary.background
input.border.focus
menu.row.hover
inspector.section.divider
```

Só criar alias se houver comportamento consistente em mais de um lugar ou se a primitive precisar encapsular estados.

### 2.4 Canvas chrome tokens

Consumidos pela Board Engine:

```text
canvas.workspace.background
canvas.grid.minor
canvas.grid.major
canvas.selection.stroke
canvas.handle.fill
canvas.guide.stroke
canvas.path.preview
canvas.drop.invalid
```

### 2.5 Document values

Não são tokens do tema. Fill, stroke, background e tipografia persistidos no `.hanira` devem ser valores resolvidos no documento.

Um template pode começar com defaults inspirados no sistema, mas, depois da criação, o documento não acompanha mudanças do tema da aplicação.

## 3. Fonte canônica e geração

Estrutura prevista:

```text
packages/design-system/
├── src/tokens/core.json
├── src/tokens/semantic.dark.json
├── src/tokens/semantic.light.json
├── src/tokens/canvas.dark.json
├── src/tokens/canvas.light.json
├── scripts/generate-tokens.ts
└── generated/
    ├── tokens.css
    ├── tokens.ts
    └── canvas-theme.ts
```

O gerador deve:

- validar schema e referências;
- impedir token órfão ou duplicado;
- gerar CSS variables com prefixo `--h-`;
- gerar tipos TypeScript readonly;
- gerar tema do canvas sem ler `getComputedStyle` por frame;
- produzir saída determinística;
- falhar em valores inválidos.

## 4. Convenção de nomes

CSS:

```css
--h-color-background-app
--h-color-surface-panel
--h-color-text-primary
--h-space-3
--h-radius-control
--h-motion-fast
```

TypeScript:

```ts
interface HaniraCanvasTheme {
  readonly workspaceBackground: string;
  readonly gridMinor: string;
  readonly selectionStroke: string;
  readonly pathPreview: string;
}
```

Evitar nomes visuais como `darkGray2` ou `blue500` na camada semântica. O nome deve explicar a função.

## 5. Paleta inicial dark

| Token semântico | Valor inicial | Uso |
|---|---:|---|
| `background.app` | `#0E1114` | fundo do shell |
| `canvas.workspace` | `#0B0F12` | área infinita fora do conteúdo |
| `surface.panel` | `#14181C` | painéis permanentes |
| `surface.control` | `#1A1F24` | campos e rows |
| `surface.elevated` | `#20262C` | dialogs, menus e popovers |
| `surface.hover` | `#252C33` | hover de rows e controls |
| `border.subtle` | `#2B333B` | divisões padrão |
| `border.strong` | `#3D494B` | overlays e foco estrutural |
| `text.primary` | `#EEF2F5` | conteúdo principal |
| `text.secondary` | `#B6C0C8` | labels e explicação |
| `text.muted` | `#94A0AA` | metadata e placeholders |
| `action.primary` | `#5CC8D7` | seleção e ação primária |
| `action.primaryHover` | `#7AE4F4` | hover/focus forte |
| `action.primaryPressed` | `#46AEBE` | pressed |
| `path.preview` | `#E6B75A` | roteamento e connector preview |
| `status.success` | `#65C18C` | sucesso |
| `status.error` | `#E56B6F` | erro/destrutivo |

Os valores são aceitos como seed do tema dark, mas devem ser avaliados em contexto no Design Lab antes do primeiro release.

## 6. Tipografia

Famílias:

```text
UI:   Geist, Inter, system-ui, sans-serif
Mono: JetBrains Mono, ui-monospace, monospace
```

| Papel | Tamanho | Linha | Peso |
|---|---:|---:|---:|
| dialog title | 20px | 28px | 600 |
| panel title | 16px | 24px | 600 |
| input | 14px | 20px | 400 |
| body | 13px | 18px | 400 |
| label | 12px | 16px | 500 |
| metadata mono | 11px | 14px | 400 |
| code small | 12px | 16px | 400 |

Não distribuir arquivos de fonte sem revisar licença. O app deve possuir fallbacks funcionais.

## 7. Spacing e dimensões

Escala:

```text
0, 4, 8, 12, 16, 20, 24, 32, 40, 48, 64
```

Dimensões estruturais:

| Elemento | Valor |
|---|---:|
| top bar | 40px |
| tool rail | 48px |
| inspector default | 304px |
| status bar | 24px |
| compact control | 28px |
| standard control | 32px |
| context row | 28px |
| panel padding | 12px |
| overlay gap | 8px |

## 8. Radius, stroke e elevation

| Papel | Valor |
|---|---:|
| control | 3px |
| panel | 5px |
| dialog | 8px |
| onboarding | 12px |
| pill | 9999px |
| border padrão | 1px |

Pill é permitido somente para status compacto, toggle claramente binário ou avatar. Não é formato padrão de botão.

Elevation é uma combinação de surface + border. Sombra permitida para overlay:

```css
box-shadow: 0 4px 12px rgb(0 0 0 / 40%);
```

Não criar níveis de sombra adicionais sem atualizar este contrato.

## 9. Motion

| Token | Duração | Uso |
|---|---:|---|
| instant | 0ms | drag, pan, zoom e resize direto |
| fast | 80ms | hover e pressed |
| standard | 140ms | estado e painel |
| enter | 160ms | entrada de overlay |
| exit | 100ms | saída de overlay |

Easings iniciais:

```text
standard: cubic-bezier(0.2, 0, 0, 1)
enter:    cubic-bezier(0, 0, 0.2, 1)
exit:     cubic-bezier(0.4, 0, 1, 1)
```

## 10. Proibições

- hexadecimal em SCSS/CSS de feature;
- `!important` para resolver arquitetura de estilo;
- tokens Material renomeados sem papel real na Hanira;
- tema do canvas consultando DOM em hot path;
- gerar documento com referência a CSS variable;
- criar nova escala de spacing dentro de uma feature.
