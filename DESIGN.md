---
name: Hanira Technical Workstation
status: accepted
design_language: Modern Technical Minimalism
theme: dark-first
density: compact
grid: 4px
fonts:
  ui: "Geist, Inter, system-ui, sans-serif"
  mono: "JetBrains Mono, ui-monospace, monospace"
colors:
  app_background: "#0E1114"
  canvas_workspace: "#0B0F12"
  surface_1: "#14181C"
  surface_2: "#1A1F24"
  surface_3: "#20262C"
  surface_hover: "#252C33"
  border_subtle: "#2B333B"
  border_strong: "#3D494B"
  text_primary: "#EEF2F5"
  text_secondary: "#B6C0C8"
  text_muted: "#94A0AA"
  primary: "#5CC8D7"
  primary_hover: "#7AE4F4"
  primary_pressed: "#46AEBE"
  path: "#E6B75A"
  success: "#65C18C"
  error: "#E56B6F"
typography:
  dialog_title: { size: 20px, line_height: 28px, weight: 600 }
  panel_title: { size: 16px, line_height: 24px, weight: 600 }
  input_text: { size: 14px, line_height: 20px, weight: 400 }
  body: { size: 13px, line_height: 18px, weight: 400 }
  label: { size: 12px, line_height: 16px, weight: 500 }
  metadata_mono: { size: 11px, line_height: 14px, weight: 400 }
  code_sm: { size: 12px, line_height: 16px, weight: 400 }
radii:
  control: 3px
  panel: 5px
  dialog: 8px
  onboarding: 12px
  full: 9999px
dimensions:
  top_bar: 40px
  left_rail: 48px
  inspector_default: 304px
  status_bar: 24px
  compact_control: 28px
  standard_control: 32px
  panel_padding: 12px
  overlay_gap: 8px
motion:
  instant: 0ms
  fast: 80ms
  standard: 140ms
  enter: 160ms
  exit: 100ms
---

# DESIGN.md

Este arquivo é o contrato visual curto e obrigatório da Hanira. Para decisões detalhadas, consulte `docs/design/` e a RFC `docs/rfcs/0007-hanira-design-system.md`.

## North star

> Hanira deve parecer uma estação de trabalho técnica: densa, precisa, silenciosa e construída para longas sessões de engenharia visual.

A interface não é um dashboard SaaS, um quadro lúdico nem uma vitrine de efeitos. O canvas é o protagonista. A aplicação ao redor dele deve desaparecer quando não estiver sendo usada.

## Ownership visual

- **Angular** controla a superfície da aplicação: shell, toolbar, inspector, dialogs, menus, popovers, command palette, formulários e overlays.
- **Board Engine** controla a superfície do documento e o frame: grid, shapes, texto persistente, connectors, seleção, handles, anchors, guides, hover, hit-test e previews de gesto.
- **Document styles** são persistidos no `.hanira` e não dependem do tema da aplicação.
- **Rust** não define aparência; ele fornece integração nativa, persistência e segurança.

## Regras inegociáveis

1. Não usar cor hexadecimal diretamente em componentes, serviços ou renderer. Hexadecimais vivem apenas nas fontes de tokens, fixtures e valores persistidos do documento.
2. Não criar spacing, radius, border, shadow, duração ou easing localmente.
3. Não criar componente visual novo antes de verificar o inventário e o Design Lab.
4. Não usar componentes Angular para entidades do canvas.
5. Não confundir **ativo**, **selecionado**, **hover** e **focus**; cada estado possui significado próprio.
6. Não usar apenas cor para comunicar erro, seleção ou estado.
7. Não usar glassmorphism, gradientes decorativos, sombras grandes, cantos excessivamente arredondados ou cards como estrutura padrão.
8. Não animar pan, zoom, drag, resize ou roteamento direto. Manipulação direta acompanha o ponteiro sem easing.
9. Não usar cores da UI como referência viva de exportação. O documento guarda seus próprios valores.
10. Toda feature visual deve funcionar com teclado, `focus-visible`, escala de sistema e `prefers-reduced-motion`.

## Linguagem visual

- Dark-first, não dark-only.
- Hierarquia por superfícies, bordas e tipografia; sombras apenas em overlays que precisam se separar do canvas.
- Escala de espaçamento baseada em 4px.
- Controles compactos de 28px ou padrão de 32px.
- Bordas de 1px e cantos pequenos.
- Geist para interface; JetBrains Mono para coordenadas, medidas, atalhos, IDs, código e DSL.
- Hanira Cyan para foco, seleção e ação primária.
- Path Amber para caminhos, previews de conexão e estados transitórios de roteamento.
- Vermelho apenas para erro, conflito e ação destrutiva.

## Shell canônico

```text
┌──────────────────────────────────────────────────────────────────┐
│ Top Bar 40px                                                      │
├──────┬───────────────────────────────────────────────┬───────────┤
│ Tool │                                               │ Inspector │
│ Rail │                    Canvas                     │ 304px     │
│ 48px │                                               │ default   │
├──────┴───────────────────────────────────────────────┴───────────┤
│ Status Bar 24px                                                   │
└──────────────────────────────────────────────────────────────────┘
```

- O canvas não deve ser remontado ao abrir ou fechar painéis.
- Painéis dockados podem ser recolhidos e redimensionados.
- Overlays vivem em um root próprio acima do shell.
- O MVP é desktop. Janela mínima de referência: `960x640`. Alvo principal: `1280x800` ou maior.

## Canvas chrome

- Selection bounds: 1px Cyan, sem sombra.
- Resize handles: quadrados de 6px, Cyan, borda clara de 1px; hit target mínimo de 12px.
- Hover: outline discreto, nunca mais forte que seleção.
- Connector preview e pathfinding: Amber.
- Invalid drop ou rota impossível: vermelho com ícone ou padrão adicional.
- Guides: 1px, alinhadas a pixel físico e com contraste controlado.
- Grid reduz detalhe por nível de zoom; não pode virar ruído visual.
- Edição de texto usa overlay DOM somente enquanto ativa e deve coincidir com a métrica do renderer.

## Componentes

- Botões: `primary`, `secondary`, `ghost`, `danger`, `icon`.
- Inputs: fundo `surface_2`, borda sutil, focus ring Cyan. Inputs numéricos usam mono.
- Menus e listas: linhas de 24px a 28px, ícone de 16px, atalhos à direita.
- Dialogs: radius de 8px, borda forte, sombra curta apenas quando necessário.
- Tooltips: curtos, sem conteúdo interativo; popovers recebem conteúdo interativo.
- Cards não são primitive padrão. Use sections, lists e panels.

## Motion

- `80ms`: hover, pressed e feedback local.
- `140ms`: transições normais de painel e estado.
- `160ms`: entrada de dialog/popover.
- `100ms`: saída.
- Manipulação direta: `0ms`.
- Respeitar `prefers-reduced-motion` e nunca animar só para “dar vida”.

## Definition of visually done

Uma alteração visual só está pronta quando:

- usa tokens existentes ou atualiza formalmente o sistema;
- possui estados default, hover, active, focus-visible, disabled e error quando aplicável;
- foi adicionada ao Design Lab se introduz primitive ou variante;
- mantém a fronteira Angular/Canvas;
- possui screenshot de referência ou teste visual para fluxo relevante;
- funciona sem mouse quando a interação permitir;
- não degrada legibilidade em 100%, 125% e 150% de escala.
