import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createPreviewTransport} from '../src/lib/challengePreview.ts';
const profile = {team:'usc',nickname:'Guest fan',level:'beginner',hasProfile:false};
const post = answer => ({method:'POST',body:JSON.stringify({answer})});
for (const level of ['beginner','expert']) {
  for (const game of ['goal-or-not','tempo-check','fan-duel','game-chronicle']) {
    test(`${game}, ${level}: synthetic results, duplicate protection, finite scenes and unknown requests denied`, async () => {
      const transport=createPreviewTransport(game,{...profile,level});
      const count=game==='fan-duel'?5:3;
      for(let id=1;id<=count;id++) {
        const round=await transport.request('/api/v1/rounds/next?game=example');
        assert.equal(round.round_id,id);
        const answer=game==='tempo-check'?{speed_kmh:120}:game==='game-chronicle'?{order:round.question.cards.map(c=>c.card_id).reverse()}:level==='expert'?{shot_result:id%2?'Goal':'Saved'}:{is_goal:Boolean(id%2)};
        const result=await transport.request(`/api/v1/rounds/${id}/answers`,post(answer));
        assert.ok(result.points>0);
        await assert.rejects(transport.request(`/api/v1/rounds/${id}/answers`,post(answer)),{status:409});
      }
      await assert.rejects(transport.request('/api/v1/rounds/next?game=example'),{status:404});
      await assert.rejects(transport.request('/api/v1/auth/me',{method:'PATCH'}),{status:403});
      // A new preview is independent: no answers or totals persist.
      assert.equal((await createPreviewTransport(game,{...profile,level}).request('/api/v1/rounds/next?game=example')).round_id,1);
    });
  }
}
test('invalid submissions never consume a preview round',async()=>{
  const tempo=createPreviewTransport('tempo-check',profile);
  await assert.rejects(tempo.request('/api/v1/rounds/1/answers',post({speed_kmh:1000})),{status:422});
  assert.equal((await tempo.request('/api/v1/rounds/next?game=example')).round_id,1);
  const chronicle=createPreviewTransport('game-chronicle',profile);
  await assert.rejects(chronicle.request('/api/v1/rounds/1/answers',post({order:['preview-1','preview-1']})),{status:422});
  assert.equal((await chronicle.request('/api/v1/rounds/next?game=example')).round_id,1);
});
