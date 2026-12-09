import {useEffect,useState} from 'react';
import {Moon,Sun,ShieldCheck,Database,Mail,Radio,Clock3,RefreshCw,ExternalLink,FileCheck2,Link2} from 'lucide-react';
import {formatDate,formatMoment,number,safeLink,sourceKinds,staleReview,type SavedCase,type SyncStatus} from './model';
import {GoogleConnectionAction} from './google-directory';
import {profileLocation,readGoogle,type GoogleWorkspace} from './google-live';

export function Brand(){return <div className="brand"><img className="workspace-logo" src="/assets/brand/eslam-elshikh-logo-ui-20260827.webp" width="66" height="66" alt="شعار المهندس إسلام الشيخ"/><div><small className="brand-owner" lang="en">ESLAM ELSHIKH</small><strong>مرصد<span>●</span></strong><small>مركز الملفات التجارية</small></div></div>}
export function ThemeToggle(){
 const [theme,setTheme]=useState('dark');
 useEffect(()=>{setTheme(document.documentElement.dataset.theme||'dark')},[]);
 function toggle(){const next=theme==='dark'?'light':'dark';setTheme(next);document.documentElement.dataset.theme=next;try{localStorage.setItem('es-theme',next)}catch{}}
 return <button className="icon-btn theme-toggle" aria-label={theme==='dark'?'تفعيل المظهر الفاتح':'تفعيل المظهر الداكن'} onClick={toggle}>{theme==='dark'?<Sun size={18}/>:<Moon size={18}/>}</button>;
}
export function Freshness({c}:{c:SavedCase}){const p=c.provenance;return <small className={'record-freshness '+(staleReview(p?.observedAt||c.lastVerified)?'aging':'')} title={p?.title||c.source}><Clock3 size={11}/>{formatDate(p?.observedAt||c.lastVerified)}<span>· {p?sourceKinds[p.kind]:'مصدر مسجّل'}</span></small>}
function googleConnectionLabel(google:GoogleWorkspace){
 if(google.reading)return 'جارٍ تحديث Google';
 if(google.error)return 'تحتاج قراءة Google إلى تحديث';
 if(google.session?.connected)return google.snapshot?.issues.length?'قراءة Google جزئية':'Google مرتبط';
 return google.session?.configured===false?'ربط Google غير مهيّأ':'اربط حساب Google';
}
export function SourceNotice({google,lastRead,onOpen}:{google:GoogleWorkspace;lastRead:string;onOpen:()=>void}){
 return <section className="source-notice live-source-notice" aria-label="حالة تحديث البيانات">
  <div className="source-notice-icon"><Database size={20}/></div>
  <div><strong>مصادر بيانات مرصد</strong>
    <p>آخر سحب للسجل المحفوظ {formatMoment(lastRead)}</p>
    <p>آخر قراءة لقائمة Google {formatMoment(google.snapshot?.readAt||'')}</p>
  </div>
  <button className="source-status-pill" onClick={onOpen}>
    <span className={'connection-dot '+(google.session?.connected&&!google.error?'connected':'pending')}/>
    {googleConnectionLabel(google)}<Link2 size={13}/>
  </button>
 </section>;
}
export function SourcesPanel({status,records,lastRead,loading,onRefresh,google}:{status:SyncStatus|null;records:SavedCase[];lastRead:string;loading:boolean;onRefresh:()=>void;google:GoogleWorkspace}){
 const [disconnecting,setDisconnecting]=useState(false),[disconnectError,setDisconnectError]=useState('');
 async function disconnectGoogle(){
  const csrf=google.session?.csrf;
  if(!csrf||disconnecting||!confirm('فصل هذا الحساب من مرصد وإيقاف تحديثه الدوري؟'))return;
  setDisconnecting(true);setDisconnectError('');
  try{
   await readGoogle('logout',{},undefined,{csrf,body:{}});
   await google.refresh();
  }catch(error){setDisconnectError(error instanceof Error?error.message:'تعذّر فصل حساب Google.')}
  finally{setDisconnecting(false)}
 }
 const gmail='https://mail.google.com/mail/u/?authuser='+encodeURIComponent(status?.mail?.expectedAccount||'');
 const sourceUrl=safeLink(status?.sourceUrl||'');
 const profiles=new Set(google.snapshot?.profiles.map(profile=>profile.name)??[]);
 const linked=records.filter(record=>profiles.has(profileLocation(record.profileId)??'')).length;
 return <div className="sources-view"><div className="source-grid">
  <article className="panel connection-card">
    <div className="connection-head"><span className="source-service-icon violet"><Radio size={24}/></span>
      <span className={'connection-label '+(google.session?.connected&&!google.error?'connected':'pending')}>{googleConnectionLabel(google)}</span>
    </div>
    <h3>Google Business Profile</h3>
    <dl>
      {google.session?.email&&<div><dt>حساب القراءة</dt><dd dir="ltr">{google.session.email}</dd></div>}
      <div><dt>آخر قراءة للقائمة</dt><dd>{formatMoment(google.snapshot?.readAt||'')}</dd></div>
      {google.snapshot&&<><div><dt>الملفات المقروءة</dt><dd>{number(google.snapshot.profiles.length)}</dd></div>
        <div><dt>حالات محفوظة بمعرّف مطابق</dt><dd>{number(linked)} من {number(records.length)}</dd></div></>}
    </dl>
    {google.session?.connected&&<p>تتحدّث القراءة دوريًا أثناء فتح مرصد وجلسة Google متصلة.</p>}
    {google.error&&<p className="google-notice" role="status">{google.error}</p>}
    {google.snapshot?.issues.map(issue=><p key={issue} className="google-notice">{issue}</p>)}
    <GoogleConnectionAction google={google}/>
    {google.session?.persistent&&<button type="button" className="text-link" disabled={disconnecting||google.reading} onClick={()=>void disconnectGoogle()}>فصل Google</button>}
    {disconnectError&&<p className="google-notice" role="alert">{disconnectError}</p>}
    {status?.google?.detail&&<details className="google-source-archive"><summary>ملاحظة Google من مراجعة سابقة</summary><p>{status.google.detail}</p></details>}
  </article>
  <article className="panel connection-card"><div className="connection-head"><span className="source-service-icon mint"><Database size={24}/></span><span className={'connection-label '+(lastRead?'connected':'pending')}>{lastRead?'متصل':'بانتظار القراءة'}</span></div><h3>مساحة المتابعة</h3><p>تُسحب أحدث النسخ المحفوظة كل ٤٥ ثانية أثناء فتح اللوحة وعند العودة إليها. يتوقف التحديث أثناء تحرير بيانات غير محفوظة.</p><dl><div><dt>آخر سحب ناجح</dt><dd>{formatMoment(lastRead)}</dd></div><div><dt>الحالات</dt><dd>{lastRead?number(records.length):'—'}</dd></div></dl><button className="btn secondary" disabled={loading} onClick={onRefresh}><RefreshCw size={16} className={loading?'spin':''}/>مزامنة السجل الآن</button></article>
  <article className="panel connection-card"><div className="connection-head"><span className="source-service-icon blue"><FileCheck2 size={24}/></span><span className="connection-label">مرجع موثّق</span></div><h3>سجل مراجعة الحالات</h3><p>{status?.sourceTitle||'تُعرض المصادر المحفوظة داخل الملفات. لم تُسجّل مزامنة مرجع بعد.'}</p><dl><div><dt>تاريخ المشاهدة في المصدر</dt><dd>{formatDate(status?.sourceObservedAt||'')}</dd></div><div><dt>آخر استيراد ناجح</dt><dd>{formatMoment(status?.importedAt||'')}</dd></div><div><dt>المتابعة الدورية</dt><dd>{status?.automation?.enabled?status.automation.cadence||'مفعّلة':status?.automation?.detail||'غير مفعّلة'}</dd></div></dl>{sourceUrl&&<a className="btn secondary" href={sourceUrl} target="_blank" rel="noreferrer">فتح المرجع<ExternalLink size={15}/></a>}</article>
  <article className="panel connection-card"><div className="connection-head"><span className="source-service-icon amber"><Mail size={24}/></span><span className={'connection-label '+(status?.mail?.state==='connected'?'connected':'pending')}>{status?.mail?.state==='connected'?'متصل':'يتطلب ربط الحساب'}</span></div><h3>بريد القضايا</h3><p>{status?.mail?.detail||'لم يُثبت اتصال تلقائي بصندوق بريد القضايا. فتح البريد لا يمنح اللوحة صلاحية قراءته.'}</p><dl><div><dt>البريد المطلوب</dt><dd dir="ltr">{status?.mail?.expectedAccount||'غير محدد'}</dd></div>{status?.mail?.account&&<div><dt>البريد المتاح عند الفحص</dt><dd dir="ltr">{status.mail.account}</dd></div>}</dl><a className="btn secondary" href={gmail} target="_blank" rel="noreferrer">فتح بريد القضايا<ExternalLink size={15}/></a></article>
 </div><div className="source-guard"><ShieldCheck size={20}/><p>تُحفظ الملاحظات والمسودات والوقائع المؤرخة في سجل المتابعة.</p></div></div>;
}
