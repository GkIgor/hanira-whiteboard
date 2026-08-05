# Linguagem visual do canvas

## 1. Escopo

Este documento define o **canvas chrome**, isto é, feedback visual da ferramenta que não pertence ao documento exportado:

- workspace e grid;
- hover e seleção;
- handles e anchors;
- guides e snapping;
- marquee;
- connector preview;
- drop targets;
- estados de container;
- overlays de edição.

Styles persistentes de shapes e connectors pertencem ao documento e são tratados separadamente.

## 2. Workspace e grid

- workspace dark default: `#0B0F12`;
- grid não pode dominar o conteúdo;
- linhas devem ser alinhadas a pixel físico considerando DPR;
- minor grid reduz opacidade ou desaparece em zoom baixo;
- major grid permanece como referência até zoom mais distante;
- mudança de zoom não pode causar flicker ou padrões de moiré;
- grid nunca aparece na exportação, salvo opção explícita.

Níveis iniciais para prototipação:

| Elemento | Cor/opacidade | Regra |
|---|---|---|
| minor grid | border subtle, 28% | ocultar abaixo de ~50% |
| major grid | border strong, 38% | intervalos maiores |
| origin axes | text muted, 45% | apenas quando útil |

Os thresholds finais exigem teste visual e benchmark.

## 3. Hover

Hover responde “o que será afetado se eu agir agora?”.

- outline de 1px com Cyan em baixa opacidade;
- não mostra handles;
- não substitui seleção existente;
- entidades sob seleção de grupo não recebem ruído individual desnecessário;
- hit target pode ser maior que a geometria visível.

## 4. Seleção

### Single selection

- bounding box de 1px em Hanira Cyan;
- handles quadrados de 6×6px;
- borda de handle clara de 1px;
- hit target mínimo de 12×12px;
- rotation handle só aparece quando suportado;
- labels de medida usam mono e surface elevated.

### Multi-selection

- uma caixa agregada;
- entidades individuais podem receber outline interno discreto;
- inspector deixa claro o número de elementos;
- operações não aplicáveis ficam disabled com motivo acessível.

### Locked/read-only

- seleção continua identificável;
- handles de mutação não aparecem;
- lock icon ou pattern acompanha o estado;
- não comunicar apenas por menor opacidade.

## 5. Marquee

- fill Cyan com baixa opacidade;
- stroke de 1px;
- direção de seleção pode alterar semântica no futuro, mas o MVP usa uma regra única documentada;
- marquee não deve disparar atualização Angular por frame.

## 6. Handles, anchors e ports

- resize handles: quadrados;
- connection anchors: círculos ou diamonds pequenos para diferenciar função;
- ports permanentes do documento podem ter linguagem própria;
- anchors aparecem por ferramenta, hover ou seleção, não o tempo todo;
- active anchor usa Cyan forte;
- compatible target usa Cyan/neutral;
- incompatible target usa error + símbolo ou shape diferente.

## 7. Guides e snapping

- guide de alinhamento: linha de 1px Cyan;
- distância/spacing: label mono pequena;
- snap point: marker curto, sem animação longa;
- guides desaparecem imediatamente ao final do gesto;
- não usar Amber para guides; Amber é reservado a caminhos e roteamento.

## 8. Connectors

Distinguir quatro conceitos:

1. connector persistido no documento;
2. connector selecionado;
3. preview durante criação;
4. pathfinding/rota em cálculo ou conflito.

Regras:

- connector persistido usa o style armazenado no documento;
- selecionado recebe overlay Cyan sem substituir o style original;
- preview usa Path Amber;
- rota inválida usa Error e indicação adicional;
- waypoints e segmentos ativos usam handles pequenos e legíveis;
- setas não devem mudar de tamanho visual drasticamente com zoom.

## 9. Smart containers

Container deve comunicar hierarquia sem parecer um card de dashboard.

- borda e header discretos;
- título alinhado em grid;
- padding visível por guides apenas quando editado;
- drop target mostra highlight interno e borda;
- collapse preserva header e indicadores de filhos/conexões;
- layout automático usa preview antes do commit quando possível;
- nested containers precisam de contraste por stroke/surface, não por arco-íris.

## 10. Texto

Texto persistente é renderizado no canvas. Durante edição:

- Angular cria overlay DOM temporário;
- engine fornece bounds e transform em coordenadas de tela;
- font, size, line-height, alignment e wrapping devem coincidir;
- overlay não adiciona padding visual inesperado;
- commit ocorre por comando;
- cancelamento restaura valor anterior sem mutação parcial.

## 11. Zoom e level of detail

O renderer pode reduzir detalhes para manter clareza:

- ocultar minor grid;
- simplificar labels pequenas;
- reduzir handles secundários;
- agrupar feedback de entidades muito pequenas.

LOD nunca altera o documento nem a exportação. Thresholds precisam de testes de legibilidade e não podem depender do framework Angular.

## 12. Cursor e feedback

- cursor segue a ferramenta ativa;
- resize cursors respeitam rotação quando possível;
- ação bloqueada usa `not-allowed` junto de feedback visual;
- operação longa mostra progresso fora do frame e permite cancelamento quando viável;
- não usar spinner sobre o canvas para qualquer tarefa curta.
