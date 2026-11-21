import {
  DAY_DEC_SOLSTICE,
  DAY_JUNE_SOLSTICE,
  DAY_MARCH_EQUINOX,
  DAY_SEPT_EQUINOX,
} from '../physics/seasonsMath.js';

/**
 * 4 cidades nos pontos médios entre as linhas imaginárias (espelhadas Sul × Norte):
 * - Intertropical (~13°): entre o Equador (0°) e os Trópicos (23,5°)
 * - Temperada (~41°): entre os Trópicos (23,5°) e os Círculos Polares (66,5°)
 */
export const LATITUDE_PRESETS = [
  { id: 'salvador', label: 'Salvador', lat: -13, note: '13° S · entre Equador e Trópico de Capricórnio' },
  { id: 'bangkok', label: 'Bangkok', lat: 13.5, note: '13,5° N · entre Equador e Trópico de Câncer' },
  { id: 'bariloche', label: 'Bariloche', lat: -41, note: '41° S · entre Trópico de Capricórnio e Círculo Antártico' },
  { id: 'nova-york', label: 'Nova York', lat: 41, note: '41° N · espelho de Bariloche no Hemisfério Norte' },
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
      'A Terra gira inclinada a 23,5° em relação à perpendicular ao plano de sua órbita (abrimos em 21 de dezembro para destacar essa inclinação). O Equador (0°) divide os hemisférios Norte e Sul; os Trópicos (23,5°) marcam até onde o Sol pode ficar a pino (90°), e os Círculos Polares (66,5°), a partir de onde há dias ou noites de 24 horas.',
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
      'No equinócio de março, os raios solares atingem a Linha do Equador perpendicularmente (90°). Os dois hemisférios recebem a mesma quantidade de luz: começa o outono no Hemisfério Sul e a primavera no Norte.',
    tip: 'Alterne entre Salvador, Bangkok, Bariloche e Nova York: em todo o planeta, dia e noite duram cerca de 12 horas (12h exatas no modelo geométrico).',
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
      'O Hemisfério Norte está inclinado na direção do Sol, que incide a 90° sobre o Trópico de Câncer. Começa o inverno no Hemisfério Sul (noite mais longa do ano) e o verão no Hemisfério Norte.',
    tip: 'Compare Bariloche (41° S) com Nova York (41° N), e depois Salvador (13° S) com Bangkok (13,5° N): quanto mais distante do Equador, maior a diferença entre verão e inverno.',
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
      'Seis meses depois de março, a Terra volta a receber luz igual nos dois hemisférios e o Sol incide novamente a 90° sobre o Equador. Inicia-se a primavera no Hemisfério Sul e o outono no Norte.',
    tip: 'Clique em Reproduzir (▶) na barra inferior ou mude a câmera para "Órbita" para ver que o eixo aponta sempre para a mesma direção no espaço durante o ano inteiro.',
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
      'Agora é o Hemisfério Sul que está voltado para o Sol, com raios incidindo a 90° no Trópico de Capricórnio. Começa o verão no Hemisfério Sul (e na maior parte do Brasil) e o inverno no Hemisfério Norte.',
    tip: 'Arraste a latitude para além de 66,5° S para observar o Sol da meia-noite no Círculo Polar Antártico enquanto o Ártico permanece na sombra.',
    config: {
      isPlaying: false,
      dayOfYear: DAY_DEC_SOLSTICE,
      speed: 0.5,
      cameraMode: 'globe',
    },
  },
];
