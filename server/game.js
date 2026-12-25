const { Game4P: BaseGame4P } = require('./game-engine');
const { cardStrength } = require('./utils');
const { shouldCallBet, respondBet: chooseBotBet } = require('./bot');

const NUM_PLAYERS = 4;
const ROUND_DISPLAY_MS = 3200;
const DECISION_TIMEOUT = 25000;

class Game4P extends BaseGame4P {
  playCard(playerIndex, card) {
    if (this.maoDeFerro && this.players[playerIndex]?.isBot) {
      const hand = this.hands[playerIndex] || [];
      if (!hand.length) return false;
      const randomIndex = Math.floor(Math.random() * hand.length);
      return super.playCard(playerIndex, hand[randomIndex]);
    }

    if (this.maoDeFerro && card && Number.isInteger(card.blindIndex)) {
      const hand = this.hands[playerIndex] || [];
      const index = card.blindIndex;
      if (index < 0 || index >= hand.length) return false;
      return super.playCard(playerIndex, hand[index]);
    }

    const partnerIndex = (playerIndex + 2) % 4;
    const partnerIsBot = this.players[partnerIndex]?.isBot === true;

    if (
      this.players[playerIndex]?.isBot &&
      partnerIsBot &&
      this.turnStage === 'play' &&
      !this.betState &&
      !this.maoDe11 &&
      !this.maoDeFerro
    ) {
      const context = {
        hand: this.hands[playerIndex] || [],
        vira: this.vira,
        handValue: this.handValue,
        maoDe11: this.maoDe11,
        playerIndex,
        scores: this.scores,
        setWins: this.setWins,
        roundWins: this.roundWins,
        currentRound: this.currentRound,
        roundCards: this.roundCards,
        turnStage: this.turnStage,
        betState: this.betState,
        style: this.players[playerIndex]?.style
      };
      const betType = shouldCallBet(
        context.hand,
        context.vira?.rank,
        this.handValue,
        false,
        context
      );

      if (betType && this.callBet(playerIndex, betType)) return true;
    }

    return super.playCard(playerIndex, card);
  }

  scheduleMaoDe11Decision() {
    if (this.turnStage !== 'mao11Decision' || !this.maoDe11 || this.maoDe11DecisionMade) return;
    const team = this.maoDe11Team;
    const teamPlayers = [team, team + 2];
    if (teamPlayers.every(index => this.players[index]?.isBot)) {
      return this.respondMaoDe11(teamPlayers[0], 'play');
    }

    const humanPlayers = teamPlayers.filter(index => this.players[index] && !this.players[index].isBot);
    // A decisão pertence aos humanos enquanto algum integrante da equipe estiver online.
    // O fallback automático só deve agir quando todos os humanos da equipe estiverem offline.
    if (humanPlayers.some(index => this.players[index].online !== false)) return;
    const decisionPlayer = humanPlayers.find(index => this.players[index].online === false);
    if (decisionPlayer === undefined) return;
    const decisionPlayerId = this.players[decisionPlayer]?.id;

    if (this.offlineActionTimer) clearTimeout(this.offlineActionTimer);
    this.offlineActionTimer = setTimeout(() => {
      this.offlineActionTimer = null;
      if (this.turnStage !== 'mao11Decision' || !this.maoDe11 || this.maoDe11DecisionMade) return;
      const player = this.players[decisionPlayer];
      if (!player || player.isBot || player.id !== decisionPlayerId || player.online !== false) return;
      this.respondMaoDe11(decisionPlayer, 'play');
    }, DECISION_TIMEOUT);
  }

  scheduleOfflineResponse() {
    if (this.turnStage !== 'respond' || !this.betState) return;
    if (this.offlineActionTimer) clearTimeout(this.offlineActionTimer);

    const responderTeam = this.betState.responderTeam;
    const teamPlayers = [responderTeam, responderTeam + 2];
    const botResponder = teamPlayers.find(index => this.players[index]?.isBot);
    const humanPlayers = teamPlayers.filter(index => this.players[index] && !this.players[index].isBot);
    const hasOnlineHumanResponder = humanPlayers.some(index => this.players[index].online !== false);

    // Se o parceiro humano está desconectado, o bot da mesma equipe precisa
    // responder usando a própria mão, sem assumir as cartas do parceiro.
    if (botResponder !== undefined && humanPlayers.length > 0 && !hasOnlineHumanResponder) {
      const pendingBet = this.betState;
      this.offlineActionTimer = setTimeout(() => {
        this.offlineActionTimer = null;
        if (this.turnStage !== 'respond' || this.betState !== pendingBet) return;
        const bot = this.players[botResponder];
        if (!bot?.isBot) return;
        const context = {
          hand: this.hands[botResponder] || [],
          vira: this.vira,
          handValue: this.handValue,
          maoDe11: this.maoDe11,
          betState: this.betState,
          playerIndex: botResponder,
          scores: this.scores,
          setWins: this.setWins,
          roundWins: this.roundWins,
          currentRound: this.currentRound,
          roundCards: this.roundCards,
          turnStage: this.turnStage,
          style: bot.style
        };
        const action = chooseBotBet(context.hand, this.vira?.rank, pendingBet.level, context);
        if (action) {
          this.respondBet(botResponder, action);
          this.checkBotResponse?.();
          this.checkBotTurn?.();
        }
      }, 700);
      return;
    }

    // Com um humano conectado na equipe, a decisão continua sendo dele.
    if (botResponder !== undefined && hasOnlineHumanResponder) return;
    if (humanPlayers.length === 0) return;

    const responsePlayer = humanPlayers.find(index => this.players[index].online === false);
    if (responsePlayer === undefined) return;
    const responsePlayerId = this.players[responsePlayer]?.id;
    const pendingBet = this.betState;
    this.offlineActionTimer = setTimeout(() => {
      this.offlineActionTimer = null;
      if (this.turnStage !== 'respond' || this.betState !== pendingBet) return;
      const p = this.players[responsePlayer];
      if (!p || p.isBot || p.id !== responsePlayerId || p.online !== false) return;
      const context = {
        hand: this.hands[responsePlayer] || [],
        vira: this.vira,
        handValue: this.handValue,
        maoDe11: this.maoDe11,
        betState: this.betState,
        playerIndex: responsePlayer,
        scores: this.scores,
        setWins: this.setWins,
        roundWins: this.roundWins,
        currentRound: this.currentRound,
        roundCards: this.roundCards,
        turnStage: this.turnStage,
        style: p.style
      };
      const action = chooseBotBet(context.hand, this.vira?.rank, pendingBet.level, context);
      if (action) this.respondBet(responsePlayer, action);
    }, DECISION_TIMEOUT);
  }

  scheduleOfflineTurn() {
    if (this.checkBotTurn && this.players[this.currentPlayer]?.isBot) {
      this.checkBotTurn();
      return;
    }
    return super.scheduleOfflineTurn();
  }

  advanceToNextHand() {
    this.turnStage = 'handTransition';
    return super.advanceToNextHand();
  }

  resolveRound() {
    const round = this.roundCards[this.currentRound] || [];
    let maxStrength = -Infinity;

    for (const card of round) {
      if (card && !card.covered) maxStrength = Math.max(maxStrength, cardStrength(card, this.vira.rank));
    }

    const strongestPlayers = [];
    for (let i = 0; i < NUM_PLAYERS; i++) {
      const card = round[i];
      if (card && !card.covered && cardStrength(card, this.vira.rank) === maxStrength) strongestPlayers.push(i);
    }

    const strongestTeams = [...new Set(strongestPlayers.map(i => i % 2))];

    // Quando dois jogadores da mesma equipe empatam na maior carta,
    // quem venceu a rodada para efeito de saída da próxima é quem jogou
    // primeiro entre os empatados. Isso evita trocar o starter para o
    // parceiro apenas por causa do índice do jogador.
    let winnerPlayer = -1;
    if (strongestTeams.length === 1 && strongestPlayers.length > 0) {
      const starter = this.roundStarter;
      for (let offset = 0; offset < NUM_PLAYERS; offset++) {
        const candidate = (starter - offset + NUM_PLAYERS) % NUM_PLAYERS;
        if (strongestPlayers.includes(candidate)) {
          winnerPlayer = candidate;
          break;
        }
      }
    }

    const winnerTeam = winnerPlayer === -1 ? -1 : winnerPlayer % 2;

    this.roundWinners[this.currentRound] = winnerTeam;
    if (winnerTeam !== -1) this.roundWins[winnerTeam]++;

    this.emit('roundResult', { round: this.currentRound, winner: winnerPlayer }, 'all');

    if (this.currentRound === 1) {
      const first = this.roundWinners[0];
      const second = this.roundWinners[1];

      if (first === -1 && second !== -1) return this.endHand(second);
      if (first !== -1 && second === -1) return this.endHand(first);
      if (first !== -1 && first === second) return this.endHand(first);
    }

    if (this.roundWins[0] >= 2 || this.roundWins[1] >= 2) {
      return this.endHand(this.roundWins[0] >= 2 ? 0 : 1);
    }

    if (this.currentRound >= 2) {
      const winningTeam = winnerTeam !== -1
        ? winnerTeam
        : (this.roundWinners[0] !== -1 ? this.roundWinners[0] : this.roundWinners[1]);
      return this.endHand(winningTeam ?? -1);
    }

    this.currentRound++;
    this.playersInRound = 0;

    // O jogador que efetivamente venceu a rodada começa a próxima.
    // Em empate de maior carta na mesma equipe, o desempate acima usa a ordem
    // real de jogo, preservando exatamente quem fez a última rodada.
    const nextRoundStarter = winnerPlayer !== -1 ? winnerPlayer : this.roundStarter;
    this.roundStarter = nextRoundStarter;
    this.currentPlayer = nextRoundStarter;

    if (this.offlineActionTimer) {
      clearTimeout(this.offlineActionTimer);
      this.offlineActionTimer = null;
    }
    if (this.roundTransitionTimer) clearTimeout(this.roundTransitionTimer);

    this.turnStage = 'roundTransition';
    this.roundTransitionTimer = setTimeout(() => {
      this.roundTransitionTimer = null;
      if (this.currentRound < 1 || this.turnStage !== 'roundTransition') return;
      this.turnStage = 'play';
      this.emit('turn', { currentPlayer: this.currentPlayer }, 'all');
      this.scheduleOfflineTurn();
    }, ROUND_DISPLAY_MS);
  }
}

module.exports = { Game4P };