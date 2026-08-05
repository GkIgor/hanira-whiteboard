# Acessibilidade

## 1. Escopo

A superfície Angular deve seguir semântica DOM e navegação por teclado. O canvas exige uma camada acessível própria, sem tentar transformar milhares de entidades em componentes Angular.

## 2. Application surface

- controles nativos quando possível;
- accessible name obrigatório;
- labels programáticos para inputs;
- `aria-describedby` para ajuda e erro;
- focus-visible consistente;
- dialogs com nome, focus trap, escape e restore de foco;
- menus com roving focus/arrow navigation;
- tooltip não contém informação indispensável exclusiva;
- estado disabled e reason expostos quando relevante.

## 3. Canvas host

O canvas deve ser focável e expor:

- nome do documento;
- ferramenta ativa;
- quantidade selecionada;
- instrução resumida de atalhos;
- status relevante por live region com parcimônia.

Não anunciar cada pixel, frame ou movimento de ponteiro.

Uma árvore acessível resumida pode representar seleção, layers ou estrutura hierárquica em painel Angular separado. Isso não torna Angular dono das entidades renderizadas.

## 4. Teclado

Operações essenciais devem possuir caminho por teclado:

- selecionar e navegar por estrutura;
- mover com incrementos;
- duplicar e excluir;
- abrir inspector/context actions;
- criar conexão por comando/palette;
- editar texto;
- undo/redo/save.

A especificação completa de navegação espacial pode entrar após o vertical slice, mas o modelo não pode bloquear sua implementação.

## 5. Contraste

- texto normal busca contraste WCAG AA;
- texto muted não pode carregar informação crítica sozinho;
- focus ring precisa permanecer visível contra todas as surfaces;
- seleção, erro e warning usam forma/texto além de cor;
- connector colors do documento não podem ser confundidos com overlays semânticos.

## 6. Escala e zoom do sistema

A application surface deve funcionar em:

- 100%;
- 125%;
- 150%;
- text zoom/browser zoom quando suportado pelo WebView.

Não assumir que 1 CSS px equivale a 1 pixel físico. Canvas considera DPR e a engine recebe viewport resolvido.

## 7. Reduced motion

Com `prefers-reduced-motion`:

- reduzir ou remover transições de painel;
- remover fades não essenciais;
- manter feedback imediato por cor/borda;
- manipulação direta já permanece instantânea.

## 8. Erros e mensagens

- linguagem clara e acionável;
- detalhes técnicos expansíveis;
- erro próximo do controle quando local;
- não limpar valor inválido automaticamente;
- não depender de toast temporário para falha crítica.

## 9. Testes

- axe ou ferramenta equivalente na application surface;
- keyboard-only nos fluxos principais;
- focus order de overlays;
- screenshots em high contrast quando disponível;
- testes manuais com escala 150%;
- anúncio controlado de seleção e operações importantes.
