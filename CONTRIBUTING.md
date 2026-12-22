# Como contribuir com novas simulações

Nosso objetivo é construir, de forma aberta e colaborativa, uma coleção completa de simulações didáticas para aulas de Ciências no **Ensino Fundamental II**.

## Princípios de design e pedagogia

1. **Clareza antes de excesso**: cada tela deve ter poucos controles bem explicados, pensados para estudantes de 11 a 14 anos e para projeção em sala de aula.
2. **Linguagem acessível em Português (BR)**: evite jargões desnecessários sem explicação visual imediata.
3. **Leveza**: prefira geometria e texturas procedurais (ou assets leves) para que a simulação rode bem em notebooks escolares e tablets.
4. **Roteiro + exploração livre**: ofereça passos guiados para o professor conduzir a aula, sem travar a curiosidade do estudante.

## Passo a passo para adicionar uma nova simulação

Há dois formatos no projeto, conforme a complexidade da tela:

### Opção A: prática dentro do laboratório unificado (`simulacoes/praticas/`)

Use este formato para laboratórios 2D ou híbridos 2D/3D que compartilham a barra lateral de controles, resultados e barra de ferramentas padrão.

1. Crie ou edite o módulo da prática em `src/simulations/praticas/` (retornando uma função de limpeza quando houver timers, `requestAnimationFrame`, observadores ou cena WebGL).
2. Registre o carregador sob demanda em `practiceLoaders` dentro de `src/simulations/praticas/main.js`, usando o mesmo identificador (`slug`) que aparecerá no hash da URL (`./simulacoes/praticas/index.html#<slug>`).
3. Adicione os metadados da simulação em `src/shared/data/catalog.js` com `href: './simulacoes/praticas/index.html#<slug>'`.
4. Se houver lógica matemática ou física pura, cubra com testes em `tests/`.
5. Rode `npm test`, teste no navegador com `npm run dev` e valide o empacotamento com `npm run build` antes de abrir seu Pull Request.

### Opção B: simulação dedicada em página própria

Use este formato para cenas 3D em tela inteira com interface própria (como Eclipses e Solstícios).

1. Crie uma pasta em `simulacoes/<nome-da-simulacao>/index.html`.
2. Organize o código da simulação em `src/simulations/<nome-da-simulacao>/` separando:
   - `physics/` (regras e matemática pura)
   - `scene/` (renderização 2D/3D)
   - `data/` (roteiro didático e textos)
   - `ui/` (controles e acessibilidade)
3. Registre a nova entrada HTML em `vite.config.js` dentro de `build.rollupOptions.input`.
4. Adicione os metadados da simulação em `src/shared/data/catalog.js` para que ela apareça automaticamente no catálogo principal (`index.html`).
5. Rode `npm test`, teste com `npm run dev` e valide o build com `npm run build` antes de abrir seu Pull Request.

## Sugestões de professores

Mesmo sem saber programar, você pode abrir uma *Issue* descrevendo:
- Qual tema do 6º ao 9º ano gostaria de ver simulado;
- Quais perguntas costuma fazer à turma durante a explicação;
- Quais dificuldades os estudantes costumam ter para visualizar o fenômeno.
