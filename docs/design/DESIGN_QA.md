# Design QA

## 1. Objetivo

Design QA impede que consistência fique dependente de memória ou gosto do implementador.

## 2. Checklist por pull request

- [ ] `DESIGN.md` foi respeitado;
- [ ] nenhum valor visual local substitui token existente;
- [ ] estados default, hover, active, selected, focus-visible, disabled e error foram avaliados;
- [ ] componente/variante nova está no Design Lab;
- [ ] Angular/Canvas ownership permanece correto;
- [ ] teclado e foco foram testados;
- [ ] 100%, 125% e 150% de escala não quebram layout;
- [ ] reduced motion não remove informação;
- [ ] light theme não foi quebrado estruturalmente, mesmo que ainda incompleto;
- [ ] screenshot de referência foi criada/atualizada;
- [ ] alteração deliberada de screenshot foi revisada, não apenas aceita automaticamente.

## 3. Matriz mínima de screenshots

### Application shell

- 1280×800 dark;
- 1024×720 dark;
- inspector aberto/fechado;
- left dock + inspector;
- 150% scale quando pipeline permitir.

### Components

- Design Lab: actions;
- fields;
- menus/overlays;
- lists/tree;
- feedback;
- focus-visible e disabled.

### Canvas chrome

- empty board;
- single/multi selection;
- connector creation;
- smart container drop;
- text editing overlay;
- zoom baixo/normal/alto;
- DPR 1 e 2 quando suportado.

## 4. Golden flows E2E

1. criar shape e selecionar;
2. abrir menu de contexto e duplicar;
3. editar propriedades no inspector;
4. abrir command palette;
5. inserir asset;
6. editar texto;
7. conectar entidades;
8. undo/redo;
9. export dialog;
10. erro de save.

## 5. Tolerância

Comparação visual deve tolerar pequenas diferenças de rasterização de fonte/plataforma sem esconder regressões reais de layout. Preferir asserts geométricos e screenshots por plataforma quando necessário.

## 6. Performance visual

Revisão visual também observa:

- layout shift;
- flicker;
- canvas borrado por DPR incorreto;
- linhas subpixel inconsistentes;
- overlay atrasado durante pan/zoom;
- menu abrindo fora da viewport;
- animação em manipulação direta;
- atualização Angular em alta frequência.

## 7. Aprovação

Mudança de direção visual, paleta, tipografia, densidade ou primitive central exige atualização da RFC/`DESIGN.md` e revisão explícita. Pequenos ajustes de implementação atualizam tokens e Design Lab no mesmo PR.
