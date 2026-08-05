# Direção visual

## 1. Definição

Hanira é uma **estação de trabalho técnica para engenharia visual**.

Palavras que descrevem o produto:

- preciso;
- denso;
- calmo;
- local;
- confiável;
- geométrico;
- extensível;
- legível;
- determinístico.

Palavras que não descrevem o produto:

- lúdico;
- artesanal;
- social;
- chamativo;
- “AI-first” como estética;
- dashboard corporativo;
- glassmorphism;
- gamer/neon.

## 2. Referências conceituais

A linguagem deve combinar características de três famílias sem copiar nenhuma interface específica:

1. **IDEs e editores profissionais**: alta densidade, atalhos, painéis dockados, foco em conteúdo.
2. **CAD e drafting**: precisão, grid, guias, medidas, linhas disciplinadas e feedback geométrico.
3. **Editores gráficos modernos**: manipulação direta, seleção clara, inspector e overlays rápidos.

A referência principal não é “uma ferramenta bonita”. É uma ferramenta em que o usuário consegue trabalhar por horas sem a interface disputar atenção com o documento.

## 3. Moodboard textual

| Eixo | Hanira | Evitar |
|---|---|---|
| Densidade | compacta e respirável | espaços gigantes e cards vazios |
| Profundidade | superfícies e bordas | sombras pesadas e vidro |
| Cor | neutros dominantes, dois acentos | arco-íris de estados |
| Forma | geométrica, radius curto | pills e cantos fofos |
| Tipografia | técnica e legível | display fonts e excesso de peso |
| Motion | rápido e explicativo | bounce, spring decorativo e parallax |
| Ícones | lineares, consistentes, 16/20px | mistura de estilos e emojis |
| Canvas | protagonista | UI cercando o conteúdo |

Regra aproximada de presença visual:

- 90% neutros e superfícies;
- 8% texto, bordas e chrome;
- 2% acentos semânticos.

## 4. Marca aplicada ao produto

A origem do nome em Hart, Nilsson e Raphael deve aparecer de forma indireta:

- Cyan representa descoberta, foco e seleção;
- Amber representa caminho, conexão e heurística;
- linhas e nós podem aparecer em materiais institucionais;
- a aplicação não deve usar estrelas, robôs ou clichês visuais de IA.

O logotipo não é definido por este documento. Até existir uma decisão específica, usar wordmark simples “Hanira” em Geist Semibold e um placeholder geométrico sem tratá-lo como marca final.

## 5. Dark-first

O tema escuro é o primeiro tema porque:

- reduz competição visual com shapes e connectors;
- combina com longas sessões técnicas;
- permite chrome discreto ao redor do canvas.

Isso não autoriza contraste baixo. Texto, foco, estados e fronteiras devem continuar distinguíveis. Um tema claro será derivado dos mesmos papéis semânticos, não por inversão automática.

## 6. Superfícies

A hierarquia é criada por mudanças pequenas e previsíveis:

```text
app_background
  └── surface_1      shell e painéis
      └── surface_2  controls, rows e sections
          └── surface_3  overlays e seleção interna
```

Sombras não definem estrutura. Uma sombra curta pode ser usada quando um elemento flutuante precisa se destacar do canvas, nunca como decoração permanente.

## 7. Critério de decisão

Quando duas soluções forem funcionais, escolher a que:

1. deixa mais área útil para o canvas;
2. reduz ruído;
3. preserva densidade sem sacrificar leitura;
4. deixa o estado mais óbvio;
5. exige menos movimento ocular;
6. permanece consistente com os componentes existentes.
