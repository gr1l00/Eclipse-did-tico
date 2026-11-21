# Changelog

Todas as mudanças relevantes do Prisma são registradas neste arquivo.

O formato segue o [Keep a Changelog](https://keepachangelog.com/pt-BR/1.1.0/)
e o projeto adota o [Versionamento Semântico](https://semver.org/lang/pt-BR/).

## [Unreleased]

### Added

- Ao passar o mouse (ou focar com o teclado) no botão de atualizar, o app desktop mostra as novidades da versão nova, com um link para ver todas as mudanças.
- O texto de cada release no GitHub passa a vir da seção da versão neste CHANGELOG.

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

[Unreleased]: https://github.com/gr1l00/Eclipse-did-tico/compare/v0.1.2...HEAD
[0.1.2]: https://github.com/gr1l00/Eclipse-did-tico/compare/v0.1.1...v0.1.2
[0.1.1]: https://github.com/gr1l00/Eclipse-did-tico/compare/v0.1.0...v0.1.1
[0.1.0]: https://github.com/gr1l00/Eclipse-did-tico/releases/tag/v0.1.0
