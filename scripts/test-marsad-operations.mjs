import test from 'node:test';
import assert from 'node:assert/strict';
import {MAX_REPLY_BYTES, replyBytes, mergeReviews, reviewCounts, suggestSaudiReply, reviewFingerprint, draftKey, displayValue} from '../src/marsad/operations-helpers.mjs';
import {interventionCases} from '../src/marsad/dashboard-priorities.mjs';
const profile = {name:'locations/1',account:{name:'accounts/2'},title:'نجار تفصيل وتصليح',category:{label:'نجار'}};
const review = {reviewId:'r1',reviewer:{displayName:'محمد علي'},starRating:'FIVE',comment:'شغلهم ممتاز والتعامل راقي',updateTime:'2026-12-08T10:00:00Z',replyStatus:'unanswered',reviewReply:null};
test('Arabic reply byte limit measures UTF-8 including emoji, not JS length',()=>{
 assert.equal(replyBytes('ا'.repeat(2048)),MAX_REPLY_BYTES);
 assert.ok(replyBytes('ا'.repeat(2049))>MAX_REPLY_BYTES);
 assert.equal(replyBytes('👍'),4);
});
test('draft identity separates business and account and source changes invalidate snapshots',()=>{
 assert.notEqual(draftKey(profile,review),draftKey({...profile,name:'locations/3'},review));
 assert.notEqual(draftKey(profile,review),draftKey({...profile,account:{name:'accounts/4'}},review));
 assert.notEqual(reviewFingerprint(review),reviewFingerprint({...review,replyStatus:'pending'}));
 assert.notEqual(reviewFingerprint(review),reviewFingerprint({...review,comment:'updated'}));
});
test('pagination deduplicates a review and uses its latest state',()=>{
 const recent={...review,updateTime:'2026-12-08T11:00:00Z',replyStatus:'pending'};
 assert.deepEqual(mergeReviews([review],[recent]),[recent]);
 assert.deepEqual(mergeReviews([recent],[review]),[recent]);
 const counts=reviewCounts([recent,{...review,reviewId:'r2',replyStatus:'rejected'},{...review,reviewId:'r3'}]);
 assert.equal(counts.unanswered,1);assert.equal(counts.pending,1);assert.equal(counts.rejected,1);assert.equal(counts.loaded,3);
});
test('unanswered reviews stay ordered by creation even if an old review was edited recently',()=>{
 const older={...review,reviewId:'older',createTime:'2026-12-01T09:00:00Z',updateTime:'2026-12-08T10:00:00Z'};
 const newer={...review,reviewId:'newer',createTime:'2026-12-07T10:00:00Z',updateTime:'2026-12-07T10:00:00Z'};
 assert.deepEqual(mergeReviews([older],[newer]).map(item=>item.reviewId),['newer','older']);
});
test('the home queue includes due follow-ups and actionable cases',()=>{
 const rows=[
  {id:'wait',status:'review',priority:'urgent',nextFollowup:'2026-12-20'},
  {id:'resolved',status:'restored',priority:'urgent',nextFollowup:'2026-12-01'},
  {id:'due',status:'review',priority:'medium',nextFollowup:'2026-12-09'},
  {id:'blocked',status:'suspended',priority:'high',nextFollowup:''},
 ];
 assert.deepEqual(interventionCases(rows,'2026-12-09').map(({record,due})=>[record.id,due]),[['due',true],['blocked',false]]);
});
test('Saudi draft is tailored only to supplied text and public safe name',()=>{
 const draft=suggestSaudiReply(profile,review);
 assert.match(draft.text,/محمد/);assert.match(draft.text,/حسن التعامل/);assert.match(draft.text,/نجار تفصيل وتصليح/);
 assert.ok(replyBytes(draft.text)<=MAX_REPLY_BYTES);
 const anonymous=suggestSaudiReply(profile,{...review,reviewer:{displayName:'محمد',isAnonymous:true},comment:''});
 assert.doesNotMatch(anonymous.text,/محمد|التعامل|الجودة|النظافة|الموعد/);
 const handle=suggestSaudiReply(profile,{...review,reviewer:{displayName:'https://evil.example/123'}});
 assert.doesNotMatch(handle.text,/https|evil/);
});
test('negative and mixed feedback never uses positive humour or fabricated resolution',()=>{
 for (const input of [{...review,starRating:'ONE'}, {...review,comment:'شغل جيد لكن تأخير ومشكلة كبيرة'}, {...review,comment:'مو نظيف'}, {...review,comment:'التركيب ضعيف'}, {...review,comment:'الشغل غير جيد'}, {...review,comment:'not clean and unprofessional'}]) {
  const draft=suggestSaudiReply(profile,input);assert.doesNotMatch(draft.text,/رفع المعنويات|أسعدنا|تعويض|تم حل/);assert.match(draft.text,/نراجع التفاصيل/);
 }
});
test('medical and sensitive reviews avoid name, visit, diagnosis and humour',()=>{
 const medical={...profile,title:'سما سكان',category:{label:'مركز أشعة'}};
 for(const stars of ['FIVE','ONE']){
  const draft=suggestSaudiReply(medical,{...review,starRating:stars});
  assert.equal(draft.sensitive,true);assert.doesNotMatch(draft.text,/محمد|رفع المعنويات|زيارتك|علاجك|تشخيصك/);
 }
 assert.match(suggestSaudiReply(medical,{...review,starRating:'ONE'}).text,/خصوصيتك/);
 assert.equal(suggestSaudiReply(profile,{...review,comment:'حصلت وفاة'}).sensitive,true);
});
test('missing Google field is explicitly unknown, not a confirmed deletion',()=>{
 assert.match(displayValue(null,false),/غير محدد في استجابة Google/);
 assert.match(displayValue({primaryPhone:'+966500000000'}),/الهاتف الأساسي/);
 assert.equal(displayValue('CLOSED_TEMPORARILY'),'مغلق مؤقتًا');
 assert.equal(displayValue('<script>test</script>'),'<script>test</script>');
});

test('unknown stars produce neutral drafts and compound Arabic names stay intact',()=>{
 const unknown=suggestSaudiReply(profile,{...review,starRating:'STAR_RATING_UNSPECIFIED',comment:''});
 assert.doesNotMatch(unknown.text,/نأسف|أسعدنا|إشادتك|رفع المعنويات/);
 assert.match(suggestSaudiReply(profile,{...review,reviewer:{displayName:'عبد الرحمن'}}).text,/يا هلا عبد الرحمن/);
 const sameTime={...review,reviewReply:{comment:'شكرا',updateTime:'2026-12-08T12:00:00Z'},replyStatus:'replied'};
 assert.equal(mergeReviews([review],[sameTime])[0].replyStatus,'replied');
 assert.notEqual(reviewFingerprint(review),reviewFingerprint(sameTime));
});
