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
  { id: 'equador', label: 'Equador', lat: 0, note: '0° · cerca de 12h o ano todo' },
  { id: 'fortaleza', label: 'Fortaleza', lat: -4, note: '4° S · CE (Brasil)' },
  { id: 'campo-grande', label: 'Campo Grande', lat: -20, note: '20° S · MS (Sol a pino ~20 nov e ~20 jan)' },
  { id: 'curitiba', label: 'Curitiba', lat: -25.4, note: '25° S · PR (Brasil)' },
  { id: 'patagonia', label: 'Patagônia', lat: -50, note: '50° S · Argentina' },
  { id: 'polar-sul', label: 'C. Antártico', lat: -66.5, note: '66,5° S · limite do Sol da meia-noite no Sul' },
  { id: 'mexico', label: 'Cid. do México', lat: 20, note: '20° N · espelho de Campo Grande no Hemisfério Norte' },
  { id: 'polar-norte', label: 'C. Ártico', lat: 66.5, note: '66,5° N · limite do Sol da meia-noite no Norte' },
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
      'A Terra gira inclinada a 23,5° em relação à perpendicular ao plano de sua órbita (abrimos em 21 de dezembro para destacar essa inclinação). O Equador (0°) divide os hemisférios Norte e Sul; os Trópicos (23,5°) e os Círculos Polares (66,5°) marcam os limites da luz direta e contínua.',
    tip: 'Gire o globo ou teste colocar o eixo em 0° no controle ao lado para comparar o que aconteceria se a Terra não fosse inclinada.',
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
    tip: 'Mude a latitude entre Fortaleza, Curitiba, Patagônia e Cid. do México: em todo o planeta, dia e noite duram cerca de 12 horas (12h exatas no modelo geométrico).',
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
    tip: 'Compare Campo Grande (20° S) com Cid. do México (20° N), depois teste Fortaleza e Patagônia: quanto mais ao sul, mais curto fica o dia de junho.',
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
      'Seis meses depois de março, a Terra volta a receber luz igual nos dois hemisférios e o Sol incide novamente a 90° sobre o Equador. Inicia-se a Primavera no Hemisfério Sul e o Outono no Norte.',
    tip: 'Aperte Play na barra inferior ou mude a câmera para "Órbita" para ver que o eixo aponta sempre para a mesma direção no espaço durante o ano inteiro.',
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
      'Agora é o Hemisfério Sul que está voltado para o Sol, com raios incidindo a 90° no Trópico de Capricórnio. Começa o Verão no Hemisfério Sul (e na maior parte do Brasil) e o Inverno no Hemisfério Norte.',
    tip: 'Repare no Círculo Polar Antártico totalmente iluminado (Sol da meia-noite) enquanto o Círculo Polar Ártico permanece na sombra. Em Campo Grande, o Sol chega a pino por volta de 20 nov e 20 jan.',
    config: {
      isPlaying: false,
      dayOfYear: DAY_DEC_SOLSTICE,
      speed: 0.5,
      cameraMode: 'globe',
    },
  },
];
