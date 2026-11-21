import { DEFAULT_NODE_LINE_ANGLE } from '../physics/orbitalMath.js';

/**
 * Roteiro didático em 4 passos para aulas de Ciências (Ensino Fundamental).
 * - A inclinação inicial padrão é 5° (real), e qualquer alteração feita pelo usuário
 *   é preservada ao trocar entre os passos.
 * - Eclipse Solar posiciona a Terra na 1ª temporada de eclipses (Março) e
 *   Eclipse Lunar na 2ª temporada de eclipses (Setembro).
 */

export const LESSON_STEPS = [
  {
    id: 'slide1',
    number: 1,
    shortTitle: 'Órbita Inclinada',
    title: 'A órbita da Lua é inclinada',
    accent: 'earth',
    summary:
      'A Lua não gira no mesmo "andar" que a Terra. O caminho da Lua (plano dourado) tem inclinação real de cerca de 5° em relação ao caminho da Terra ao redor do Sol (plano azul, chamado Eclíptica).',
    tip: 'Os dois planos se cruzam na Linha dos Nós (pontos A e B). Você pode testar 0° ou ampliar para 15° no controle ao lado — a inclinação escolhida será mantida nos próximos passos.',
    config: {
      isPlaying: false,
      earthOrbitAngle: 0, // 1 Jan
      moonOrbitAngle: Math.PI / 4,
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
      'Enquanto a Terra dá uma volta no Sol de janeiro a dezembro, a Linha dos Nós continua apontando quase sempre para o mesmo lado do espaço.',
    tip: 'Observe as duas faixas verdes na linha do tempo (nesta simulação, em março e setembro): os eclipses só podem acontecer nas duas épocas do ano em que a Linha dos Nós aponta para o Sol. Na vida real, essas épocas mudam um pouco a cada ano.',
    config: {
      isPlaying: true,
      earthOrbitAngle: null,
      moonOrbitAngle: null,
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
      'Para acontecer um Eclipse Solar, a Lua precisa estar na fase Nova (entre o Sol e a Terra) e alinhada a um dos Nós — como nesta época de março destacada em verde na linha do tempo.',
    tip: 'Repare na mancha escura projetada sobre a Terra: quem está dentro dessa sombra vê o dia virar noite por alguns minutos.',
    config: {
      isPlaying: false,
      earthOrbitAngle: DEFAULT_NODE_LINE_ANGLE, // Temporada de Março (1ª faixa verde)
      moonOrbitAngle: Math.PI, // Lua Nova exatamente sobre o Nó B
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
      'No Eclipse Lunar, a Terra fica entre o Sol e a Lua. A Lua precisa estar na fase Cheia e alinhada a um dos Nós — como nesta época de setembro destacada em verde na linha do tempo.',
    tip: 'Quando a Lua entra totalmente na umbra terrestre, a luz filtrada pela atmosfera deixa a Lua avermelhada ("Lua de Sangue").',
    config: {
      isPlaying: false,
      earthOrbitAngle: DEFAULT_NODE_LINE_ANGLE + Math.PI, // Temporada de Setembro (2ª faixa verde)
      moonOrbitAngle: Math.PI, // Lua Cheia exatamente sobre o Nó B (oposto ao Sol em Setembro)
      speed: 0.5,
      cameraMode: 'lunar-closeup',
      showAlignmentLine: true,
    },
  },
];
