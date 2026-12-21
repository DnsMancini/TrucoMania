# Plano de Evolução do TrucoMania

> **Documento oficial de acompanhamento do projeto.** Atualizar este arquivo após cada etapa implementada e revisada. Não criar planos paralelos.
>
> Última atualização: 21/12/2026  
> Repositório: `DnsMancini/TrucoMania`  
> Branch principal: `main`

## Objetivo do projeto

Evoluir o TrucoMania existente para uma plataforma de truco competitivo, estável e sustentável financeiramente, aproveitando o código atual e evitando reconstruções desnecessárias.

O modelo de negócio a ser considerado no planejamento inclui:
- Carteira de moedas com histórico e separação de saldos.
- Duelos entre jogadores e competições em Liga.
- Ranking, temporadas, torneios e premiações.
- Possibilidade futura de comissão da plataforma e resgate, **somente se houver validação jurídica e operacional**.
- Monetização alternativa por anúncios, assinatura VIP, itens cosméticos, loja virtual e patrocínios.

**Regra de segurança:** até a validação jurídica do modelo e a aprovação dos meios de pagamento, não habilitar depósitos reais, disputas com valor resgatável, transferências de valor entre usuários nem saques. A implementação inicial da carteira deve ocorrer em ambiente simulado ou com moedas sem valor monetário, atrás de controles de ativação.

## Como manter este documento

- Marcar uma tarefa como concluída somente depois de implementada e revisada.
- Não marcar como concluída apenas porque foi planejada, codificada parcialmente ou testada manualmente sem evidência.
- Ao concluir uma tarefa, atualizar o checkbox, a data e uma nota curta com arquivos alterados, testes executados e resultado.
- Se a revisão encontrar defeito, reabrir a tarefa e registrar o problema.
- Ao fim de cada fase, registrar o resultado da revisão e os pontos pendentes.
- Preservar este arquivo como fonte única do plano.
- Trabalhar preferencialmente na branch `main`, com alterações pequenas e commits claros. Não criar branches extras sem necessidade concreta.
- Não remover funcionalidades existentes sem verificar dependências e impacto.
- Testes em aparelhos físicos ficam para a etapa final de validação, depois das simulações automatizadas e de integração.

### Legenda

- [ ] Pendente.
- [x] Concluído e revisado.
- [~] Em andamento (usar somente quando houver trabalho iniciado).

---

## Fase 0 — Retomada, inventário e linha de base

**Objetivo:** confirmar o estado atual do repositório antes de alterar o produto.

- [x] Levantamento inicial anterior do projeto e identificação dos principais módulos e riscos.
  - Resultado registrado na conversa de planejamento: aplicação Node.js/Express/Socket.IO, cliente web, Firebase Authentication/Firestore/Storage e deploy no Render.
  - Foram identificados pontos de atenção em cadastro, autenticação Socket.IO, configuração Firebase, mão de ferro, social, economia, persistência de salas e ausência de testes automatizados.
  - Esta marcação confirma o levantamento inicial, não substitui a revalidação do código atual.
- [ ] Revalidar a branch `main`, os últimos commits, a estrutura de pastas e os arquivos principais.
- [ ] Inventariar funcionalidades existentes e separar: funcionando, parcial, quebrada e não implementada.
- [ ] Identificar integrações, variáveis de ambiente, serviços Firebase e configuração de deploy sem expor segredos.
- [ ] Criar uma linha de base reproduzível: instalação, inicialização, logs e comportamento atual.
- [ ] Registrar riscos e dependências antes de qualquer alteração.

**Critério de conclusão:** inventário atualizado, aplicação inicializável no ambiente de desenvolvimento e lista de problemas priorizada.

## Fase 1 — Recuperação e correções críticas

**Objetivo:** fazer o fluxo principal funcionar de forma confiável antes de adicionar novas funcionalidades.

- [ ] Corrigir cadastro: campos, validação de e-mail, nickname, senha e confirmação.
- [ ] Unificar a autenticação do Socket.IO e o tratamento de renovação de token.
- [ ] Uniformizar a configuração Firebase do cliente e do servidor, eliminando divergência entre projetos.
- [ ] Corrigir a mão de ferro mantendo o estado real das cartas no servidor e ocultando apenas a representação enviada aos jogadores.
- [ ] Corrigir exibição consistente de nickname, avatar e perfil nas telas de jogo e administração.
- [ ] Revisar login, logout, recuperação de senha e persistência de sessão.
- [ ] Revisar permissões de jogador e administrador no servidor, sem confiar apenas no cliente.
- [ ] Revisar mensagens de erro e estados de carregamento para evitar telas travadas.
- [ ] Executar testes de regressão dos fluxos corrigidos.

**Critério de conclusão:** cadastro, login, autenticação em tempo real e partidas básicas funcionam sem erros críticos; revisão de segurança e regressão aprovada.

## Fase 2 — Motor de jogo e multiplayer confiáveis

**Objetivo:** garantir que as regras do truco sejam consistentes e que o servidor seja a fonte de verdade.

- [ ] Documentar regras implementadas: distribuição, ordem de jogo, rodadas, pontuação, empate, mão de 11 e mão de ferro.
- [ ] Criar testes automatizados para regras e situações-limite.
- [ ] Validar apostas de truco, retruco, seis, nove e doze.
- [ ] Validar encerramento, abandono, desconexão, reconexão e substituição por bot.
- [ ] Garantir que cartas, pontuação e resultado sejam calculados exclusivamente no servidor.
- [ ] Impedir ações duplicadas, fora de turno ou incompatíveis com o estado da partida.
- [ ] Revisar sincronização dos quatro jogadores e tratamento de latência.
- [ ] Definir o comportamento de salas após reinício do processo no Render.
- [ ] Implementar persistência ou recuperação de partidas quando necessário, sem introduzir complexidade antes de comprovar a necessidade.
- [ ] Executar testes de integração com quatro jogadores simulados.

**Critério de conclusão:** partidas completas e repetíveis, sem divergência de estado, pontuação ou resultado entre clientes.

## Fase 3 — Bots e experiência de jogo

**Objetivo:** melhorar a experiência quando não houver jogadores suficientes e oferecer partidas de treino.

- [ ] Revisar as personalidades de bots já existentes.
- [ ] Criar níveis de dificuldade coerentes (fácil, normal, difícil e especialista).
- [ ] Ajustar decisões de cartas e apostas conforme contexto da partida.
- [ ] Evitar comportamento previsível, injusto ou que revele informação indevida.
- [ ] Testar bots em partidas completas e registrar taxa de decisões inválidas.
- [ ] Melhorar feedback visual de turno, placar, pedido de truco e fim de rodada.
- [ ] Revisar layout responsivo em celular e desktop.
- [ ] Revisar acessibilidade básica, legibilidade e estados de conexão.

**Critério de conclusão:** bots completam partidas sem travamentos e a interface comunica claramente o estado do jogo.

## Fase 4 — Social e retenção

**Objetivo:** dar motivos para os jogadores voltarem e jogarem com pessoas conhecidas.

- [ ] Revisar busca de jogadores, amizades, solicitações e presença online existentes.
- [ ] Implementar convites para partidas e salas privadas.
- [ ] Implementar notificações de convites e solicitações sociais.
- [ ] Avaliar e implementar chat global e/ou privado com controles contra abuso.
- [ ] Criar bloqueio, denúncia e moderação.
- [ ] Melhorar perfil público, estatísticas e histórico de partidas.
- [ ] Criar histórico confiável de partidas concluídas.
- [ ] Definir controles de privacidade e retenção de dados.
- [ ] Testar fluxos sociais com usuários simultâneos.

**Critério de conclusão:** jogadores conseguem encontrar amigos, convidá-los, jogar juntos e controlar interações indesejadas.

## Fase 5 — Modelo de negócio e economia virtual

**Objetivo:** estruturar a economia do produto sem habilitar movimentação financeira real antes das validações necessárias.

- [ ] Fechar a especificação funcional da carteira e dos tipos de saldo.
- [ ] Manter saldos separados por origem (por exemplo: moedas promocionais, compradas e recompensas), se o modelo final exigir essa distinção.
- [ ] Definir regras de crédito, débito, estorno, expiração e histórico.
- [ ] Implementar ledger imutável de transações no servidor, com identificadores únicos e proteção contra duplicidade.
- [ ] Garantir que nenhum cliente possa alterar saldo diretamente.
- [ ] Implementar carteira em modo simulado ou com moedas sem valor resgatável.
- [ ] Criar feature flags para manter depósitos, transferências, partidas valendo saldo resgatável e saques desativados.
- [ ] Implementar recompensas de participação, missões e conquistas sem criar promessa de retorno financeiro.
- [ ] Criar loja de itens cosméticos (avatares, mesas, baralhos e temas).
- [ ] Definir benefícios do Clube VIP/assinatura sem vantagem injusta nas partidas.
- [ ] Preparar espaços de publicidade e patrocínio sem prejudicar a experiência.
- [ ] Criar painel administrativo de auditoria da economia e trilha de alterações.
- [ ] Testar concorrência, saldo insuficiente, desconexão, repetição de requisições e estornos.

**Critério de conclusão:** economia virtual íntegra, auditável e protegida contra manipulação; recursos financeiros reais permanecem bloqueados.

## Fase 6 — Duelos, Liga, ranking e torneios

**Objetivo:** construir o núcleo competitivo do TrucoMania, inicialmente sem movimentação de dinheiro real.

- [ ] Definir formatos de duelo (individual e em duplas).
- [ ] Definir regras de entrada, início, desistência, desconexão e resultado.
- [ ] Implementar matchmaking por nível ou faixa de ranking.
- [ ] Implementar ranking, temporadas e histórico de classificação.
- [ ] Implementar estrutura de torneios e chaves.
- [ ] Implementar Liga com divisões, calendário e critérios de promoção/rebaixamento.
- [ ] Criar regras de pontuação transparentes e auditáveis.
- [ ] Preparar premiação virtual não resgatável para testes e operação alternativa, se aplicável.
- [ ] Implementar detecção de combinação de resultados, contas múltiplas e comportamento suspeito.
- [ ] Criar ferramentas administrativas para pausar, cancelar ou revisar competições.
- [ ] Testar torneios completos com jogadores simulados e cenários de abandono.

**Critério de conclusão:** duelos e temporadas funcionam de ponta a ponta, com classificação reproduzível e mecanismos básicos antifraude.

## Fase 7 — Revisão de viabilidade e ativação comercial

**Objetivo:** decidir quais formas de monetização podem ser efetivamente lançadas.

- [ ] Consolidar o fluxo econômico completo para avaliação especializada: aquisição de moedas, inscrição, disputa, comissão, premiação, resgate e pagamentos.
- [ ] Obter análise jurídica específica antes de habilitar qualquer operação com valor real ou prêmio resgatável.
- [ ] Validar requisitos tributários, consumeristas, de privacidade, identificação, prevenção a fraude e meios de pagamento.
- [ ] Definir por escrito quais funcionalidades financeiras estão autorizadas e quais devem permanecer desativadas.
- [ ] Se o modelo principal não puder operar, selecionar alternativas de receita: anúncios, VIP, itens cosméticos, loja virtual e patrocínios.
- [ ] Integrar provedores de pagamento somente após aprovação do modelo e análise de seus termos.
- [ ] Implementar limites, monitoramento, conciliação e suporte financeiro conforme o modelo aprovado.
- [ ] Fazer testes em ambiente de homologação antes de qualquer ativação em produção.
- [ ] Documentar procedimentos de atendimento, contestação, estorno e incidentes.

**Critério de conclusão:** modelo de receita escolhido, validado para operação e implementado com controles; nenhuma função financeira é liberada por suposição.

## Fase 8 — Administração, segurança, desempenho e operação

**Objetivo:** preparar o serviço para uso contínuo e crescimento.

- [ ] Revisar painel administrativo e separar claramente permissões.
- [ ] Corrigir indicadores e fontes de dados inconsistentes entre usuários, jogadores e partidas.
- [ ] Revisar logs, auditoria e alertas sem registrar senhas, tokens ou dados sensíveis.
- [ ] Revisar validação de entradas, rate limiting, CORS, sessões e proteção contra abuso.
- [ ] Revisar regras e permissões do Firebase/Firestore/Storage.
- [ ] Criar testes automatizados para fluxos críticos e configurar CI.
- [ ] Definir monitoramento de disponibilidade, erros, latência e uso de recursos.
- [ ] Definir política de backup e recuperação.
- [ ] Executar testes de carga com metas realistas.
- [ ] Revisar custos de hospedagem e dimensionamento antes de aumentar infraestrutura.
- [ ] Atualizar documentação de instalação, configuração, deploy e suporte.

**Critério de conclusão:** operação monitorada, recuperável, documentada e aprovada nos testes de segurança e carga definidos.

## Fase 9 — Validação final e lançamento

**Objetivo:** validar a experiência completa antes de divulgar amplamente.

- [ ] Executar roteiro completo de testes de cadastro até fim de partida.
- [ ] Testar duelos, Liga, ranking, bots, social e administração.
- [ ] Validar navegadores e tamanhos de tela suportados.
- [ ] Corrigir todos os defeitos bloqueadores e críticos.
- [ ] Revisar textos, regras, termos, política de privacidade e canais de suporte.
- [ ] Confirmar que funcionalidades financeiras não aprovadas continuam desativadas.
- [ ] Fazer testes em aparelhos físicos como última etapa de validação.
- [ ] Fazer lançamento controlado e acompanhar métricas e erros.
- [ ] Registrar resultado da revisão pós-lançamento e próximos ajustes.

**Critério de conclusão:** versão publicada, fluxo principal validado em dispositivos reais e operação acompanhada.

---

## Registro de execução e revisões

Adicionar uma entrada ao concluir cada tarefa ou revisão importante:

| Data | Fase/tarefa | Alterações e arquivos | Testes/revisão | Resultado |
|---|---|---|---|---|
| 21/12/2026 | Fase 0 — levantamento inicial | Análise anterior do repositório | Revisão inicial registrada na conversa; revalidação pendente | Levantamento inicial concluído |

## Decisões atuais do projeto

- Repositório oficial: `DnsMancini/TrucoMania`.
- Branch principal: `main`.
- Este é o único plano mestre do projeto.
- Aproveitar o código existente e corrigir antes de expandir.
- Priorizar backend e integridade do estado do jogo.
- Desenvolver a economia com saldos separados e ledger auditável.
- Projetar o negócio considerando duelos, Liga e comissão como hipótese principal, sem presumir autorização jurídica.
- Manter depósitos, transferências de valor, apostas/inscrições resgatáveis e saques desativados até validação específica.
- Manter anúncios, VIP, itens cosméticos e patrocínios como alternativas de receita.
- Testes automatizados e simulações precedem testes em aparelhos físicos.
