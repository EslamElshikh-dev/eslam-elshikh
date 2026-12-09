'use client';

import {useCallback,useEffect,useMemo,useRef,useState,type ReactNode,type FormEvent} from 'react';
import {MapPin,LockKeyhole,Check,Clock3,FolderOpen,LayoutDashboard,Files,ShieldCheck,Search,Plus,ArrowUpLeft,ChevronLeft,ChevronDown,CheckCircle2,FileText,AlertCircle,X,Menu,Download,ArrowRight,Pencil,Copy,Save,ExternalLink,CalendarDays,History,LoaderCircle,RefreshCw,SlidersHorizontal,Radio,Info,EyeOff,Building2,Archive,Printer,Grid2X2,Table2,HelpCircle,Cloud,Sprout,Hammer,Wrench,ArrowDownToLine,ClipboardCheck} from 'lucide-react';
import {Brand,ThemeToggle,Freshness,SourceNotice,SourcesPanel} from './workspace';
import {createRefreshController} from './refresh.mjs';
import {GoogleConnectionAction,GoogleDirectory,WorkspaceStats,googleProfileHref} from './google-directory';
import {GoogleProfileDetail} from './google-profile';
import {GoogleOperations,useReviewDrafts} from './google-operations';
import {casesByLocation,directoryState,googleStateLabel,profileLocation,useGoogleWorkspace,type GoogleProfile} from './google-live';
import {saveCsv} from './google-reports';
import {statuses,priorities,issues,evidenceStates,rank,models,hiddenStates,blankCase,makeId,formatDate,today,number,evidenceProgress,safeLink,type CaseRecord,type SavedCase,type SyncStatus,type Evidence,type CaseEvent} from './model';

type View='dashboard'|'files'|'cases'|'evidence'|'timeline'|'sources'|'operations';
type Tab='overview'|'evidence'|'draft'|'timeline';
type Edit={record:CaseRecord;revision:number}|null;
type Persist=(c:CaseRecord,revision:number,audit:string)=>Promise<boolean>;
const navItems=[
 {id:'dashboard' as View,label:'لوحة المتابعة',icon:LayoutDashboard},
 {id:'files' as View,label:'كل الملفات',icon:Files},
 {id:'operations' as View,label:'مركز العمليات',icon:ClipboardCheck},
 {id:'cases' as View,label:'الحالات الموثّقة',icon:FileText},
 {id:'evidence' as View,label:'مكتبة الأدلة',icon:FolderOpen},
 {id:'timeline' as View,label:'السجل الزمني',icon:History},
 {id:'sources' as View,label:'المصادر والمزامنة',icon:Radio},
];
const pageCopy:Record<View,[string,string]>={
 dashboard:['مرصد الملفات التجارية','تابع ملفات Google والحالات الموثّقة من مكان واحد.'],
 files:['كل الملفات','ابحث في ملفات Google وافتح حالة كل ملف وأداءه وسجل متابعته.'],
 operations:['مركز العمليات','راجع التقييمات، جهّز الردود، وقارن تعديلات Google قبل اتخاذ أي إجراء.'],
 cases:['الحالات الموثّقة','راجع الحالات المحفوظة وقراراتها ومسوداتها والأدلة المرتبطة بها.'],
 evidence:['مكتبة الأدلة','المستندات المتاحة وما يحتاج استكمالًا، ملفًا بملف.'],
 timeline:['السجل الزمني','تاريخ القرارات والطلبات والمتابعات والتعديلات اليدوية.'],
 sources:['المصادر والمزامنة','اتصال المصادر وآخر قراءة لكل منها.'],
};

function Badge({c}:{c:CaseRecord}){return <span className={'badge '+c.status}><i/>{statuses[c.status]}</span>}
function Priority({value}:{value:CaseRecord['priority']}){return <span className={'priority '+value}><span className="priority-bars"><i/><i/><i/></span>{priorities[value]}</span>}
function Avatar({c,large=false}:{c:CaseRecord;large?:boolean}){const Icon=c.issue==='video'?Wrench:c.category.includes('مشاتل')?Sprout:Hammer;return <span className={'case-avatar '+(large?'large ':'')+(['restored','verified'].includes(c.status)?'mint':c.issue==='video'?'sand':c.issue==='posting'?'lilac':'blue')}><Icon size={large?28:20}/></span>}
function Progress({c}:{c:CaseRecord}){const p=evidenceProgress(c);return <div className="doc-progress"><span>{number(p.ready)} <small>/ {number(p.total)}</small></span><div className="progress-track"><i className={'progress-percent-'+p.percent}/></div></div>}
function Empty({title,body,action}:{title:string;body:string;action?:ReactNode}){return <div className="empty"><span><FolderOpen size={28}/></span><h3>{title}</h3><p>{body}</p>{action}</div>}
function Modal({title,subtitle,children,onClose,wide=false}:{title:string;subtitle?:string;children:ReactNode;onClose:()=>void;wide?:boolean}){
 const ref=useRef<HTMLDivElement>(null);
 useEffect(()=>{const old=document.activeElement as HTMLElement|null;const scroll=document.body.style.overflow;document.body.style.overflow='hidden';ref.current?.querySelector<HTMLElement>('input,textarea,select,button')?.focus();function key(e:KeyboardEvent){if(e.key==='Escape'){e.preventDefault();onClose()}if(e.key==='Tab'){const nodes=ref.current?.querySelectorAll<HTMLElement>('button:not(:disabled),input:not(:disabled),textarea,select,a[href]');if(!nodes?.length)return;const first=nodes[0],last=nodes[nodes.length-1];if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus()}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus()}}}document.addEventListener('keydown',key);return()=>{document.body.style.overflow=scroll;document.removeEventListener('keydown',key);old?.focus()}},[onClose]);
 return <div className="modal-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget)onClose()}}><div ref={ref} className={'modal '+(wide?'wide':'')} role="dialog" aria-modal="true" aria-labelledby="modal-title"><div className="modal-head"><div><h2 id="modal-title">{title}</h2>{subtitle&&<p>{subtitle}</p>}</div><button className="icon-btn" aria-label="إغلاق النافذة" onClick={onClose}><X size={20}/></button></div>{children}</div></div>;
}
function Field({label,children,full=false}:{label:string;children:ReactNode;full?:boolean}){return <label className={'field '+(full?'full':'')}><span>{label}</span>{children}</label>}
function Options({items}:{items:Record<string,string>}){return <>{Object.entries(items).map(([v,l])=><option key={v} value={v}>{l}</option>)}</>}
function CaseForm({edit,onClose,onSave,busy}:{edit:NonNullable<Edit>;onClose:()=>void;onSave:Persist;busy:boolean}){
 const [c,setC]=useState(edit.record);
 const [tagText,setTagText]=useState(edit.record.tags.join('، '));
 function set<K extends keyof CaseRecord>(key:K,value:CaseRecord[K]){setC(p=>({...p,[key]:value}))}
 async function submit(e:FormEvent){e.preventDefault();if(await onSave({...c,tags:tagText.split(/[,،]/).map(t=>t.trim()).filter(Boolean)},edit.revision,edit.revision?'تم تعديل بيانات الملف والحالة والخطوة التالية.':'أُضيف ملف جديد يدويًا.'))onClose()}
 return <Modal title={edit.revision?'تعديل بيانات الملف':'إضافة ملف جديد'} subtitle="اترك المعلومات غير المعروفة فارغة، وحدّد الحالة بحسب آخر دليل متاح." wide onClose={onClose}><form onSubmit={submit}><div className="modal-body form-grid">
 <Field label="اسم النشاط *" full><input required minLength={2} maxLength={240} value={c.name} onChange={e=>set('name',e.target.value)} placeholder="الاسم كما يظهر في الملف التجاري"/></Field>
 <Field label="اسم مختصر"><input value={c.shortName} maxLength={160} onChange={e=>set('shortName',e.target.value)}/></Field><Field label="نوع النشاط"><input value={c.category} maxLength={160} onChange={e=>set('category',e.target.value)}/></Field>
 <Field label="حالة المتابعة"><select value={c.status} onChange={e=>set('status',e.target.value as CaseRecord['status'])}><Options items={statuses}/></select></Field><Field label="الأولوية الداخلية"><select value={c.priority} onChange={e=>set('priority',e.target.value as CaseRecord['priority'])}><Options items={priorities}/></select></Field>
 <Field label="حالة Google بالنص"><input value={c.googleStatus} maxLength={500} onChange={e=>set('googleStatus',e.target.value)} placeholder="الحالة التي ظهرت في آخر فحص"/></Field><Field label="نوع المشكلة"><select value={c.issue} onChange={e=>set('issue',e.target.value as CaseRecord['issue'])}><Options items={issues}/></select></Field>
 <Field label="سبب القرار أو المشكلة" full><textarea rows={2} value={c.reason} onChange={e=>set('reason',e.target.value)} placeholder="اذكر السبب الظاهر ومصدره؛ اترك السبب غير المثبت فارغًا"/></Field>
 <Field label="معرّف الملف التجاري"><input dir="ltr" value={c.profileId} maxLength={80} onChange={e=>set('profileId',e.target.value)} placeholder="غير مسجّل"/></Field><Field label="رقم القضية / الطلب"><input dir="ltr" value={c.caseNumber} maxLength={120} onChange={e=>set('caseNumber',e.target.value)} placeholder="غير مسجّل"/></Field>
 <Field label="تاريخ آخر إجراء مسجل"><input type="date" value={c.lastAction} onChange={e=>set('lastAction',e.target.value)}/></Field><Field label="تاريخ آخر تحقق من الحالة"><input type="date" value={c.lastVerified} onChange={e=>set('lastVerified',e.target.value)}/></Field>
 <Field label="طبيعة النشاط"><select value={c.businessModel} onChange={e=>set('businessModel',e.target.value as CaseRecord['businessModel'])}><Options items={models}/></select></Field><Field label="ظهور العنوان للجمهور"><select value={c.addressHidden} onChange={e=>set('addressHidden',e.target.value as CaseRecord['addressHidden'])}><Options items={hiddenStates}/></select></Field>
 <Field label="المدينة / نطاق الخدمة"><input value={c.city} maxLength={160} onChange={e=>set('city',e.target.value)}/></Field><Field label="موعد متابعة اختياري"><input type="date" value={c.nextFollowup} onChange={e=>set('nextFollowup',e.target.value)}/></Field>
 <Field label="الخطوة التالية" full><textarea rows={2} value={c.nextStep} onChange={e=>set('nextStep',e.target.value)}/></Field>
 <Field label="الموقع الإلكتروني"><input dir="ltr" type="url" value={c.website} onChange={e=>set('website',e.target.value)} placeholder="https://"/></Field><Field label="بريد الإدارة"><input dir="ltr" type="email" value={c.email} onChange={e=>set('email',e.target.value)}/></Field>
 <Field label="وسوم المتابعة — افصل بفاصلة" full><input value={tagText} onChange={e=>setTagText(e.target.value)} placeholder="SAB، عنوان مخفي، رفض الفيديو"/></Field>
 <Field label="ملاحظات الحالة وحدود الأدلة" full><textarea rows={5} value={c.notes} onChange={e=>set('notes',e.target.value)}/></Field>
 <Field label="مصدر المعلومات"><input value={c.source} onChange={e=>set('source',e.target.value)}/></Field><Field label="رابط المصدر"><input dir="ltr" type="url" value={c.sourceUrl} onChange={e=>set('sourceUrl',e.target.value)} placeholder="https://"/></Field>
 </div><div className="modal-foot"><p><Info size={14}/>تُحدّث هذه البيانات يدويًا داخل مرصد.</p><div><button type="button" className="btn secondary" onClick={onClose}>إلغاء</button><button className="btn primary" disabled={busy}>{busy?<LoaderCircle className="spin" size={17}/>:<Save size={17}/>}حفظ الملف</button></div></div></form></Modal>;
}
function EvidenceForm({evidence,onClose,onSave,busy}:{evidence:Evidence;onClose:()=>void;onSave:(e:Evidence)=>Promise<boolean>;busy:boolean}){
 const [e,setE]=useState(evidence);return <Modal title="بيانات الدليل" subtitle="سجّل المستند ورابطه وملاحظات المطابقة والسريان." onClose={onClose}><form onSubmit={async ev=>{ev.preventDefault();if(await onSave(e))onClose()}}><div className="modal-body form-grid"><Field label="اسم الدليل *" full><input required maxLength={250} value={e.title} onChange={ev=>setE({...e,title:ev.target.value})}/></Field><Field label="حالة الدليل" full><select value={e.state} onChange={ev=>setE({...e,state:ev.target.value as Evidence['state']})}><Options items={evidenceStates}/></select></Field><Field label="رابط المستند — اختياري" full><input dir="ltr" type="url" value={e.url} onChange={ev=>setE({...e,url:ev.target.value})} placeholder="https://"/></Field><Field label="ملاحظات وحدود الإثبات" full><textarea rows={4} value={e.note} onChange={ev=>setE({...e,note:ev.target.value})}/></Field><p className="field-hint full">يمكنك ربط نسخة محفوظة لديك. الملفات الأصلية لا تُرفع من هذه النافذة.</p></div><div className="modal-foot"><button type="button" className="btn secondary" onClick={onClose}>إلغاء</button><button className="btn primary" disabled={busy}><Save size={16}/>حفظ الدليل</button></div></form></Modal>;
}
function EventForm({onClose,onSave,busy}:{onClose:()=>void;onSave:(e:CaseEvent)=>Promise<boolean>;busy:boolean}){
 const [e,setE]=useState<CaseEvent>({id:makeId(),date:today(),title:'',body:'',kind:'note'});
 return <Modal title="تسجيل إجراء أو متابعة" subtitle="دوّن ما حدث فعليًا، مع التاريخ والملاحظات." onClose={onClose}><form onSubmit={async ev=>{ev.preventDefault();if(await onSave(e))onClose()}}><div className="modal-body form-grid"><Field label="عنوان الإجراء *" full><input required maxLength={240} value={e.title} onChange={ev=>setE({...e,title:ev.target.value})}/></Field><Field label="تاريخ الإجراء *"><input type="date" required value={e.date} onChange={ev=>setE({...e,date:ev.target.value})}/></Field><Field label="نوع الإجراء"><select value={e.kind} onChange={ev=>setE({...e,kind:ev.target.value as CaseEvent['kind']})}><option value="note">ملاحظة / متابعة</option><option value="submitted">إرسال مسجّل يدويًا</option><option value="decision">قرار من Google</option><option value="evidence">تجهيز أدلة</option><option value="verification">إجراء تحقق</option></select></Field><Field label="التفاصيل" full><textarea rows={4} value={e.body} onChange={ev=>setE({...e,body:ev.target.value})}/></Field><p className="field-hint full">تسجيل الإرسال هنا يوثّق الإجراء فقط؛ إرسال الطلب يتم عبر مسار Google المناسب.</p></div><div className="modal-foot"><button type="button" className="btn secondary" onClick={onClose}>إلغاء</button><button className="btn primary" disabled={busy}><Plus size={16}/>إضافة للسجل</button></div></form></Modal>;
}
function Timeline({entries,onOpen}:{entries:(CaseEvent&{caseName?:string;caseId?:string})[];onOpen?:(id:string)=>void}){return <div className="timeline">{[...entries].sort((a,b)=>b.date.localeCompare(a.date)).map((e,i)=><article className="timeline-item" key={e.id+'-'+i}><span className={'timeline-dot '+e.kind}>{e.kind==='decision'?<ShieldCheck size={15}/>:e.kind==='submitted'?<ArrowUpLeft size={15}/>:e.kind==='evidence'?<FileText size={15}/>:<History size={14}/>}</span><div><div className="event-heading"><h3>{e.title}</h3><time dateTime={e.date}>{formatDate(e.date)}</time></div>{e.caseName&&<button className="text-link" onClick={()=>e.caseId&&onOpen?.(e.caseId)}>{e.caseName}<ArrowUpLeft size={12}/></button>}<p>{e.body||'لم تُسجّل تفاصيل إضافية.'}</p></div></article>)}</div>}
function Detail({c,tab,setTab,onBack,onEdit,persist,busy,notify,onDirty}:{c:SavedCase;tab:Tab;setTab:(t:Tab)=>void;onBack:()=>void;onEdit:()=>void;persist:Persist;busy:boolean;notify:(t:string)=>void;onDirty:(d:boolean)=>void}){
 const [draft,setDraft]=useState(c.appealDraft),[editEvidence,setEditEvidence]=useState<Evidence|null>(null),[showEvent,setShowEvent]=useState(false);
 useEffect(()=>{setDraft(c.appealDraft)},[c.id,c.appealDraft]);
 useEffect(()=>{onDirty(draft!==c.appealDraft)},[draft,c.appealDraft,onDirty]);
 const p=evidenceProgress(c);
 async function saveEvidence(e:Evidence){const a=c.evidence.some(x=>x.id===e.id)?c.evidence.map(x=>x.id===e.id?e:x):[...c.evidence,e];return persist({...c,evidence:a},c.revision,'تحديث قائمة الأدلة: '+e.title)}
 async function copy(){try{await navigator.clipboard.writeText(draft);notify('تم نسخ نص المسودة.')}catch{notify('تعذّر النسخ التلقائي. حدّد النص وانسخه من المحرر.')}}
 function template(){if(draft&&!confirm('استبدال النص الحالي بقالب بداية؟'))return;setDraft('فريق دعم Google Business Profile،\n\nأطلب مراجعة حالة ملف «'+c.name+'»'+(c.profileId?'، معرّف '+c.profileId:'')+'.\n\nالقرار أو المشكلة: '+(c.reason||'[أضف النص الفعلي للقرار وتاريخه]')+'\n\nالإجراءات التي نُفذت بالفعل:\n[اكتب الإجراءات المؤكدة فقط]\n\nالأدلة المتاحة وحدودها:\n[اذكر المستندات المطابقة وما يثبته كل دليل]\n\nالمطلوب:\n[اكتب طلبك المحدد، وأشر إلى القضية القائمة إن وجدت]\n\nمقدم الطلب وصفته:\n[الاسم والتفويض]')}
 return <><div className="detail-back"><button onClick={onBack}><ArrowRight size={17}/>جميع الملفات</button><span>/</span><span>{c.shortName||c.name}</span></div><section className="detail-heading"><div className="detail-title"><Avatar c={c} large/><div><div className="eyebrow">ملف المتابعة <span> / {c.category||'نشاط غير محدد'}</span></div><h1>{c.name}</h1><div className="detail-badges"><Badge c={c}/><Priority value={c.priority}/>{c.tags.map(t=><span className="tag" key={t}>{t}</span>)}</div></div></div><div className="heading-actions"><button className="btn secondary print-button" onClick={()=>window.print()}><Printer size={16}/>طباعة</button><button className="btn primary" onClick={onEdit}><Pencil size={16}/>تعديل الملف</button></div></section>
 <div className="next-step"><span className="next-icon"><ArrowUpLeft size={23}/></span><div><span className="eyebrow">الخطوة التالية</span><p>{c.nextStep||'أضف الخطوة التالية لهذا الملف.'}</p></div><div className="followup"><CalendarDays size={16}/><span>{c.nextFollowup?formatDate(c.nextFollowup,true):'موعد المتابعة غير محدد'}</span></div></div>
 <div className="detail-layout"><div className="detail-main"><div className="detail-tabs" role="tablist" aria-label="أقسام الملف">{([{id:'overview',label:'نظرة عامة',icon:Files},{id:'evidence',label:'الأدلة',icon:FolderOpen},{id:'draft',label:'طلب إعادة النظر',icon:Pencil},{id:'timeline',label:'السجل الزمني',icon:History}] as const).map(t=><button role="tab" aria-selected={tab===t.id} aria-controls={'panel-'+t.id} id={'tab-'+t.id} key={t.id} className={tab===t.id?'active':''} onClick={()=>setTab(t.id)}><t.icon size={16}/>{t.label}{t.id==='evidence'&&<small>{number(c.evidence.length)}</small>}</button>)}</div>
 <div role="tabpanel" id={'panel-'+tab} aria-labelledby={'tab-'+tab}>
 {tab==='overview'&&<><section className="panel"><div className="panel-title"><h2><AlertCircle size={19}/>الحالة والسبب المسجّل</h2></div><div className="google-state"><span>آخر حالة مسجّلة عن Google</span><strong>{c.googleStatus||'غير مؤكدة'}</strong><small>آخر مشاهدة موثّقة: {formatDate(c.lastVerified,true)}</small></div><div className="reason-block"><span className="eyebrow">{issues[c.issue]}</span><p>{c.reason||'لم يُسجّل سبب مؤكد حتى الآن.'}</p></div></section><section className="panel"><div className="panel-title"><h2><FileText size={19}/>ملاحظات الملف</h2><button className="text-link" onClick={onEdit}>تعديل<Pencil size={13}/></button></div><p className="long-note">{c.notes||'لم تُضف ملاحظات بعد.'}</p></section><section className="panel source-panel"><Info size={18}/><div><h3>مصدر البيانات</h3><p>{c.provenance?.title||c.source||'لم يُسجّل مصدر بعد.'}</p><Freshness c={c}/>{c.provenance&&<small>تاريخ استيراد السجل: {formatDate(c.provenance.importedAt,true)} · {c.provenance.kind==='google_api'?'قراءة API مباشرة':'مرجع محفوظ؛ ليس اتصالًا حيًا بحساب Google'}</small>}{safeLink(c.sourceUrl)&&<a href={safeLink(c.sourceUrl)} target="_blank" rel="noreferrer">فتح المرجع الأصلي<ExternalLink size={13}/></a>}</div></section></>}
 {tab==='evidence'&&<section className="panel evidence-panel"><div className="panel-title"><div><h2>الأدلة والمستندات</h2><p>قائمة تجهيز خاصة بالحالة، قابلة للتعديل حسب الطلب الفعلي.</p></div><button className="btn secondary small" onClick={()=>setEditEvidence({id:makeId(),title:'',state:'unconfirmed',note:'',url:''})}><Plus size={16}/>إضافة دليل</button></div><div className="evidence-summary"><span><strong>{number(p.ready)}</strong> من {number(p.total)} متوفر</span><div className="progress-track"><i className={'progress-percent-'+p.percent}/></div><b>{number(p.percent)}٪</b></div>{c.evidence.length===0?<Empty title="قائمة الأدلة فارغة" body="أضف المستندات المطلوبة لهذا المسار، وحدد المتوفر منها."/>:<div className="evidence-list">{c.evidence.map(e=><div className={'evidence-item '+e.state} key={e.id}><button role="checkbox" aria-checked={e.state==='available'} aria-label={'تحديد '+e.title+' كمتوفر'} disabled={busy} className="check-box" onClick={()=>saveEvidence({...e,state:e.state==='available'?'unconfirmed':'available'})}>{e.state==='available'&&<Check size={16}/>}</button><div><h3>{e.title}</h3><p>{e.note||'لا توجد ملاحظات.'}</p>{safeLink(e.url)&&<a className="text-link" href={safeLink(e.url)} target="_blank" rel="noreferrer">فتح المستند<ExternalLink size={12}/></a>}</div><span className={'evidence-state '+e.state}>{evidenceStates[e.state]}</span><button className="icon-btn" aria-label={'تعديل '+e.title} onClick={()=>setEditEvidence(e)}><Pencil size={16}/></button></div>)}</div>}<p className="soft-note"><Info size={15}/>نسبة التوافر للبنود المسجلة؛ لا تعني قبول الأدلة أو اكتمال متطلبات Google.</p></section>}
 {tab==='draft'&&<section className="panel draft-panel"><div className="panel-title"><div><h2>محرر الطلب والمتابعة</h2><p>مساحة لصياغة النص ومراجعته قبل استخدامه.</p></div><span className="draft-label"><i/>مسودة — لم تُرسل</span></div><div className="editor-toolbar"><button onClick={template}><FileText size={15}/>قالب بداية</button><div><button onClick={copy} disabled={!draft}><Copy size={15}/>نسخ النص</button><button disabled={!draft} onClick={()=>downloadFile((c.shortName||c.id)+'-draft.txt',draft,'text/plain;charset=utf-8')} aria-label="تنزيل المسودة"><Download size={15}/></button></div></div><textarea className="draft-editor" aria-label="نص طلب إعادة النظر" maxLength={50000} value={draft} onChange={e=>{onDirty(e.target.value!==c.appealDraft);setDraft(e.target.value)}} placeholder="اكتب طلب إعادة النظر أو متابعة القضية هنا…"/><div className="editor-meta"><span>{number(draft.length)} حرف</span><span>{draft!==c.appealDraft?'تغييرات غير محفوظة':c.draftUpdated?'آخر حفظ: '+formatDate(c.draftUpdated,true):'النص الأولي قابل للمراجعة'}</span></div><div className="draft-footer"><p><Info size={15}/>تُحفظ المسودة داخل مرصد. راجعها قبل الإرسال عبر Google.</p><button className="btn primary" disabled={busy||draft===c.appealDraft} onClick={async()=>{await persist({...c,appealDraft:draft,draftUpdated:new Date().toISOString()},c.revision,'حفظ مسودة الطلب أو المتابعة، دون إرسالها.')}}><Save size={16}/>حفظ المسودة</button></div></section>}
 {tab==='timeline'&&<section className="panel"><div className="panel-title"><div><h2>سجل الإجراءات والمتابعات</h2><p>الوقائع المؤرخة والتعديلات اليدوية في مكان واحد.</p></div><button className="btn secondary small" onClick={()=>setShowEvent(true)}><Plus size={16}/>تسجيل إجراء</button></div>{c.events.length?<Timeline entries={c.events}/>:<Empty title="لم تُسجّل إجراءات بعد" body="أضف أول إجراء لتوثيق مسار هذه الحالة."/>}</section>}
 </div></div><aside className="detail-aside"><section className="panel"><div className="panel-title"><h2>بطاقة الملف</h2><Building2 size={18}/></div><dl className="case-facts"><div><dt>معرّف الملف</dt><dd dir="ltr">{c.profileId||'غير مسجّل'}</dd></div><div><dt>رقم القضية</dt><dd dir="ltr">{c.caseNumber||'غير مسجّل'}</dd></div><div><dt>نطاق الخدمة</dt><dd>{c.city||'غير مؤكد'}</dd></div><div><dt>طبيعة النشاط</dt><dd>{models[c.businessModel]}</dd></div><div><dt>العنوان للجمهور</dt><dd>{c.addressHidden==='yes'&&<EyeOff size={13}/>} {hiddenStates[c.addressHidden]}</dd></div><div><dt>آخر إجراء مسجّل</dt><dd>{formatDate(c.lastAction,true)}</dd></div></dl>{c.email&&<div className="contact-meta"><span>بريد الإدارة</span><bdi>{c.email}</bdi></div>}{safeLink(c.website)&&<a className="website-link" href={safeLink(c.website)} target="_blank" rel="noreferrer">الموقع الإلكتروني<ExternalLink size={14}/></a>}</section><section className="panel readiness"><span className="readiness-icon"><FolderOpen size={22}/></span><h3>تجهيز الأدلة</h3><p><strong>{number(p.ready)}</strong> من {number(p.total)} بنود متوفرة</p><div className="progress-track"><i className={'progress-percent-'+p.percent}/></div><button className="text-link" onClick={()=>setTab('evidence')}>مراجعة قائمة الأدلة<ArrowUpLeft size={14}/></button></section><div className="private-note"><ShieldCheck size={16}/><p>مساحة متابعة خاصة<br/><span>أولويات داخلية وتحديث يدوي للحالات.</span></p></div></aside></div>
 {editEvidence&&<EvidenceForm evidence={editEvidence} busy={busy} onClose={()=>setEditEvidence(null)} onSave={saveEvidence}/>}{showEvent&&<EventForm onClose={()=>setShowEvent(false)} busy={busy} onSave={async e=>persist({...c,events:[...c.events,e],lastAction:e.date.slice(0,10)>c.lastAction?e.date.slice(0,10):c.lastAction},c.revision,'أُضيف إجراء مؤرخ: '+e.title)}/>}</>;
}
function downloadFile(filename:string,content:string,type:string){const url=URL.createObjectURL(new Blob([content],{type}));const a=document.createElement('a');a.href=url;a.download=filename;a.click();setTimeout(()=>URL.revokeObjectURL(url),1500)}

export default function Casebook({initialId=null}:{initialId?:string|null}){
 const [records,setRecords]=useState<SavedCase[]>([]),[loading,setLoading]=useState(true),[error,setError]=useState(''),[busy,setBusy]=useState(false),[toast,setToast]=useState('');
 const [view,setView]=useState<View>('dashboard'),[selected,setSelected]=useState<string|null>(initialId),[tab,setTab]=useState<Tab>('overview'),[mobileNav,setMobileNav]=useState(false),[help,setHelp]=useState(false),[edit,setEdit]=useState<Edit>(null),[dirty,setDirty]=useState(false);
 const [selectedProfile,setSelectedProfile]=useState<string|null>(null);
 const [googleFilter,setGoogleFilter]=useState('');
 const google=useGoogleWorkspace();
 const reviewDrafts=useReviewDrafts(google.session?.connected?google.session.email:null);
 const [operationsLocation,setOperationsLocation]=useState<string|null>(null);
 const dirtyRef=useRef(false);const urlRef=useRef('');
 useEffect(()=>{dirtyRef.current=dirty},[dirty]);
 const [query,setQuery]=useState(''),[filterStatus,setFilterStatus]=useState(''),[filterPriority,setFilterPriority]=useState(''),[filterIssue,setFilterIssue]=useState(''),[filtersOpen,setFiltersOpen]=useState(false),[layout,setLayout]=useState<'table'|'cards'>('table'),[sort,setSort]=useState('priority'),[exportOpen,setExportOpen]=useState(false);
 const notify=useCallback((t:string)=>setToast(t),[]);
 const [syncStatus,setSyncStatus]=useState<SyncStatus|null>(null),[lastRead,setLastRead]=useState('');
 const refreshGuard=useRef({busy:false,dirty:false,editing:false});
 const setDirtyState=useCallback((value:boolean)=>{dirtyRef.current=value;refreshGuard.current.dirty=value;setDirty(value)},[]);
 useEffect(()=>{refreshGuard.current={busy,dirty,editing:!!edit||help}},[busy,dirty,edit,help]);
 const refresher=useMemo(()=>createRefreshController({
  read:async()=>{const [response,metadata]=await Promise.all([fetch('/marsad/api/cases/',{cache:'no-store'}),fetch('/marsad/api/sync/',{cache:'no-store'}).catch(()=>null)]);const data=await response.json() as {cases:SavedCase[];error?:string};if(!response.ok)throw new Error(response.status===401?'انتهت جلسة الدخول. سجّل الدخول مجددًا.':data.error||'تعذّر تحديث الملفات.');if(!Array.isArray(data.cases))throw new Error('استجابة السجل غير مكتملة.');const meta=metadata?.ok?await metadata.json() as {status?:SyncStatus|null}:null;return {cases:data.cases,status:meta?.status,readAt:new Date().toISOString()}},
  canApply:()=>!refreshGuard.current.busy&&!refreshGuard.current.dirty&&!refreshGuard.current.editing&&!document.querySelector('[role=dialog]'),
  apply:(data:{cases:SavedCase[];status?:SyncStatus|null;readAt:string})=>{setRecords(data.cases);if(data.status!==undefined)setSyncStatus(data.status||null);setLastRead(data.readAt);setError('')},
  onError:(e:unknown)=>setError(e instanceof Error?e.message:'تعذّر الاتصال. تُعرض آخر نسخة محفوظة.')
 }),[]);
 const load=useCallback(async(quiet=false)=>{if(!quiet)setLoading(true);await refresher(quiet);if(!quiet)setLoading(false)},[refresher]);
 useEffect(()=>{const refresh=()=>{if(document.visibilityState==='visible'&&!refreshGuard.current.busy&&!refreshGuard.current.dirty&&!refreshGuard.current.editing&&!document.querySelector('[role=dialog]'))void load(true)};const timer=setInterval(refresh,45000);addEventListener('focus',refresh);document.addEventListener('visibilitychange',refresh);addEventListener('online',refresh);return()=>{clearInterval(timer);removeEventListener('focus',refresh);document.removeEventListener('visibilitychange',refresh);removeEventListener('online',refresh)}},[load]);
 useEffect(()=>{
  if(window.matchMedia('(max-width:760px)').matches)setLayout('cards');
  void load();
  function sync(){
   if(dirtyRef.current&&!confirm('لديك مسودة غير محفوظة. مغادرة الملف دون حفظ؟')){history.pushState({},'',urlRef.current);return}
   dirtyRef.current=false;
   setDirty(false);
   urlRef.current=location.pathname+location.search;
   const record=location.pathname.match(/^\/marsad\/cases\/([A-Za-z0-9_-]+)/);
   const query=new URLSearchParams(location.search);
   const requested=query.get('view')||'';
   const live=query.get('profile')||'';
   setSelected(record?.[1]??null);
   setSelectedProfile(!record&&requested==='files'&&/^locations\/[A-Za-z0-9_-]{1,150}$/.test(live)?live:null);
   setOperationsLocation(!record&&requested==='operations'&&/^locations\/[A-Za-z0-9_-]{1,150}$/.test(live)?live:null);
   setView(record?'cases':Object.hasOwn(pageCopy,requested)?requested as View:'dashboard');
   setExportOpen(false);
  }
  sync();
  addEventListener('popstate',sync);
  return()=>removeEventListener('popstate',sync);
 },[load]);
 useEffect(()=>{if(!toast)return;const t=setTimeout(()=>setToast(''),6000);return()=>clearTimeout(t)},[toast]);
 useEffect(()=>{
  if(!exportOpen)return;
  const hideOutside=(event:MouseEvent)=>{if(event.target instanceof Element&&!event.target.closest('.export-wrap'))setExportOpen(false)};
  const hideOnEscape=(event:KeyboardEvent)=>{if(event.key==='Escape')setExportOpen(false)};
  document.addEventListener('click',hideOutside);
  document.addEventListener('keydown',hideOnEscape);
  return()=>{
   document.removeEventListener('click',hideOutside);
   document.removeEventListener('keydown',hideOnEscape);
  };
 },[exportOpen]);
 useEffect(()=>{if(!dirty)return;function guard(e:BeforeUnloadEvent){e.preventDefault();e.returnValue=''}addEventListener('beforeunload',guard);return()=>removeEventListener('beforeunload',guard)},[dirty]);
 function changeRoute(destination:string){
  history.pushState({},'',destination);
  urlRef.current=destination;
  setMobileNav(false);
  setFiltersOpen(false);
  setExportOpen(false);
  window.scrollTo({top:0,behavior:'instant'});
 }
 function navigate(v:View,id:string|null=null,t:Tab='overview'){
  if(dirty&&!confirm('لديك مسودة غير محفوظة. مغادرة الملف دون حفظ؟'))return;
  setDirty(false);
  setView(id?'cases':v);
  setSelected(id);
  setSelectedProfile(null);
  setTab(t);
  changeRoute(id?'/marsad/cases/'+encodeURIComponent(id)+'/':v==='dashboard'?'/marsad/':'/marsad/?view='+v);
 }
 function openProfile(locationName:string){
  if(dirty&&!confirm('لديك مسودة غير محفوظة. مغادرة الملف دون حفظ؟'))return;
  setDirty(false);
  setView('files');
  setSelected(null);
  setSelectedProfile(locationName);
  changeRoute(googleProfileHref(locationName));
 }
 function openOperations(locationName:string|null=null){
  if(dirty&&!confirm('لديك مسودة غير محفوظة. مغادرة الملف دون حفظ؟'))return;
  setDirty(false);setView('operations');setSelected(null);setSelectedProfile(null);setOperationsLocation(locationName);
  changeRoute('/marsad/?view=operations'+(locationName?'&profile='+encodeURIComponent(locationName):''));
 }
 const persist:Persist=async(c,revision,audit)=>{if(busy)return false;setBusy(true);try{const r=await fetch('/marsad/api/cases',{method:'POST',headers:{'Content-Type':'application/json','X-Casebook-Request':'1'},body:JSON.stringify({record:c,expectedRevision:revision,audit})});const data=await r.json() as {error?:string;record:SavedCase};if(!r.ok)throw new Error(data.error);setRecords(p=>p.some(x=>x.id===c.id)?p.map(x=>x.id===c.id?data.record:x):[...p,data.record]);notify('تم الحفظ بنجاح.');return true}catch(e){notify(e instanceof Error?e.message:'تعذّر الحفظ؛ أعد المحاولة.');return false}finally{setBusy(false)}};
 const active=records.filter(c=>c.status!=='archived'),current=records.find(c=>c.id===selected);
 const linkedCases=useMemo(()=>casesByLocation(records),[records]);
 const profile=google.snapshot?.profiles.find(p=>p.name===selectedProfile);
 const currentLocation=current?profileLocation(current.profileId):null;
 const linkedProfile=google.snapshot?.profiles.find(p=>p.name===currentLocation);
 const filtered=records.filter(c=>(filterStatus==='archived'?true:c.status!=='archived')&&(!filterStatus||c.status===filterStatus||(filterStatus==='operational'&&['restored','verified'].includes(c.status))||(filterStatus==='action'&&!['review','restored','verified','archived'].includes(c.status)))&&(!filterPriority||c.priority===filterPriority)&&(!filterIssue||c.issue===filterIssue)&&(!query||[c.name,c.shortName,c.profileId,c.caseNumber,c.reason,c.notes,...c.tags].join(' ').toLowerCase().includes(query.trim().toLowerCase()))).sort((a,b)=>sort==='name'?a.name.localeCompare(b.name,'ar'):sort==='recent'?b.lastAction.localeCompare(a.lastAction):rank[a.priority]-rank[b.priority]||a.name.localeCompare(b.name,'ar'));
 const review=active.filter(c=>c.status==='review').length,action=active.filter(c=>!['review','restored','verified'].includes(c.status)).length,restored=active.filter(c=>['restored','verified'].includes(c.status)).length;
 const allEvents=active.flatMap(c=>c.events.map(e=>({...e,caseName:c.shortName||c.name,caseId:c.id}))).sort((a,b)=>b.date.localeCompare(a.date));
 const upcoming=active.filter(c=>!['restored','verified'].includes(c.status)).sort((a,b)=>rank[a.priority]-rank[b.priority]).slice(0,3);
 const hasFilters=!!(query||filterStatus||filterPriority||filterIssue);
 function clear(){setQuery('');setFilterStatus('');setFilterPriority('');setFilterIssue('')}
 function statFilter(s:string){setFilterStatus(s);setFilterPriority('');setFilterIssue('');setQuery('');navigate('cases')}
 function openDirectory(filter:string){setGoogleFilter(filter);navigate('files')}
 function addGoogleCase(item:GoogleProfile){
  const state=item.details?.status;
  setEdit({record:{...blankCase(),name:item.title,category:item.category?.label||'',city:item.locality||'',
   profileId:item.name.replace(/^locations\//,''),googleStatus:state&&state!=='unavailable'?googleStateLabel(state)[0]:''
  },revision:0});
 }
 function exportGoogle(){
  const data=google.snapshot;
  if(!data)return;
  saveCsv('marsad-google-'+today()+'.csv',[
   ['اسم النشاط','معرّف الملف','الفئة','حالة إدارة الملف','حالة الدليل','آخر قراءة للحالة','حالات المتابعة المطابقة'],
   ...data.profiles.map(item=>[item.title,item.name,item.category?.label||'',
    googleStateLabel(item.details?.status||'reading')[0],googleStateLabel(directoryState(item))[0],
    item.statusReadAt||'',linkedCases.get(item.name)?.length??0])
  ]);
  setExportOpen(false);
  notify('تم تنزيل ملفات Google المقروءة.');
 }
 function doExport(csv=false){if(csv){const rows=[['اسم النشاط','الحالة','حالة Google','السبب','آخر إجراء','الأولوية','المستندات المتوفرة','الخطوة التالية'],...records.map(c=>[c.name,statuses[c.status],c.googleStatus,c.reason,c.lastAction,priorities[c.priority],c.evidence.filter(e=>e.state==='available').map(e=>e.title).join('؛ '),c.nextStep])];const cell=(v:string)=>'"'+(/^[=+@\-\t\r]/.test(v)?"'":'')+v.replace(/"/g,'""')+'"';downloadFile('marsad-cases-'+today()+'.csv','\uFEFF'+rows.map(r=>r.map(cell).join(',')).join('\r\n'),'text/csv;charset=utf-8')}else downloadFile('marsad-backup-'+today()+'.json',JSON.stringify({version:1,exportedAt:new Date().toISOString(),cases:records},null,2),'application/json');setExportOpen(false);notify('تم تنزيل نسخة من البيانات.')}
 return <div className="app-shell"><a className="skip-link" href="#main">تخطي إلى المحتوى</a>{mobileNav&&<button className="nav-overlay" aria-label="إغلاق القائمة" onClick={()=>setMobileNav(false)}/>}
 <aside className={'sidebar '+(mobileNav?'open':'')}><a className="brand-link" href="/marsad/" onClick={e=>{e.preventDefault();navigate('dashboard')}}><Brand/></a><div className="workspace-label">مساحة العمل <span>خاصة</span></div><nav aria-label="القائمة الرئيسية">{navItems.map(n=><button key={n.id} className={view===n.id?'active':''} aria-current={view===n.id?'page':undefined} onClick={()=>navigate(n.id)}><n.icon size={19}/><span>{n.label}</span>{n.id==='files'&&google.snapshot&&<small>{number(google.snapshot.profiles.length)}</small>}{n.id==='cases'&&lastRead&&<small>{number(active.length)}</small>}</button>)}</nav><div className="sidebar-separator"/><div className="sidebar-label">حالات المتابعة</div><button className="sidebar-status" onClick={()=>statFilter('review')}><i className="dot amber"/>بانتظار Google <small>{number(review)}</small></button><button className="sidebar-status" onClick={()=>statFilter('action')}><i className="dot coral"/>تحتاج إجراء <small>{number(action)}</small></button><button className="sidebar-status" onClick={()=>statFilter('operational')}><i className="dot green"/>موثّقة أو مستعادة <small>{number(restored)}</small></button><div className="sidebar-bottom"><div className="sidebar-tip"><ShieldCheck size={21}/><strong>كل حالة لها مسار</strong><p>أدلة واضحة، وخطوة تالية،<br/>وسجل يحفظ التفاصيل.</p></div><button className="help-link" onClick={async()=>{if((dirty||reviewDrafts.count>0)&&!confirm('لديك مسودة غير محفوظة. تسجيل الخروج يمسح مسودات الردود المؤقتة. المتابعة؟'))return;const r=await fetch('/marsad/api/auth',{method:'POST',headers:{'Content-Type':'application/json','X-Casebook-Request':'1'},body:JSON.stringify({action:'logout'})});if(r.ok)location.assign('/marsad/login/');else notify('تعذّر تسجيل الخروج. أعد المحاولة.')}}><LockKeyhole size={17}/>تسجيل الخروج</button><button className="help-link" onClick={()=>setHelp(true)}><HelpCircle size={17}/>دليل استخدام مرصد<ArrowUpLeft size={15}/></button><a className="workspace-home-link" href="/" target="_blank" rel="noreferrer">الموقع الرئيسي<ExternalLink size={14}/></a><div className="profile"><img src="/assets/brand/eslam-elshikh-portrait-20260827.webp" width="36" height="36" alt="المهندس إسلام الشيخ"/><div><strong>إسلام الشيخ</strong><small>مدير مساحة العمل</small></div><span className="online-dot"/></div></div></aside>
 <div className="main-shell"><header className="topbar"><div className="topbar-crumb"><button className="icon-btn mobile-menu" aria-label="فتح القائمة" onClick={()=>setMobileNav(true)}><Menu size={22}/></button><span>مساحة العمل</span><ChevronLeft size={14}/><strong>{selectedProfile?'ملف Google':selected?'تفاصيل الحالة':navItems.find(n=>n.id===view)?.label}</strong></div><div className="topbar-right"><span className="save-state">{busy?<LoaderCircle size={15} className="spin"/>:<Cloud size={16}/>}<i/>{busy?'جارٍ الحفظ…':'السجل محفوظ'}</span><ThemeToggle/><span className="topbar-divider"/><span className="today"><CalendarDays size={16}/>{formatDate(today(),true)}</span><button className="icon-btn" title="تحديث مرصد" aria-label="تحديث مرصد" disabled={busy||dirty||!!edit} onClick={()=>{void load();void google.refresh()}}><RefreshCw size={17} className={loading||google.reading?'spin':''}/></button></div></header>
 <main id="main" className="main-content">
 {error&&<div className="sync-error" role="alert"><AlertCircle size={17}/><p>{error}</p><button onClick={()=>void load()}>إعادة قراءة الحالات</button></div>}
 {selectedProfile?profile?
  <GoogleProfileDetail key={profile.name} profile={profile} google={google} cases={linkedCases.get(profile.name)??[]}
   onBack={()=>navigate('files')} onOpenCase={id=>navigate('cases',id)} onAddCase={addGoogleCase} onOperations={()=>openOperations(profile.name)}/>:
  <Empty title={google.reading?'جارٍ تحميل ملف Google':'ملف Google غير متاح'} body={google.session?.connected?'اختر ملفًا من دليل الحساب المتصل.':'اربط حساب إدارة ملفات Google لعرض هذا الملف.'}
   action={<div className="google-report-actions"><GoogleConnectionAction google={google}/><button className="btn secondary" onClick={()=>navigate('files')}>عودة إلى الملفات</button></div>}/>:
 selected?current?
  <>
   {linkedProfile&&<div className="google-case-bridge"><span><Radio size={16}/> مرتبط بملف Google</span><button className="text-link" onClick={()=>openProfile(linkedProfile.name)}>عرض الملف الحي في مرصد<ArrowUpLeft size={15}/></button></div>}
   <Detail key={current.id} c={current} tab={tab} setTab={setTab} onBack={()=>navigate('cases')} onEdit={()=>setEdit({record:current,revision:current.revision})} persist={persist} busy={busy} notify={notify} onDirty={setDirtyState}/>
  </>:
  <Empty title={loading?'جارٍ تحميل الحالة':'الحالة غير متاحة'} body="يمكنك العودة إلى الحالات الموثّقة." action={<button className="btn primary" onClick={()=>navigate('cases')}>عرض الحالات</button>}/>:
 <>
  <section className={'page-heading '+(view==='dashboard'?'workspace-hero':'')}>
    <div><p className="eyebrow"><span className="little-line"/>مساحة المهندس إسلام الشيخ</p><h1>{pageCopy[view][0]}</h1><p>{pageCopy[view][1]}</p></div>
    {(view==='dashboard'||view==='files'||view==='cases')&&<div className="heading-actions">
     <div className="export-wrap"><button className="btn secondary" disabled={!records.length&&!google.snapshot?.profiles.length}
      onClick={()=>setExportOpen(!exportOpen)} aria-expanded={exportOpen}><ArrowDownToLine size={16}/>تصدير<ChevronDown size={13}/></button>
      {exportOpen&&<div className="export-menu">
       {google.snapshot?.profiles.length?<button onClick={exportGoogle}>ملفات Google CSV<Table2 size={15}/></button>:null}
       {records.length>0&&<><button onClick={()=>doExport(true)}>الحالات المحفوظة CSV<Table2 size={15}/></button><button onClick={()=>doExport()}>نسخة الحالات JSON<Download size={15}/></button></>}
      </div>}
     </div>
     {view==='dashboard'&&!google.session?.connected?<GoogleConnectionAction google={google}/>:
      <button className="btn primary" onClick={()=>setEdit({record:blankCase(),revision:0})}><Plus size={18}/>إضافة متابعة</button>}
    </div>}
  </section>
  {view==='dashboard'&&<>
   <WorkspaceStats google={google} casesCount={lastRead?active.length:null} onFiles={openDirectory} onCases={()=>statFilter('')}/>
   <SourceNotice google={google} lastRead={lastRead} onOpen={()=>navigate('sources')}/>
  </>}
  {view==='files'&&<GoogleDirectory google={google} cases={linkedCases} filter={googleFilter} setFilter={setGoogleFilter} onOpen={openProfile}/>}
  {view==='operations'&&<GoogleOperations google={google} locationName={operationsLocation} onSelect={name=>openOperations(name||null)} onOpenProfile={openProfile} drafts={reviewDrafts}/>}
  {view==='cases'&&<>
 <section className="panel cases-panel"><div className="table-heading"><div><h2>ملفات المتابعة <span>{number(filtered.length)}</span></h2><p>ابدأ بالأولوية، وافتح الملف لمراجعة التفاصيل.</p></div><div className="view-switch" aria-label="طريقة عرض الملفات"><button aria-label="عرض الجدول" aria-pressed={layout==='table'} className={layout==='table'?'active':''} onClick={()=>setLayout('table')}><Table2 size={17}/></button><button aria-label="عرض البطاقات" aria-pressed={layout==='cards'} className={layout==='cards'?'active':''} onClick={()=>setLayout('cards')}><Grid2X2 size={17}/></button></div></div>
 <div className="table-toolbar"><div className="quick-tabs"><button className={!filterStatus?'active':''} onClick={()=>setFilterStatus('')}>الكل <small>{number(active.length)}</small></button><button className={filterStatus==='review'?'active':''} onClick={()=>setFilterStatus('review')}>قيد المراجعة <small>{number(review)}</small></button><button className={filterStatus==='action'?'active':''} onClick={()=>setFilterStatus('action')}>تحتاج إجراء <small>{number(action)}</small></button><button className={filterStatus==='operational'?'active':''} onClick={()=>setFilterStatus('operational')}>موثّقة <small>{number(restored)}</small></button></div><div className="search-filters"><label className="search"><Search size={17}/><input aria-label="البحث في الملفات" placeholder="ابحث عن نشاط أو رقم ملف…" value={query} onChange={e=>setQuery(e.target.value)}/>{query&&<button aria-label="مسح البحث" onClick={()=>setQuery('')}><X size={14}/></button>}</label><button className={'btn secondary filter-button '+(filtersOpen?'selected':'')} onClick={()=>setFiltersOpen(!filtersOpen)} aria-expanded={filtersOpen}><SlidersHorizontal size={16}/>تصفية{(filterPriority||filterIssue)&&<i/>}</button></div></div>
 {filtersOpen&&<div className="filter-panel"><Field label="الحالة"><select value={filterStatus} onChange={e=>setFilterStatus(e.target.value)}><option value="">كل الحالات</option><option value="action">تحتاج إجراء</option><option value="operational">موثّقة أو مستعادة</option><Options items={statuses}/></select></Field><Field label="الأولوية"><select value={filterPriority} onChange={e=>setFilterPriority(e.target.value)}><option value="">كل الأولويات</option><Options items={priorities}/></select></Field><Field label="نوع المشكلة"><select value={filterIssue} onChange={e=>setFilterIssue(e.target.value)}><option value="">كل المشكلات</option><Options items={issues}/></select></Field><button className="text-link" onClick={clear}>مسح الفلاتر<X size={14}/></button></div>}
 {filtered.length===0?<Empty title="لا توجد ملفات تطابق البحث" body="جرّب اسمًا آخر أو عدّل الفلاتر المحددة." action={hasFilters?<button className="btn secondary" onClick={clear}>مسح البحث والفلاتر</button>:<button className="btn primary" onClick={()=>setEdit({record:blankCase(),revision:0})}>إضافة ملف</button>}/>:layout==='table'?<div className="table-scroll"><table className="case-table"><caption className="sr-only">الملفات التجارية وحالاتها وأولوياتها ومستنداتها والخطوات التالية</caption><thead><tr><th>اسم النشاط</th><th>الحالة الموثّقة</th><th>سبب التعليق / المشكلة</th><th>آخر إجراء</th><th>الأولوية</th><th>المستندات</th><th>الخطوة التالية</th><th><span className="sr-only">فتح الملف</span></th></tr></thead><tbody>{filtered.map(c=><tr key={c.id}><td><a className="business-cell" href={'/marsad/cases/'+c.id} onClick={e=>{e.preventDefault();navigate('files',c.id)}}><Avatar c={c}/><span><strong>{c.name}</strong><small>{c.city||'نطاق غير محدد'}<i/>{c.category||'نشاط غير محدد'}</small></span></a></td><td><Badge c={c}/><small className="status-caption">{c.googleStatus||'حالة Google غير مسجّلة'}</small><Freshness c={c}/></td><td><span className="issue-label">{issues[c.issue]}</span><small className="reason-preview">{c.reason||'غير مؤكد'}</small></td><td className="date-cell">{formatDate(c.lastAction)}<small>{c.lastAction?new Date(c.lastAction).getFullYear():''}</small></td><td><Priority value={c.priority}/></td><td><button className="doc-button" aria-label={'أدلة '+c.shortName} onClick={()=>navigate('files',c.id,'evidence')}><Progress c={c}/></button></td><td><p className="next-preview">{c.nextStep||'لم تُحدد بعد'}</p></td><td><a className="row-arrow" href={'/marsad/cases/'+c.id} aria-label={'فتح '+c.name} onClick={e=>{e.preventDefault();navigate('files',c.id)}}><ArrowUpLeft size={17}/></a></td></tr>)}</tbody></table></div>:<div className="case-cards">{filtered.map(c=><article className="case-card" key={c.id}><div><Avatar c={c}/><Badge c={c}/></div><h3><a href={'/marsad/cases/'+c.id} onClick={e=>{e.preventDefault();navigate('files',c.id)}}>{c.name}</a></h3><p>{issues[c.issue]} · {c.city||'نطاق غير محدد'}</p><div className="card-tags"><Priority value={c.priority}/><span>{formatDate(c.lastAction)}</span></div><div className="card-next">{c.nextStep||'أضف الخطوة التالية.'}</div><Freshness c={c}/><footer><Progress c={c}/><button className="text-link" onClick={()=>navigate('files',c.id)}>فتح الملف<ArrowUpLeft size={15}/></button></footer></article>)}</div>}
 <div className="table-footer"><span>عرض {number(filtered.length)} من {number(filterStatus==='archived'?records.length:active.length)} حالة</span><label>ترتيب حسب<select aria-label="ترتيب الملفات" value={sort} onChange={e=>setSort(e.target.value)}><option value="priority">الأولوية</option><option value="recent">آخر إجراء</option><option value="name">اسم النشاط</option></select><ChevronDown size={12}/></label></div></section>
 </>}
 {view==='dashboard'&&<div className="dashboard-bottom"><section className="panel focus-panel"><div className="panel-title"><div><span className="eyebrow">خطوتك القادمة</span><h2>أين نركّز الآن؟</h2></div><span className="subtle-icon"><ArrowUpLeft size={20}/></span></div>{upcoming.length?upcoming.map((c,i)=><button className="focus-item" key={c.id} onClick={()=>navigate('files',c.id)}><span className="focus-number">{number(i+1).padStart(2,'٠')}</span><div><strong>{c.shortName||c.name}</strong><p>{c.nextStep||'حدّد الخطوة التالية.'}</p></div><ChevronLeft size={17}/></button>):<p className="muted">لا توجد حالات تتطلب متابعة حاليًا.</p>}</section><section className="panel recent-panel"><div className="panel-title"><div><span className="eyebrow">آخر المستجدات</span><h2>خطوات موثّقة</h2></div><button className="text-link" onClick={()=>navigate('timeline')}>عرض السجل<ArrowUpLeft size={14}/></button></div><Timeline entries={allEvents.slice(0,3)} onOpen={id=>navigate('files',id,'timeline')}/></section></div>}
 {view==='sources'&&<SourcesPanel status={syncStatus} records={active} lastRead={lastRead} loading={loading} onRefresh={()=>void load()} google={google}/>}
 {view==='evidence'&&<><div className="library-summary"><span className="library-icon"><FolderOpen size={25}/></span><div><h2>{number(active.reduce((n,c)=>n+c.evidence.length,0))} دليلًا في {number(active.length)} ملفات</h2><p>المتاح والمؤكد منفصل عن المستندات التي تحتاج مراجعة أو تحديثًا.</p></div><span className="tag">{number(active.reduce((n,c)=>n+evidenceProgress(c).ready,0))} متوفر</span></div><div className="evidence-library">{active.map(c=><section className="panel" key={c.id}><div className="library-case-head"><Avatar c={c}/><div><h2>{c.shortName||c.name}</h2><p>{c.category}</p></div><Badge c={c}/></div><Progress c={c}/><div className="library-docs">{c.evidence.map(e=><div key={e.id}><FileText size={16}/><span>{e.title}</span><i className={'doc-dot '+e.state} title={evidenceStates[e.state]}/><small>{evidenceStates[e.state]}</small></div>)}</div><button className="btn secondary" onClick={()=>navigate('files',c.id,'evidence')}>إدارة الأدلة<ArrowUpLeft size={16}/></button></section>)}</div></>}
 {view==='timeline'&&<section className="panel global-timeline"><div className="panel-title"><h2>مسار المتابعة</h2><span className="tag">{number(allEvents.length)} إجراء مسجّل</span></div>{allEvents.length?<Timeline entries={allEvents} onOpen={id=>navigate('files',id,'timeline')}/>:<Empty title="لا توجد إجراءات بعد" body="افتح أحد الملفات وسجّل أول إجراء."/>}</section>}
 </>}<footer className="page-footer"><span><span className="tiny-brand">مرصد</span> بهوية المهندس إسلام الشيخ.</span><span>مساحة إدارة مستقلة لملفات Google Business Profile</span><span className="private-footer"><ShieldCheck size={13}/>مساحة خاصة</span></footer></main></div>
 {edit&&<CaseForm key={edit.record.id} edit={edit} onClose={()=>setEdit(null)} onSave={persist} busy={busy}/>}
 {help&&<Modal title="مرحبًا بك في مرصد" subtitle="أربع خطوات لمتابعة منظمة لكل ملف." onClose={()=>setHelp(false)}><div className="modal-body help-body">{[{title:'حدّث بطاقة الملف',text:'سجّل الحالة كما ظهرت، وتاريخ فحصها، والسبب والأولوية والخطوة التالية.'},{title:'جهّز الأدلة',text:'أضف البنود وروابط المستندات، وميّز المتوفر من الناقص أو غير المؤكد. راجع السريان والمطابقة.'},{title:'اكتب الطلب أو المتابعة',text:'استخدم المحرر واحفظ المسودة وانسخ النص عند الحاجة. المسودات مستقلة عن تاريخ الإرسال.'},{title:'وثّق كل إجراء',text:'أضف القرار أو الإرسال أو المتابعة بتاريخها. يتوفر التصدير بصيغة JSON أو CSV.'}].map((x,i)=><div className="help-step" key={x.title}><span>{number(i+1)}</span><div><h3>{x.title}</h3><p>{x.text}</p></div></div>)}<div className="help-note"><Info size={18}/><p>راجع صفحة المصادر لمعرفة الاتصال الفعلي وتاريخ المراجعة. يتحدّث السجل كل 45 ثانية أثناء فتح اللوحة، ويُؤجّل أثناء التحرير. لا تُرسل اللوحة اعتراضات ولا تُعدّل ملفات Google.</p></div></div></Modal>}
 {toast&&<div className="toast" role="status"><CheckCircle2 size={19}/><span>{toast}</span><button aria-label="إغلاق التنبيه" onClick={()=>setToast('')}><X size={16}/></button></div>}
 </div>;
}
