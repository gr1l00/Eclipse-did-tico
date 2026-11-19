# Prisma — Simulações de Ciências (Ensino Fundamental)

Acervo aberto e gratuito de simulações interativas 3D para professores e estudantes de Ciências do **Ensino Fundamental** (6º ao 9º ano), pensado para funcionar com leveza no projetor da escola, em notebooks, tablets ou celulares — inclusive offline (PWA instalável).

> **Origem do projeto:** esta plataforma nasceu a partir da primeira simulação de eclipses criada pelo **Prof. João Guilherme** para suas aulas do 7º ano. O arquivo original (`eclipses_3d_prof_joao_guilherme_v2.html`) permanece preservado intacto na raiz do repositório como referência histórica e pedagógica, enquanto o novo projeto foi construído do zero com arquitetura modular para receber muitas outras simulações ao longo do tempo.

---

## Simulações disponíveis

| Simulação | Público sugerido | Status | O que trabalha em sala |
| :--- | :--- | :--- | :--- |
| **Eclipses & Planos Orbitais 3D** | 7º e 8º anos | Disponível | Inclinação de 5° da órbita lunar, Linha dos Nós (A e B), fases da Lua em tempo real, Eclipse Solar, Eclipse Lunar (sombra real e "Lua de Sangue") e ajuste direto de inclinação (0° a 25°) |
| **Solstícios, Equinócios e Estações do Ano 3D** | 6º e 8º anos | Disponível | Inclinação axial de 23,5° (ajustável de 0° a 45°), Equador, Trópicos e Círculos Polares, raios solares paralelos, duração do dia/noite por latitude e cidades (Hemisfério Sul e Norte) e ângulo solar ao meio-dia |
| Lançamento Oblíquo, Vertical e Horizontal | 9º ano | Em breve | Trajetória, altura máxima e alcance em Mecânica |
| Óptica e Lentes Corretivas | 6º ano | Em breve | Lentes convergentes/divergentes, miopia e hipermetropia |
| Mais simulações (Física, Química e Matemática) | 6º ao 9º ano | Em breve | Consulte a aba **Em breve** no catálogo |

---

## Recursos pensados para sala de aula

- **Roteiros prontos para aula** (teclas `1` a `5`), com velocidade padrão confortável (`0,5×`) para visualização em sala.
- **Modo Projetor (`Aa` ou tecla `P`)**: aumenta a escala de textos, controles e rótulos 3D para facilitar a leitura do fundo da sala.
- **Controles diretos para estudantes**: ajuste interativo de inclinação orbital/axial, linha do tempo de janeiro a dezembro, comparação de latitudes e visualizadores ao vivo em SVG.
- **Web + PWA offline**: instalável como aplicativo no Windows, macOS, Linux, Android e iOS, com atualização em um clique ao publicar novas versões no GitHub Pages.
- **Atalhos rápidos**: `Espaço` pausa/reproduz; `1` a `5` navega pelos passos; `P` ativa o Modo Projetor.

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

A pasta `dist/` gerada por `npm run build` é 100% estática (com Service Worker e precache offline) e pode ser publicada automaticamente no GitHub Pages via `.github/workflows/deploy-pages.yml` ou em qualquer servidor estático.

---

## Estrutura do repositório

```text
├── eclipses_3d_prof_joao_guilherme_v2.html   # Versão original intacta (referência)
├── index.html                                # Catálogo Prisma (Hub)
├── simulacoes/
│   ├── eclipses/index.html                   # Simulação 3D de Eclipses
│   └── solsticios/index.html                 # Simulação 3D de Solstícios & Equinócios
├── src/
│   ├── shared/                               # Tokens visuais, catálogo e registro PWA
│   ├── hub/                                  # Interface do catálogo Prisma
│   └── simulations/
│       ├── eclipses/                         # Física orbital, cena 3D, roteiro e HUD
│       └── solsticios/                       # Matemática sazonal, cena 3D, roteiro e HUD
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