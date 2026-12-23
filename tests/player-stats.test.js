const test=require('node:test');
const assert=require('node:assert/strict');
const {recordMatchStats}=require('../server/playerStats');
function createDb(){
  const events=new Map();const players=new Map();let failNext=false;
  const db={
    collection(name){return{doc(id){return{collection:name,id}}}},
    async runTransaction(callback){
      if(failNext){failNext=false;throw new Error('temporary Firestore failure')}
      const writes=[];
      const tx={
        async get(ref){return{exists:events.has(ref.id)}},
        create(ref,data){writes.push({type:'create',ref,data})},
        set(ref,data,options){writes.push({type:'set',ref,data,options})}
      };
      const result=await callback(tx);
      for(const write of writes){
        if(write.type==='create')events.set(write.ref.id,write.data);
        else{const prev=players.get(write.ref.id)||{wins:0,losses:0};players.set(write.ref.id,{wins:prev.wins+write.data.wins.__increment,losses:prev.losses+write.data.losses.__increment})}
      }
      return result;
    }
  };
  const FieldValue={increment:n=>({__increment:n}),serverTimestamp:()=>({serverTimestamp:true})};
  return{db,FieldValue,events,players,fail:()=>{failNext=true}};
}
const room={code:'ABCD',players:[
  {uid:'p1',team:0,isBot:false},{uid:'p2',team:1,isBot:false},
  {uid:'bot',team:0,isBot:true},{uid:'p3',team:0,isBot:false}
]};
test('registra vitória e derrotas em uma transação e ignora bots',async()=>{
  const f=createDb();const result=await recordMatchStats(f.db,f.FieldValue,'match-1',room,{winner:0});
  assert.equal(result.recorded,true);assert.equal(result.players,3);
  assert.deepEqual(f.players.get('p1'),{wins:1,losses:0});
  assert.deepEqual(f.players.get('p2'),{wins:0,losses:1});
  assert.deepEqual(f.players.get('p3'),{wins:1,losses:0});
  assert.equal(f.players.has('bot'),false);
  assert.equal(f.events.size,1);
});
test('repetir o mesmo resultado não duplica vitórias ou derrotas',async()=>{
  const f=createDb();
  await recordMatchStats(f.db,f.FieldValue,'match-2',room,{winner:0});
  const second=await recordMatchStats(f.db,f.FieldValue,'match-2',room,{winner:0});
  assert.equal(second.duplicate,true);
  assert.deepEqual(f.players.get('p1'),{wins:1,losses:0});
  assert.deepEqual(f.players.get('p2'),{wins:0,losses:1});
});
test('falha de transação não deixa estatísticas parciais e permite nova tentativa',async()=>{
  const f=createDb();f.fail();
  await assert.rejects(recordMatchStats(f.db,f.FieldValue,'match-3',room,{winner:1}),/temporary Firestore failure/);
  assert.equal(f.events.size,0);assert.equal(f.players.size,0);
  const retry=await recordMatchStats(f.db,f.FieldValue,'match-3',room,{winner:1});
  assert.equal(retry.recorded,true);
  assert.deepEqual(f.players.get('p1'),{wins:0,losses:1});
  assert.deepEqual(f.players.get('p2'),{wins:1,losses:0});
});
test('rejeita equipes inválidas e UIDs duplicados com equipes conflitantes',async()=>{
  const f=createDb();
  await assert.rejects(recordMatchStats(f.db,f.FieldValue,'match-4',{players:[{uid:'x',team:2,isBot:false}]},{winner:0}),/Equipe inválida/);
  await assert.rejects(recordMatchStats(f.db,f.FieldValue,'match-5',{players:[{uid:'x',team:0,isBot:false},{uid:'x',team:1,isBot:false}]},{winner:0}),/equipes divergentes/);
  assert.equal(f.events.size,0);
});
