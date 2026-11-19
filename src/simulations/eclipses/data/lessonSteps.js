/**
 * Roteiro didático em 5 passos para aulas de Ciências (7º ano / Fundamental II).
 * Preserva integralmente a sequência pedagógica do Prof. João Guilherme,
 * com linguagem acessível para estudantes de 11 a 13 anos.
 */

export const LESSON_STEPS = [
  {
    id: 'slide1',
    number: 1,
    shortTitle: 'Órbita Inclinada',
    subtitle: 'Por que os planos não coincidem?',
    title: 'A órbita da Lua é inclinada',
    accent: 'earth',
    summary:
      'A Lua não gira no mesmo "andar" que a Terra. O caminho da Lua (plano dourado) é inclinado cerca de 5° em relação ao caminho da Terra ao redor do Sol (plano azul, chamado Eclíptica).',
    tip: 'Os dois planos se cruzam em uma linha imaginária: a Linha dos Nós, marcada pelos pontos A (subindo) e B (descendo).',
    config: {
      isPlaying: false,
      earthOrbitAngle: 0,
      moonOrbitAngle: Math.PI / 4,
      tiltDegrees: 15.0,
      speed: 1.0,
      cameraMode: 'focus-earth',
      showAlignmentLine: false,
    },
  },
  {
    id: 'slide2',
    number: 2,
    shortTitle: 'Linha dos Nós',
    subtitle: 'Duas épocas de eclipse por ano',
    title: 'Quando podem acontecer eclipses?',
    accent: 'sun',
    summary:
      'Enquanto a Terra dá uma volta no Sol (1 ano), a Linha dos Nós continua apontando quase sempre para o mesmo lado do espaço.',
    tip: 'Observe as faixas verdes na linha do tempo abaixo: os eclipses só podem acontecer nas duas épocas do ano em que a Linha dos Nós aponta para o Sol.',
    config: {
      isPlaying: true,
      earthOrbitAngle: null, // mantém posição atual se já estiver andando, ou inicia suave
      moonOrbitAngle: null,
      tiltDegrees: 15.0,
      speed: 1.0,
      cameraMode: 'overview',
      showAlignmentLine: true,
    },
  },
  {
    id: 'solar',
    number: 3,
    shortTitle: 'Eclipse Solar',
    subtitle: 'Lua Nova cobrindo o Sol',
    title: 'Eclipse Solar: a sombra da Lua na Terra',
    accent: 'node-a',
    summary:
      'Para acontecer um Eclipse Solar, duas coisas precisam ocorrer juntas: a Lua precisa estar na fase Nova (entre o Sol e a Terra) e bem perto de um dos Nós.',
    tip: 'Repare na mancha escura projetada sobre a Terra — quem está dentro dessa sombra vê o dia virar noite por alguns minutos!',
    config: {
      isPlaying: false,
      earthOrbitAngle: 0,
      moonOrbitAngle: Math.PI, // Lua Nova
      tiltDegrees: 15.0,
      speed: 1.0,
      cameraMode: 'solar-closeup',
      showAlignmentLine: true,
    },
  },
  {
    id: 'lunar',
    number: 4,
    shortTitle: 'Eclipse Lunar',
    subtitle: 'Lua Cheia na sombra da Terra',
    title: 'Eclipse Lunar: a Lua entra na sombra da Terra',
    accent: 'lunar',
    summary:
      'No Eclipse Lunar, a Terra fica entre o Sol e a Lua. A Lua precisa estar na fase Cheia e alinhada a um dos Nós para mergulhar no cone de sombra terrestre (Umbra).',
    tip: 'Quando a Lua entra totalmente na umbra, a luz filtrada pela atmosfera da Terra deixa a Lua avermelhada ("Lua de Sangue")!',
    config: {
      isPlaying: false,
      earthOrbitAngle: 0,
      moonOrbitAngle: 0, // Lua Cheia
      tiltDegrees: 15.0,
      speed: 1.0,
      cameraMode: 'lunar-closeup',
      showAlignmentLine: true,
    },
  },
  {
    id: 'exp0',
    number: 5,
    shortTitle: 'Desafio: E se fosse 0°?',
    subtitle: 'Experimento para a turma',
    title: 'E se a órbita da Lua não fosse inclinada?',
    accent: 'node-b',
    summary:
      'Colocamos a inclinação em 0°: agora a Terra e a Lua giram exatamente no mesmo plano. Observe o movimento e discuta com a turma o que mudaria!',
    question:
      'Se a inclinação fosse 0°, quantos eclipses teríamos todos os meses?',
    answer:
      'Teríamos um Eclipse Solar em TODA Lua Nova e um Eclipse Lunar em TODA Lua Cheia — cerca de 2 eclipses por mês! É justamente a inclinação de 5° que torna os eclipses eventos especiais e raros. Teste subir o controle de inclinação para 5° ou 15° e veja a faixa verde encolher.',
    config: {
      isPlaying: true,
      earthOrbitAngle: null,
      moonOrbitAngle: null,
      tiltDegrees: 0.0,
      speed: 1.2,
      cameraMode: 'focus-earth',
      showAlignmentLine: false,
    },
  },
];
