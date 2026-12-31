# Plano de Evolução do TrucoMania

> **Documento oficial de acompanhamento do projeto.** Atualizar este arquivo após cada etapa implementada e revisada. Não criar planos paralelos.
>
> Última atualização: 23/12/2026  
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
- [x] Revalidar a branch `main`, os últimos commits, a estrutura de pastas e os arquivos principais. (21/12/2026 — confirmado HEAD `696d145`; último commit de código identificado: integração do Social Hub em 11/09/2026; arquivos principais e estrutura revisados.)
- [~] Inventariar funcionalidades existentes e separar: funcionando, parcial, quebrada e não implementada. (Levantamento estático inicial concluído; falta executar a aplicação e validar fluxos em ambiente real.)
- [x] Identificar integrações, variáveis de ambiente, serviços Firebase e configuração de deploy sem expor segredos. (21/12/2026 — Node/Express/Socket.IO, Firebase Auth/Firestore/Storage e Render; configuração web dinâmica existe, mas o cliente principal ainda usa configuração Firebase fixa.)
- [ ] Criar uma linha de base reproduzível: instalação, inicialização, logs e comportamento atual.
- [ ] Registrar riscos e dependências antes de qualquer alteração.

**Critério de conclusão:** inventário atualizado, aplicação inicializável no ambiente de desenvolvimento e lista de problemas priorizada.


### Revalidação estática — 21/12/2026

**Estado do repositório**
- Branch oficial: `main`.
- HEAD consultado: `696d145` (commit do plano mestre).
- Último commit anterior de código identificado: `30c5acf` — merge do Social Hub, em 11/09/2026.
- Estrutura principal confirmada: `client/`, `server/`, `docs/`, `index.js`, `package.json`, `render.yaml` e `firestore.rules`.
- Não foram encontrados diretórios `.github/workflows/`, `test/` ou `tests/`; `package.json` possui somente o script `start`, sem scripts de teste ou lint.
- `README.md` permanece praticamente vazio.
- Deploy configurado no Render como serviço Node, região Oregon, plano Free, branch `main`, build `npm install` e start `node index.js`.

**Funcionalidades identificadas por leitura de código (ainda não equivalem a teste de funcionamento)**
- Presentes: autenticação Firebase, perfil/avatar, lobby, salas públicas/privadas, entrada por código, partida aleatória, jogo multiplayer por Socket.IO, bots, reconexão, painel administrativo, ajustes administrativos de moedas, histórico administrativo de transações e sistema de amizades/presença.
- Parciais ou demonstrativas: área de chat apresenta mensagens estáticas no HTML; não foi localizada implementação de troca de mensagens no servidor; convites de amigos para partidas não foram localizados; ranking e loja aparecem na navegação, mas não foi identificada implementação funcional completa.
- Economia atual: saldo `coins/gems` no documento `players`; ajuste de moedas feito pelo administrador; não foi localizada compra de moedas, carteira de jogador, inscrição em duelo, pagamento automático de prêmio ou saque.
- Histórico de partidas: o painel administrativo consulta a coleção `matches`, mas o fluxo de encerramento da partida localizado atualiza vitórias/derrotas e remove a sala; não foi localizado registro da partida em `matches`.
- Estado multiplayer: salas mantidas em `Map()` na memória do processo; reinício do servidor perde as salas e partidas ativas.

**Defeitos e riscos confirmados na leitura estática**
1. **Cadastro — bloqueador:** `client/index.html` não contém o campo `regNickname`, embora `client/auth/auth.js` o exija. O campo de e-mail tem `maxlength="15"`, `pattern="[A-Za-zÀ-ÿ0-9_ ]+"` e `autocomplete="nickname"`; o padrão rejeita o caractere `@` de um endereço de e-mail. O formulário pode ser bloqueado pela validação nativa antes do JavaScript concluir o cadastro.
2. **Mão de ferro — defeito de regra:** `server/game-engine.js` guarda em `roundCards` a representação pública `{ hidden: true }` durante a mão de ferro. A implementação efetivamente usada é a subclasse `Game4P` de `server/game.js`, cujo `resolveRound()` também ignora cartas ocultas. Assim, o servidor perde a informação necessária para comparar as cartas jogadas e pode tratar todas como empate. A correção deve manter cartas reais em estado privado do servidor e ocultar apenas os dados enviados aos clientes.
3. **Autenticação Socket.IO — duplicidade a investigar/corrigir:** `client/index.html` carrega `socket-auth.js`; além disso, `server/app.js` injeta outro fluxo de autenticação no HTML servido pela rota raiz. O servidor rejeita um segundo evento `authenticate` em socket já autenticado. Os dois fluxos podem disputar a autenticação; é necessário consolidar em um único mecanismo e testar reconexão/renovação de token.
4. **Configuração Firebase — divergência:** `server/app.js` publica `window.__TRUCOMANIA_CONFIG__` por `/config.js`, mas `client/auth/firebase.js` inicializa Firebase com configuração fixa. O painel administrativo carrega `config.js`. Se as variáveis do Render apontarem para projeto diferente do valor fixo no cliente, autenticação e dados podem divergir.
5. **Economia — trilha de auditoria:** o fluxo anterior alterava saldo e gravava ledger/auditoria em operações separadas. Correção publicada: ajuste de moedas e banimento/desbanimento agora gravam alteração e logs na mesma transação Firestore; 20 testes passaram e Render está `Live` no commit `f293ef0`. A futura carteira ainda exigirá ledger idempotente e tratamento de repetição.
6. **Social e retenção:** amizades e presença têm implementação; mensagens de chat e convites de partida não foram localizados no backend. A presença usa memória do processo e pode não refletir corretamente uma implantação com múltiplas instâncias.
7. **Administração/dados:** painel consulta `users`, `players`, `transactions`, `audit_logs` e `matches`; é necessário documentar fonte de verdade, papéis e criação dos registros antes de ampliar indicadores.

**Prioridade preliminar para execução**
- P0: corrigir cadastro e autenticação Socket.IO; verificar configuração Firebase; corrigir a lógica interna da mão de ferro.
- P1: criar testes automatizados para motor de jogo e fluxos de autenticação; registrar partidas concluídas; tornar o ledger consistente.
- P2: completar convites/chat, ranking e loja; planejar persistência de salas e presença para reinícios/múltiplas instâncias.
- Não alterar nem marcar itens como concluídos apenas com base nesta inspeção estática. A próxima revisão deve executar a aplicação e reproduzir os defeitos antes de implementar as correções.


### Correção em andamento — configuração Firebase — 21/12/2026

- Fonte pública única criada em `shared/firebase-config.json`.
- `server/app.js` publica a configuração central em `/config.js`, permitindo sobrescrita por variáveis de ambiente sem devolver valores vazios quando não configuradas.
- `client/auth/firebase.js` deixou de inicializar com configuração fixa e agora usa a configuração entregue pelo servidor, validando os campos essenciais.
- `server/firebaseAdmin.js` usa o mesmo `projectId` central como padrão, mantendo `FIREBASE_PROJECT_ID` como sobrescrita.
- Revisão estática: 7 verificações aprovadas, incluindo ordem de carregamento de `/config.js` antes de `auth/firebase.js`.
- Pendente: confirmar deploy `Live`, resposta real de `/config.js`, inicialização Firebase no navegador e login/acesso aos dados. Não marcar concluído antes dessas verificações.

## Fase 1 — Recuperação e correções críticas

**Objetivo:** fazer o fluxo principal funcionar de forma confiável antes de adicionar novas funcionalidades.

- [x] Corrigir cadastro: campos, validação de e-mail, nickname, senha e confirmação. (21/12/2026 — campo de nickname restaurado e validação HTML do e-mail corrigida em `client/index.html`; revisão do HTML e publicação no Render confirmadas; usuário realizou cadastro com o nickname `dnsmancini`, confirmando o fluxo funcional de cadastro.)
- [~] Unificar a autenticação do Socket.IO e o tratamento de renovação de token. (21/12/2026 — removido o fluxo duplicado injetado por `server/app.js`; renovação de token usa reconexão; logout desconecta. Corrigido também o descarte de eventos protegidos emitidos antes da conexão e a fila agora devolve erro quando a autenticação falha. Testes automatizados cobrem ambos os cenários e passaram; código `2c1dd1e` está `Live`. Ainda falta teste integrado de criação/entrada de sala e reconexão real.)
- [~] Uniformizar a configuração Firebase do cliente e do servidor, eliminando divergência entre projetos. (21/12/2026 — fonte única `shared/firebase-config.json`; cliente consome `/config.js`; servidor e Firebase Admin usam o mesmo projeto; Admin SDK modular v14.7.0. Smoke test no site publicado confirmou resposta de `/config.js`, `projectId=trucomania-fe149` e carregamento antes de `auth/firebase.js`; servidor inicializa sem erro nos logs. Falta validar login e leitura/escrita Firestore com sessão real no navegador.)
- [x] Corrigir a mão de ferro mantendo o estado real das cartas no servidor e ocultando apenas a representação enviada aos jogadores. (21/12/2026 — `server/game-engine.js` mantém a carta real apenas no estado interno; eventos públicos continuam ocultos. Teste automatizado confirmou comparação correta, vencedor da rodada e ausência de naipe/valor no payload público. GitHub Actions `Testes automatizados` concluiu com sucesso; commit de código `f1958b0` publicado no Render como `Live`.)
- [x] Corrigir exibição consistente de nickname, avatar e perfil nas telas de jogo e administração. (21/12/2026 — servidor carrega perfil Firestore e distribui resumo público seguro; mesa exibe avatar dos quatro jogadores, sincroniza alteração durante a partida e aceita imagens apenas do Firebase Storage; painel admin mostra avatar e prioriza nickname. 12 testes passaram, sintaxe JS validada e commit `4b8de15` publicado no Render como `Live`; inspeção visual final fica para a etapa de validação.)
- [ ] Revisar login, logout, recuperação de senha e persistência de sessão.
  - 23/12/2026 — revisão preventiva da recuperação: removida a diferença visível entre email cadastrado e inexistente (proteção contra enumeração de contas); confirmação agora é genérica, erros de rede/limite têm mensagens próprias e o botão sempre é reabilitado no `finally`. Dois testes de regressão adicionados; revisão de logout e persistência ainda pendente.
  - 23/12/2026 — logout: identificado risco de falso logout quando `auth.signOut()` falhava, pois a interface apagava o perfil e voltava ao login mesmo com sessão Firebase ativa. Agora o estado só é limpo após confirmação; falha preserva lobby/perfil e libera nova tentativa. Bloqueio contra cliques simultâneos e dois testes preventivos adicionados. O Socket.IO observa `onIdTokenChanged` e desconecta ao receber usuário nulo; no servidor, sala de espera remove o jogador e partida em andamento marca offline e substitui por bot após 90 s. Persistência revisada no código: LOCAL/SESSION agora têm testes de seleção e falha de configuração; a falha é registrada e login continua usando a configuração ativa. CI atual ainda precisa confirmar estes novos testes. Comportamento de fechamento/abertura de navegador e validação real permanecem pendentes.
- [~] Revisar permissões de jogador e administrador no servidor, sem confiar apenas no cliente.
  - 23/12/2026 — corrigido bloqueio circular de acesso ao painel: GET /admin entrega somente o HTML sem autenticação para permitir inicialização do Firebase Auth no navegador; o middleware permanece obrigatório antes de qualquer API/dado administrativo. Mensagens de 401/403 ficam visíveis na tela. Teste estrutural de regressão adicionado.
  - 23/12/2026 — reforçado o middleware administrativo: valida Bearer token com verificação de revogação/conta desativada; documento explícito `users/{uid}.role` prevalece sobre custom claim antigo, mantendo claim `admin` como compatibilidade somente quando não há documento de papel. Rotas administrativas continuam protegidas por middleware global.
  - 23/12/2026 — autenticação Socket.IO também verifica revogação; ações de jogo continuam exigindo identidade autenticada e vínculo do socket ao assento da sala. Eventos sociais agora recusam usuários não autenticados/banidos, aplicam limites por evento e validam participação nas operações de amizade. Corrigida também a contagem de presença para não marcar online após desconexão.
  - 23/12/2026 — adicionados testes reais do middleware administrativo e dos eventos sociais; ampliada a auditoria estática de eventos e rotas; emulador Firestore testa bloqueio de `users`, `transactions` e `audit_logs` para clientes. GitHub Actions automatizado passou com 99/99 testes no commit `409b3dd`; Firebase Emulator passou no commit `6e033ea`; Render `Live` no commit `6e033ea`.
  - 23/12/2026 — auditoria complementar identificou que um administrador banido ainda poderia acessar as rotas HTTP administrativas, pois o middleware verificava o papel em `users/{uid}`, mas não consultava `players/{uid}.banned`. Corrigido em `server/adminAuth.js`: papel e perfil são consultados juntos; conta banida recebe 403 mesmo com papel admin. Teste de regressão adicionado em `tests/admin-auth.test.js`; CI final ainda pendente.\n  - Pendente: inventariar administradores legados e migrar cada UID confirmado para `users/{uid}.role`; não promover automaticamente contas pelo nickname. Ao retirar permissão, definir explicitamente `role: 'user'`, remover apenas o custom claim `admin` preservando outros claims e executar `revokeRefreshTokens(uid)`. Foi criado `scripts/admin-access-maintenance.js`: `audit` lista os papéis/claims; `migrate-legacy` simula por padrão e, com `--apply`, migra somente contas com custom claim admin e sem documento `users/{uid}`; conflitos com papel explícito são ignorados. `revoke <UID>` também simula por padrão e, com `--apply`, define papel `user`, remove somente o claim `admin` preservando os demais e revoga refresh tokens. O script não foi executado contra produção. A migração e revogação exigem credenciais administrativas fora do navegador e revisão do relatório antes de usar `--apply`.
  - 23/12/2026 — concessão administrativa explícita para o UID confirmado pelo usuário por meio da variável privada de servidor `TRUCOMANIA_ADMIN_UIDS`; o UID não é armazenado no repositório. A autorização continua exigindo Firebase Auth válido e conta não banida. CI e deploy desta alteração ainda em validação.
  - 23/12/2026 — painel visual ampliado: visão geral com indicadores, busca/filtros de jogadores, detalhes do perfil, ações de moedas e banimento com justificativa, alertas, transações, auditoria e partidas recentes; layout responsivo. O histórico de partidas pode permanecer vazio enquanto o backend não persistir partidas encerradas na coleção `matches`.
  - Pendente: confirmar/publicar as regras Firestore e Storage versionadas no projeto Firebase de produção; os testes do emulador não comprovam publicação. Validar login e autorização com contas reais, sem conceder admin por nickname ou e-mail não verificado.
- [x] Revisar mensagens de erro e estados de carregamento para evitar telas travadas. (21/12/2026 — além do limite de 7 s no perfil, identificada duplicidade: um segundo `auth.onAuthStateChanged` era registrado no escopo global e podia interromper o carregamento antes de `initAuthFlow`; removido esse observador concorrente, mantido um único controlador de restauração da sessão, atualizado `auth.js?v=3` e corrigida a restauração de sessão para ocultar a splash antes de entrar no lobby. Testes de regressão aprovados; deploy Render `Live`; usuário confirmou que a tela inicial passou na guia normal.)
- [ ] Executar testes de regressão dos fluxos corrigidos.

**Critério de conclusão:** cadastro, login, autenticação em tempo real e partidas básicas funcionam sem erros críticos; revisão de segurança e regressão aprovada.


### Correção em andamento — mão de ferro — 21/12/2026

- Defeito confirmado: `server/game-engine.js` armazenava `{ hidden: true }` em `roundCards`; `server/game.js` ignorava cartas ocultas ao comparar força, fazendo a rodada ser resolvida como empate sem comparar as cartas reais.
- Correção: o estado privado do servidor mantém as cartas efetivamente jogadas; o evento `cardPlayed` continua enviando apenas a representação oculta durante a mão de ferro.
- Teste automatizado adicionado para confirmar comparação de cartas reais, vencedor correto e ausência de naipe/valor nos eventos públicos.
- Criado `npm test` e workflow `.github/workflows/node-tests.yml` para executar a suíte em pushes e pull requests para `main`.
- Validação: teste automatizado aprovado no GitHub Actions; commit `f1958b0` publicado no Render (`Live`). Os caminhos de restauração (`gameStateRestore`) continuam enviando mãos/cartas ocultas por `socketHandler-core.js` e `socketHandler.js`, sem expor o estado privado.


### Correção em andamento — avatar e nickname — 21/12/2026

- Criado `server/playerProfile.js` para normalizar nickname, emoji e URL de avatar; URLs públicas só são aceitas via HTTPS nos hosts oficiais do Firebase Storage (`firebasestorage.googleapis.com` e `storage.googleapis.com`).
- A autenticação Socket.IO carrega o perfil salvo em `players/{uid}`; resumos enviados à mesa incluem nome, nickname, avatar e presença, sem expor UID ou e-mail.
- `handStart`, restauração de partida e `playerStatus` usam o mesmo resumo; atualização de avatar relê o Firestore no servidor e atualiza os quatro jogadores da mesa.
- `client/game.js` renderiza imagem/emoji para os quatro lugares; CSS que escondia os jogadores/avatares foi corrigido.
- Painel administrativo agora mostra coluna de avatar e prioriza `nickname` em vez de depender de `displayName`/`name`.
- Testes aprovados: 12 testes no GitHub Actions, incluindo origem segura de imagens, resumo público sem UID/e-mail, avatar de bots, limites de nickname, atualização da mesa e exibição no painel admin. `node --check` passou nos scripts alterados; Render `Live` no commit `4b8de15`. Inspeção visual final permanece para a fase de validação.


### Segurança do Firebase Storage — 21/12/2026

- O repositório não tinha `storage.rules`, `firebase.json` nem `.firebaserc`; portanto, as regras efetivamente ativas no console não podiam ser verificadas nem reproduzidas pelo código.
- Criado `storage.rules` alinhado ao upload atual: somente `avatars/{uid}.jpg`; leitura individual para usuários autenticados; listagem bloqueada; criação/substituição exige dono, JPEG, até 2 MB e metadata `uploadedBy` igual ao UID; remoção apenas pelo dono; todo o restante negado.
- Criados `firebase.json` apontando para `firestore.rules` e `storage.rules`, e `.firebaserc` com projeto padrão `trucomania-fe149`.
- Testes estáticos adicionados para confirmar caminho, limites, metadata, bloqueio de listagem, projeto configurado e proteção de saldo no Firestore; suíte total chegou a 18 testes aprovados e `npm audit` permanece em 0.
- Importante: isso versiona a configuração desejada, mas ainda não altera as regras ativas no Firebase. A publicação depende de autenticação Firebase CLI/plugin; não afirmar que o Storage em produção já está protegido por essas regras.

## Fase 2 — Motor de jogo e multiplayer confiáveis

**Objetivo:** garantir que as regras do truco sejam consistentes e que o servidor seja a fonte de verdade.

- [ ] Documentar regras implementadas: distribuição, ordem de jogo, rodadas, pontuação, empate, mão de 11 e mão de ferro.
- [x] Corrigir e testar o desempate da terceira rodada: se cada dupla venceu uma das duas primeiras e a terceira empata, vence quem ganhou a primeira. (21/12/2026 — regra corrigida em `server/game-engine.js`; 3 testes cobrem primeira vitória, três empates e vencedor da terceira rodada; CI passou com 23 testes; commit `161c7ed` publicado no Render como `Live`.)
- [x] Corrigir quem abre a próxima rodada quando parceiros empatam com a maior carta: deve ser o primeiro deles na ordem de jogo. (21/12/2026 — motor percorre a ordem real a partir de `roundStarter`; teste aprovado; suíte com 24 testes passou; commit `55a6852` publicado no Render como `Live`.)
- [~] Criar testes automatizados para regras e situações-limite. (21/12/2026 — suíte passou a 52 testes aprovados no GitHub Actions. Além dos cenários anteriores, cobre desconexão durante aposta, timers de reconexão e Mão de 11; novo teste de integração simula quatro sockets autenticados no handler real, criação/entrada de sala, início de partida, desconexão/reconexão, restauração do assento e retomada de jogada. Teste de transporte Socket.IO real e takeover determinístico após 90s passaram no CI run 109 (21/12/2026); ainda ampliar cenários de partida completa e testar comportamento em produção controlada.)
- [~] Validar apostas de truco, retruco, seis, nove e doze. (21/12/2026 — testes cobrem progressão completa truco → retruco → valenove → valedoze, aceite em doze, recusa de aposta adicional, pontos entregues ao fugir, equipe autorizada a responder e bot parceiro com humano desconectado. GitHub Actions passou com 41/41 testes após inclusão de cinco testes de Mão de 11 e Mão de Ferro. Ainda ampliar cenários de partida completa e validar as regras com a experiência real dos jogadores.)
- [~] Validar encerramento, abandono, desconexão, reconexão e substituição por bot. (21/12/2026 — corrigido travamento de resposta em desconexão durante aposta, cancelamento seletivo de timer e decisão automática da Mão de 11; integração com quatro sockets e transporte Socket.IO real passaram. 23/12/2026 — corrigido o retorno após takeover: o bot mantém vínculo privado com o UID original, o humano recupera o mesmo assento/estado e os timers do bot são cancelados; também foi adicionada janela extra de 90 s quando todos os humanos ficam offline. Testes determinísticos e integração passaram nos workflows GitHub Actions 51386152208 (automatizados) e 51386152067 (Firebase Emulator), ambos no commit 4fc7f2b. Render está Live nesse commit. Permanecem pendentes partidas completas e validação manual controlada no site.)
- [x] Corrigir a atribuição de equipe em entradas por partida aleatória em salas aguardando. (23/12/2026 — `server/socketHandler-core.js` atribui a equipe conforme o assento real antes de inserir o jogador; teste de regressão cobre a correspondência assento/equipe. CI automatizada e Firebase Emulator passaram no commit `c35c4cd`; Render `Live`.)
- [x] Impedir que a mesma conta ocupe ou solicite assento em mais de uma sala. (23/12/2026 — `findPendingRoomByUid()` considera jogadores já alocados e entradas pendentes; `joinRoom` e `randomMatch` recusam duplicidade. Teste de regressão confirma bloqueio entre duas salas. CI automatizada e Firebase Emulator passaram no commit `c35c4cd`; Render `Live`.)
- [~] Garantir gravação idempotente de vitórias e derrotas no Firestore, com recuperação de falhas. (23/12/2026 — em implementação: cada partida recebe `matchId` único; `server/playerStats.js` grava marcador em `matchStatsEvents` e incrementos de `players/{uid}` na mesma transação, evitando duplicidade em reenvios; bots são ignorados e UIDs/equipes inconsistentes são rejeitados. A finalização da sala aguarda confirmação e, em falha, mantém a sala em estado `finalizing` e agenda nova tentativa com backoff de 5 a 60 s. Testes novos cobrem gravação, duplicidade, falha/transação e validação de participantes. CI final e deploy do commit `37e852e` ainda em validação; resistência a reinício abrupto do processo permanece uma limitação a avaliar.)
- [ ] Garantir que cartas, pontuação e resultado sejam calculados exclusivamente no servidor.
- [x] Garantir que o cliente não controle a ocultação das cartas fora da mão de ferro. (21/12/2026 — identificado que `playCard()` aceitava `hidden: true` junto de uma carta válida, permitindo esconder carta fora da regra; servidor agora decide a visibilidade exclusivamente por `maoDeFerro`; teste de regressão aprovado. GitHub Actions passou com 31/31 testes e Render publicou o commit `a816ce6` como `Live`.)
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
- [~] Ajustar decisões de cartas e apostas conforme contexto da partida. (21/12/2026 — corrigida decisão de carta quando parceiro e adversário empatam na maior força; dois testes passaram na suíte de 30 testes e Render publicou `24e283a` como `Live`. Corrigido também o caso em que um bot precisava responder quando seu parceiro humano estava desconectado: agora usa a própria mão, e respostas encadeadas são reavaliadas pelo servidor. Suíte ampliada passou com 35/35 testes; Render publicou o código atualizado como `Live`. Ainda ampliar estratégias e partidas completas.)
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
- [x] Tornar ajustes administrativos de saldo e banimento atômicos com ledger/log de auditoria. (21/12/2026 — `adjustBalance` e `ban-user` gravam atualização do jogador e documentos de transação/auditoria na mesma transação Firestore. Testes automatizados passaram; commit `f293ef0` publicado no Render como `Live`.)
- [ ] Revisar validação de entradas, rate limiting, CORS, sessões e proteção contra abuso.
- [~] Revisar regras e permissões do Firebase/Firestore/Storage. (21/12/2026 — revisão encontrou incompatibilidade no upload de avatar: o cliente grava `avatar: null` junto com `avatarUrl`, mas a regra exigia `avatar` string. Corrigido `firestore.rules` para aceitar esse estado apenas com URL string limitada a 2048 caracteres; teste de regressão adicionado. Corrigida também a criação alternativa de perfil para incluir o e-mail exigido pela regra. Upload confirma `contentType: image/jpeg` e `customMetadata.uploadedBy` com UID. CI run 50894034204 passou com sucesso. As regras ainda não foram executadas no Firebase Emulator nem aplicadas ao projeto Firebase.)
- [x] Corrigir vulnerabilidades conhecidas nas dependências sem atualizações forçadas. (21/12/2026 — `firebase-admin` atualizado para 14.7.0 com migração para API modular; dependência `firebase` do Node removida por não ser usada pelo backend; `qs` atualizado por override compatível; `npm audit fix` sem `--force` atualizou transitivas e lockfile. GitHub Actions e build Render confirmaram **0 vulnerabilidades**; testes automatizados passaram; commit `4e41909` publicado como `Live`.)
- [~] Criar testes automatizados para fluxos críticos e configurar CI. (23/12/2026 — cobertura ampliada para inicialização de autenticação, restauração de perfil e falha de persistência no cadastro; corrigido o harness para executar todos os listeners `DOMContentLoaded`. Commit `3a748e4`; workflow de testes automatizados run `51313606509` e Firebase Emulator run `51313606447` aprovados. A revisão de login/logout/recuperação e validação real no navegador continuam pendentes.)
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


### Atualização de dependências e migração Firebase Admin — 21/12/2026

- A auditoria `npm audit` no CI identificou inicialmente 22 vulnerabilidades (12 moderadas, 8 altas e 2 críticas), em dependências diretas e transitivas.
- O `firebase-admin` 12.7.0 exigia atualização de versão principal para receber correções de dependências; a versão 14.7.0 exige Node.js 22+ e removeu a API legada por namespace.
- Render está usando Node.js 24.14.1 e o workflow usa Node.js 22, ambos compatíveis com o requisito da versão 14.
- `server/firebaseAdmin.js`, `server/adminRoutes.js` e `server/socketHandler-core.js` foram migrados para `initializeApp`, `cert`, `applicationDefault`, `getAuth`, `getFirestore` e `FieldValue` modulares.
- O workflow foi ajustado para aplicar apenas `npm audit fix` (sem `--force`), executar testes, auditar novamente e salvar o `package-lock.json` atualizado quando houver mudanças.
- Validação concluída: GitHub Actions passou nos cinco testes; o smoke test acessou o site publicado e confirmou `/config.js`, `projectId` e ordem correta dos scripts; `npm audit` retornou 0 vulnerabilidades; Render registrou 0 vulnerabilidades, inicializou Firebase Admin modular e publicou o commit `4e41909` como `Live`. Login e chamadas Firestore com sessão real no navegador continuam pendentes.

## Registro de execução e revisões

Adicionar uma entrada ao concluir cada tarefa ou revisão importante:

| Data | Fase/tarefa | Alterações e arquivos | Testes/revisão | Resultado |
|---|---|---|---|---|
| 21/12/2026 | Fase 0 — levantamento inicial | Análise anterior do repositório | Revisão inicial registrada na conversa; revalidação pendente | Levantamento inicial concluído |
| 21/12/2026 | Fase 1 — correção do cadastro | `client/index.html` e plano mestre | Revisão HTML, deploy Render `live` e cadastro funcional confirmado pelo usuário (`dnsmancini`) | Cadastro corrigido e validado funcionalmente |
| 21/12/2026 | Fase 1 — autenticação Socket.IO | `server/app.js`, `client/socket-auth.js` | Revisão estática confirmou um único fluxo de autenticação; deploy Render iniciado/na fila, sem teste funcional ainda | Correção implementada; aguardando deploy e validação |
| 21/12/2026 | Fase 1 — mão de ferro | `server/game-engine.js`, `tests/mao-de-ferro.test.js`, `.github/workflows/node-tests.yml` | Teste automatizado aprovou cartas reais no servidor, vencedor correto e payload público oculto; Render `Live` | Correção concluída e validada |
| 21/12/2026 | Fase 8 — dependências e segurança | `package.json`, `package-lock.json`, `server/firebaseAdmin.js`, `server/adminRoutes.js`, `server/socketHandler-core.js`, CI | Migração Firebase Admin modular; `npm audit` = 0 vulnerabilidades; 2 testes passaram; Render `Live` no commit `4e41909` | Dependências corrigidas e lockfile publicado |
| 21/12/2026 | Fase 1 — integração de quatro jogadores e reconexão | `tests/socket-lifecycle.integration.test.js` | Simulados quatro sockets autenticados usando handlers reais; sala criada e preenchida, jogo iniciado, jogador da vez desconectado e reconectado sem duplicar assento, estado restaurado e jogada retomada; desconexão em aposta agenda fallback e reconexão substitui o timer; CI 52/52 | Integração no handler validada; ainda não usa transporte Socket.IO real nem espera os 90s de substituição |
| 21/12/2026 | Fase 1 — reconexão e substituição por bot | `server/socketHandler-core.js`, `server/game.js`, `tests/reconnect-lifecycle.test.js` | Corrigida resposta automática em desconexão durante aposta, cancelamento seletivo de timer na reconexão e decisão da Mão de 11; 50/50 testes no CI; deploy Render ainda em processamento | Correções implementadas; simulação integrada com sockets reais pendente |
| 21/12/2026 | Fase 1 — fila de autenticação Socket.IO | `client/socket-auth.js`, `tests/socket-auth-queue.test.js` | 2 testes adicionais passaram: evento pré-conexão é enviado após autenticar; falha libera callback com erro; Render `Live` no commit `2c1dd1e` | Correção publicada; integração de salas/reconexão pendente |
| 21/12/2026 | Fase 1 — smoke test Firebase | `tests/live-config-smoke.test.js`, CI | Site publicado respondeu `/config.js`; projeto Firebase e ordem de scripts confirmados; total de 5 testes passou e auditoria ficou em 0 vulnerabilidades | Configuração publicada confirmada; login/Firestore real pendente |
| 21/12/2026 | Fase 1 — perfil/avatar na mesa e admin | `server/playerProfile.js`, `server/socketHandler-core.js`, `server/game-engine.js`, `client/game.js`, `client/admin.js`, CSS, testes | 12 testes passaram; `node --check` validou scripts; URLs restritas ao Firebase Storage; Render `Live` no commit `4b8de15` | Implementado e publicado; inspeção visual na validação final |
| 21/12/2026 | Fase 8 — regras Firebase Storage | `storage.rules`, `firebase.json`, `.firebaserc`, `tests/storage-rules.test.js` | Regras alinhadas ao upload de avatar e 3 testes estáticos adicionados; aplicação no projeto Firebase ainda não confirmada | Versionado; aguarda deploy de regras |
| 21/12/2026 | Fase 8 — regras Firestore | `firestore.rules`, `tests/firestore-rules.test.js` | Testes confirmaram leitura privada e bloqueio de alterações de moedas/gems/rank/estatísticas; suíte total 18 testes, CI verde | Revisado e coberto; testes de regras no emulador Firebase passaram (21/12/2026, CI run 50899189584: 10/10 cenários); deploy Firebase de produção permanece pendente |
| 21/12/2026 | Fase 8 — atomicidade de saldo e auditoria | `server/adminRoutes.js`, `tests/admin-atomicity.test.js` | 2 testes de atomicidade aprovados; suíte total 20 testes; Render `Live` no commit `f293ef0` | Correção publicada e validada |
| 21/12/2026 | Fase 2 — desempate da terceira rodada | `server/game-engine.js`, `tests/truco-tie-break.test.js` | 3 testes confirmam primeira vitória em empate da terceira, três empates sem ponto e vencedor da terceira quando há decisão; suíte total 23 testes; Render `Live` no commit `161c7ed` | Regra corrigida e publicada |
| 21/12/2026 | Fase 2 — ordem de início após empate entre parceiros | `server/game-engine.js`, `tests/truco-round-starter.test.js` | Teste confirmou que quem jogou primeiro entre os parceiros com maior carta inicia a próxima; suíte 24 testes; Render `Live` no commit `55a6852` | Regra corrigida e publicada |
| 21/12/2026 | Fase 1 — validação da correção da tela inicial | `client/auth/auth.js`, `client/index.html`, `tests/auth-startup.test.js` | 28 testes aprovados; deploy Render `dep-dckjlqfrm9kc73a149kg` em `Live`; usuário confirmou que a tela inicial passou na guia normal | Splash não bloqueia mais a entrada após restauração de sessão; correção validada no navegador |
| 21/12/2026 | Fase 1 — login preso na splash | `client/auth/auth.js`, `client/index.html`, `tests/auth-startup.test.js` | Identificado o caminho de sessão já autenticada: `enterLobby()` não escondia `splashScreen`, que permanecia sobre o lobby. Corrigido para ocultar a splash antes da transição; teste de regressão adicionado. CI/Render e teste na guia normal pendentes. | Correção específica em validação; não considerar resolvido até confirmação funcional |


| 21/12/2026 | Fase 2 — teste de transporte Socket.IO real | `tests/socket-transport.integration.test.js`, `socket.io-client` | Criado teste de integração com servidor Socket.IO em porta local, quatro clientes WebSocket reais, autenticação, criação/entrada na sala, partida, desconexão, autenticação de retorno, restauração de assento e jogada após reconexão. CI run 107 passou; suíte atual aprovada. Novo teste determinístico do timeout de 90s foi adicionado em `tests/socket-lifecycle.integration.test.js` para executar callback de timeout capturado sem esperar 90 segundos; CI run 109 passou: sintaxe, testes e auditoria de dependências concluídos com sucesso. | Transporte real validado no run 107; takeover de bot validado no run 109 (21/12/2026). |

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

| 21/12/2026 | Fase 2 — takeover determinístico após timeout offline | `tests/socket-lifecycle.integration.test.js` | Teste criado: desconecta jogador atual, captura e dispara manualmente o callback real do timeout de 90.000 ms, confirma substituição por bot, mesmo assento, quatro posições e partida ainda ativa. CI run 109 passou (21/12/2026). | Teste passou; takeover após timeout validado deterministicamente, mantendo assento e partida ativa. |

| 21/12/2026 | Fase 8 — compatibilidade de avatar no Firestore | `firestore.rules`, `tests/firestore-rules.test.js` | Corrigida a regra para permitir `avatar: null` somente quando `avatarUrl` é string dentro do limite; teste de regressão incluído; CI runs 114, 115 e 116 concluídos com sucesso; run 114 confirmou 62/62 testes e `npm audit` com 0 vulnerabilidades. Deploy Render do commit de documentação em atualização na última consulta. | Correção versionada e validada na suíte Node; regras ainda não executadas no Firebase Emulator nem aplicadas no projeto de produção |


| 21/12/2026 | Fase 1/8 — fallback de perfil e cache do Auth | `client/auth/auth.js`, `client/index.html`, `tests/auth-startup.test.js` | Corrigida criação alternativa de perfil para incluir `email: auth.currentUser?.email`; corrigida expectativa do teste de cache para `auth.js?v=4`. CI run 50894034204 aprovado: sintaxe, testes automatizados e auditoria de dependências; deploy Render do commit `487d6eb` confirmado como `Live`. | Correções publicadas e validadas na CI; execução real das regras Firebase continua pendente. |


| 21/12/2026 | Fase 8 — validação real das regras Firestore e Storage no emulador | `tests/firebase-rules-emulator.cjs`, `.github/workflows/firebase-rules-emulator.yml`, `firebase.json` | Workflow isolado configurado com Node 22 e Java 25 após identificar requisito da versão atual do Firebase CLI; execução no projeto demo sem acesso à produção. CI run 50899189584 passou com 10/10 testes: perfil próprio válido, saldo adulterado/email incorreto bloqueados, avatar null condicionado a URL, perfil de outro usuário bloqueado, upload JPEG próprio permitido e caminho alheio/tipo errado/arquivo >2 MiB bloqueados. CI padrão run 50899184541 também passou; sintaxe, testes e auditoria do projeto concluídos. | Regras Firestore e Storage exercitadas de verdade no emulador; publicar regras no Firebase real e login/fluxos de perfil em navegador continuam pendentes. |


| 22/12/2026 | Fase 8 — ampliação dos testes de regras Firebase no emulador | `tests/firebase-rules.emulator.cjs`, workflow `.github/workflows/firebase-rules-emulator.yml` | Ampliados de 10 para 17 cenários reais no Emulator: validação de nickname, campos extras, proteção de saldo, leitura individual de avatar, bloqueio de listagem, exclusão de avatar alheio e escrita fora do diretório. CI run 51201202965 passou: **17/17 testes**, 0 falhas. As regras permanecem apenas versionadas e testadas no emulador; não foram aplicadas ao Firebase de produção. | Cobertura de segurança do emulador ampliada e aprovada; aguarda conclusão da CI padrão e validação de login/perfil no navegador. |



| 23/12/2026 | Fase 1/8 — regressão de cadastro e harness de autenticação | `tests/auth-profile.integration.test.js`, `client/auth/auth.js` | O teste falhava porque o harness sobrescrevia listeners `DOMContentLoaded`; agora preserva e executa todos. Commit `3a748e4`; CI padrão run `51313606509` e Firebase Emulator run `51313606447` concluídos com sucesso. | Teste automatizado de falha ao salvar perfil aprovado; login/logout/recuperação e validação real em navegador permanecem pendentes. |
| 22/12/2026 | Fase 1/8 — integração de criação e restauração de perfil | `tests/auth-profile.integration.test.js` | Adicionados testes com o módulo real `client/auth/auth.js` carregado em VM: perfil fallback com campos iniciais corretos e perfil existente restaurado sem sobrescrever moedas, gems, ranking ou estatísticas. CI run 51201600078 passou; CI do emulador run 51201600211 também passou no mesmo commit `579dba5f`. | 2 testes de integração de perfil aprovados e 17/17 regras Firebase no emulador aprovadas. Login real no navegador ainda precisa de validação manual com a conta do usuário; não foi acessada nem alterada. |


| 23/12/2026 | Fase 1 — persistência de sessão (LOCAL/SESSION) | `tests/auth-profile.integration.test.js`, `client/auth/auth.js` | Cobertura adicionada para checkbox marcado selecionando LOCAL, desmarcado selecionando SESSION e falha de `setPersistence` mantendo login com configuração ativa, sem travar botão ou impedir entrada no lobby. A falha é registrada no console. | Testes adicionados; CI deste commit pendente. Persistência após fechar/abrir navegador e fluxo real no site ainda precisam de validação manual. |


| 23/12/2026 | Fase 1 — prevenção de login duplicado | `tests/auth-profile.integration.test.js` | Adicionado teste disparando dois submits simultâneos no formulário e verificando que só uma chamada `signInWithEmailAndPassword` ocorre, botão é reabilitado e lobby é liberado uma vez. | CI do commit `2e27dcd` pendente. Teste real de persistência entre sessões do navegador continua pendente. |


| 23/12/2026 | Fase 1 — troca de conta e sessão Socket.IO | `client/socket-auth.js`, `tests/socket-auth-queue.test.js` | Revisão preventiva identificou que, ao mudar diretamente de usuário Firebase enquanto o socket permanecia autenticado, o listener só reconectava quando o UID era igual; isso podia manter a sessão Socket.IO anterior. Corrigido para reconectar qualquer socket já autenticado ao receber nova identidade/token e adicionada regressão simulando troca de UID e autenticação com o novo usuário. CI do commit ainda pendente. | Correção e teste versionados; aguarda CI. Validação real no navegador continua pendente. |


| 23/12/2026 | Fase 1 — correção de expectativa na regressão de renovação de token | `tests/auth-session-regression.test.js` | CI detectou que um teste estático ainda exigia reconexão somente quando UID era igual, contradizendo a correção preventiva para troca de conta. Atualizada a asserção para validar reconexão de qualquer socket autenticado e renomeado o caso para cobrir renovação de token/identidade. | Teste corrigido; CI do novo commit pendente. |


| 23/12/2026 | Fase 1 — corrida de troca de conta durante obtenção do token | `client/socket-auth.js`, `tests/socket-auth-queue.test.js` | Revisão adicional encontrou uma janela de corrida: a conta podia mudar enquanto `getIdToken()` aguardava e o token da identidade antiga ainda seria enviado. Agora o cliente compara o UID ativo após a resolução do token e reinicia a conexão se a identidade mudou; teste simula token atrasado, troca de usuário e confirma que token antigo não é emitido e novo UID autentica. | Correção validada no commit `3ccbf0f`: CI padrão run `51358476946` e Firebase Emulator run `51358477003` concluídos com sucesso. Token antigo não é emitido e a nova identidade autentica. Validação real no navegador continua pendente. |


| 23/12/2026 | Fase 2 — integridade do matchmaking | `server/socketHandler-core.js`, `tests/socket-lifecycle.integration.test.js` | Corrigida equipe do jogador conforme assento ao entrar por partida aleatória; bloqueada entrada da mesma conta em outra sala, inclusive considerando solicitações pendentes. CI automatizada run `51393041750` e Firebase Emulator run `51393041886` passaram no commit `c35c4cd1e4c9ee2fb4ee2cb61de204a355ac9633`; deploy Render `dep-dcm05ujncjis73bms3qg` está `Live`. | Correções de matchmaking publicadas e validadas; partidas completas e teste manual controlado continuam pendentes. |
| 23/12/2026 | Fase 2 — reconexão após takeover e recuperação total da sala | `server/socketHandler-core.js`, `server/game.js`, `tests/socket-lifecycle.integration.test.js`, `docs/PLANO_EVOLUCAO_TRUCOMANIA.md` | Corrigido vínculo privado `reconnectUid` para restaurar o humano no mesmo assento após substituição por bot; cancelamento de timers do bot; janela adicional de 90 s se todos os humanos ficarem offline. CI commit `4fc7f2b`: workflow automatizado run `51386152208` e Firebase Emulator run `51386152067`, ambos concluídos com sucesso. Render `Live`. | Correção automatizada validada; etapa continua em andamento até validar partida completa e reconexão manual no site. |


| 23/12/2026 | Fase 1 — reconstrução visual da mesa de partida | `client/match-visual-redesign.css`, `client/style.css`, `client/index.html`, `tests/match-visual-structure.test.js`, `client/img/mesa.png` | Segunda calibração visual: substituídos o tampo oval genérico e os gradientes por `client/img/mesa.png`, arte texturizada original com feltro, aro de madeira e fundo; recalibrados centro das cartas, vira, leques, mão do usuário, assentos, placar, histórico, cronômetro e botões para a referência 1536×1024; cache da folha visual invalidado; teste estrutural ampliado. | Em validação: CI e deploy deste commit ainda pendentes. A arte existente é quadrada e está sendo ajustada por escala elíptica; correspondência visual final depende de captura real no navegador e refinamento após comparação. Não marcar como concluída antes da inspeção visual e teste responsivo. |


### Auditoria visual da partida — 23/12/2026

- [~] Refatorar e validar a composição visual da mesa com base na captura real do navegador e na referência aprovada.
  - Inspeção estática confirmou que a tela carrega style-base.css, style-mobile-current.css, game-events.css, match-layer-audit.css e uma camada de redesign com regras repetidas e sobrescritas.
  - Defeitos visíveis na captura: o status "Sua vez!" acumulava em chamadas repetidas porque a função lia textContent e tentava remover marcação HTML; os controles avançavam sobre a mão de cartas; o assento inferior podia ficar encoberto pela mão; o painel de rodada disputava espaço com o jogador lateral.
  - Correção inicial: normalização do status de turno, hierarquia visual própria para o status, redução e reposicionamento da mão, separação dos controles e reposicionamento dos assentos laterais/inferior. Mantidos IDs, classes funcionais, eventos Socket.IO e lógica do motor.
  - Arquivos: client/game.js, client/match-visual-redesign.css, client/style.css, client/index.html, tests/match-visual-structure.test.js.
  - Pendente: CI, deploy Live e comparação com nova captura real em 1600×900; ajustar diferenças restantes antes de marcar como concluído.


### Reconstrução integral da cena visual da partida — 23/12/2026

- [~] Substituir a composição visual fragmentada por uma cena única, responsiva e coordenada.
  - Criado `client/match-scene.css` como camada visual principal nova, com mesa texturizada, moldura, jogadores, avatares, leques de cartas, mão do usuário, cartas jogadas, vira, placar, histórico, cronômetro, indicador de turno, controles de truco e painel de resposta.
  - `client/style.css` deixa de importar as camadas antigas `match-visual-redesign.css` e `match-layer-audit.css`; mantém base, lobby, saída de sala e eventos. A nova cena é carregada por último.
  - Mantidos os IDs e classes funcionais consumidos por `game.js`, `game/table.js`, `game/turn.js` e `game-events.js`. Não houve alteração nas regras, Socket.IO, distribuição de cartas ou lógica do motor.
  - A nova folha inclui composição desktop e adaptação mobile; os quatro naipes e cores vermelha/preta das cartas são preservados.
  - Cache bust atualizado no HTML.
  - Pendente: CI, deploy Live e inspeção visual real. A fidelidade final só será aceita após comparar a captura do navegador com a imagem de referência e ajustar diferenças de escala, textura, iluminação e coordenadas.


| 25/12/2026 | Fase 1 — destaque visual da aposta de Truco | `client/mesa-v2.css`, `client/game.js`, `client/game-events.js`, `client/style.css`, `client/index.html`, `tests/match-visual-structure.test.js` | Painel central com grito dinâmico (TRUCO/SEIS/NOVE/DOZE), tipografia dourada animada, pílula de pontos e botões 3D; anúncio do grito recebe animação letra a letra; barra inferior ocultada durante a resposta; caches invalidados e teste estrutural de regressão adicionado. | Implementação enviada à branch principal; aguarda CI e publicação Render. Inspeção visual real em desktop/mobile permanece necessária. |


| 27/12/2026 | Fase 1 — modal de fim de partida | `client/mesa-v2.css`, `client/game.js`, `client/style.css`, `client/index.html`, `tests/match-visual-structure.test.js` | Modal central cassino dourado/escuro, título dourado na vitória e vermelho na derrota, botões Nova Partida verde e Voltar ao Lobby azul-petróleo, animação de entrada e cronômetro oculto; caches invalidados e teste estrutural adicionado. | Enviado à branch principal; aguarda CI e publicação Render. Inspeção visual desktop/mobile pendente. |


| 27/12/2026 | Fase 1 — fidelidade da carta Vira e cronômetro progressivo | `client/mesa-v2.css`, `client/game.js`, `client/game/turn.js`, `client/style.css`, `client/index.html`, `tests/match-visual-structure.test.js` | Rótulo Vira convertido em texto dourado sublinhado alinhado à borda esquerda da carta vertical; cronômetro circular com anel dourado proporcional aos 25 segundos e sufixo s; anúncio de Truco ocultado durante painel de resposta; caches invalidados e testes estruturais adicionados. | Implementação em validação; CI, publicação Render e inspeção visual real pendentes. |


| 27/12/2026 | Fase 1 — correções de regressão visual e SyntaxError | `client/mesa-v2.css`, `tests/match-visual-structure.test.js`, `client/style.css`, `client/index.html` | Corrigido escape literal que causava SyntaxError no teste; carta Vira restaurada ao tamanho/proporção da mesa e rotação zero; mão do jogador, leque, botões e assento inferior restaurados; toast e anúncio Truco ocultos durante resposta; cache atualizado. | Enviado para main; validação GitHub Actions pendente. |


| 27/12/2026 | Fase 1 — override final de cascata da mesa | `client/mesa-v2.css`, `client/style.css`, `client/index.html`, `tests/match-visual-structure.test.js` | Adicionado override final com alta especificidade para a mão e a Vira. Corrigida a condição de visibilidade para o estado real `.visible` do painel. O indicador `#turnIndicator`, criado diretamente em `document.body`, é ocultado enquanto o painel de resposta estiver aberto. Cache atualizado para mesa v11 e style v83. | Enviado para main; aguardando GitHub Actions. |


| 27/12/2026 | Fase 1 — correção dos seletores e ornamento do painel Truco | `client/mesa-v2.css`, `tests/match-visual-structure.test.js`, `client/style.css`, `client/index.html` | Run #756 apontou duas asserções com versões de cache antigas (HTML e modal final). Atualizadas; override agora usa descendentes `#game #mao` e `#game #vira`, preserva larguras solicitadas e remove bordas/pseudo-elementos do painel de resposta. Cache v12/v84. | Enviado para main; validação GitHub Actions pendente. |


| 27/12/2026 | Fase 1 — acabamento da etiqueta Vira e banner Truco | `client/mesa-v2.css`, `client/game.js`, `tests/match-visual-structure.test.js` | Etiqueta Vira agora usa tipografia dourada de 16px, fundo transparente, sem caixa, sublinhado fino e posicionamento desktop pela borda esquerda. A função posicionarViraLabel remove transformação e posiciona pelo retângulo real da carta. Painel Truco e todos os descendentes perdem bordas esquerdas e pseudo-elementos decorativos. Cache v12/v84 mantido. | Enviado para main; aguardando Actions. |


| 27/12/2026 | Fase 1 — correção do cache visual e status de aposta pendente | `client/game.js`, `client/index.html`, `tests/match-visual-structure.test.js` | Atualizada a versão do HTML para carregar `style.css?v=85` e `game.js?v=19`; placar passa a refletir imediatamente TRUCO/SEIS/NOVE/DOZE enquanto a resposta está pendente e a restauração usa o nível pendente do servidor. Posicionamento do `#viraLabel` reforçado com `position: fixed` e coordenadas reais após renderização. | Correções enviadas para validação; CI, deploy Live e captura real após atualização do navegador pendentes. |


| 27/12/2026 | Fase 1 — recuperação do botão Sair da Sala e robustez dos testes | `client/leave-room.js`, `client/index.html`, `tests/match-visual-structure.test.js` | Botão de saída agora recupera o rótulo e o nome acessível quando o elemento já existe vazio; URL versionada para `leave-room.js?v=3`. Corrigidos padrões regex dos testes de eventos de aposta e coordenadas da Vira. | Aguardando CI e deploy Live. |


| 27/12/2026 | Painel de rodada — quebra responsiva do título e normalização do status | `client/mesa-v2.css`, `client/game.js`, `client/style.css`, `client/index.html`, `tests/match-visual-structure.test.js` | Painel usa largura limitada pelo viewport e título com quebra de linha em desktop/mobile; alinhamento dos elementos internos preservado; normalizador remove sequências repetidas de status; caches atualizados para style.css?v=87, mesa-v2.css?v=15 e game.js?v=20; testes cobrem texto longo e versões atuais. | Aguardando CI e deploy Live. |

| 27/12/2026 | Fase 1 — aplicação dos assets oficiais dos bots e selo Vira | `client/game.js`, `client/index.html`, `client/mesa-v2.css`, `client/style.css`, `tests/match-visual-structure.test.js` | Bots adversários laterais usam `bot esquerda.png` e `bot direita.png`; parceiro superior usa `Bot parceiro.png`; avatares humanos e URLs de foto continuam no fluxo anterior. Rótulo textual Vira substituído por `vira.png`, posicionado acima da carta com alinhamento à esquerda e sombra dourada discreta. Cache atualizado para style.css?v=88, mesa-v2.css?v=16 e game.js?v=21; teste estrutural adicionado. | Aguardando CI, deploy Live e inspeção visual no navegador. |

| 27/12/2026 | Ajuste visual integrado: Vira, bots e painel de rodada | `client/game.js`, `client/index.html`, `client/mesa-v2.css`, `client/style.css`, `tests/match-visual-structure.test.js` | Selo Vira passa a usar a largura real de `#vira`; imagens dos três bots usam altura visual compartilhada e preservam proporções originais; texto de rodada passa a ser mantido em estado próprio e exibido sem corte, com acessibilidade; cache atualizado para style.css?v=89, mesa-v2.css?v=17 e game.js?v=22. | Aguardando CI, deploy e inspeção visual em produção. |

| 27/12/2026 | Cores semânticas do painel de rodada | `client/game.js`, `client/index.html`, `client/mesa-v2.css`, `client/style.css`, `server/socketHandler.js`, `tests/match-visual-structure.test.js` | Texto fixo do painel mantém branco e destaca somente o número em dourado; resultados passam a usar dourado para vitória, branco para derrota e azul para empate; rodada ainda não concluída usa tom neutro; `roundWinners` é incluído no estado de reconexão para restaurar as cores. Cache atualizado para style.css?v=90, mesa-v2.css?v=18 e game.js?v=23. | Aguardando CI, deploy Live e inspeção visual em produção. |
- [x] 27/12/2026 — Resposta ao Truco sem desfoque: removido `backdrop-filter` de `#betResponsePanel`; painel, título, valor e botões agora usam transparências para manter as cartas visíveis. `#viraLabel` voltou a ser texto e usa `rect.left` / `rect.top - 26` após renderização e `requestAnimationFrame`; cache atualizado para `style.css?v=91`, `mesa-v2.css?v=19` e `game.js?v=24`. Testes estruturais atualizados; publicação e validação visual em produção pendentes.
- [x] 29/12/2026 — Aumentada a altura da imagem do bot parceiro (`#p2.player.bot-image-seat`) com `height: clamp(145px, 14vw, 190px)`, largura automática e `object-fit: contain`, preservando a proporção da imagem. Cache de `mesa-v2.css` atualizado para `v=20`; teste estrutural ajustado. CI e publicação Render pendentes.
- [x] 29/12/2026 — Corrigido o dimensionamento efetivo do bot parceiro: o avatar agora tem quadro 132×90 px no desktop, 100×68 px no mobile e 96×64 px em landscape curto; `flex-basis` acompanha a largura e a arte horizontal 3:1 usa `object-fit: cover` com enquadramento central, sem alterar as coordenadas de `#p2`. Cache da folha visual atualizado para `mesa-v2.css?v=22`; testes estruturais ajustados. CI e deploy pendentes.

- [x] 29/12/2026 — Correção do corte lateral da imagem do bot parceiro: removido o enquadramento `object-fit: cover`; o quadro passou a respeitar a proporção original 3:1, com 270×90 px no desktop, 204×68 px em mobile portrait e 192×64 px em landscape curto. O contêiner do assento foi ampliado para comportar a arte sem alterar as coordenadas de `#p2`; cache atualizado para `mesa-v2.css?v=23` e testes estruturais ajustados para exigir imagem completa. CI, deploy e inspeção visual real ainda pendentes.

- [x] 29/12/2026 — Selo gráfico original da Vira restaurado: `#viraLabel` agora contém a imagem `/docs/vira.png?v=1`, com dimensionamento proporcional responsivo e posicionamento pelo retângulo real da carta; removidos os estilos exclusivos do rótulo textual, mantida a carta e o cálculo de coordenadas. Cache atualizado para `style.css?v=92`; testes estruturais atualizados. CI, deploy e inspeção visual em produção pendentes.

- [x] 29/12/2026 — Ajuste do selo gráfico da Vira: removida a largura fixa/responsiva que podia deixar uma área lateral vazia; a imagem passa a usar altura visual de 24px e largura automática, respeitando a proporção intrínseca 2:1 e limitando a largura máxima a 68px. Mantidos o asset original, o alinhamento pela carta e a lógica do jogo. Cache atualizado para `mesa-v2.css?v=24` e `style.css?v=93`; testes estruturais atualizados para validar o selo gráfico e não o antigo texto. CI, deploy e inspeção visual real pendentes.

- [x] 29/12/2026 — Auditoria do quadro vazio junto aos assentos: identificado que `.player .name` recebe sempre a placa preta/dourada mesmo quando o `<span class="name">` está vazio (assento ainda sem nome). Adicionada regra segura `:empty` para ocultar somente a placa sem conteúdo, preservando nome e identidade dos jogadores quando preenchidos. Não removido `#compartilharSala`: seu CSS é legado/inativo no HTML atual e não é a origem de um quadro visível. Cache atualizado para `mesa-v2.css?v=25` e `style.css?v=94`; teste estrutural adicionado. CI/deploy e confirmação visual pendentes.

- [x] 29/12/2026 — Redesenho do botão Sair da Sala: removida a arte PNG grande e o estilo inline que o prendia ao topo; controle compacto com texto legível, fundo translúcido, opacidade discreta e posicionamento no canto inferior esquerdo, respeitando as safe areas em celulares. A ação `leaveRoom`, confirmação e rótulo acessível foram preservados. Caches atualizados para `btn-sair-sala.css?v=4`, `leave-room.js?v=4` e `style.css?v=95`; testes estruturais atualizados. CI, deploy e inspeção visual real pendentes.


- [x] 29/12/2026 — Auditoria de identidade visual da mesa e refinamento do botão Sair: o logo oficial permanece como marca principal, com recorte CSS e posição no canto superior; a mesa já usa feltro escuro, dourado nos destaques, placar e ações de truco. O botão anterior era uma cápsula genérica translúcida com texto/emoji e borda neutra, destoando do tema. Redesenhado como controle compacto em verde-feltro escuro, filete dourado, símbolo SVG de saída/porta e rótulo curto “Sair”; preservados canto inferior esquerdo, safe areas, confirmação, acessibilidade e evento leaveRoom. Caches atualizados para btn-sair-sala.css?v=5, leave-room.js?v=5 e style.css?v=96; teste estrutural atualizado. CI, deploy e inspeção visual real pendentes.


- [x] 29/12/2026 — Auditoria do indicador “Sua vez!”: as regras responsivas alteravam a posição e o tamanho do badge, e o nome do jogador usa placa preta/dourada. Adicionada camada final de CSS com z-index superior, fundo verde-feltro opaco, contorno dourado, largura mínima e sombra de separação para o badge cobrir visualmente a placa “Você”, sem transparência. Preservada a lógica de turno e estado de decisão; cache atualizado para mesa-v2.css?v=26 e style.css?v=97; teste estrutural incluído. CI, deploy e conferência visual real pendentes.


- [x] 29/12/2026 — Revertida a alteração estética do indicador “Sua vez!” após feedback: removida apenas a camada CSS que modificava fundo, contorno, tamanho, sombra e isolamento do badge; aparência original restaurada. Mantida a estrutura/funcionalidade e os caches versionados. O pedido original era somente ajustar posicionamento; qualquer novo ajuste será restrito a coordenadas, sem redesenhar o ícone.


### Auditoria de erros do navegador e lobby — 29/12/2026

- [x] Corrigido o JavaScript inválido gerado na rota `/` por sequências de nova linha que escapavam apenas no template externo; o alerta de sala privada agora mantém `\\n` no script entregue ao navegador. Commit `3a7a6ddd37f56007fe3b0dee1f20dfb6d6e2567d`; Render confirmou deploy `Live`.
- [x] Reavaliados os logs Firebase/Socket.IO informados: Firebase inicializa e encontra a sessão/perfil; avisos de source map bloqueado pela CSP são de depuração do navegador, não falha de execução do Firebase.
- [~] WebSocket encerrado antes do handshake e polling `sid` com HTTP 400 permanecem sem causa confirmada. Código mostra fluxo de renovação de token que desconecta/reconecta; antes de mexer nele, falta reproduzir os erros após o deploy e correlacionar com logs atuais. Não aplicar alteração especulativa para evitar regressão de login, lobby e reconexão.
- [ ] Validar no navegador produção: hard refresh, login, criação de sala pública/privada, entrada por código e reconexão; coletar novos logs se WebSocket/HTTP 400 persistirem.
- [ ] Criar teste automatizado que extraia o script injetado da resposta HTML e valide sintaxe com `node --check`/parser, além de teste para os fluxos de auth/reconnect.

**Status:** correção do SyntaxError em produção; restante da auditoria Socket.IO aguardando evidência atualizada do navegador.

### Auditoria do fluxo Firebase → Socket.IO e criação de sala — 29/12/2026

- [x] Confirmado que Firebase inicializa, o usuário é autenticado e o perfil é carregado; os avisos de source maps `.js.map` são solicitações de depuração bloqueadas pela CSP e não falhas do SDK.
- [x] Identificado que o botão “Criar Sala” podia emitir `createRoom` repetidamente enquanto o evento permanecia na fila de autenticação. O handler do lobby agora bloqueia novas ativações até receber a confirmação/erro do servidor, usa estado interno contra reentrada e informa visualmente “Conectando...”. Em caso de erro, o botão é restaurado; em sucesso, o fluxo segue para a sala.
- [~] Não ampliar `connect-src` para `www.gstatic.com`: isso apenas liberaria mapas de origem do SDK e aumentaria a superfície de conexões sem corrigir comportamento funcional.
- [ ] Validar no navegador real login, clique único em Criar Sala, criação privada/pública e reconexão. Os logs do Render disponíveis nesta auditoria mostram inicialização/deploy, mas não contêm requisições de socket do navegador para confirmar o fluxo de ponta a ponta.
- [ ] Investigar eventual HTTP 400/upgrade WebSocket somente se persistir após o teste com o botão protegido; ainda não há evidência atual suficiente para atribuir a causa ao proxy ou ao Socket.IO.

### Auditoria ampliada de autenticação e transporte — 29/12/2026

- [x] Causa identificada no ciclo `onIdTokenChanged`: o Firebase dispara esse observador também quando renova o token da mesma conta; o cliente desconectava/reconectava o Socket.IO em toda renovação, interrompendo polling/WebSocket e podendo deixar `leaveRoom`/ações da mesa sem transporte estável.
- [x] Corrigido: renovação de token da mesma UID não reinicia o socket já autenticado. Troca real de conta ainda cria uma conexão nova para impedir reutilização da identidade anterior.
- [x] Corrigido o estado inicial: `currentUser` temporariamente nulo durante restauração da persistência agora mantém a fila protegida aguardando `onIdTokenChanged`, em vez de falhar eventos prematuramente.
- [x] Cache do `socket-auth.js` atualizado para `v=2`.
- [ ] Validar CI e Render; testar login persistido, renovação de token, lobby, criação/entrada de sala, mesa, saída voluntária e reconexão após queda de rede.
- [ ] Source maps Firebase: avisos CSP não afetam autenticação; manter bloqueio e não liberar `www.gstatic.com` em `connect-src` sem necessidade funcional.


## Auditoria de criação de sala — 29/12/2026

- [x] Confirmado que o cliente envia o formato de payload aceito pelo evento `createRoom` do servidor.
- [x] Identificado que eventos protegidos podiam permanecer indefinidamente na fila enquanto a sessão Firebase não fosse restaurada, mantendo o botão em “Conectando...”.
- [x] Adicionado prazo de 15 segundos para eventos protegidos aguardando autenticação; ao expirar, o evento é removido da fila e o callback recebe erro, sem criar uma sala atrasada depois.
- [x] Adicionada validação defensiva da resposta de criação: a interface só entra na sala quando o servidor retorna um `roomCode`.
- [ ] Validar testes automatizados e confirmar o deploy de produção.
- [ ] Testar no navegador a criação de sala com bots e sem bots, além de falha/atraso de autenticação.


### Correção da corrida de restauração Firebase após F5 — 29/12/2026

- [x] Causa provável confirmada no cliente: o observador `onIdTokenChanged` tratava qualquer `null` inicial como logout, limpava a fila protegida e desconectava o Socket.IO antes de confirmar que a persistência Firebase havia terminado de restaurar a sessão.
- [x] Adicionado observador `onAuthStateChanged` como confirmação de inicialização da sessão. Estado nulo do token só é tratado como logout depois dessa confirmação; a sessão restaurada autentica o socket e libera a fila sem exigir segundo clique.
- [x] Adicionados testes para o estado nulo inicial, restauração de usuário persistido e logout real.
- [x] Atualizado cache de `socket-auth.js` para `v=3`.
- [ ] Aguardar CI e deploy; validar no navegador com F5 repetido e sessão persistida.

### Correção de sessão após partida e F5 no lobby — 29/12/2026

- [x] Identificado que o callback nulo de onIdTokenChanged podia duplicar/chegar fora de ordem em relação ao observador principal onAuthStateChanged; agora o observador de estado é a fonte única para confirmar logout quando disponível.
- [x] Protegido o estado restaurado: callback nulo atrasado não invalida usuário que já está em auth.currentUser.
- [x] Corrigido o caso de socket desconectado: evento protegido emitido com sessão Firebase ativa agora reabre o Socket.IO, em vez de deixar createRoom aguardando indefinidamente até expirar.
- [x] Quando não existe sessão ou o servidor rejeita a autenticação, o cliente emite truco-auth-required; a tela de login oculta o lobby e a mesa antigos, evitando que o usuário continue clicando em ações protegidas sem autenticação.
- [x] Cache de socket-auth.js atualizado para v=4.
- [x] Adicionados testes para reconexão de socket desconectado, callback nulo atrasado e tratamento de sessão ausente.
- [ ] Validar a suíte automatizada completa: a execução anterior tinha 14 falhas, incluindo testes de autenticação desatualizados e testes visuais com versões antigas de CSS; corrigir todas as falhas confirmadas sem mascarar regressões.
- [ ] Confirmar deploy Render Live e repetir no navegador: terminar partida, F5 no lobby, confirmar restauração do login e criar sala com um único clique.


### Auditoria do primeiro clique após F5 em janela anônima — 29/12/2026

- [x] Identificada duplicidade concreta: `client/game.js` registrava o clique de Criar Sala e `server/app.js` injetava um segundo script que sobrescrevia o manipulador, além de registrar outro `onAuthStateChanged` e repetir ouvintes Socket.IO.
- [x] Removido o script legado injetado na resposta HTML. A rota inicial agora entrega apenas o HTML com metadados; não compete mais com os módulos do cliente.
- [x] Removido o ouvinte Socket.IO duplicado de `authenticated` em `socket-auth.js`: a fila agora só é liberada pelo callback confirmado da autenticação; o evento continua sendo usado separadamente pelo lobby para a interface de retorno à partida.
- [x] Removido o interceptador `socket.emit` de `game-events.js`, que era ignorado pela fila; o código da sala agora é registrado explicitamente pelos callbacks de criar/entrar/partida aleatória e pela restauração da partida.
- [x] Centralizadas em `client/game.js` as ações de criar sala, entrar por código, partida aleatória e retorno à partida; o botão de criação bloqueia cliques duplicados e recupera o estado após a resposta.
- [x] Padronizado o erro de sessão com código `AUTH_REQUIRED`; a interface não mostra alerta redundante quando a ação protegida exige autenticação.
- [x] Adicionada recuperação controlada de ID token: se a primeira validação do Socket.IO for recusada, o cliente tenta uma única renovação com `getIdToken(true)` antes de encaminhar ao login; a rejeição inicial não dispara logout prematuro. O servidor registra o código/motivo da falha sem registrar o token. O timeout de autenticação não dispara uma segunda tentativa concorrente, e o prazo da fila foi ampliado para 22 segundos para cobrir a recuperação controlada. Se a fila atingir o limite, o cliente agora recebe `AUTH_REQUIRED` e é encaminhado ao login, sem alerta genérico nem lobby preso. A conexão pendente é cancelada para impedir que uma autenticação tardia reabra o fluxo após o redirecionamento.
- [x] O servidor agora emite `authError` também quando uma ação protegida chega sem identidade válida, inclusive quando existe callback; a interface recebe o evento e encaminha ao login.
- [x] Cache atualizado: `game.js?v=26`, `socket-auth.js?v=11` e `game-events.js?v=7`, evitando reutilização de módulos anteriores após a consolidação.
- [x] Criado `tests/lobby-auth-flow.test.js` para impedir a volta da injeção duplicada, validar o único manipulador de Criar Sala e preservar o retorno à partida.
- [x] Suíte completa aprovada no GitHub Actions: **163 testes aprovados, 0 falhas** (run `52581766190`, commit `f682476f`).
- [x] Regras Firebase aprovadas no emulador (run `52581766263`, commit `f682476f`).
- [x] Deploy Render `dep-dcpvcsbqlpks73bu1vm0` confirmado como **Live** no commit `f682476f`.

- [ ] Validar no Chrome anônimo: terminar partida → F5 no lobby → clicar uma vez em Criar Sala. Confirmar que cria a sala no primeiro clique; se a sessão estiver realmente inválida, deve abrir o login sem alerta enganoso.

 
### Balões de Truco nos três assentos remotos — 29/12/2026

- [x] Confirmar no repositório as três artes originais: esquerda, direita e superior; manter os arquivos em `docs/` sem duplicar ou mover.
- [x] Reutilizar os quatro assentos e a rotação real do cliente: esquerda `#p1` (índice relativo 3), direita `#p3` (índice 1), superior `#p2` (índice 2); não criar elementos de jogador duplicados no HTML.
- [x] Criar os balões dinamicamente com as três imagens correspondentes, texto seguro via `textContent`, acessibilidade e timers independentes por posição.
- [x] Exibir para qualquer participante remoto, bot ou jogador humano, identificando o assento a partir do índice do desafiante e da rotação local; o jogador da posição inferior não recebe balão remoto.
- [x] Integrar `betCalled`, `betRaised` e restauração `gameStateRestore.betState`; atualizar o texto para TRUCO, SEIS, NOVE ou DOZE e respectivos pontos.
- [x] Ocultar os três balões ao aceitar, encerrar/iniciar mão, entrar em Mão de 11 ou encerrar partida; manter o painel de resposta existente independente.
- [x] Aplicar posicionamento e animação específicos para a ponta superior, brilho no avatar e ajustes responsivos; invalidar caches para `style.css?v=101`, `mesa-v2.css?v=30` e `game.js?v=30`.
- [x] Atualizar teste estrutural para verificar as três artes, posições, rotação, eventos e compatibilidade com bots e humanos.
- [x] Suíte completa aprovada no GitHub Actions: 164 testes aprovados, 0 falhas (run `52587152518`, commit `d119a3c4`).
- [x] Regras Firestore e Storage aprovadas no Firebase Emulator (run `52587152695`, commit `d119a3c4`).
- [x] Deploy Render `dep-dcpvqoou01pc73difk10` confirmado como **Live** no commit `d119a3c4`.
- [ ] Inspecionar visualmente os três balões em desktop e celular; confirmar ponta, posição, proporção e texto na mesa real.

### Hierarquia dos balões e remoção do grito central — 29/12/2026

- [x] Corrigir a hierarquia de camadas: a mesa ativa fica acima dos elementos externos, os assentos que anunciam Truco sobem acima dos painéis e os balões ficam acima do painel de resposta; a tela final permanece na camada superior.
- [x] Mover o log de ações para dentro de `#gameWrapper`, preservando sua visibilidade e mantendo-o abaixo dos balões; evitar que a elevação da mesa esconda o log.
- [x] Remover a criação e os gatilhos do anúncio grande de Truco no centro; manter o registro de ações, os sons e os controles ACEITAR, AUMENTAR e CORRER.
- [x] Atualizar caches para `style.css?v=102`, `mesa-v2.css?v=31` e `game-events.js?v=8`; adicionar testes para camadas, log e ausência do anúncio central.
- [x] Suíte automatizada aprovada: **164 testes aprovados, 0 falhas** (run `52596586110`).
- [x] Regras Firestore e Storage aprovadas no Firebase Emulator (run `52596586099`).
- [x] Deploy Render `dep-dcq0ji2rj3oc73a8uuj0` confirmado como **Live** no commit `4f6f685b`.
- [ ] Inspecionar visualmente em desktop e celular se os três balões ficam acima do log e do painel de resposta sem cobrir os botões de decisão nem a tela final.


### Artes oficiais nos botões de resposta ao Truco — 29/12/2026

- [x] Reutilizar as imagens existentes em `docs/aceitar truco.png` e `docs/aceitar seis.png`, sem duplicar ou mover arquivos.
- [x] O botão ACEITAR alterna para a arte “aceitar truco” quando a aposta pendente é TRUCO e para “aceitar seis” quando a aposta pendente é SEIS (retruco).
- [x] Preservar a ação original `respondBet: accept`, o botão AUMENTAR e o botão CORRER; para apostas de NOVE/DOZE, manter o rótulo textual ACEITAR para não exibir uma arte com pontuação incorreta.
- [x] Adicionar texto alternativo e rótulo acessível dinâmico, com fallback textual se não houver arte específica.
- [x] Atualizar caches para `style.css?v=106`, `mesa-v2.css?v=35` e `game.js?v=34`; adicionar teste estrutural de assets, mapeamento e preservação da ação.
- [x] Auditoria após falha visual: removidos fundo verde, borda, sombra e dimensões fixas do botão quando a arte está ativa; a imagem passa a respeitar proporção intrínseca e tem fallback textual no erro de carregamento. URL versionada das duas artes atualizada para `v=2`.
- [ ] Corrigir o mapeamento da arte “aceitar seis”: exibi-la no botão de aumento para SEIS, preservando ACEITAR e CORRER.\n- [ ] Executar suíte completa e Firebase Emulator; corrigir qualquer falha antes de encerrar a etapa.
- [ ] Confirmar deploy Render Live e inspecionar visualmente os dois estados do botão em desktop e celular.


- [x] 29/12/2026 — Reposicionados os botões de ação TRUCO e CORRER em telas móveis para o espaço livre entre as cartas jogadas na mesa e a mão inferior: retrato usa afastamento responsivo de 104–132 px mais safe area; landscape curto usa 58–76 px mais safe area. Desktop mantém a posição já estabelecida. Dimensões, alinhamento horizontal, estados de visibilidade e ações dos botões preservados. Cache atualizado para mesa-v2.css?v=43 e style.css?v=111; teste estrutural de regressão incluído. CI e deploy pendentes.

- [x] 29/12/2026 — Unificado o alinhamento vertical de **todos os controles de aposta**: botão TRUCO, botão CORRER e painel de resposta com ACEITAR, AUMENTAR/SEIS e demais ações. O painel deixa de ficar centralizado no meio da tela e passa a ocupar a mesma faixa vertical dos botões principais em desktop, celular retrato e landscape curto. Mantidos centro horizontal, dimensões e proporção das artes, espaçamento e ações originais. Cache atualizado para mesa-v2.css?v=44 e style.css?v=112; teste estrutural cobrindo todos os grupos e orientações incluído. CI e deploy pendentes.


- [x] 29/12/2026 — Limpeza visual do assento inferior: ocultados somente o avatar e o nick “Você” do jogador local; mantido o elemento `#p0` para preservar eventos, atualização de estado e indicadores, sem tocar nas cartas, no badge de turno ou nos outros três assentos. Cache atualizado para `mesa-v2.css?v=45` e `style.css?v=113`; teste estrutural de regressão incluído. CI, Firebase Emulator e deploy pendentes.


### Correção do botão Sair aparecendo na autenticação — 29/12/2026

- [x] Corrigido o controle de visibilidade: “Sair da sala” só aparece quando a mesa está ativa e splash, autenticação e lobby estão ocultos.
- [x] Observação reativa de mudanças de classe/estilo nas telas para esconder o botão também nas transições login, cadastro, recuperação de senha e lobby, sem depender de recarregar a página.
- [x] Quando oculto, botão sai da navegação por teclado e recebe `aria-hidden`; aparência, confirmação e evento `leaveRoom` preservados.
- [x] Cache atualizado para `leave-room.js?v=6`; teste estrutural de regressão incluído.
- [ ] Executar suíte completa e Firebase Emulator; corrigir falhas encontradas.
- [ ] Confirmar deploy Render Live e validar login, lobby, início de partida e saída da sala no navegador.


- [x] 29/12/2026 — Correção complementar do botão Sair: causa identificada na cascata CSS (`display:inline-flex!important` sobrepondo o `display:none` inline). Adicionado seletor `#btnSairSala[hidden]` com ocultação prioritária; JavaScript sincroniza `hidden` e `display` com prioridade `important`. Cache de `btn-sair-sala.css` atualizado para v6 e `leave-room.js` para v7; teste de regressão ampliado.
- [ ] Executar suíte completa e Firebase Emulator; corrigir eventuais falhas.
- [ ] Confirmar deploy Render Live e validar que o botão não aparece no login/lobby e aparece durante partida.


### Auditoria da interação das cartas com mouse — 29/12/2026

- [x] Mapeado o fluxo real: primeiro clique seleciona/eleva a carta; segundo clique na carta selecionada solicita a jogada; pressão contínua de 900 ms alterna a carta encoberta (fora da Mão de Ferro); arraste com deslocamento superior a 12 px até a mesa solicita a jogada.
- [x] Confirmado que o cliente só emite a carta quando o estado local confirma a vez do jogador e não há decisão/resposta pendente; o motor do servidor valida novamente turno, fase e identidade da carta.
- [x] Corrigida a cascata responsiva que podia sobrescrever a elevação da carta selecionada no desktop. Hover, seleção e arraste agora têm transformações explícitas para cada posição da mão, sem alterar o tamanho, proporção ou recorte de 60% das cartas.
- [x] Adicionado cursor de interação, prevenção de seleção/arraste nativo do navegador e feedback visual dedicado durante o arraste.
- [x] Ignorados cliques de botão secundário e ponteiros simultâneos; sincronizado aria-pressed ao selecionar, limpar seleção e virar a carta.
- [x] Eliminado conflito entre pressão longa e arraste: depois de virar a carta, mover o ponteiro não inicia uma jogada acidental.
- [x] Cache atualizado para game.js?v=36, game-events.js?v=12, mesa-v2.css?v=46 e style.css?v=114.
- [x] Testes de regressão adicionados para gesto primário, seleção/segundo clique, pressão longa, arraste, bloqueio fora da vez, validação do servidor, feedback visual e Mão de Ferro.
- [x] Suíte automatizada concluída: 179 testes aprovados, 0 falhas. Firebase Emulator também aprovado.
- [x] Deploy Render confirmado como Live no commit b84d52215f4d889801009fa57a0149e06ddfd6b6.
- [ ] Validação física com mouse no navegador: hover nas três cartas, seleção individual, segundo clique, arraste para a mesa, clique direito, turno adversário, resposta ao Truco e Mão de Ferro.\n\n### Correção do virar/encobrir carta e fundo branco — 31/12/2026\n\n- [x] Auditoria confirmou que o gesto de pressão longa alternava a classe `.virada` e apagava o conteúdo HTML da face, mas o CSS da mão mantinha `background:#fbf8ef`; por isso a carta ficava branca em vez de mostrar o verso.\n- [x] Adicionado estilo prioritário para `.playerCard.virada` com o asset original `/docs/fundo.png?v=5`, cobrindo a superfície branca sem alterar tamanho, proporção, posição ou comportamento de seleção. Ao desvirar, a classe sai e a face salva é restaurada.\n- [x] Cache de `mesa-v2.css` atualizado para v47; teste estrutural cobre classe de virada e imagem de verso.\n- [ ] Executar CI, Firebase Emulator e confirmar Render Live.\n- [ ] Validar com mouse físico: pressionar 900 ms para encobrir, confirmar verso (sem branco), pressionar novamente para mostrar a face e depois jogar a carta.


### Correção complementar do verso branco nas cartas já jogadas na mesa — 31/12/2026

- [x] Identificada a diferença estrutural: cartas na mão são `.playerCard`, enquanto cartas jogadas usam `.cartaMesa` com um elemento interno `.carta.virada`; a regra anterior só cobria a mão.
- [x] Aplicada a arte original `/docs/fundo.png?v=6` também ao elemento interno de cartas encobertas na mesa, mantendo face descoberta e dimensões/posicionamento intactos.
- [x] Cache de CSS atualizado para `mesa-v2.css?v=48`.
- [ ] CI, Firebase Emulator e deploy Render Live pendentes de confirmação.
- [ ] Validar no navegador: encobrir na mão, jogar encoberta e confirmar que o verso permanece visível na mesa.


### Sistema de sinais privados entre parceiros — 31/12/2026

- [x] Reaproveitados os cinco PNGs existentes em `docs`: Zap, Copas, Espadas, Ouros e Três; nenhuma arte substituta foi criada.
- [x] Adicionado o botão oficial `Botao Sinais.png` ao lado de CORRER e painel de seleção com as cinco imagens.
- [x] Implementado evento Socket.IO `sendSignal` com autenticação, limite de frequência, lista permitida e validação do estágio/turno no servidor.
- [x] O servidor envia `privateSignal` somente ao remetente e ao parceiro humano; parceiro bot não recebe evento, adversários não recebem evento e o sinal não entra no estado público da partida.
- [x] A posição visual é calculada por destinatário (assento relativo), respeitando a rotação da mesa.
- [x] Confirmação visual no remetente e no parceiro por 3 segundos; um novo sinal no mesmo assento substitui o anterior.
- [x] Botão acompanha a disponibilidade dos controles normais ou de resposta ao Truco; painel fecha ao clicar fora, pressionar Esc ou perder os controles.
- [x] Criados testes estruturais em `tests/game-signals.test.js` para privacidade, validação, assets, temporizador e fechamento do painel.
- [ ] Executar suíte Node completa e CI do GitHub Actions.
- [ ] Confirmar deploy Render Live.
- [ ] Validar em duas contas reais: remetente/parceiro veem o sinal, adversários não recebem evento; testar os quatro assentos, troca rápida de sinais, resposta ao Truco e parceiro bot.
