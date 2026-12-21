const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

const socketCore = fs.readFileSync(require.resolve('../server/socketHandler-core.js'), 'utf8');
const gameSource = fs.readFileSync(require.resolve('../server/game.js'), 'utf8');

test('desconexão durante resposta de aposta agenda resposta automática', () => {
  const disconnectStart = socketCore.indexOf("socket.on('disconnect'");
  assert.notEqual(disconnectStart, -1);
  const disconnectHandler = socketCore.slice(disconnectStart);
  assert.match(
    disconnectHandler,
    /turnStage==='respond'&&room\.game\?\.betState\)room\.game\.scheduleOfflineResponse\(\)/
  );
});

test('reconexão só cancela temporizador quando o jogador retornou é o ator pendente', () => {
  const restoreStart = socketCore.indexOf('function restoreAuthenticatedPlayer');
  const restoreEnd = socketCore.indexOf('function clearRoomTimers', restoreStart);
  const restore = socketCore.slice(restoreStart, restoreEnd);
  assert.match(restore, /isCurrentTurn=game\?\.turnStage==='play'&&game\.currentPlayer===playerIndex/);
  assert.match(restore, /isBetResponder=game\?\.turnStage==='respond'&&game\.betState&&playerIndex%2===game\.betState\.responderTeam/);
  assert.match(restore, /isMao11Decision=game\?\.turnStage==='mao11Decision'/);
  assert.match(restore, /isCurrentTurn\|\|isBetResponder\|\|isMao11Decision/);
  assert.doesNotMatch(restore, /if\(room\.game\?\.offlineActionTimer\)\{clearTimeout/);
});

test('saída voluntária durante resposta também reavalia a equipe após substituição por bot', () => {
  const leaveStart = socketCore.indexOf("socket.on('leaveRoom'");
  const createStart = socketCore.indexOf("socket.on('createRoom'", leaveStart);
  const leaveHandler = socketCore.slice(leaveStart, createStart);
  assert.match(leaveHandler, /turnStage==='respond'&&room\.game\.betState\)room\.game\.scheduleOfflineResponse\(\)/);
});

test('Mão de 11 não toma decisão automática enquanto há humano online na equipe', () => {
  const start = gameSource.indexOf('scheduleMaoDe11Decision()');
  const end = gameSource.indexOf('scheduleOfflineResponse()', start);
  const method = gameSource.slice(start, end);
  assert.match(method, /humanPlayers\.some\(index => this\.players\[index\]\.online !== false\)\) return/);
  assert.match(method, /humanPlayers\.find\(index => this\.players\[index\]\.online === false\)/);
  assert.match(method, /player\.online !== false\) return/);
});


test('bot não toma decisão da Mão de 11 quando o parceiro humano está online', () => {
  const start = socketCore.indexOf('function checkBotResponse');
  const end = socketCore.indexOf('function processPendingJoins', start);
  const method = socketCore.slice(start, end);
  assert.match(method, /teamPlayers\.some\(index=>room\.players\[index\]&&!room\.players\[index\]\.isBot&&room\.players\[index\]\.online!==false\)\)return/);
});