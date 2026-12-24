# Prisma — Simulações de Ciências e Matemática (Ensino Fundamental)

Acervo aberto e gratuito com **20 simulações interativas 2D e 3D** de Física, Química, Biologia e Matemática para o **Ensino Fundamental II (6º ao 9º ano)**. Feito para rodar com leveza no projetor da escola, em computadores, tablets e celulares, funcionando offline após o preparo inicial em segundo plano no navegador (PWA) ou nativamente no aplicativo para Windows, macOS e Linux.

> **Origem:** o Prisma nasceu da simulação de eclipses criada pelo **Prof. João Guilherme** para suas aulas do 7º ano. O arquivo original segue preservado neste repositório.

<p align="center">
  <img src="./docs/demo.webp" width="960" alt="Demonstração do Prisma: na página inicial, a matéria Física é aberta e a prévia muda ao passar o mouse nas simulações; em seguida, Eclipses & Órbitas é aberta, a órbita é reproduzida, a inclinação da Lua passa para 15° e a cena 3D é girada com o mouse." />
</p>

<p align="center"><sub>Catálogo e simulação <i>Eclipses &amp; Órbitas</i> em ação · <a href="./docs/demo.mp4">Abrir vídeo em melhor qualidade (MP4)</a></sub></p>

---

## Como usar

### 1. Pelo navegador

A versão online fica disponível em breve. Quando estiver no ar, basta abrir o Prisma no navegador e clicar em **Instalar Prisma** para salvá-lo no computador, tablet ou celular e usar sem internet na sala de aula.

### 2. Aplicativo desktop (Windows, macOS e Linux)

Baixe o arquivo do seu sistema na página de **[Releases](https://github.com/gr1l00/Eclipse-did-tico/releases)**:

- **Windows (10 e 11):** o instalador (`*-setup.exe`) instala o Prisma apenas para o usuário atual, sem precisar de senha de administrador, e usa o WebView2 do próprio sistema (se faltar em um Windows 10 mais antigo, o instalador baixa automaticamente). A versão portátil (`*-portable.zip`) roda direto após extrair, inclusive a partir de um pendrive em computadores com Windows 10/11 que já tenham o WebView2. Para computadores com **Windows 8 ou anterior**, use a versão web (PWA) direto pelo navegador.
  > Na primeira abertura, o Windows pode mostrar *"O Windows protegeu o computador"*. O aviso aparece porque o Prisma ainda não tem um certificado pago de assinatura. Para continuar, clique em **Mais informações → Executar assim mesmo**.
- **macOS (12 ou mais novo):** baixe o `.dmg` (ou o `.zip`) do seu tipo de Mac: **chip Apple (M1 ou mais novo)**, arquivo `arm64`, ou **Intel**, arquivo `x64`. Para saber qual é o seu, abra o menu Apple → **Sobre Este Mac**. Em Macs mais antigos, use a versão web (PWA) pelo navegador.
  > Na primeira abertura, o macOS bloqueia o Prisma porque ele ainda não tem registro pago de desenvolvedor na Apple. Abra **Ajustes do Sistema → Privacidade e Segurança** e clique em **Abrir Mesmo Assim** (em versões anteriores ao macOS 15, clique com o botão direito no app → **Abrir**).
- **Linux:** `AppImage` (abre direto, sem instalar) ou pacote `.deb` (Ubuntu/Debian).
  > No `AppImage`, marque *Permitir executar como programa* nas propriedades do arquivo (ou rode `chmod +x Prisma-*.AppImage`).

**Atualizações:** o app procura novidades ao abrir e pelo botão de atualizar no cabeçalho (ou *Verificar atualizações…* no menu). No Windows (instalador), no macOS (quando instalado em `Aplicativos`) e no Linux (`AppImage` e `.deb`), quando a chave de assinatura do atualizador está configurada na release, o próprio app baixa e instala a atualização ao reiniciar. No `.zip` portátil do Windows (e no macOS se aberto direto do `.dmg`), o app avisa das novidades e abre a página de download.

---

## Recursos pensados para sala de aula

- **Roteiros prontos para aula**, com passos guiados e velocidade confortável para explicar ao vivo.
- **Modo Projetor (`Aa`)**: amplia textos, controles e rótulos para leitura do fundo da sala.
- **Tela cheia e tema claro/escuro** em todas as simulações.
- **Uso offline confiável**: no aplicativo desktop, tudo já vem empacotado. No navegador (PWA), o carregamento inicial instala um shell leve e baixa as demais simulações automaticamente em segundo plano quando a página está online e ociosa (respeitando o modo de economia de dados do navegador), avisando quando o dispositivo estiver pronto para uso offline.
- **Atalhos rápidos**: `Espaço` pausa/reproduz · `1` a `5` muda o passo do roteiro · `P` ativa o Modo Projetor · `F` alterna a tela cheia.

---

## Prévia visual

| Catálogo de simulações | Eclipses & Órbitas 3D |
| :---: | :---: |
| ![Catálogo Prisma](./docs/screenshots/01-catalogo.png) | ![Eclipses 3D](./docs/screenshots/02-eclipses-3d.png) |

| Prisma 3D — Dispersão da Luz | Lançamento Oblíquo, Vertical e Horizontal |
| :---: | :---: |
| ![Prisma 3D](./docs/screenshots/03-prisma-3d.png) | ![Lançamento Oblíquo](./docs/screenshots/07-lancamentos.png) |

| Modelos Atômicos 3D | Estados Físicos em Câmara 3D |
| :---: | :---: |
| ![Modelos Atômicos 3D](./docs/screenshots/05-atomos-3d.png) | ![Estados Físicos 3D](./docs/screenshots/06-estados-fisicos-3d.png) |

| Célula Animal e Vegetal 3D | Ecossistema e Cadeia Alimentar |
| :---: | :---: |
| ![Célula 3D](./docs/screenshots/04-celula-3d.png) | ![Ecossistema](./docs/screenshots/08-ecossistema.png) |

---

## Simulações disponíveis (20)

### Física (6)

| Simulação | Ano sugerido | O que trabalha em sala |
| :--- | :--- | :--- |
| **Eclipses & Órbitas 3D** | 7º e 8º ano | Inclinação de 5° da órbita lunar, Linha dos Nós (A e B), fases da Lua em tempo real, Eclipse Solar, Eclipse Lunar (sombra real e "Lua de Sangue") e ajuste direto de inclinação (0° a 25°) |
| **Solstícios & Equinócios 3D** | 6º e 8º ano | Inclinação axial de 23,5° (0° a 45°), Equador, Trópicos e Círculos Polares, raios solares paralelos, duração do dia/noite por latitude e cidades (Hemisfério Sul e Norte) e ângulo solar ao meio-dia |
| **Ondas, Luz, Cores e Espectro Eletromagnético (Prisma 3D)** | 9º ano | Dispersão da luz em prisma 3D (vidro comum, cristal flint e diamante), espectro eletromagnético e mistura aditiva RGB |
| **Lançamento Oblíquo, Vertical e Horizontal** | 9º ano | Trajetórias com vetores `vₓ`, `vᵧ` e `v`, velocidade ajustável (`0,25×` a `1×`), altura máxima, alcance e curvas fantasmas para comparação sob diferentes ângulos e gravidades |
| **Circuitos Elétricos e Consumo de Energia** | 8º ano | Circuitos em série e paralelo, interruptor animado, controle individual de lâmpadas (`L1/L2/L3`), corrente elétrica, potência e consumo em kWh |
| **Óptica e Lentes Corretivas** | 6º ano | Formação de imagem no olho emétrope, miopia e hipermetropia com lentes divergentes e convergentes |

### Química (4)

| Simulação | Ano sugerido | O que trabalha em sala |
| :--- | :--- | :--- |
| **Misturas e Separação de Materiais** | 6º ano | Trilha de etapas para escolha de técnicas de separação, dicas interativas e visualização das frações recolhidas |
| **Estados Físicos e Agitação das Partículas (3D e 2D)** | 6º e 9º ano | 7 substâncias escolares (água, etanol, acetona, oxigênio, mercúrio, sal de cozinha e ferro), modelo submicroscópico 3D/2D e curva de aquecimento sincronizada |
| **Modelos Atômicos e Estrutura da Matéria (3D e 2D)** | 9º ano | Construtor de átomos, íons e isótopos; modelos de Dalton, Thomson (raios catódicos), Rutherford (folha de ouro), Bohr (fótons) e Nuvem Eletrônica (Schrödinger) |
| **Reações Químicas e Conservação das Massas** | 9º ano | Balanceamento interativo de equações químicas, proporção de átomos e Lei de Lavoisier |

### Biologia (4)

| Simulação | Ano sugerido | O que trabalha em sala |
| :--- | :--- | :--- |
| **Célula Animal e Vegetal (3D e 2D)** | 6º ano | Modelo 3D com corte transversal e comparação lado a lado de organelas e estruturas exclusivas da célula vegetal |
| **Ecossistema e Cadeia Alimentar** | 7º ano | Agentes autônomos (produtores, herbívoros e predadores), clima (normal, seca e chuva abundante) e gráfico populacional dinâmico |
| **Sistema Circulatório e Trocas Gasosas** | 8º ano | Circulação dupla animada por frequência cardíaca e troca de `O₂` e `CO₂` do repouso ao exercício intenso |
| **Seleção Natural e Genética** | 9º ano | Simulação contínua de mariposas claras e escuras com camuflagem por habitat e frequência de alelos ao longo das gerações |

### Matemática (6)

| Simulação | Ano sugerido | O que trabalha em sala |
| :--- | :--- | :--- |
| **Frações Equivalentes** | 6º ano | Barras fracionadas, pizza, barra de chocolate e laranja clicáveis, reta numérica de 0 a 1, forma irredutível e produtos cruzados |
| **Área e Perímetro** | 6º e 7º ano | Retângulos desenhados na mesma escala mantendo área ou perímetro fixos |
| **Probabilidade com Dados** | 6º ao 9º ano | Dados equilibrados ou viciados comparando frequências observadas com a probabilidade teórica (Lei dos Grandes Números) |
| **Laboratório de Funções e Gráficos** | 8º e 9º ano | Coeficientes de funções afim e quadrática com atualização imediata no plano cartesiano |
| **Polinômios e Raízes no Plano Cartesiano** | 9º ano | Polinômios de grau 2 e 3 e efeito de raízes reais e repetidas no formato da curva |
| **Exponenciais e Logaritmos Visuais** | 9º ano | Comparação entre curvas exponenciais e logarítmicas e simetria entre funções inversas |

### Em breve (planejadas)

- **Máquinas Simples: Alavancas e Polias** (Física · 7º ano)
- **Propagação do Calor e Equilíbrio Térmico** (Física · 7º ano)
- **Leis de Newton, Forças e Atrito** (Física · 9º ano)
- **Experimentos exportáveis pelo professor** — veja o [ROADMAP.md](./ROADMAP.md)

---

## Como executar localmente

Requer [Node.js](https://nodejs.org/) 20 ou superior (recomendado Node 22).

```bash
# 1. Instalar dependências da versão web
npm install

# 2. Abrir o servidor de desenvolvimento (catálogo + simulações)
npm run dev

# 3. Gerar versão estática para publicação (GitHub Pages / PWA)
npm run build
```

A pasta `dist/` gerada por `npm run build` é estática, inclui Service Worker com precache leve do shell e manifesto gerado no build para cache em segundo plano das simulações, e é publicada automaticamente no GitHub Pages via `.github/workflows/deploy-pages.yml`.

### Executar ou empacotar o aplicativo desktop localmente

O aplicativo desktop usa [Tauri v2](https://v2.tauri.app/) (Rust + WebView nativa do sistema). Para compilar localmente, além do Node.js, instale o [Rust](https://rustup.rs/) e os pré-requisitos do seu sistema (no Ubuntu/Debian: `libwebkit2gtk-4.1-dev libappindicator3-dev librsvg2-dev patchelf libxdo-dev libssl-dev`).

```bash
# 1. Instalar dependências (inclui o CLI do Tauri)
npm install

# 2. Abrir o aplicativo desktop em modo de desenvolvimento
npm run desktop:dev

# 3. Gerar instaladores para o seu sistema operacional atual (saída em src-tauri/target/release/bundle/)
npm run desktop:build
```

Os pacotes desktop são gerados automaticamente pelo workflow [`.github/workflows/release-desktop.yml`](./.github/workflows/release-desktop.yml) a cada nova tag `v*` ou sob demanda pela aba **Actions**. O texto de cada release vem da seção da versão no [CHANGELOG.md](./CHANGELOG.md). Para habilitar atualizações assinadas no Windows, no macOS e no Linux (`AppImage` e `.deb`), gere um par de chaves com `npx tauri signer generate` e cadastre `TAURI_SIGNING_PRIVATE_KEY` e `TAURI_SIGNING_PUBLIC_KEY` (e `TAURI_SIGNING_PRIVATE_KEY_PASSWORD`, se houver senha) nos secrets do GitHub.

---

## Estrutura do repositório

```text
├── .github/workflows/
│   ├── deploy-pages.yml                       # Deploy automático Web + PWA no GitHub Pages
│   └── release-desktop.yml                    # Build & Release desktop Tauri (Windows, macOS e Linux)
├── src-tauri/                                 # Wrapper desktop Tauri v2 (Rust)
│   ├── src/main.rs                            # Ponto de entrada do binário nativo
│   ├── src/lib.rs                             # Janela principal, menu nativo, zoom e instância única
│   ├── src/updater.rs                         # Verificação e instalação de atualizações (GitHub Releases)
│   ├── capabilities/default.json              # Permissões mínimas da janela principal
│   ├── icons/                                 # Ícones nativos (.ico, .icns e PNGs)
│   ├── Cargo.toml                             # Dependências Rust do app desktop
│   └── tauri.conf.json                        # Configuração de empacotamento e atualizador
├── docs/                                      # Vídeo de demonstração e capturas de tela
├── eclipses_3d_prof_joao_guilherme_v2.html    # Versão original intacta (referência)
├── index.html                                 # Catálogo Prisma (Hub)
├── simulacoes/
│   ├── index.html                             # Grade filtrável de simulações
│   ├── eclipses/index.html                    # Simulação 3D de Eclipses
│   ├── solsticios/index.html                  # Simulação 3D de Solstícios & Equinócios
│   ├── matematica/index.html                  # Laboratórios de Matemática (Funções, Polinômios, Log)
│   └── praticas/index.html                    # Laboratórios de Física, Química, Biologia e Matemática
├── src/
│   ├── shared/                                # Tokens visuais, tema, catálogo e registro PWA
│   ├── hub/                                   # Interface e previews animados do catálogo Prisma
│   └── simulations/                           # Módulos 3D e 2D das simulações
├── CONTRIBUTING.md                            # Guia para criar novas simulações
├── ROADMAP.md                                 # Ideias futuras (ex.: experimentos exportáveis)
└── LICENSE                                    # Licença MIT
```

---

## Como contribuir

Professores, designers e desenvolvedores são muito bem-vindos! Veja [CONTRIBUTING.md](./CONTRIBUTING.md) para entender como propor ou criar a próxima simulação do Ensino Fundamental II.

---

## Licença

Distribuído sob a **Licença MIT** — veja o arquivo [LICENSE](./LICENSE).  
Você pode usar gratuitamente em escolas públicas e privadas, compartilhar com estudantes, adaptar para seu plano de aula e redistribuir mantendo os créditos.
