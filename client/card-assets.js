/* Assets visuais originais extraídos da referência do TrucoMania. */
(function (global) {
 'use strict';
 const ROOT='/assets/mesa-truco/';
 const ASSETS=Object.freeze({
  trucoButton:ROOT+'botao_truco.png',
  fleeButton:ROOT+'botao_correr.png',
  cardBack:ROOT+'carta_costas_individual.png'
 });
 const CARD_ASSETS=Object.freeze({
  '7:paus':ASSETS.played7Clubs,'Q:ouros':ASSETS.playedQueenDiamonds,
  'J:espadas':ASSETS.playedJackSpades,
  '2:paus':ASSETS.vira2Clubs,'A:espadas':ASSETS.handAceSpades,
  'K:copas':ASSETS.handKingHearts,
 });
 const DECK_RANKS=Object.freeze(['4','5','6','7','Q','J','K','A','2','3']);
 const CARD_SPRITE=Object.freeze({
  image:'/docs/cartas%20baralho.png?v=2',
  width:1376,height:768,cardWidth:111,cardHeight:158,
  originX:44,originY:38,stepX:130.6,stepY:178,
  suitRows:Object.freeze({ouros:0,espadas:1,copas:2,paus:3})
 });
 global.TRUCOMANIA_ASSETS=Object.freeze({ASSETS,CARD_ASSETS,DECK_RANKS,CARD_SPRITE});
})(window);
