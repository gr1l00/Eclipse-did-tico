import {
  DAY_DEC_SOLSTICE,
  DAY_JUNE_SOLSTICE,
  DAY_MARCH_EQUINOX,
  DAY_SEPT_EQUINOX,
} from '../physics/seasonsMath.js';

/**
 * Cidades e latitudes de referência (incluindo os exemplos da aula do 6º ano).
 */
export const LATITUDE_PRESETS = [
  { id: 'equador', label: 'Equador', lat: 0, note: '0° · 12h o ano todo' },
  { id: 'fortaleza', label: 'Fortaleza', lat: -4, note: '4° S · CE' },
  { id: 'campo-grande', label: 'Campo Grande', lat: -20, note: '20° S · MS' },
  { id: 'curitiba', label: 'Curitiba', lat: -25.4, note: '25° S · PR' },
  { id: 'patagonia', label: 'Patagônia', lat: -50, note: '50° S · Argentina' },
  { id: 'polar-sul', label: 'C. Antártico', lat: -66.5, note: '66,5° S' },
];

/**
 * Roteiro didático em 5 passos (alinhado ao currículo do 6º e 8º ano).
 * A inclinação axial escolhida pelo usuário (padrão 23,5°) é preservada entre os passos.
 */
export const LESSON_STEPS = [
  {
    id: 'linhas',
    number: 1,
    shortTitle: 'Linhas da Terra',
    title: 'Linhas imaginárias e eixo inclinado',
    accent: 'earth',
    summary:
      'A Terra gira inclinada a 23,5° em relação à sua órbita. O Equador (0°) divide o planeta em Hemisfério Norte e Sul; os Trópicos (23,5°) e os Círculos Polares (66,5°) marcam até onde a luz solar chega de forma direta ou contínua.',
    tip: 'Gire o globo ou teste colocar a inclinação em 0° no controle ao lado para comparar o que aconteceria se a Terra não fosse inclinada.',
    config: {
      isPlaying: false,
      dayOfYear: DAY_DEC_SOLSTICE,
      speed: 0.5,
      cameraMode: 'globe',
    },
  },
  {
    id: 'equinocio-mar',
    number: 2,
    shortTitle: 'Equinócio de Março',
    title: 'Equinócio de Março (20 de março)',
    accent: 'node-a',
    summary:
      'No equinócio de março, os raios solares atingem a Linha do Equador perpendicularmente (90°). Os dois hemisférios recebem a mesma quantidade de luz: começa o Outono no Hemisfério Sul e a Primavera no Norte.',
    tip: 'Mude a latitude entre Fortaleza, Curitiba e Patagônia: em qualquer lugar do planeta, dia e noite duram exatamente 12 horas!',
    config: {
      isPlaying: false,
      dayOfYear: DAY_MARCH_EQUINOX,
      speed: 0.5,
      cameraMode: 'globe',
    },
  },
  {
    id: 'solsticio-jun',
    number: 3,
    shortTitle: 'Solstício de Junho',
    title: 'Solstício de Junho (21 de junho)',
    accent: 'earth',
    summary:
      'O Hemisfério Norte está inclinado na direção do Sol, que incide a 90° sobre o Trópico de Câncer. Começa o Inverno no Hemisfério Sul (noite mais longa do ano) e o Verão no Hemisfério Norte.',
    tip: 'Compare Fortaleza (4° S) com Curitiba (25° S) e Patagônia (50° S): quanto mais ao sul, mais curto fica o dia e mais longa é a noite de junho.',
    config: {
      isPlaying: false,
      dayOfYear: DAY_JUNE_SOLSTICE,
      speed: 0.5,
      cameraMode: 'globe',
    },
  },
  {
    id: 'equinocio-set',
    number: 4,
    shortTitle: 'Equinócio de Setembro',
    title: 'Equinócio de Setembro (22 de setembro)',
    accent: 'lunar',
    summary:
      'Seis meses depois de março, a Terra volta a receber luz igual nos dois polos e o Sol incide novamente a 90° sobre o Equador. Inicia-se a Primavera no Hemisfério Sul e o Outono no Norte.',
    tip: 'Aperte Play na barra inferior ou mude a câmera para "Órbita" para ver a Terra percorrendo os quatro marcos ao redor do Sol.',
    config: {
      isPlaying: false,
      dayOfYear: DAY_SEPT_EQUINOX,
      speed: 0.5,
      cameraMode: 'globe',
    },
  },
  {
    id: 'solsticio-dez',
    number: 5,
    shortTitle: 'Solstício de Dezembro',
    title: 'Solstício de Dezembro (21 de dezembro)',
    accent: 'sun',
    summary:
      'Agora é o Hemisfério Sul que está voltado para o Sol, com raios incidindo a 90° no Trópico de Capricórnio. Começa o Verão no Brasil (dia mais longo do ano) e o Inverno no Hemisfério Norte.',
    tip: 'Repare no Círculo Polar Antártico totalmente iluminado (Sol da meia-noite) enquanto o Círculo Polar Ártico permanece na sombra.',
    config: {
      isPlaying: false,
      dayOfYear: DAY_DEC_SOLSTICE,
      speed: 0.5,
      cameraMode: 'globe',
    },
  },
];
