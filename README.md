# Caderno de Simulações — Ciências (Ensino Fundamental II)

Acervo aberto e gratuito de simulações interativas 3D para professores e estudantes de Ciências do **Ensino Fundamental II** (6º ao 9º ano), pensado para funcionar com leveza no projetor da escola, em notebooks, tablets ou celulares.

> **Origem do projeto:** esta plataforma nasceu a partir da primeira simulação de eclipses criada pelo **Prof. João Guilherme** para suas aulas do 7º ano. O arquivo original (`eclipses_3d_prof_joao_guilherme_v2.html`) permanece preservado intacto na raiz do repositório como referência histórica e pedagógica, enquanto o novo projeto foi construído do zero com arquitetura modular para receber muitas outras simulações ao longo do tempo.

---

## Simulações disponíveis

| Simulação | Público sugerido | Status | O que trabalha em sala |
| :--- | :--- | :--- | :--- |
| **Eclipses & Planos Orbitais 3D** | 7º e 8º anos | Disponível | Inclinação da órbita lunar, Linha dos Nós (A e B), fases da Lua em tempo real, Eclipse Solar, Eclipse Lunar (com sombra real e "Lua de Sangue") e experimento interativo com inclinação 0° |
| Estações do Ano & Eixo da Terra | 7º e 8º anos | No roteiro | Inclinação axial de 23,5°, solstícios e equinócios |
| Fases da Lua — Olhando da Terra | 6º ao 8º ano | No roteiro | Visão espacial vs. visão do céu a partir do Brasil |
| Deriva Continental & Placas Tectônicas | 7º ano | No roteiro | Limites de placas e formação de relevo |

---

## Recursos pensados para sala de aula

- **Roteiro em 5 passos prontos para aula** (teclas `1` a `5`), mantendo o fluxo didático com pergunta interativa para a turma no passo 5.
- **Modo Projetor (`Aa` ou tecla `P`)**: aumenta a escala da interface para facilitar a leitura do fundo da sala.
- **Controles simples para estudantes**: chips rápidos de inclinação (`0° Igual`, `5,1° Real`, `15° Didático`), barra do ano unificada com faixas verdes de época de eclipses e visualizador contínuo da fase da Lua em SVG.
- **Atalhos rápidos**: `Espaço` pausa/reproduz; clique em Sol, Terra, Lua ou Nós A/B para focar a câmera.

---

## Como executar localmente

Requer [Node.js](https://nodejs.org/) 18 ou superior.

```bash
# 1. Instalar dependências
npm install

# 2. Abrir o servidor de desenvolvimento (catálogo + simulações)
npm run dev

# 3. Gerar versão estática para publicação (ex.: GitHub Pages)
npm run build
```

A pasta `dist/` gerada por `npm run build` é 100% estática e pode ser publicada diretamente no GitHub Pages, Netlify, Vercel ou servidor interno da escola.

---

## Estrutura do repositório

```text
├── eclipses_3d_prof_joao_guilherme_v2.html   # Versão original intacta (referência)
├── index.html                                # Catálogo de simulações (Hub)
├── simulacoes/
│   └── eclipses/
│       └── index.html                        # Nova simulação 3D de Eclipses
├── src/
│   ├── shared/                               # Tokens visuais e catálogo central
│   ├── hub/                                  # Interface do catálogo
│   └── simulations/
│       └── eclipses/                         # Física orbital, cena 3D, roteiro e HUD
├── CONTRIBUTING.md                           # Guia para criar novas simulações
└── LICENSE                                   # Licença MIT
```

---

## Como contribuir

Professores, designers e desenvolvedores são muito bem-vindos! Veja [CONTRIBUTING.md](./CONTRIBUTING.md) para entender como propor ou criar a próxima simulação do Ensino Fundamental II.

---

## Licença

Distribuído sob a **Licença MIT** — veja o arquivo [LICENSE](./LICENSE).  
Você pode usar gratuitamente em escolas públicas e privadas, compartilhar com estudantes, adaptar para seu plano de aula e redistribuir mantendo os créditos.