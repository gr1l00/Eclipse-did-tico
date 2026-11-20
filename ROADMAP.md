# Ideias Futuras e Roadmap — Prisma

Este arquivo registra funcionalidades de longo prazo que ainda não entraram em desenvolvimento, para referência futura.

---

## Experimentos exportáveis pelo professor (Modo Estudo do Aluno)

**Status:** Em breve (longo prazo)

### Visão geral
Caso o Prisma evolua de uma ferramenta focada em apresentação em sala/projetor para também apoiar o estudo individual dos alunos, o professor poderá configurar um cenário específico dentro de qualquer simulação e **exportar um experimento** para que os estudantes reproduzam, manipulem e expliquem o fenômeno.

### Como poderia funcionar
- **Configuração pelo professor:** Ajustar os parâmetros iniciais da simulação (ex.: coeficientes de uma função, número de prótons/elétrons, mistura, temperatura, data/latitude em Solstícios ou inclinação em Eclipses) e adicionar um enunciado ou perguntas norteadoras.
- **Exportação simples (sem precisar de servidor/login):**
  - Gerar um link compartilhável com o estado codificado na URL ou um pequeno arquivo `.json` / `.prisma`.
  - O aluno abre o link ou carrega o arquivo diretamente na simulação, que já inicia no estado preparado pelo professor junto com o roteiro/enunciado.
- **Entrega / Explicação do aluno:**
  - Campo opcional para o aluno registrar sua observação/explicação do que aconteceu ao testar o experimento (exportável como texto/PDF ou resumo para entregar ao professor).

### Estado atual na interface
- Nas simulações de Matemática e Laboratórios Práticos, a seção **Experimento** exibe o botão desabilitado **`Em breve`** reservando o espaço para esse fluxo no futuro.
