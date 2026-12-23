async function recordMatchStats(db,FieldValue,matchId,room,result){
  if(typeof matchId!=='string'||!matchId)throw new Error('Identificador da partida ausente.');
  if(!result||!Number.isInteger(result.winner)||![0,1].includes(result.winner))throw new Error('Equipe vencedora inválida.');
  if(!Array.isArray(room?.players))throw new Error('Lista de jogadores inválida.');
  const participants=new Map();
  for(const player of room.players){
    if(!player?.uid||player.isBot)continue;
    if(!Number.isInteger(player.team)||![0,1].includes(player.team))throw new Error('Equipe inválida para jogador '+player.uid+'.');
    const previous=participants.get(player.uid);
    if(previous&&previous.team!==player.team)throw new Error('Jogador duplicado com equipes divergentes: '+player.uid+'.');
    if(!previous)participants.set(player.uid,{uid:player.uid,team:player.team});
  }
  const eventRef=db.collection('matchStatsEvents').doc(matchId);
  return db.runTransaction(async transaction=>{
    const existing=await transaction.get(eventRef);
    if(existing.exists)return{recorded:false,duplicate:true,matchId};
    const createdAt=FieldValue.serverTimestamp();
    transaction.create(eventRef,{matchId,roomCode:room.code,winner:result.winner,participants:[...participants.values()],createdAt});
    for(const player of participants.values()){
      const ref=db.collection('players').doc(player.uid);
      const won=player.team===result.winner;
      transaction.set(ref,{wins:FieldValue.increment(won?1:0),losses:FieldValue.increment(won?0:1)},{merge:true});
    }
    return{recorded:true,duplicate:false,matchId,players:participants.size};
  });
}
module.exports={recordMatchStats};
