/**
 * Catálogo central de simulações do Ensino Fundamental II.
 * Para adicionar uma nova simulação no futuro, basta criar a pasta em
 * `simulacoes/<slug>/`, registrar a entrada em `vite.config.js` e adicionar
 * os metadados abaixo.
 */

export const SIMULATIONS = [
  {
    id: 'eclipses',
    title: 'Eclipses & Planos Orbitais 3D',
    subtitle: 'Por que não temos eclipses todo mês?',
    description:
      'Explore em 3D a inclinação da órbita da Lua, a Linha dos Nós, as fases lunares e as sombras da Terra e da Lua ao longo de um ano inteiro.',
    grade: '7º ano',
    grades: ['7º ano', '8º ano'],
    area: 'Astronomia',
    status: 'available',
    href: './simulacoes/eclipses/index.html',
    duration: '15–30 min em sala',
    highlights: [
      'Roteiro em 4 passos pronto para projetor',
      'Fases da Lua e zonas de eclipse em tempo real',
      'Controle direto de inclinação (0°, 5,1° real e 15°)',
    ],
    credit: 'Baseada na proposta original do Prof. João Guilherme',
  },
  {
    id: 'estacoes-do-ano',
    title: 'Estações do Ano & Eixo da Terra',
    subtitle: 'Por que existe verão no Brasil e inverno na Europa?',
    description:
      'Visualize como a inclinação de 23,5° do eixo terrestre muda a incidência da luz solar nos hemisférios Sul e Norte durante a translação.',
    grade: '8º ano',
    grades: ['7º ano', '8º ano'],
    area: 'Astronomia',
    status: 'planned',
    href: null,
    duration: 'Em planejamento',
    highlights: [
      'Solstícios e equinócios',
      'Duração do dia e da noite',
    ],
  },
  {
    id: 'fases-da-lua',
    title: 'Fases da Lua — Olhando da Terra',
    subtitle: 'O que vemos no céu vs. o que acontece no espaço',
    description:
      'Compare ao mesmo tempo a visão espacial do sistema Terra-Lua-Sol e o céu noturno visto por uma pessoa no Brasil.',
    grade: '7º ano',
    grades: ['6º ano', '7º ano', '8º ano'],
    area: 'Astronomia',
    status: 'planned',
    href: null,
    duration: 'Em planejamento',
    highlights: [
      'Dupla câmera sincronizada',
      'Rotação sincronizada da Lua',
    ],
  },
  {
    id: 'placas-tectonicas',
    title: 'Deriva Continental & Placas Tectônicas',
    subtitle: 'Como os continentes se movem ao longo de milhões de anos',
    description:
      'Acompanhe limites convergentes, divergentes e transformantes para entender terremotos, vulcões e a formação de cordilheiras.',
    grade: '7º ano',
    grades: ['7º ano'],
    area: 'Terra e Universo',
    status: 'planned',
    href: null,
    duration: 'Em planejamento',
    highlights: [
      'Foco no encontro da Placa Sul-Americana',
      'Linha do tempo geológica simplificada',
    ],
  },
];
