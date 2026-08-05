# Padrões de interação

## 1. Princípios

- manipulação direta deve parecer imediata;
- ações persistentes passam por comandos;
- feedback aparece perto da origem do problema;
- teclado e mouse são cidadãos de primeira classe;
- dialogs são exceção, não fluxo padrão;
- operações reversíveis preferem undo a confirmação.

## 2. Hierarquia do Escape

`Escape` fecha/cancela apenas a camada mais alta ativa:

1. submenu;
2. popover/menu;
3. edição de texto;
4. ferramenta modal/gesture;
5. dialog;
6. seleção, quando não houver camada ativa e a convenção da ferramenta permitir.

Não fechar duas camadas com um único `Escape`.

## 3. Foco

- usar `:focus-visible`, não ring permanente após click de mouse;
- overlays restauram foco ao trigger;
- dialog usa focus trap;
- canvas host é focável e possui accessible label;
- atalhos do canvas só atuam quando não há campo de texto ativo;
- ordem de tab segue o shell, não a posição visual de entidades do documento.

## 4. Menu de contexto

Fluxo:

```text
contextmenu
  → engine.hitTest
  → ContextMenuRequest
  → Angular monta itens aplicáveis
  → usuário escolhe ação
  → command dispatcher
```

Regras:

- clicar com botão direito em entidade não selecionada pode selecioná-la antes de abrir o menu, como uma operação explícita e testada;
- ações destrutivas ficam agrupadas no final;
- atalhos aparecem alinhados à direita;
- itens indisponíveis mostram motivo em tooltip/description quando relevante;
- menu se reposiciona para permanecer na viewport.

## 5. Command palette

- atalho padrão: `Ctrl/Cmd + K`;
- busca por ação, ferramenta, asset e configuração conforme escopo;
- resultados agrupados por categoria;
- keyboard-first;
- preview opcional não comita mutações;
- ações perigosas exigem contexto explícito.

## 6. Dialogs e alert dialogs

Usar dialog para tarefas com começo/fim claros, como exportação ou configuração complexa.

Usar alert dialog somente para:

- ação destrutiva não reversível;
- perda de dados não recuperável;
- decisão de segurança.

Não pedir confirmação para ação que undo resolve de maneira confiável.

## 7. Popovers e anchored UI

- engine calcula `worldToScreen`;
- Angular posiciona overlay;
- scroll, resize, zoom e pan atualizam anchor de forma controlada;
- popover não faz hit-test do documento;
- fechar ao click externo quando a ação não exige confirmação;
- conteúdo interativo nunca usa tooltip.

## 8. Drag, pan e resize

- threshold inicial de drag: 4px físicos aproximados;
- `pointermove` altera preview transitório;
- `pointerup` comita comando;
- `Escape` cancela gesto;
- mudança contínua no inspector pode usar coalescing e commit final;
- nenhuma transição CSS interpola a entidade durante manipulação direta.

## 9. Undo/redo

- ações persistentes significativas geram uma entrada;
- lote/ação de IA vira uma entrada por padrão;
- digitação pode ser agrupada por sessão coerente;
- undo não deve reabrir dialog;
- status bar ou toast discreto pode informar resultado quando não for óbvio.

## 10. Edição de texto

- duplo click ou comando explícito entra em edição;
- `Enter` e multiline dependem do tipo de elemento;
- `Ctrl/Cmd + Enter` pode confirmar quando `Enter` cria nova linha;
- `Escape` cancela alterações da sessão;
- click fora confirma apenas se o comportamento estiver consistente e documentado;
- shortcuts globais ficam suspensos enquanto editor textual está ativo.

## 11. Feedback assíncrono

- até ~150ms: nenhum spinner;
- 150ms–1s: feedback local discreto se necessário;
- acima de 1s: progresso ou estado busy com cancelamento quando viável;
- erro de arquivo aparece com mensagem acionável e detalhes expansíveis;
- status de save recorrente fica na status bar, não em toast constante.

## 12. Atalhos iniciais

| Ação | Atalho |
|---|---|
| Command palette | `Ctrl/Cmd + K` |
| Undo / redo | plataforma padrão |
| Save | `Ctrl/Cmd + S` |
| Select tool | `V` ou `1`, decisão final antes de release |
| Pan temporário | `Space` |
| Delete | `Delete` / `Backspace` conforme plataforma |
| Edit label | `Enter` ou `F2` |
| Cancel | `Escape` |
| Zoom reset | `Ctrl/Cmd + 0` |

Não consolidar atalhos conflitantes sem uma matriz cross-platform.
