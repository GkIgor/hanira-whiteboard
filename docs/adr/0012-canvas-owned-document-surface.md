# ADR-0012: Canvas-owned document surface

- **Status:** Accepted
- **Date:** 2026-08-04

## Contexto

Misturar elementos do documento com componentes DOM cria problemas de escala, sincronização de câmera, DPI, exportação, hit-test e frequência de atualização. Por outro lado, dialogs e forms desenhados no canvas perderiam acessibilidade e aumentariam muito o custo.

## Decisão

A Board Engine e o canvas são donos da superfície do documento. Angular é dono da superfície da aplicação.

Pertence ao canvas quando acompanha pan/zoom, participa do documento, aparece na exportação, existe em grande quantidade ou precisa responder por frame.

Pertence ao Angular quando é shell, modal, dialog, menu, popover, inspector, formulário, configuração ou outra UI da aplicação.

Exceção controlada: edição ativa de texto pode usar overlay DOM Angular temporário. Fora da edição, o texto é renderizado no canvas.

## Contrato

- engine executa hit-test;
- engine converte world/screen;
- Angular recebe requests tipados para overlays;
- ações do Angular retornam comandos;
- interação transitória não altera Signals por frame;
- renderer não conhece Angular.

## Consequências

O hot path fica independente do framework, exportação permanece coerente e a UI tradicional mantém acessibilidade. Será necessário manter uma ponte explícita para overlays ancorados e edição de texto.

## Alternativas

SVG/DOM por entidade e componentes Angular por shape foram rejeitados. UI completa desenhada no canvas também foi rejeitada.
