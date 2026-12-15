/* Jendela Efek · Triawan Bigwanto */
{
const $=id=>document.getElementById(id);
const cv=$('cv'),ctx=cv.getContext('2d');
const gc=document.createElement('canvas'),gl=gc.getContext('webgl',{preserveDrawingBuffer:true,premultipliedAlpha:false});
const vid=document.createElement('video');vid.playsInline=true;vid.loop=true;
let IMG=null,t0=0;const S={style:'kartun',out:0,wob:1,line:0,rev:1,full:0,fmt:'asli',rect:[.28,.3,.44,.4],ready:false,rec:false,url:null,blob:null,name:''};
const PRE={kartun:[4,80,150,4,0,0,0],komik:[3,95,165,3,0,0,1],lukisan:[7,30,130,6,0,0,0],pastel:[5,45,110,5,.18,0,0],pop:[3,85,210,3,0,0,0],asli:[10,0,100,2,0,1,0]};
const FX={datamosh:[1,2,60],blob:[2,2,50],pixelsort:[3,2,55],thermal:[4,2,50],flash:[5,3,55],crt:[6,2,60],dither:[7,2,60],phosphor:[8,3,55],halftone:[9,3,60],night:[10,2,55],neon:[11,2,60],vapor:[12,2,60],glitch:[13,3,60],psy:[14,2,60],glass:[15,3,60],mosaic:[16,3,60],riso:[17,2,60],popart:[18,3,70]};
let keep=0,light=0,ht=0,mode=0;
if(!gl){$('st').textContent='Browser kamu tidak mendukung WebGL.';}
const sh=(t,src)=>{const o=gl.createShader(t);gl.shaderSource(o,src);gl.compileShader(o);if(!gl.getShaderParameter(o,gl.COMPILE_STATUS))console.error(gl.getShaderInfoLog(o));return o};
const VS=$('vs').textContent;
function prog(id,names){const p=gl.createProgram();gl.attachShader(p,sh(gl.VERTEX_SHADER,VS));gl.attachShader(p,sh(gl.FRAGMENT_SHADER,$(id).textContent));gl.bindAttribLocation(p,0,'p');gl.linkProgram(p);const u={};names.forEach(n=>u[n]=gl.getUniformLocation(p,n));return{p,u}}
const PA=prog('fsA',['v','crop']),PB=prog('fsB',['a','px','R']),PM=prog('fsM',['a','prev','rs','t','amt','sz']),
PF=prog('fs',['v','k','a','m','res','kpx','rect','crop','lv','edge','sat','light','outMode','rev','wob','line','t','keep','ht','mode','sz','amt','full']);
const buf=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW);
gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);
function mkTex(){const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);[[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE],[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR]].forEach(([a,b])=>gl.texParameteri(gl.TEXTURE_2D,a,b));return t}
function mkFB(){const t=mkTex(),f=gl.createFramebuffer();return{t,f}}
function alloc(o,w,h){gl.bindTexture(gl.TEXTURE_2D,o.t);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,null);gl.bindFramebuffer(gl.FRAMEBUFFER,o.f);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,o.t,0)}
const tex=mkTex(),FA=mkFB(),FK=mkFB(),FM=[mkFB(),mkFB()],FT=mkFB();let fw=2,fh=2,tw=96,th=96,mi=0;
function fbSize(w,h){fw=w;fh=h;[FA,FK,...FM].forEach(o=>alloc(o,w,h));tw=96;th=Math.max(16,Math.round(96*h/w));alloc(FT,tw,th);gl.bindFramebuffer(gl.FRAMEBUFFER,null)}
let crop=[0,0,1,1];
function size(){
  const vw=IMG?IMG.naturalWidth:vid.videoWidth,vh=IMG?IMG.naturalHeight:vid.videoHeight;if(!vw)return;
  let ar=vw/vh;if(S.fmt==='916')ar=9/16;else if(S.fmt==='34')ar=3/4;
  const va=vw/vh;crop=va>ar?[(1-ar/va)/2,0,ar/va,1]:[0,(1-va/ar)/2,1,va/ar];
  let h=Math.min(1920,vh*crop[3]),w=Math.round(h*ar);if(w>1920){w=1920;h=w/ar}
  cv.width=gc.width=Math.round(w/2)*2;cv.height=gc.height=Math.round(h/2)*2;fbSize(Math.round(cv.width/2),Math.round(cv.height/2));box();
}
const num=id=>+$(id).value;
function pass(p,fb,w,h){gl.bindFramebuffer(gl.FRAMEBUFFER,fb?fb.f:null);gl.viewport(0,0,w,h);gl.useProgram(p.p)}
function bindT(unit,t){gl.activeTexture(gl.TEXTURE0+unit);gl.bindTexture(gl.TEXTURE_2D,t)}
/* blob tracking */
let prevL=null,tracks=[],nid=1;const px8=new Uint8Array(96*400*4);
function blobs(){
  pass(PA,FT,tw,th);bindT(0,tex);gl.uniform1i(PA.u.v,0);gl.uniform4f(PA.u.crop,...crop);gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
  gl.readPixels(0,0,tw,th,gl.RGBA,gl.UNSIGNED_BYTE,px8);
  const N=tw*th,Lm=new Float32Array(N);for(let i=0;i<N;i++){const y=th-1-Math.floor(i/tw),x=i%tw,j=(y*tw+x)*4;Lm[i]=(px8[j]*.299+px8[j+1]*.587+px8[j+2]*.114)/255}
  const D=new Float32Array(N);let mean=0;for(let i=0;i<N;i++){D[i]=prevL?Math.abs(Lm[i]-prevL[i]):0;mean+=D[i]}mean/=N;prevL=Lm;
  let sd=0;for(let i=0;i<N;i++)sd+=(D[i]-mean)**2;sd=Math.sqrt(sd/N);
  const thr=Math.max(.035,mean+2*sd),M=new Uint8Array(N);let any=0;
  for(let i=0;i<N;i++)if(D[i]>thr){M[i]=1;any++}
  if(any<N*.004){const sorted=[...Lm].sort((a,b)=>b-a),bt=Math.max(.7,sorted[Math.floor(N*.04)]);for(let i=0;i<N;i++)if(Lm[i]>=bt)M[i]=1}
  const G=new Uint8Array(N);for(let y=0;y<th;y++)for(let x=0;x<tw;x++){let v=0;for(let dy=-1;dy<=1&&!v;dy++)for(let dx=-1;dx<=1;dx++){const X=x+dx,Y=y+dy;if(X>=0&&Y>=0&&X<tw&&Y<th&&M[Y*tw+X]){v=1;break}}G[y*tw+x]=v}
  const seen=new Uint8Array(N),found=[];
  for(let i=0;i<N;i++){if(!G[i]||seen[i])continue;let st=[i],x0=1e9,y0=1e9,x1=-1,y1=-1,c=0;seen[i]=1;
    while(st.length){const k=st.pop(),x=k%tw,y=(k/tw)|0;c++;if(x<x0)x0=x;if(y<y0)y0=y;if(x>x1)x1=x;if(y>y1)y1=y;
      for(const o of[k-1,k+1,k-tw,k+tw]){if(o<0||o>=N||seen[o]||!G[o])continue;if((o%tw===0&&k%tw===tw-1)||(k%tw===0&&o%tw===tw-1))continue;seen[o]=1;st.push(o)}}
    if(c>=5)found.push({x:x0/tw,y:y0/th,w:(x1-x0+1)/tw,h:(y1-y0+1)/th,c})}
  found.sort((a,b)=>b.c-a.c);const top=found.slice(0,10+Math.round(num('rAm')/10));
  const nt=[];for(const f of top){const cx=f.x+f.w/2,cy=f.y+f.h/2;let best=null,bd=.08;for(const t of tracks){const d=Math.hypot(t.x+t.w/2-cx,t.y+t.h/2-cy);if(d<bd&&!t.used){bd=d;best=t}}
    if(best){best.used=1;['x','y','w','h'].forEach(k=>best[k]+=(f[k]-best[k])*.55);best.age++;nt.push(best)}else nt.push({...f,id:nid++,age:0,v:Math.random()})}
  tracks=nt.map(t=>(t.used=0,t));
}
function overlay(){
  const W=cv.width,H=cv.height,R=S.rect;ctx.save();
  if(!S.full){ctx.beginPath();ctx.rect(R[0]*W,R[1]*H,R[2]*W,R[3]*H);ctx.clip()}
  const lw=Math.max(1.5,W/540),fs=Math.round(Math.max(11,W/60));ctx.lineWidth=lw;ctx.strokeStyle='#fff';ctx.fillStyle='#fff';ctx.font=`600 ${fs}px ui-monospace,Menlo,monospace`;
  const cs=tracks.map(t=>[(t.x+t.w/2)*W,(t.y+t.h/2)*H]);
  ctx.globalAlpha=.7;ctx.beginPath();cs.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.stroke();ctx.globalAlpha=1;
  tracks.forEach((t,i)=>{const x=t.x*W,y=t.y*H,w=Math.max(t.w*W,fs*2),h=Math.max(t.h*H,fs*2);ctx.strokeRect(x,y,w,h);
    const k=Math.min(w,h)*.25;ctx.lineWidth=lw*2;[[x,y,1,1],[x+w,y,-1,1],[x,y+h,1,-1],[x+w,y+h,-1,-1]].forEach(([a,b,sx,sy])=>{ctx.beginPath();ctx.moveTo(a+sx*k,b);ctx.lineTo(a,b);ctx.lineTo(a,b+sy*k);ctx.stroke()});ctx.lineWidth=lw;
    const lab=`ID ${String(t.id).padStart(3,'0')}  ${(0.6+((t.v+t.age*.013)%0.4)).toFixed(2)}`;const tw2=ctx.measureText(lab).width+8;
    ctx.fillStyle='#fff';ctx.fillRect(x,y-fs-6,tw2,fs+6);ctx.fillStyle='#000';ctx.fillText(lab,x+4,y-5);ctx.fillStyle='#fff';
    const[cx,cy]=cs[i];ctx.beginPath();ctx.moveTo(cx-6,cy);ctx.lineTo(cx+6,cy);ctx.moveTo(cx,cy-6);ctx.lineTo(cx,cy+6);ctx.stroke()});
  ctx.restore();
}
function draw(){
  if(S.ready&&(IMG||vid.readyState>=2)){
    bindT(0,tex);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,gl.RGB,gl.UNSIGNED_BYTE,IMG||vid);
    const r=S.rect,ct=IMG?(performance.now()-t0)/1000%6:vid.currentTime,rv=S.full?1:S.rev?Math.min(1,Math.max(0,(ct-.15)/.9)):1,e=rv*rv*(3-2*rv);
    pass(PA,FA,fw,fh);bindT(0,tex);gl.uniform1i(PA.u.v,0);gl.uniform4f(PA.u.crop,...crop);gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
    if(mode===0){pass(PB,FK,fw,fh);bindT(1,FA.t);gl.uniform1i(PB.u.a,1);gl.uniform2f(PB.u.px,1/fw,1/fh);gl.uniform1f(PB.u.R,num('rDe'));gl.drawArrays(gl.TRIANGLE_STRIP,0,4)}
    if(mode===1){const src=FM[mi],dst=FM[1-mi];pass(PM,dst,fw,fh);bindT(1,FA.t);bindT(2,src.t);gl.uniform1i(PM.u.a,1);gl.uniform1i(PM.u.prev,2);gl.uniform2f(PM.u.rs,fw,fh);gl.uniform1f(PM.u.t,ct);gl.uniform1f(PM.u.amt,num('rAm')/100);gl.uniform1f(PM.u.sz,num('rSz'));gl.drawArrays(gl.TRIANGLE_STRIP,0,4);mi=1-mi}
    pass(PF,null,gc.width,gc.height);const U=PF.u;
    bindT(0,tex);bindT(1,FK.t);bindT(2,FA.t);bindT(3,FM[mi].t);gl.uniform1i(U.v,0);gl.uniform1i(U.k,1);gl.uniform1i(U.a,2);gl.uniform1i(U.m,3);
    gl.uniform2f(U.res,gc.width,gc.height);gl.uniform2f(U.kpx,1/fw,1/fh);gl.uniform4f(U.rect,r[0],r[1],r[2],r[3]);gl.uniform4f(U.crop,...crop);
    gl.uniform1f(U.lv,num('rLv'));gl.uniform1f(U.edge,num('rEd')/100);gl.uniform1f(U.sat,num('rSa')/100);gl.uniform1f(U.light,light);gl.uniform1f(U.keep,keep);gl.uniform1f(U.ht,ht);
    gl.uniform1f(U.mode,mode);gl.uniform1f(U.sz,num('rSz'));gl.uniform1f(U.amt,num('rAm')/100);gl.uniform1f(U.full,S.full);
    gl.uniform1f(U.outMode,S.out);gl.uniform1f(U.rev,e);gl.uniform1f(U.wob,S.full?0:S.wob);gl.uniform1f(U.line,S.line);gl.uniform1f(U.t,ct);
    gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
    if(mode===2)blobs();
    ctx.drawImage(gc,0,0);if(mode===2&&e>.99)overlay();
    $('pg').style.width=(IMG?ct/6:(vid.duration?ct/vid.duration:0))*100+'%';
  }
  requestAnimationFrame(draw);
}
requestAnimationFrame(draw);
function ready(w,h,label){S.ready=true;$('drop').hidden=true;$('drop').style.display='none';size();showBox();$('play').disabled=!!IMG;$('rec').disabled=false;$('png').hidden=!IMG;$('rec').textContent=IMG?'Rekam video 6 dtk':'Rekam & unduh';$('play').textContent=IMG?'Foto':'Jeda';$('st').textContent=label}
function load(f){
  if(!f)return;const isImg=f.type.startsWith('image/');if(!isImg&&!f.type.startsWith('video/'))return;
  if(S.url)URL.revokeObjectURL(S.url);S.url=URL.createObjectURL(f);S.name=f.name.replace(/\.[^.]+$/,'');$('st').textContent='Memuat…';
  if(isImg){vid.pause();const im=new Image();im.onload=()=>{IMG=im;t0=performance.now();ready(im.naturalWidth,im.naturalHeight,`Foto ${im.naturalWidth}×${im.naturalHeight}`)};im.onerror=()=>{$('st').textContent='Foto tidak bisa dibuka.'};im.src=S.url;return}
  IMG=null;vid.src=S.url;vid.muted=true;
  vid.onloadeddata=()=>{ready(vid.videoWidth,vid.videoHeight,`${vid.videoWidth}×${vid.videoHeight} · ${vid.duration.toFixed(1)} dtk`);vid.play().catch(()=>{})};
  vid.onerror=()=>{$('st').textContent='Video tidak bisa dibuka. Coba format MP4.'};
}
$('file').onchange=e=>load(e.target.files[0]);$('file2').onchange=e=>load(e.target.files[0]);
const dr=$('drop');['dragover','dragenter'].forEach(t=>dr.addEventListener(t,e=>{e.preventDefault();dr.classList.add('over')}));
['dragleave','drop'].forEach(t=>dr.addEventListener(t,()=>dr.classList.remove('over')));
dr.addEventListener('drop',e=>{e.preventDefault();load(e.dataTransfer.files[0])});
$('stage').addEventListener('dragover',e=>e.preventDefault());$('stage').addEventListener('drop',e=>{e.preventDefault();load(e.dataTransfer.files[0])});
$('drop').addEventListener('drop',e=>e.stopPropagation());
$('play').onclick=()=>{if(IMG)return;if(vid.paused){vid.play();$('play').textContent='Jeda'}else{vid.pause();$('play').textContent='Putar'}};
function showBox(){$('box').style.display=S.ready&&!S.full&&!S.rec?'block':'none';box()}
function box(){
  const b=$('box'),cr=cv.getBoundingClientRect(),sr=$('stage').getBoundingClientRect(),r=S.rect;
  Object.assign(b.style,{left:(cr.left-sr.left+r[0]*cr.width)+'px',top:(cr.top-sr.top+r[1]*cr.height)+'px',width:r[2]*cr.width+'px',height:r[3]*cr.height+'px'});
}
const ro=new ResizeObserver(box);ro.observe(cv);
let drag=null;
const pos=e=>{const r=cv.getBoundingClientRect();return[(e.clientX-r.left)/r.width,(e.clientY-r.top)/r.height,r]};
cv.addEventListener('pointerdown',e=>{
  if(!S.ready||S.rec||S.full)return;cv.setPointerCapture(e.pointerId);
  const[x,y,r]=pos(e),R=S.rect,tx=22/r.width,ty=22/r.height;
  const cs=[[R[0],R[1]],[R[0]+R[2],R[1]],[R[0],R[1]+R[3]],[R[0]+R[2],R[1]+R[3]]];
  const ci=cs.findIndex(([a,b])=>Math.abs(a-x)<tx&&Math.abs(b-y)<ty);
  if(ci>=0)drag={m:'c',ax:ci%2?R[0]:R[0]+R[2],ay:ci>1?R[1]:R[1]+R[3]};
  else if(x>R[0]&&x<R[0]+R[2]&&y>R[1]&&y<R[1]+R[3])drag={m:'m',dx:x-R[0],dy:y-R[1]};
  else drag={m:'c',ax:x,ay:y};
});
cv.addEventListener('pointermove',e=>{
  if(!drag)return;const[x,y]=pos(e),cl=v=>Math.min(1,Math.max(0,v)),R=S.rect;
  if(drag.m==='m'){R[0]=cl(x-drag.dx);R[1]=cl(y-drag.dy);R[0]=Math.min(R[0],1-R[2]);R[1]=Math.min(R[1],1-R[3])}
  else{const X=cl(x),Y=cl(y);R[0]=Math.min(drag.ax,X);R[1]=Math.min(drag.ay,Y);R[2]=Math.max(.04,Math.abs(X-drag.ax));R[3]=Math.max(.04,Math.abs(Y-drag.ay))}
  box();
});
cv.addEventListener('pointerup',()=>{drag=null});
function chips(id,f){$(id).addEventListener('click',e=>{const b=e.target.closest('button');if(!b||S.rec)return;$(id).querySelectorAll('button').forEach(x=>x.setAttribute('aria-pressed',x===b));f(b.dataset.v)})}
chips('cStyle',v=>{S.style=v;
  if(PRE[v]){const p=PRE[v];mode=0;$('rLv').value=p[0];$('rEd').value=p[1];$('rSa').value=p[2];$('rDe').value=p[3];light=p[4];keep=p[5];ht=p[6]}
  else{const p=FX[v];mode=p[0];$('rSz').value=p[1];$('rAm').value=p[2];prevL=null;tracks=[]}
  $('gCart').hidden=mode!==0;$('gFx').hidden=mode===0;sync()});
chips('cArea',v=>{S.full=+v;$('gOut').hidden=!!S.full;$('gEdge').hidden=!!S.full;showBox()});
chips('cOut',v=>S.out=+v);chips('cEdge',v=>S.wob=+v);chips('cFmt',v=>{S.fmt=v;size()});
$('kLine').onchange=e=>S.line=e.target.checked?1:0;$('kRev').onchange=e=>S.rev=e.target.checked?1:0;
const RG=['Lv','Ed','Sa','De','Sz','Am'];
function sync(){RG.forEach(k=>$('o'+k).textContent=$('r'+k).value)}
RG.forEach(k=>$('r'+k).addEventListener('input',()=>{if(['Lv','Ed','Sa'].includes(k))keep=0;sync()}));
let ac,asrc,adst;
function pickType(){for(const t of['video/mp4;codecs=avc1.42E01E,mp4a.40.2','video/mp4;codecs=avc1','video/mp4','video/webm;codecs=vp9,opus','video/webm'])if(window.MediaRecorder&&MediaRecorder.isTypeSupported(t))return t;return''}
$('rec').onclick=async()=>{
  if(S.rec)return;S.rec=true;$('rec').disabled=true;$('play').disabled=true;showBox();$('out').style.display='none';
  try{
    const st=cv.captureStream(30);
    if(!IMG)try{ac=ac||new AudioContext();if(!asrc){asrc=ac.createMediaElementSource(vid);adst=ac.createMediaStreamDestination();asrc.connect(adst);asrc.connect(ac.destination)}await ac.resume();adst.stream.getAudioTracks().forEach(t=>st.addTrack(t))}catch(_){}
    const type=pickType(),chunks=[];const mr=new MediaRecorder(st,type?{mimeType:type,videoBitsPerSecond:12e6}:{videoBitsPerSecond:12e6});
    mr.ondataavailable=e=>e.data.size&&chunks.push(e.data);
    const done=new Promise(r=>mr.onstop=r);
    prevL=null;tracks=[];
    if(IMG){t0=performance.now();mr.start(250);$('st').textContent='Merekam 6 detik…';await new Promise(r=>setTimeout(r,6000));}
    else{vid.pause();vid.loop=false;vid.muted=false;vid.currentTime=0;await new Promise(r=>vid.addEventListener('seeked',r,{once:true}));
    mr.start(250);$('st').textContent='Merekam… biarkan video jalan sampai habis';await vid.play();
    await new Promise(r=>vid.addEventListener('ended',r,{once:true}));}
    mr.stop();await done;
    const mt=(mr.mimeType||type||'video/webm').split(';')[0];S.blob=new Blob(chunks,{type:mt});S.ext=mt.includes('mp4')?'mp4':'webm';
    $('res').src=URL.createObjectURL(S.blob);showPreview($('res').src,false);S.last={blob:S.blob,ext:S.ext};sendReset();
    $('st').textContent='Selesai';$('st2').textContent=`${(S.blob.size/1e6).toFixed(1)} MB · .${S.ext}`+(S.ext==='webm'?' (ubah ke MP4 kalau IG menolak)':'');
  }catch(err){$('st').textContent='Gagal merekam: '+err.message}
  if(!IMG){vid.muted=true;vid.loop=true;vid.play().catch(()=>{});$('play').disabled=false;$('play').textContent='Jeda'}S.rec=false;$('rec').disabled=false;showBox();
};
let dl=null;
async function getDL(){if(dl)return dl;try{dl=await Promise.race([window.claude?.use?.('downloads'),new Promise(r=>setTimeout(()=>r(null),4000))])}catch(_){dl=null}return dl}
setTimeout(getDL,0);
function showPreview(u,isImg){$('out').style.display='block';const r=$('res');let im=$('resImg');
  if(isImg){r.style.display='none';if(!im){im=document.createElement('img');im.id='resImg';im.alt='Hasil foto';im.style.cssText='width:100%;max-height:60vh;object-fit:contain;border-radius:8px;background:#000;display:block;margin-bottom:12px';r.after(im)}im.style.display='block';im.src=u;$('save').hidden=true}
  else{r.style.display='block';if(im)im.style.display='none';$('save').hidden=false}}
async function saveBlob(b,fn,msg){
  msg('Menyiapkan unduhan…');const d=await getDL();
  if(d){for(const data of[b,new Uint8Array(await b.arrayBuffer())]){try{await d.save({filename:fn,data});msg('Tersimpan: '+fn);return}catch(e){const t=String(e&&(e.code||e.message)||e);if(/cancel|denied|declin|abort|reject/i.test(t)){msg('Unduhan dibatalkan.');return}}}}
  const u=URL.createObjectURL(b);try{const a=document.createElement('a');a.href=u;a.download=fn;document.body.appendChild(a);a.click();a.remove()}catch(_){}
  if(b.type.startsWith('image/'))showPreview(u,true);
  msg('Kalau tidak terunduh: tekan lama / klik kanan hasilnya di bawah, lalu pilih "Simpan".');
}
$('save').onclick=()=>{if(!S.blob)return;saveBlob(S.blob,`${S.name||'video'}-${S.style}.${S.ext}`,t=>$('st2').textContent=t)};
$('png').onclick=()=>{$('png').disabled=true;cv.toBlob(b=>{$('png').disabled=false;if(!b){$('st').textContent='Gagal membuat gambar.';return}
  S.last={blob:b,ext:'png'};sendReset();showPreview(URL.createObjectURL(b),true);saveBlob(b,`${S.name||'foto'}-${S.style}.png`,t=>{$('st').textContent=t;$('st2').textContent=t})},'image/png')};
const AI=[['Surrealism','surrealist painting, dreamlike impossible scene, melting objects, Dalí and Magritte inspired'],['Pop surrealism','pop surrealism / lowbrow art, glossy candy colors, big expressive eyes, whimsical details'],['Memphis design','Memphis design 80s style, bold geometric shapes, squiggles, confetti patterns, flat pastel and primary colors'],['Isometric illustration','clean isometric illustration, 30 degree angle, flat colors, tiny detailed diorama'],['3D clay art','3D claymation style, soft plasticine material, rounded shapes, studio lighting'],['Voxel art','voxel art, made of small 3D cubes, Minecraft-like, isometric lighting'],['Retro futurism','retro futurism, 1960s space age vision of the future, chrome, atomic shapes, warm film grain'],['Gothic illustration','gothic illustration, ornate dark frame, skulls and roses, red and black ink, tarot card style'],['Dark fantasy','dark fantasy digital painting, moody dramatic lighting, mist, epic atmosphere'],['Dreamcore','dreamcore aesthetic, soft hazy surreal nostalgia, pastel sky, liminal space, eerie calm'],['Vaporwave collage','vaporwave collage, greek statue, palm trees, windows 95 UI, pink and cyan gradient, glitch'],['Paper collage','handmade paper collage, torn paper edges, cut-out magazine textures, layered shadows'],['Neon cyberpunk','neon cyberpunk, rainy city at night, magenta and cyan neon signs, cinematic'],['Stained glass','stained glass window artwork, bold black leading lines, glowing jewel colors']];
$('aiList').innerHTML=AI.map(([n],i)=>`<div style="display:flex;align-items:center;gap:8px;justify-content:space-between;border-top:1px solid var(--line);padding-top:6px"><span style="font-size:14px">${n}</span><button class="btn" style="min-height:36px;padding:0 12px;font-size:13px" type="button" data-i="${i}">Salin prompt</button></div>`).join('');
$('aiList').addEventListener('click',async e=>{const b=e.target.closest('button');if(!b)return;const[n,p]=AI[+b.dataset.i];
  const txt=`Ubah foto yang saya lampirkan menjadi gaya ${n}: ${p}. Pertahankan wajah, pose, dan komposisi orang di foto agar tetap mirip saya. Rasio 4:5, resolusi tinggi, tanpa teks atau watermark.`;
  try{await navigator.clipboard.writeText(txt);b.textContent='Tersalin ✓'}catch(_){b.textContent='Gagal menyalin'}setTimeout(()=>b.textContent='Salin prompt',1600)});

let blobLib=null;
function loadBlobLib(){if(blobLib)return blobLib;blobLib=new Promise((ok,no)=>{const sc=document.createElement('script');sc.src='/assets/js/blob-up.js?v=20261215';sc.onload=()=>window.BlobUp?ok(window.BlobUp):no(new Error('lib'));sc.onerror=()=>{blobLib=null;no(new Error('Gagal memuat'))};document.head.appendChild(sc)});return blobLib}
function sendReset(){const b=$('send');if(!b)return;b.disabled=false;b.textContent='Kirim ke Awan';$('st3').textContent=''}
function slug(t){return String(t||'hasil').toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'').slice(0,40)||'hasil'}
if($('send'))$('send').onclick=async()=>{
  const L=S.last;if(!L||!L.blob)return;const b=$('send'),st=$('st3');
  if(L.blob.size>30*1024*1024){st.textContent='File terlalu besar (maks 30 MB). Coba video yang lebih pendek.';return}
  b.disabled=true;st.textContent='Mengirim…';
  try{
    const lib=await loadBlobLib();
    const day=new Date().toISOString().slice(0,10);
    const name=`efek/${day}/${slug(S.style)}-${slug(S.name)}.${L.ext}`;
    await lib.upload(name,L.blob,{access:'private',handleUploadUrl:'/api/efek-upload',contentType:L.blob.type||(L.ext==='png'?'image/png':'video/'+L.ext),onUploadProgress:e=>{st.textContent=`Mengirim… ${Math.round(e.percentage)}%`}});
    st.textContent='Terkirim. Makasih!';b.textContent='Terkirim';
  }catch(e){b.disabled=false;const m=String(e&&e.message||e);st.textContent=/kuota/i.test(m)?'Kuota hari ini penuh, coba lagi besok.':'Gagal mengirim. Coba lagi nanti.';console.warn('upload',m)}
};
sync();
}
