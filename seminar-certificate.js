/* GAAWOW EMS Seminar Certificate Generator v2
 * Files (all in the same folder):
 *   seminar-certificate.html
 *   seminar-certificate.js            (this file)
 *   (photo + QR + signatures are now built into this file)
 *   seminar-certificate-template.png  (background, 1536 x 857)
 * v2: calls window.GAA_EXTRAS(ctx) at the end of draw().
 */
(function(){
'use strict';
const SUPABASE_URL='https://mytyvqwrxnxpxnxpiicj.supabase.co';
const SUPABASE_KEY='sb_publishable_2AvWfupkF1b_s0RjIbAi5g_RqLCs145';
const TABLE='seminar_certificates';
const TEMPLATE='./seminar-certificate-template.png';
const $=id=>document.getElementById(id);
const canvas=$('canvas'),ctx=canvas.getContext('2d');
const sb=window.supabase.createClient(SUPABASE_URL,SUPABASE_KEY);
let bg=new Image(),loaded=false,recordId=null,studentRows=[],institutionRows=[],lastVerifyUrl='';
function today(){return new Date().toISOString().slice(0,10)}
function code(prefix){return prefix+'-'+new Date().getFullYear()+'-'+Math.random().toString(36).slice(2,8).toUpperCase()}
function msg(text,type='info'){const e=$('message');e.className='msg '+type;e.textContent=text;}
function clearMsg(){const e=$('message');e.className='msg';e.textContent='';}
function setStatus(t){$('previewStatus').textContent=t;}
function escapeText(s){return String(s||'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
function fitText(text,x,y,maxW,font,color,align='center'){ctx.save();ctx.textAlign=align;ctx.fillStyle=color;ctx.font=font;let f=parseFloat(font.match(/(\d+)px/)?.[1]||30);while(ctx.measureText(text).width>maxW&&f>14){f-=1;ctx.font=font.replace(/\d+px/,f+'px');}ctx.fillText(text,x,y);ctx.restore();}
function draw(){
 if(!loaded){ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.fillStyle='#0B1E63';ctx.font='bold 32px Arial';ctx.textAlign='center';ctx.fillText('GAAWOW ACADEMY',768,420);return;}
 ctx.clearRect(0,0,canvas.width,canvas.height);
 ctx.drawImage(bg,0,0,canvas.width,canvas.height);
 const name=$('recipient').value.trim(),title=$('seminarTitle').value.trim();
 const nameColor=$('nameColor').value,infoColor=$('infoColor').value;
 // Clean the recipient's writable area only. Keep the ornamental divider intact.
 ctx.save();ctx.fillStyle='#fff';ctx.fillRect(365,368,806,54);ctx.restore();
 fitText(name||'STUDENT NAME',768,407,880,'bold 42px Cinzel, Georgia, serif',nameColor);
 fitText(title||'SEMINAR TITLE',768,501,860,'bold 26px Cinzel, Georgia, serif',nameColor);
 // Optional description is stored in the database but deliberately not rendered.
 const date=$('seminarDate').value?new Date($('seminarDate').value+'T12:00:00').toLocaleDateString('en-GB',{day:'2-digit',month:'long',year:'numeric'}):'';
 const venue=$('venue').value.trim();const cert=$('certificateNo').value;
 fitText(date,267,642,270,'bold 20px Georgia, serif',infoColor,'left');
 fitText(venue,721,642,262,'bold 20px Georgia, serif',infoColor,'left');
 fitText(cert,1157,642,300,'bold 18px Georgia, serif',infoColor,'left');
 // Photo + QR + handwritten signatures (seminar-certificate-extras.js)
 drawExtras(ctx);
 setStatus('Preview ready • 1536 × 857 px • Landscape');
}
function generateIds(){if(!$('certificateNo').value)$('certificateNo').value=code('GAA-SEM');if(!$('verifyCode').value)$('verifyCode').value=Math.random().toString(36).slice(2,10).toUpperCase();}
function getStudent(){return studentRows.find(s=>s.id===$('student').value)||null;}
function getInstitution(){return institutionRows.find(i=>i.id===$('institution').value)||null;}
async function loadInstitutions(){
 const {data,error}=await sb.from('institutions').select('id,name,logo_url').order('name');
 if(error){$('institution').innerHTML='<option value="">Could not load institutions</option>';msg('Institutions could not be loaded. Check login and institution table permissions: '+error.message,'error');return;}
 institutionRows=data||[];$('institution').innerHTML='<option value="">Select institution</option>'+institutionRows.map(i=>`<option value="${i.id}">${escapeText(i.name||'Institution')}</option>`).join('');
 const {data:userData}=await sb.auth.getUser();const user=userData?.user;
 if(user){const {data:profile}=await sb.from('profiles').select('institution_id,role').eq('id',user.id).maybeSingle();if(profile?.institution_id){$('institution').value=profile.institution_id;await loadStudents();}}
}
async function loadStudents(){
 const inst=$('institution').value;$('student').innerHTML='<option value="">Loading students…</option>';studentRows=[];$('recipient').value='';$('photoWrap').classList.add('hide');
 if(!inst){$('student').innerHTML='<option value="">Select institution first</option>';draw();return;}
 const {data,error}=await sb.from('students').select('id,full_name,student_id').eq('institution_id',inst).order('full_name');
 if(error){$('student').innerHTML='<option value="">Unable to load students</option>';msg('Student list could not load: '+error.message,'error');return;}
 studentRows=data||[];$('student').innerHTML='<option value="">Select student</option>'+studentRows.map(s=>`<option value="${s.id}">${escapeText(s.full_name)}${s.student_id?' · '+escapeText(s.student_id):''}</option>`).join('');
}
function studentChanged(){const s=getStudent();$('recipient').value=s?.full_name||'';draw();useStudentPhoto();}
function verifyUrl(){return location.origin+location.pathname.replace(/[^\/]*$/,'')+'verify.html?s='+encodeURIComponent($('verifyCode').value);}
async function save(){clearMsg();const s=getStudent(),i=getInstitution();if(!i||!s||!$('seminarTitle').value.trim()||!$('seminarDate').value||!$('venue').value.trim()){msg('Select institution and student, and complete Seminar Title, Date and Venue.','error');return;}
const {data:auth,error:authErr}=await sb.auth.getUser();if(authErr||!auth?.user){msg('Please sign in again before saving.','error');return;}
generateIds();const payload={institution_id:i.id,student_id:s.id,student_name_snapshot:s.full_name,seminar_title:$('seminarTitle').value.trim(),seminar_description:$('seminarDescription').value.trim()||null,seminar_date:$('seminarDate').value,venue:$('venue').value.trim(),certificate_no:$('certificateNo').value,verify_code:$('verifyCode').value,issue_date:$('issueDate').value||today(),registrar_name:$('registrar').value.trim()||null,director_name:$('director').value.trim()||null,status:'valid',issued_by:auth.user.id,verification_url:verifyUrl()};
$('saveBtn').disabled=true;try{const {data,error}=await sb.from(TABLE).insert(payload).select('*').single();if(error)throw error;recordId=data.id;lastVerifyUrl=data.verification_url||verifyUrl();msg('Certificate saved successfully. Record ID: '+recordId,'success');draw();}catch(e){msg('Save failed: '+(e.message||e.details||'Database error')+'. Confirm the seminar_certificates SQL table and RLS policies are installed.','error');}finally{$('saveBtn').disabled=false;}}
function exportURL(){try{return canvas.toDataURL('image/png');}catch(e){msg('Cannot export: the student photo comes from a host that blocks canvas export (CORS). Upload the photo manually, or store photos in a public Supabase Storage bucket.','error');return null;}}
function downloadPNG(){draw();const u=exportURL();if(!u)return;const a=document.createElement('a');a.download=($('certificateNo').value||'seminar-certificate')+'.png';a.href=u;a.click();}
function downloadPDF(){draw();const u=exportURL();if(!u)return;const {jsPDF}=window.jspdf;const pdf=new jsPDF({orientation:'landscape',unit:'mm',format:'a4'});pdf.addImage(u,'PNG',0,0,297,210);pdf.save(($('certificateNo').value||'seminar-certificate')+'.pdf');}
function printCert(){draw();const url=exportURL();if(!url)return;const w=window.open('','_blank');if(!w){msg('Popup blocked. Allow popups to print certificate.','error');return;}w.document.write('<!doctype html><html><head><title>Print Seminar Certificate</title><style>@page{size:A4 landscape;margin:0}html,body{margin:0;width:100%;height:100%}img{width:100vw;height:100vh;object-fit:contain}</style></head><body><img src="'+url+'"><script>window.onload=()=>{window.print();window.onafterprint=()=>window.close()}<\/script></body></html>');w.document.close();}
async function verify(codeOverride){const code=(typeof codeOverride==='string'?codeOverride:$('verifyCode').value).trim();if(!code){msg('Generate a verification code first.','error');return;}const {data,error}=await sb.rpc('verify_seminar_certificate',{p_verify_code:code});if(error){msg('Verification failed. Confirm the setup SQL is installed: '+error.message,'error');return;}const row=Array.isArray(data)?data[0]:data;if(!row){msg('Certificate not found. This code is not registered.','error');return;}const state=String(row.status||'').toUpperCase();msg(`${state==='VALID'?'VERIFIED':'RECORD FOUND'} • ${row.student_name} • ${row.seminar_title} • ${row.institution_name} • ${state}`,'success');}

/* ============ Photo + QR + signatures (built in) ============ */
const LKEY='gaawowSeminarLayout6';
const LDEF={photoOn:true,photoX:1390,photoY:388,photoSize:188,qrOn:true,qrX:1440,qrY:570,qrSize:111,sigOn:true,regX:350,regY:708,dirX:1195,dirY:710,sigSize:54};
let L;try{L=Object.assign({},LDEF,JSON.parse(localStorage.getItem(LKEY)||'{}'));}catch(e){L=Object.assign({},LDEF);}
const LIDS={photoOn:'lyPhotoOn',photoX:'lyPhotoX',photoY:'lyPhotoY',photoSize:'lyPhotoSize',qrOn:'lyQrOn',qrX:'lyQrX',qrY:'lyQrY',qrSize:'lyQrSize',sigOn:'lySigOn',regX:'lyRegX',regY:'lyRegY',dirX:'lyDirX',dirY:'lyDirY',sigSize:'lySigSize'};
const FONT_REG="'Mrs Saint Delafield','Brush Script MT',cursive",FONT_DIR="'Herr Von Muellerhoff','Brush Script MT',cursive";
let photo=null,photoUploaded=false,photoToken=0;
function saveLayout(){try{localStorage.setItem(LKEY,JSON.stringify(L));}catch(e){}}
function ink(n){return String(n||'').replace(/^(dr|eng|prof|mr|mrs|ms)\.?\s+/i,'').trim();}
function drawPhoto(c){
 if(!L.photoOn||!photo||!photo.naturalWidth)return;
 const r=L.photoSize/2,x=L.photoX,y=L.photoY;
 c.save();c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.clip();c.fillStyle='#fff';c.fillRect(x-r,y-r,2*r,2*r);
 const s=Math.max(2*r/photo.naturalWidth,2*r/photo.naturalHeight),w=photo.naturalWidth*s,h=photo.naturalHeight*s;
 c.drawImage(photo,x-w/2,y-h/2,w,h);c.restore();
 c.save();c.lineWidth=3;c.strokeStyle='#D4AF37';c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.stroke();c.restore();
}
function drawQR(c){
 if(!L.qrOn||typeof window.qrcode!=='function')return;
 const code=$('verifyCode').value.trim();if(!code)return;
 let q;try{q=window.qrcode(0,'L');q.addData(verifyUrl());q.make();}catch(e){return;}
 // Whole-pixel modules (crisp, scannable): module size = floor(target size / module count)
 const n=q.getModuleCount(),cell=Math.max(2,Math.floor(L.qrSize/n)),size=n*cell,pad=5;
 const x0=Math.round(L.qrX-size/2),y0=Math.round(L.qrY-size/2);
 c.save();c.imageSmoothingEnabled=false;
 c.fillStyle='#fff';c.fillRect(x0-pad,y0-pad,size+2*pad,size+2*pad);
 c.fillStyle='#000';
 for(let r=0;r<n;r++)for(let k=0;k<n;k++)if(q.isDark(r,k))c.fillRect(x0+k*cell,y0+r*cell,cell,cell);
 c.restore();
}
function sign(c,text,x,y,fam){
 if(!text)return;c.save();c.translate(x,y);c.fillStyle='#10245E';c.textAlign='center';
 let s=L.sigSize;c.font=s+'px '+fam;while(c.measureText(text).width>300&&s>18){s-=2;c.font=s+'px '+fam;}
 c.fillText(text,0,0);c.restore();
}
function drawExtras(c){
 drawPhoto(c);drawQR(c);
 if(!L.sigOn)return;
 sign(c,ink($('registrar').value.trim()),L.regX,L.regY,FONT_REG);
 sign(c,ink($('director').value.trim()),L.dirX,L.dirY,FONT_DIR);
}
// ---- automatic student photo ----
function loadImg(url,cors){return new Promise((res,rej)=>{const im=new Image();if(cors)im.crossOrigin='anonymous';im.onload=()=>res(im);im.onerror=()=>rej(new Error('load'));im.src=url;});}
async function tryUrls(urls){
 for(const u of urls){
  try{return {img:await loadImg(u,true),url:u,tainted:false};}catch(e){}
  try{return {img:await loadImg(u,false),url:u,tainted:true};}catch(e){}
 }
 return null;
}
function photoCandidates(row){
 const keys=['photo_url','photo','avatar_url','image_url','picture_url','passport_photo_url','profile_photo','photo_path','image','picture'];
 let v=null;for(const k of keys){if(row[k]){v=String(row[k]).trim();break;}}
 if(!v)return [];
 if(/^(https?:|data:|blob:)/i.test(v))return [v];
 const path=v.replace(/^\/+/,'').replace(/^storage\/v1\/object\/(public\/)?/,'');
 const out=[];const first=path.split('/')[0],rest=path.split('/').slice(1).join('/');
 const buckets=['student-photos','student_photos','students','photos','avatars','student-images','uploads','public'];
 try{
  if(rest)out.push(sb.storage.from(first).getPublicUrl(rest).data.publicUrl);
  buckets.forEach(b=>out.push(sb.storage.from(b).getPublicUrl(path).data.publicUrl));
 }catch(e){}
 return out;
}
async function useStudentPhoto(){
 photoUploaded=false;const tok=++photoToken;
 const id=$('student').value,wrap=$('photoWrap');
 photo=null;wrap.classList.add('hide');draw();
 if(!id)return;
 const {data,error}=await sb.from('students').select('*').eq('id',id).maybeSingle();
 if(tok!==photoToken)return;
 if(error||!data){msg('Could not read the student record: '+(error?error.message:'not found'),'error');return;}
 const urls=photoCandidates(data);
 if(!urls.length){msg('This student has no saved photo. Columns found: '+Object.keys(data).join(', ')+'. You can upload a photo manually below.','info');return;}
 const hit=await tryUrls(urls);
 if(tok!==photoToken)return;
 if(!hit){msg('A saved photo exists but could not be loaded from: '+urls[0]+' . Check that the link or storage bucket is public.','error');return;}
 photo=hit.img;$('studentPhoto').src=hit.url;wrap.classList.remove('hide');draw();
 if(hit.tainted)msg('Photo shown, but its host blocks canvas export so PNG/PDF may fail. Store photos in a public Supabase Storage bucket, or upload manually.','info');
 else clearMsg();
}
// ---- layout controls ----
Object.keys(LIDS).forEach(k=>{
 const el=$(LIDS[k]);if(!el)return;
 const out=el.type==='range'?el.parentNode.querySelector('b'):null;
 if(el.type==='checkbox')el.checked=!!L[k];else el.value=L[k];
 if(out)out.textContent=L[k];
 el.addEventListener('input',()=>{L[k]=el.type==='checkbox'?el.checked:Number(el.value);if(out)out.textContent=L[k];saveLayout();draw();});
});
$('lyReset').addEventListener('click',()=>{
 L=Object.assign({},LDEF);saveLayout();
 Object.keys(LIDS).forEach(k=>{const el=$(LIDS[k]);if(!el)return;if(el.type==='checkbox')el.checked=!!L[k];else el.value=L[k];const b=el.type==='range'?el.parentNode.querySelector('b'):null;if(b)b.textContent=L[k];});
 draw();
});
$('photoReset').addEventListener('click',()=>{$('photoFile').value='';useStudentPhoto();});
$('photoFile').addEventListener('change',e=>{
 const f=e.target.files&&e.target.files[0];if(!f)return;
 if(!/^image\/(jpeg|png|webp)$/.test(f.type)||f.size>5*1024*1024){alert('Choose a JPG, PNG or WEBP photo under 5 MB.');e.target.value='';return;}
 const fr=new FileReader();
 fr.onload=()=>{photoToken++;photoUploaded=true;const im=new Image();im.onload=()=>{photo=im;$('studentPhoto').src=fr.result;$('photoWrap').classList.remove('hide');draw();};im.src=fr.result;};
 fr.readAsDataURL(f);
});
if(document.fonts&&document.fonts.load){Promise.all([document.fonts.load("40px 'Mrs Saint Delafield'"),document.fonts.load("40px 'Herr Von Muellerhoff'"),document.fonts.load("bold 40px 'Cinzel'")]).then(draw).catch(()=>{});}
/* ============================================================ */
$('institution').addEventListener('change',loadStudents);$('student').addEventListener('change',studentChanged);
['seminarTitle','seminarDescription','seminarDate','venue','registrar','director','nameColor','infoColor'].forEach(id=>$(id).addEventListener('input',draw));
$('previewBtn').addEventListener('click',()=>{generateIds();draw();msg('Preview generated. Review details before saving.','info');});$('saveBtn').addEventListener('click',save);$('pngBtn').addEventListener('click',downloadPNG);$('pdfBtn').addEventListener('click',downloadPDF);$('printBtn').addEventListener('click',printCert);$('verifyBtn').addEventListener('click',()=>verify());
$('backBtn').addEventListener('click',()=>location.href='./dashboard.html');
$('issueDate').value=today();$('certificateNo').value=code('GAA-SEM');$('verifyCode').value=Math.random().toString(36).slice(2,10).toUpperCase();
bg.onload=()=>{loaded=true;draw();setStatus('Official background loaded. Fill in details to preview.');};bg.onerror=()=>{loaded=false;draw();msg('Template file missing. Upload seminar-certificate-template.png beside the HTML and JS files.','error');};bg.src=TEMPLATE;
loadInstitutions();draw();
const publicCode=new URLSearchParams(location.search).get('verify');if(publicCode){$('verifyCode').value=publicCode;verify(publicCode);}
})();
