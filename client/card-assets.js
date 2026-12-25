/* Assets visuais originais extraídos da referência do TrucoMania. */
(function (global) {
 'use strict';
 const ROOT='/assets/mesa-truco/';
 const ASSETS=Object.freeze({
  reference:ROOT+'Imagem do ChatGPT 23 de dez. de 2026, 16_22_25.png',
  logo:ROOT+'logo_trucomania.png',roundPanel:ROOT+'painel_rodada_2_de_3.png',
  roomLabel:ROOT+'etiqueta_sala_72834.png',partnerAvatar:ROOT+'avatar_bot_parceiro.png',
  leftOpponentAvatar:ROOT+'avatar_bot_adversario_esq.png',rightOpponentAvatar:ROOT+'avatar_bot_adversario_dir.png',
  currentPlayerAvatar:ROOT+'avatar_voce_sua_vez.png',trucoButton:ROOT+'botao_truco.png',
  fleeButton:ROOT+'botao_correr.png',scoreboard:ROOT+'placar_nos_eles.png',actionLog:ROOT+'painel_log_acoes.png',
  timer:ROOT+'timer_18s.png',viraLabel:ROOT+'vira_label.png',stackedBotHands:ROOT+'maos_bots_empilhadas.png',
  cardBack:ROOT+'carta_costas_individual.png',
  played7Clubs:ROOT+'carta_7_paus.png',playedQueenDiamonds:ROOT+'carta_Q_ouros.png',
  playedJackSpades:ROOT+'carta_J_espadas.png',played10Hearts:ROOT+'carta_10_copas.png',
  vira2Clubs:ROOT+'carta_vira_2_paus.png',handAceSpades:ROOT+'carta_A_espadas.png',
  handKingHearts:ROOT+'carta_K_copas.png',hand10Spades:ROOT+'carta_10_espadas.png'
 });
 const CARD_ASSETS=Object.freeze({
  '7:paus':ASSETS.played7Clubs,'Q:ouros':ASSETS.playedQueenDiamonds,
  'J:espadas':ASSETS.playedJackSpades,
  '2:paus':ASSETS.vira2Clubs,'A:espadas':ASSETS.handAceSpades,
  'K:copas':ASSETS.handKingHearts,
 });
 const DECK_RANKS=Object.freeze(['4','5','6','7','Q','J','K','A','2','3']);
 const CARD_SPRITE=Object.freeze({
  image:'https://raw.githubusercontent.com/DnsMancini/TrucoMania/main/docs/cartas%20baralho.png',
  width:1360,height:756,cardWidth:112,cardHeight:160,
  originX:41,originY:34,columnGap:16,rowGap:16,marginRight:55,marginBottom:34,
  suitRows:Object.freeze({ouros:0,espadas:1,copas:2,paus:3})
 });
 global.TRUCOMANIA_ASSETS=Object.freeze({ASSETS,CARD_ASSETS,DECK_RANKS,CARD_SPRITE});
})(window);
