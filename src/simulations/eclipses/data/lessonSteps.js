/**
 * Roteiro didático em 4 passos para aulas de Ciências (7º ano / Fundamental II).
 * A inclinação (0°, 5,1°, 15° ou livre) pode ser ajustada a qualquer momento
 * diretamente no controle abaixo do roteiro.
 */

export const LESSON_STEPS = [
  {
    id: 'slide1',
    number: 1,
    shortTitle: 'Órbita Inclinada',
    title: 'A órbita da Lua é inclinada',
    accent: 'earth',
    summary:
      'A Lua não gira no mesmo "andar" que a Terra. O caminho da Lua (plano dourado) é inclinado cerca de 5° em relação ao caminho da Terra ao redor do Sol (plano azul, chamado Eclíptica).',
    tip: 'Os dois planos se cruzam em uma linha imaginária: a Linha dos Nós, marcada pelos pontos A (subindo) e B (descendo). Experimente mudar a inclinação para 0° no controle ao lado para ver o que acontece.',
    config: {
      isPlaying: false,
      earthOrbitAngle: 0,
      moonOrbitAngle: Math.PI / 4,
      tiltDegrees: 15.0,
      speed: 0.5,
      cameraMode: 'focus-earth',
      showAlignmentLine: false,
    },
  },
  {
    id: 'slide2',
    number: 2,
    shortTitle: 'Linha dos Nós',
    title: 'Quando podem acontecer eclipses?',
    accent: 'sun',
    summary:
      'Enquanto a Terra dá uma volta no Sol (1 ano), a Linha dos Nós continua apontando quase sempre para o mesmo lado do espaço.',
    tip: 'Observe as faixas verdes na linha do tempo abaixo: os eclipses só podem acontecer nas duas épocas do ano em que a Linha dos Nós aponta para o Sol.',
    config: {
      isPlaying: true,
      earthOrbitAngle: null,
      moonOrbitAngle: null,
      tiltDegrees: 15.0,
      speed: 0.5,
      cameraMode: 'overview',
      showAlignmentLine: true,
    },
  },
  {
    id: 'solar',
    number: 3,
    shortTitle: 'Eclipse Solar',
    title: 'Eclipse Solar: a sombra da Lua na Terra',
    accent: 'node-a',
    summary:
      'Para acontecer um Eclipse Solar, duas coisas precisam ocorrer juntas: a Lua precisa estar na fase Nova (entre o Sol e a Terra) e bem perto de um dos Nós.',
    tip: 'Repare na mancha escura projetada sobre a Terra — quem está dentro dessa sombra vê o dia virar noite por alguns minutos.',
    config: {
      isPlaying: false,
      earthOrbitAngle: 0,
      moonOrbitAngle: Math.PI, // Lua Nova
      tiltDegrees: 15.0,
      speed: 0.5,
      cameraMode: 'solar-closeup',
      showAlignmentLine: true,
    },
  },
  {
    id: 'lunar',
    number: 4,
    shortTitle: 'Eclipse Lunar',
    title: 'Eclipse Lunar: a Lua entra na sombra da Terra',
    accent: 'lunar',
    summary:
      'No Eclipse Lunar, a Terra fica entre o Sol e a Lua. A Lua precisa estar na fase Cheia e alinhada a um dos Nós para mergulhar no cone de sombra terrestre (Umbra).',
    tip: 'Quando a Lua entra totalmente na umbra, a luz filtrada pela atmosfera da Terra deixa a Lua avermelhada ("Lua de Sangue").',
    config: {
      isPlaying: false,
      earthOrbitAngle: 0,
      moonOrbitAngle: 0, // Lua Cheia
      tiltDegrees: 15.0,
      speed: 0.5,
      cameraMode: 'lunar-closeup',
      showAlignmentLine: true,
    },
  },
];
