# Changelog

Todas as mudanças relevantes do Prisma são registradas neste arquivo.

O formato segue o [Keep a Changelog](https://keepachangelog.com/pt-BR/1.1.0/)
e o projeto adota o [Versionamento Semântico](https://semver.org/lang/pt-BR/).

## [Unreleased]

## [0.4.0] - 2026-12-24

### Added

- Em Solstícios & Equinócios, indicação da direção do Sol ao meio-dia (norte, sul ou a pino, com estado neutro na noite polar) no diagrama solar e em seu `aria-label`, datas aproximadas de Sol a pino para latitudes entre os trópicos e rótulos maiores no Modo Projetor.
- Testes unitários em `node --test` (`npm test`) para cálculos orbitais, estações do ano e modelos de matemática, além de workflow de CI para PRs e pushes na `main` (testes/build web e `cargo fmt`/`cargo test` do app desktop).

### Changed

- Modo offline do PWA agora baixa em segundo plano, fora do caminho crítico e respeitando a economia de dados do navegador, os chunks e texturas restantes gerados no build, mostrando o aviso de pronto apenas quando todos os arquivos estão em cache e limpando entradas obsoletas em novas versões.

### Fixed

- Corrigida a retomada das simulações ao voltar pelo histórico do navegador (bfcache) nas práticas, em Eclipses, em Solstícios e nos avisos de atualização do app desktop, sem perder o descarte na saída real nem duplicar ouvintes.
- Corrigido o layout móvel de 320 a 430 px: barra de navegação sem rolagem horizontal, controles de Eclipses sem sobreposição pela barra superior, linha do tempo de Solstícios e Eclipses sem colisão de textos e quebra de linha nos avisos de gráficos vazios em Probabilidade e Seleção Natural.
- Corrigida a navegação por teclado e leitores de tela em Frações Equivalentes (Enter e Espaço nas fatias, preservação de foco ao atualizar e nomes/estados acessíveis em fatias e barras).
- Corrigidos problemas de acessibilidade e contraste no tema claro e escuro, ordem de títulos no catálogo, landmarks e rótulos das simulações 3D, meta tag `mobile-web-app-capable` e o botão Retomar em Lançamentos com `prefers-reduced-motion` ativo.
- Corrigidos no celular a barra de status do iOS no tema escuro, os filtros de disciplina do catálogo em linha única e, em Lançamentos, a legenda, os subscritos e o enquadramento dos vetores.
- Alinhada a documentação do requisito mínimo do macOS (12 Monterey), do modo offline e do registro de práticas em `CONTRIBUTING.md`.
- Corrigidos ajustes nas práticas e textos: nível compacto extra em Probabilidade com Dados para telas baixas (como `1366×657`), cache offscreen do gráfico de convergência para evitar redesenho completo a cada quadro do pulso, recorte das barras de frequência sem achatar o raio de borda, manutenção do modo automático ao trocar o tipo de dado, rótulos de altura no eixo Y e resposta à mudança de `prefers-reduced-motion` em Lançamentos, nota sobre gelo restrita à água em Estados Físicos, remoção de estilos/funções sem uso e padronização de rótulos e expoentes tipográficos.

### Security

- Atualizados `glob` e `minimatch` nas ferramentas de build para eliminar 4 alertas moderados do `npm audit`.

## [0.3.1] - 2026-12-19

### Added

- Atualização automática pelo próprio app (download com progresso e instalação ao reiniciar) habilitada também no macOS (`.app` em `Aplicativos`) e no pacote `.deb` do Linux, além do instalador do Windows e do `AppImage`.

### Changed

- Aviso de atualização exibe o estado "Instalando atualização…" enquanto o instalador aplica a nova versão, evitando cliques duplicados.
- Removidos resquícios da antiga versão em Electron (`window.prismaDesktop` e protocolo `app:`).

## [0.3.0] - 2026-12-19

### Added

- Novo botão "Modo leve" em todas as páginas (e no menu Visualização do app desktop), com detecção automática para computadores com menos memória, poucos núcleos ou vídeo por software.
- Fallback automático para 2D nas simulações híbridas (Átomos, Célula e Estados Físicos) e nova visualização 2D do prisma de dispersão da luz para computadores sem WebGL 2 ou em Modo leve.
- Botão de Tela Cheia (atalho `F`) nas simulações de Eclipses e Solstícios.
- Suporte às flags `--safe-mode` e `--software` (e `PRISMA_OFFLINE=1`) no app desktop para compatibilidade com drivers Linux/WebKitGTK antigos, máquinas virtuais e laboratórios sem internet.

### Changed

- Carregamento inicial muito mais leve: pacote web reduzido em 43%, precache inicial do PWA reduzido de 4,1 MiB para 188 KiB, carregamento sob demanda das práticas e da biblioteca 3D, fonte Inter apenas no subconjunto latino e texturas planetárias convertidas para WebP.
- Catálogo de simulações (`/simulacoes/`) renderiza quadros estáticos e anima apenas o cartão em foco ou sob o cursor, reduzindo drasticamente o uso de CPU e memória.
- Cenas 3D de Astronomia e Práticas passam a pausar automaticamente quando paradas ou em aba oculta, sem desfoque pesado (`backdrop-filter`) sobre o canvas em Modo leve e com sombras e shaders otimizados.
- App desktop agora suporta macOS 12 Monterey (antes exigia macOS 13), ajusta a janela inicial à área útil de telas `1366×768` com tamanho mínimo de `640×480` e grava downloads de atualização em arquivo temporário sem reter o instalador na memória RAM.

### Fixed

- Corrigida compatibilidade com navegadores mais antigos de laboratórios escolares (remoção de `Object.hasOwn` e fallback para `ResizeObserver` e tela cheia no Safari).
- Eliminados vazamentos de memória de vídeo (GPU) ao alternar simulações 3D/2D e pausados loops 3D que seguiam rodando ocultos atrás do modo 2D.
- Corrigido o atalho `Cmd+H` no macOS (agora `Cmd+Shift+H` volta ao início e `Cmd+[`/`]` navegam no histórico), o estouro da barra superior de Eclipses em projetores `1024×768` e o modo automático da Seleção Natural quando a redução de movimento do sistema está ativa.

## [0.2.2] - 2026-12-09

### Fixed

- Corrigido o fechamento inesperado do app desktop ao verificar atualizações no macOS, no `.deb` do Linux e no `.zip` portátil do Windows.

## [0.2.1] - 2026-12-09

### Changed

- Pipeline de publicação do app desktop atualizado para enviar os instaladores direto para a release em rascunho no GitHub, sem depender de Actions Artifacts.

## [0.2.0] - 2026-11-27

### Added

- Em Probabilidade com Dados, novo botão "Lançar automático" com velocidades ajustáveis (4, 20, 60 e 240 lançamentos por segundo), animação do dado em 60 fps e gráfico de convergência que preserva o histórico inicial mesmo após milhares de lançamentos.
- Em Lançamento Oblíquo, Vertical e Horizontal, nova velocidade 2× (rápido) para acompanhar voos mais longos em gravidades baixas, como a da Lua.

### Changed

- Aplicativo desktop migrado de Electron para Tauri v2 (Rust + WebView nativa do sistema), reduzindo o consumo de memória RAM e o tamanho dos pacotes no macOS, no Windows e no `.deb` do Linux (o `AppImage` segue maior por embutir bibliotecas de compatibilidade).
- No Windows 10 e 11, o instalador NSIS passa a instalar para o usuário atual sem exigir senha de administrador, acompanhado de uma versão portátil em `.zip` para pendrive. Computadores com Windows 8 ou anterior devem usar a versão web instalável (PWA) pelo navegador.
- Quem já tinha instalado a v0.1.3 (baseada em Electron) precisa baixar e instalar esta nova versão manualmente uma vez; depois disso, as atualizações continuam pelo próprio app.
- Em Lançamentos, os valores de tempo de voo, altura máxima e alcance atualizam ao vivo durante o primeiro voo sem antecipar o resultado, e os 4 laboratórios de Física ganharam mais contraste em grades, eixos e rótulos para uso em projetor.

### Fixed

- Gráficos e prévias 2D mais nítidos, sem serrilhado em telas comuns (`1366×768`) e projetores escolares.

## [0.1.3] - 2026-11-21

### Added

- Ao passar o mouse no botão de atualizar do app, aparecem as novidades da versão nova, com um link para ver todas as mudanças no GitHub.
- Vídeo de demonstração de 11 segundos no README.

### Changed

- Na função afim, os coeficientes seguem f(x) = ax + b, como na escola. Na quadrática continuam a, b e c.
- Textos mais claros para os alunos: termos da célula explicados, siglas do coração por extenso, "pontos percentuais" e "role para aproximar".
- Avisos de atualização mais tranquilos: o app baixa a versão nova em segundo plano, e você escolhe quando reiniciar.
- O texto de cada release no GitHub passa a vir deste CHANGELOG.

### Fixed

- Correções científicas: número de massa, fóton no modelo de Bohr, épocas de eclipse, Wi-Fi como micro-ondas, ebulição da água salgada, oxigênio líquido, brilho no circuito em paralelo e unidades (resp./min e °C).
- Em Frações Equivalentes aparecia "partes igualis"; agora aparece "partes iguais". Também foram corrigidos "emétrope", "1 elétron" e "0,5×".
- Rótulos de Eclipses e Solstícios: "Inclinação da órbita lunar" e "Círculos Polares".

## [0.1.2] - 2026-11-21

### Added

- Botão "Verificar atualizações" no app desktop (cabeçalho da página inicial e menu do app). No instalador do Windows e no AppImage do Linux, a nova versão é baixada e instalada ao reiniciar. No macOS, no .deb e no .exe portátil, o app avisa e abre a página de download.
- O app desktop procura atualizações sozinho ao abrir e a cada 6 horas.
- A release passa a publicar os arquivos `latest*.yml` e `.blockmap` usados pelo atualizador.

## [0.1.1] - 2026-11-21

### Added

- Instruções no README para a primeira execução do app desktop no macOS, no Windows (SmartScreen) e no Linux (permissão de execução do AppImage).
- Verificação no CI de que os apps macOS para Intel e Apple Silicon saem com assinatura ad-hoc válida.

### Changed

- Os laboratórios ficam mais compactos em janelas baixas. Probabilidade com Dados cabe inteira, sem rolar, numa janela de notebook.
- O gráfico de convergência da Probabilidade com Dados é redesenhado quando a janela muda de tamanho.

### Fixed

- O app macOS não abria ("Prisma.app está danificado") porque saía sem assinatura. Agora é assinado ad-hoc, e o macOS mostra o aviso comum de desenvolvedor não identificado, que pode ser liberado em Ajustes do Sistema.
- O botão Voltar das simulações reabre a página inicial com a matéria e a simulação de origem abertas, inclusive quando a simulação foi aberta direto ou pelo catálogo.

## [0.1.0] - 2026-11-20

### Added

- Plataforma Prisma com 20 simulações interativas 3D e 2D de Física, Química, Biologia e Matemática para o Ensino Fundamental II.
- Página inicial com matérias, prévias animadas e catálogo de simulações.
- Modo projetor, tela cheia e tema claro/escuro em todas as simulações.
- Versão web instalável (PWA) com funcionamento offline e publicação no GitHub Pages.
- App desktop para Windows, macOS e Linux, gerado automaticamente a cada tag `v*`.

[Unreleased]: https://github.com/gr1l00/Eclipse-did-tico/compare/v0.4.0...HEAD
[0.4.0]: https://github.com/gr1l00/Eclipse-did-tico/compare/v0.3.1...v0.4.0
[0.3.1]: https://github.com/gr1l00/Eclipse-did-tico/compare/v0.3.0...v0.3.1
[0.3.0]: https://github.com/gr1l00/Eclipse-did-tico/compare/v0.2.2...v0.3.0
[0.2.2]: https://github.com/gr1l00/Eclipse-did-tico/compare/v0.2.1...v0.2.2
[0.2.1]: https://github.com/gr1l00/Eclipse-did-tico/compare/v0.2.0...v0.2.1
[0.2.0]: https://github.com/gr1l00/Eclipse-did-tico/compare/v0.1.3...v0.2.0
[0.1.3]: https://github.com/gr1l00/Eclipse-did-tico/compare/v0.1.2...v0.1.3
[0.1.2]: https://github.com/gr1l00/Eclipse-did-tico/compare/v0.1.1...v0.1.2
[0.1.1]: https://github.com/gr1l00/Eclipse-did-tico/compare/v0.1.0...v0.1.1
[0.1.0]: https://github.com/gr1l00/Eclipse-did-tico/releases/tag/v0.1.0
