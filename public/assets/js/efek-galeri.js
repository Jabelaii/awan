(function(){
  var $=function(id){return document.getElementById(id)};
  var key='',cursor=null,app='efek',kind='all',items=[];
  try{key=sessionStorage.getItem('efekKey')||''}catch(e){}
  function msg(t){$('msg').textContent=t}
  function fmt(n){return n>1e6?(n/1e6).toFixed(1)+' MB':Math.round(n/1e3)+' KB'}
  function info(b){ // app/kind/day/sid-key-label(-suffix).ext
    var parts=b.pathname.split('/'),file=parts[3]||'';
    return {kind:parts[1],day:parts[2],sid:file.split('-')[0],name:file};
  }
  function card(b,i){
    var d=document.createElement('div');d.className='it';
    var isV=/\.(mp4|webm|mov)$/i.test(b.pathname),m;
    if(isV){m=document.createElement('video');m.controls=true;m.preload='metadata';m.playsInline=true;m.muted=true}
    else{m=document.createElement('img');m.loading='lazy';m.alt=i.name}
    m.src=b.url;d.appendChild(m);
    var meta=document.createElement('div');meta.className='meta';
    var s=document.createElement('span');
    var tg=document.createElement('span');tg.className='tag '+i.kind;tg.textContent=i.kind;
    s.appendChild(tg);s.appendChild(document.createTextNode(' '+new Date(b.uploadedAt).toLocaleTimeString('id-ID',{hour:'2-digit',minute:'2-digit'})+' · '+fmt(b.size)));
    var w=document.createElement('span');
    var a=document.createElement('a');a.className='btn';a.href=b.url;a.target='_blank';a.rel='noopener';a.textContent='Buka';
    var x=document.createElement('button');x.className='btn';x.type='button';x.textContent='Hapus';
    x.onclick=function(){
      if(x.dataset.c!=='1'){x.dataset.c='1';x.textContent='Yakin?';setTimeout(function(){x.dataset.c='';x.textContent='Hapus'},3000);return}
      x.disabled=true;
      fetch('/api/efek-list?path='+encodeURIComponent(b.pathname),{method:'DELETE',headers:{'x-admin-key':key}}).then(function(r){
        if(r.ok){items=items.filter(function(z){return z!==b});render()}else{x.disabled=false;x.textContent='Gagal'}});
    };
    w.appendChild(a);w.appendChild(document.createTextNode(' '));w.appendChild(x);
    meta.appendChild(s);meta.appendChild(w);d.appendChild(meta);return d;
  }
  function render(){
    var g=$('g');g.textContent='';
    var evf=$('evFilter').value;var list=items.filter(function(b){return (kind==='all'||info(b).kind===kind)&&(!evf||b.pathname.indexOf('-ev-'+evf)>-1)});
    // kelompokkan per sesi (sid), sesi terbaru dulu; dalam sesi: before lalu after
    var sess={},order=[];
    list.forEach(function(b){var i=info(b);if(!sess[i.sid]){sess[i.sid]={t:b.uploadedAt,day:i.day,list:[]};order.push(i.sid)}var S=sess[i.sid];S.list.push(b);if(b.uploadedAt>S.t)S.t=b.uploadedAt});
    order.sort(function(a,b){return String(sess[b].t).localeCompare(String(sess[a].t))});
    var lastDay='';
    order.forEach(function(id){
      var S=sess[id],day=String(S.t).slice(0,10);
      if(day!==lastDay){lastDay=day;var h=document.createElement('div');h.className='day';h.textContent=new Date(S.t).toLocaleDateString('id-ID',{weekday:'long',day:'numeric',month:'long',year:'numeric'});g.appendChild(h)}
      var nb=S.list.filter(function(b){return info(b).kind==='before'}).length,na=S.list.length-nb;
      var hd=document.createElement('div');hd.className='sess';
      var l=document.createElement('span');l.innerHTML='<b></b>';l.firstChild.textContent='Sesi '+id;
      var r=document.createElement('span');r.textContent=nb+' before · '+na+' after';
      var zb=document.createElement('button');zb.type='button';zb.className='zip';zb.textContent='ZIP';zb.onclick=(function(list,id){return function(){zipFiles(list,'sesi-'+id)}})(S.list.slice(),id);r.appendChild(zb);
      hd.appendChild(l);hd.appendChild(r);g.appendChild(hd);
      S.list.sort(function(a,b){var ka=info(a).kind,kb=info(b).kind;return ka===kb?String(a.uploadedAt).localeCompare(String(b.uploadedAt)):(ka==='before'?-1:1)});
      S.list.forEach(function(b){g.appendChild(card(b,info(b)))});
    });
    msg(list.length+' file · '+order.length+' sesi');
  }
  function load(reset){
    if(reset){items=[];cursor=null}
    msg('Memuat…');
    var q='?app='+app+(cursor?'&cursor='+encodeURIComponent(cursor):'');
    fetch('/api/efek-list'+q,{headers:{'x-admin-key':key}})
    .then(function(r){return r.json().then(function(j){return{ok:r.ok,j:j}})})
    .then(function(x){
      if(!x.ok){msg(x.j.error||'Gagal');if(x.j.error==='Kunci salah'){if(key==='session'){msg('Sesi dashboard habis, masuk lagi.');$('f').hidden=false}try{sessionStorage.removeItem('efekKey')}catch(e){}$('tools').hidden=true;$('g').textContent=''}return}
      $('tools').hidden=false;$('k').value='';
      items=items.concat(x.j.blobs);
      cursor=x.j.hasMore?x.j.cursor:null;$('more').hidden=!cursor;
      render();
    }).catch(function(){msg('Gagal memuat')});
  }
  function seg(id,set){
    $(id).addEventListener('click',function(e){var b=e.target.closest('button');if(!b)return;
      $(id).querySelectorAll('button').forEach(function(z){z.setAttribute('aria-pressed',String(z===b))});set(b.dataset.v)});
  }
  seg('sApp',function(v){
    var isEv=v==='event',isFr=v==='frame',other=isEv||isFr;$('evPanel').hidden=!isEv;$('frPanel').hidden=!isFr;$('g').hidden=other;$('sKind').hidden=other;$('zipAll').hidden=other;$('more').hidden=true;
    $('evFilter').hidden=v!=='photobooth';
    if(isEv){loadEvents();return}
    if(isFr){loadFrames();return}
    app=v;load(true)});
  $('evFilter').addEventListener('change',render);
  seg('sKind',function(v){kind=v;render()});
  $('f').onsubmit=function(e){e.preventDefault();key=$('k').value.trim();try{sessionStorage.setItem('efekKey',key)}catch(_){}load(true);unlocked()};
  $('more').onclick=function(){load(false)};
  $('out').onclick=function(){key='';items=[];$('usage').hidden=true;try{sessionStorage.removeItem('efekKey')}catch(e){}$('g').textContent='';$('tools').hidden=true;msg('')};
  /* ---------- ZIP, kuota, bersih-bersih ---------- */
  function zipFiles(list,name){
    if(!list.length)return;var done=0,files={},btn=$('zipAll');msg('Menyiapkan ZIP… 0/'+list.length);
    var q=list.slice(),run=function(){var b=q.shift();if(!b)return Promise.resolve();
      return fetch('/api/efek-list?file='+encodeURIComponent(b.pathname),{headers:{'x-admin-key':key}}).then(function(r){if(!r.ok)throw new Error('file');return r.arrayBuffer()})
        .then(function(buf){var p=b.pathname.split('/');files[p[1]+'/'+p[2]+'/'+p[3]]=[new Uint8Array(buf),{level:0}];done++;msg('Menyiapkan ZIP… '+done+'/'+list.length)}).then(run)};
    Promise.all([run(),run(),run()]).then(function(){
      Zip.zip(files,function(err,data){if(err){msg('Gagal bikin ZIP');return}
        var u=URL.createObjectURL(new Blob([data],{type:'application/zip'})),a=document.createElement('a');a.href=u;a.download=app+'-'+name+'.zip';document.body.appendChild(a);a.click();a.remove();setTimeout(function(){URL.revokeObjectURL(u)},60000);
        msg(done+' file di-ZIP')})
    }).catch(function(){msg('Gagal mengunduh sebagian file')});
  }
  $('zipAll').onclick=function(){var evf=$('evFilter').value;zipFiles(items.filter(function(b){return (kind==='all'||info(b).kind===kind)&&(!evf||b.pathname.indexOf('-ev-'+evf)>-1)}),(evf||'semua')+'-'+new Date().toISOString().slice(0,10))};
  function usage(){fetch('/api/efek-list?usage=1',{headers:{'x-admin-key':key}}).then(function(r){return r.ok?r.json():null}).then(function(j){if(!j)return;
    var gb=1024*1024*1024,pct=Math.min(100,j.bytes/gb*100);$('usage').hidden=false;$('uFill').style.width=pct+'%';
    $('uTxt').textContent='Penyimpanan: '+(j.bytes/1048576).toFixed(1)+' MB dari 1 GB gratis ('+pct.toFixed(1)+'%) · '+j.files+' file · file lebih dari 30 hari dihapus otomatis tiap hari'}).catch(function(){})}
  $('clean').onclick=function(){var b=$('clean');if(b.dataset.c!=='1'){b.dataset.c='1';b.textContent='Yakin? Hapus file >30 hari';setTimeout(function(){b.dataset.c='';b.textContent='Bersihkan file lama'},4000);return}
    b.disabled=true;fetch('/api/cleanup',{headers:{'x-admin-key':key}}).then(function(r){return r.json()}).then(function(j){b.disabled=false;b.dataset.c='';b.textContent='Bersihkan file lama';
      var n=0;for(var k in (j.removed||{}))n+=j.removed[k];msg(n+' file lama dihapus');usage();load(true)}).catch(function(){b.disabled=false;msg('Gagal membersihkan')})};

  /* ---------- frame custom ---------- */
  var FL={single:[1080,1350,[[50,50,980,1110]]],strip:[600,1560,[[36,36,528,396],[36,452,528,396],[36,868,528,396]]],grid:[1080,1350,[[44,44,487,584],[549,44,487,584],[44,646,487,584],[549,646,487,584]]],
    strip4:[600,1960,[[36,36,528,396],[36,448,528,396],[36,860,528,396],[36,1272,528,396]]],polaroid:[1080,1300,[[60,60,960,960]]]};
  var LNAME={single:'1 foto',strip:'Strip 3',grid:'Grid 4',strip4:'Strip 4',polaroid:'Polaroid'};
  (function(){var t=$('frTpl');Object.keys(FL).forEach(function(k){var a=document.createElement('a');a.href='/assets/frames/template/'+k+'_template_'+FL[k][0]+'x'+FL[k][1]+'.png';a.download='';a.textContent='Template '+LNAME[k];t.appendChild(a)})})();
  var frImg=null,frOk=false;
  function checkFrame(){
    frOk=false;$('fUpBtn').disabled=true;var c=$('fCheck');c.textContent='';if(!frImg)return;
    var L=FL[$('fLayout').value],W=frImg.naturalWidth,H=frImg.naturalHeight,cv=$('fPrev');cv.width=W;cv.height=H;var x=cv.getContext('2d');x.clearRect(0,0,W,H);x.drawImage(frImg,0,0);
    function line(ok,t){var p=document.createElement('div');p.className=ok?'ok':'no';p.textContent=(ok?'✓ ':'✗ ')+t;c.appendChild(p);return ok}
    var a=line(W===L[0]&&H===L[1],'Ukuran '+W+'×'+H+(W===L[0]&&H===L[1]?'':' (harus '+L[0]+'×'+L[1]+')'));
    var b=true;if(a){L[2].forEach(function(r,i){var d=x.getImageData(r[0],r[1],r[2],r[3]).data,n=0;for(var j=3;j<d.length;j+=16)if(d[j]>20)n++;var cov=n/(d.length/16);var cen=x.getImageData(r[0]+r[2]/2|0,r[1]+r[3]/2|0,1,1).data[3];
      if(cen>20||cov>.25){b=false;line(false,'Area foto '+(i+1)+' tertutup '+Math.round(cov*100)+'% (harus transparan)')}});if(b)line(true,'Semua area foto transparan')}
    frOk=a&&b;$('fUpBtn').disabled=!frOk||!$('fName').value.trim();
  }
  $('fFile').addEventListener('change',function(){var f=$('fFile').files[0];frImg=null;if(!f){checkFrame();return}var im=new Image();im.onload=function(){frImg=im;checkFrame()};im.onerror=function(){$('fCheck').textContent='File tidak bisa dibuka.'};im.src=URL.createObjectURL(f)});
  $('fLayout').addEventListener('change',checkFrame);$('fName').addEventListener('input',function(){$('fUpBtn').disabled=!frOk||!$('fName').value.trim()});
  function frSlug(t){return String(t).toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'').slice(0,40)||'frame'}
  $('frForm').onsubmit=function(e){e.preventDefault();if(!frOk)return;
    var lay=$('fLayout').value,id=lay+'_'+frSlug($('fName').value),btn=$('fUpBtn');btn.disabled=true;$('frMsg').textContent='Upload…';
    var th=document.createElement('canvas'),h=160,w=Math.round(frImg.naturalWidth*h/frImg.naturalHeight);th.width=w;th.height=h;var tx=th.getContext('2d');tx.fillStyle='#C4BEB6';tx.fillRect(0,0,w,h);tx.drawImage(frImg,0,0,w,h);
    new Promise(function(r){th.toBlob(r,'image/jpeg',.8)}).then(function(tb){
      var up=function(name,body,type){return BlobUp.upload('frames/custom/'+name,body,{access:'private',handleUploadUrl:'/api/efek-upload',contentType:type,clientPayload:key})};
      return up(id+'.png',$('fFile').files[0],'image/png').then(function(){return up(id+'.jpg',tb,'image/jpeg')});
    }).then(function(){return fetch('/api/frames',{method:'POST',headers:{'x-admin-key':key,'content-type':'application/json'},body:JSON.stringify({id:id,name:$('fName').value.trim(),ink:$('fInk').value,text:$('fText').checked})})})
    .then(function(r){if(!r.ok)throw new Error('meta');$('frMsg').textContent='Frame "'+$('fName').value.trim()+'" sudah live.';$('frForm').reset();frImg=null;checkFrame();$('fPrev').width=10;loadFrames()})
    .catch(function(err){btn.disabled=false;$('frMsg').textContent='Gagal upload. '+(String(err&&err.message).indexOf('Kunci')>-1?'Kunci admin salah.':'Coba lagi.')})};
  function loadFrames(){
    fetch('/api/frames',{cache:'no-store'}).then(function(r){return r.json()}).then(function(j){var L=$('frList');L.textContent='';
      (j.frames||[]).forEach(function(f){var d=document.createElement('div');d.className='it';var im=document.createElement('img');im.src=f.thumb;im.alt=f.name;d.appendChild(im);
        var m=document.createElement('div');m.className='meta';var t=document.createElement('span');t.textContent=f.name+' · '+LNAME[f.layout];var x=document.createElement('button');x.className='btn';x.type='button';x.textContent='Hapus';
        x.onclick=function(){if(x.dataset.c!=='1'){x.dataset.c='1';x.textContent='Yakin?';setTimeout(function(){x.dataset.c='';x.textContent='Hapus'},3000);return}
          fetch('/api/frames?id='+f.id,{method:'DELETE',headers:{'x-admin-key':key}}).then(function(r){if(r.ok)loadFrames()})};
        m.appendChild(t);m.appendChild(x);d.appendChild(m);L.appendChild(d)});
      msg((j.frames||[]).length+' frame custom')}).catch(function(){msg('Gagal memuat frame')});
  }

  /* ---------- event ---------- */
  var events=[],editing=null,frames=[];
  var FILTERS=[['normal','Normal'],['bw','Hitam putih'],['warm','Hangat'],['cool','Dingin'],['vintage','Vintage'],['pop','Pop'],['sepia','Sepia'],['fade','Pudar'],['film','Film'],['noir','Noir'],['pink','Pink'],['teal','Sinematik']];
  function opts(sel,list){sel.textContent='';list.forEach(function(o){var e=document.createElement('option');e.value=o[0];e.textContent=o[1];sel.appendChild(e)})}
  opts($('eFilter'),FILTERS);
  opts($('eBg'),[['asli','Asli'],['blur','Blur']].concat(window.BgSeg?BgSeg.presets.map(function(p){return[p.key,p.name]}):[]));
  (window.Faces?Faces.list:[]).forEach(function(it){var l=document.createElement('label');var c=document.createElement('input');c.type='checkbox';c.value=it.key;l.appendChild(c);l.appendChild(document.createTextNode(' '+it.name));$('eStk').appendChild(l)});
  function artOpts(){opts($('eArt'),[['','Warna polos']].concat(frames.filter(function(f){return f.layout===$('eLayout').value}).map(function(f){return[f.src,f.name]})))}
  Promise.all([fetch('/assets/frames/frames.json').then(function(r){return r.json()}).catch(function(){return{frames:[]}}),fetch('/api/frames').then(function(r){return r.ok?r.json():{frames:[]}}).catch(function(){return{frames:[]}})]).then(function(a){frames=(a[1].frames||[]).concat(a[0].frames||[]);artOpts()});
  $('eLayout').addEventListener('change',artOpts);
  function slugify(t){return String(t).toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'').slice(0,24).replace(/-+$/,'')}
  $('eName').addEventListener('input',function(){if(!editing&&!$('eSlug').dataset.touched)$('eSlug').value=slugify($('eName').value)});
  $('eSlug').addEventListener('input',function(){$('eSlug').dataset.touched='1'});
  function evLink(ev){return location.origin+'/e/'+ev.slug}
  function qrCanvas(text,px){var q=QR(0,'M');q.addData(text);q.make();var n=q.getModuleCount(),cell=Math.max(1,Math.floor(px/(n+8))),pad=cell*4,c=document.createElement('canvas');c.width=c.height=cell*n+pad*2;var x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);x.fillStyle='#000';for(var r=0;r<n;r++)for(var k=0;k<n;k++)if(q.isDark(r,k))x.fillRect(pad+k*cell,pad+r*cell,cell,cell);return c}
  function poster(ev){
    var W=1080,H=1350,c=document.createElement('canvas');c.width=W;c.height=H;var x=c.getContext('2d');
    x.fillStyle='#0B0B0C';x.fillRect(0,0,W,H);x.fillStyle='#4D7CFF';x.fillRect(0,0,W,16);
    x.fillStyle='#9A978F';x.font='600 34px Archivo, sans-serif';x.textAlign='center';x.fillText('PHOTOBOOTH',W/2,140);
    x.fillStyle='#ECEAE4';var fs=96;x.font='900 '+fs+'px Archivo, sans-serif';var name=ev.name.toUpperCase();while(x.measureText(name).width>W*.86&&fs>40){fs-=4;x.font='900 '+fs+'px Archivo, sans-serif'}x.fillText(name,W/2,250);
    var q=qrCanvas(evLink(ev),620);x.drawImage(q,(W-q.width)/2,330);
    x.fillStyle='#ECEAE4';x.font='800 52px Archivo, sans-serif';x.fillText('Scan, lalu foto!',W/2,330+q.height+90);
    x.fillStyle='#9A978F';x.font='500 32px Archivo, sans-serif';x.fillText(evLink(ev).replace(/^https?:\/\//,''),W/2,330+q.height+150);
    return c}
  function renderEvents(){
    var L=$('evList');L.textContent='';
    if(!events.length){var p=document.createElement('p');p.className='sub';p.textContent='Belum ada event.';L.appendChild(p);return}
    events.forEach(function(ev){
      var d=document.createElement('div');d.className='evc';d.appendChild(qrCanvas(evLink(ev),160));
      var t=document.createElement('div');var b=document.createElement('b');b.textContent=ev.name;var sm=document.createElement('small');sm.textContent='/e/'+ev.slug+' · '+({strip:'Strip 3',grid:'Grid 4',single:'1 foto',strip4:'Strip 4',polaroid:'Polaroid'}[ev.layout]||ev.layout)+(ev.lockAll?' · semua dikunci':ev.lock?' · frame dikunci':'');t.appendChild(b);t.appendChild(sm);d.appendChild(t);
      var a=document.createElement('div');a.className='acts';
      function btn(label,fn){var e=document.createElement('button');e.type='button';e.className='btn';e.textContent=label;e.onclick=fn;a.appendChild(e);return e}
      btn('Salin link',function(){navigator.clipboard&&navigator.clipboard.writeText(evLink(ev)).then(function(){msg('Link disalin')})});
      var o=document.createElement('a');o.className='btn';o.href='/e/'+ev.slug;o.target='_blank';o.rel='noopener';o.textContent='Buka';a.appendChild(o);
      btn('Poster QR',function(){poster(ev).toBlob(function(bl){var u=URL.createObjectURL(bl),z=document.createElement('a');z.href=u;z.download='poster-'+ev.slug+'.png';document.body.appendChild(z);z.click();z.remove()},'image/png')});
      btn('Foto',function(){$('evFilter').value=ev.slug;document.querySelector('#sApp [data-v="photobooth"]').click()});
      var ki=document.createElement('a');ki.className='btn';ki.href='/e/'+ev.slug+'?kiosk=1';ki.target='_blank';ki.rel='noopener';ki.textContent='Mode kiosk';a.appendChild(ki);
      if(ev.wall){var w=document.createElement('a');w.className='btn';w.href='/w/'+ev.slug+'?k='+ev.wall;w.target='_blank';w.rel='noopener';w.textContent='Live wall';a.appendChild(w);
        btn('Salin link wall',function(){navigator.clipboard&&navigator.clipboard.writeText(location.origin+'/w/'+ev.slug+'?k='+ev.wall).then(function(){msg('Link live wall disalin. Kasih ke operator TV aja, jangan ke tamu.')})})}
      btn('Ubah',function(){openForm(ev)});
      var x=btn('Hapus',function(){if(x.dataset.c!=='1'){x.dataset.c='1';x.textContent='Yakin?';setTimeout(function(){x.dataset.c='';x.textContent='Hapus'},3000);return}
        fetch('/api/event?e='+ev.slug,{method:'DELETE',headers:{'x-admin-key':key}}).then(function(r){if(r.ok)loadEvents()})});
      d.appendChild(a);L.appendChild(d);
    });
  }
  function fillEvFilter(){var f=$('evFilter'),cur=f.value;f.textContent='';var o=document.createElement('option');o.value='';o.textContent='Semua foto';f.appendChild(o);events.forEach(function(ev){var e=document.createElement('option');e.value=ev.slug;e.textContent='Event: '+ev.name;f.appendChild(e)});f.value=cur}
  function loadEvents(){
    fetch('/api/event?list=1',{headers:{'x-admin-key':key},cache:'no-store'}).then(function(r){return r.json().then(function(j){return{ok:r.ok,j:j}})})
    .then(function(x){if(!x.ok){msg(x.j.error||'Gagal');return}events=x.j.events||[];renderEvents();fillEvFilter();msg(events.length+' event')}).catch(function(){msg('Gagal memuat event')});
  }
  function openForm(ev){
    editing=ev||null;$('evForm').hidden=false;$('evMsg').textContent='';delete $('eSlug').dataset.touched;
    var e=ev||{name:'',slug:'',layout:'strip',art:'',frame:'#111114',filter:'normal',cap:'awan photobooth',sub:'',bg:'asli',stk:[],qr:true,lock:true,lockAll:false};
    $('eName').value=e.name;$('eSlug').value=e.slug;$('eSlug').readOnly=!!ev;$('eLayout').value=e.layout;artOpts();$('eArt').value=e.art||'';$('eFrame').value=e.frame;$('eFilter').value=e.filter;$('eCap').value=e.cap;$('eSub').value=e.sub;$('eBg').value=e.bg;
    $('eStk').querySelectorAll('input').forEach(function(c){c.checked=(e.stk||[]).indexOf(c.value)>-1});
    $('eQr').checked=!!e.qr;$('eLock').checked=!!e.lock;$('eLockAll').checked=!!e.lockAll;$('eName').focus();
  }
  $('evNew').onclick=function(){openForm(null)};
  $('evCancel').onclick=function(){$('evForm').hidden=true};
  $('evForm').onsubmit=function(e){e.preventDefault();
    var body={name:$('eName').value.trim(),slug:$('eSlug').value.trim(),layout:$('eLayout').value,art:$('eArt').value||null,frame:$('eFrame').value,filter:$('eFilter').value,cap:$('eCap').value,sub:$('eSub').value,bg:$('eBg').value,
      stk:[].slice.call($('eStk').querySelectorAll('input:checked')).map(function(c){return c.value}),qr:$('eQr').checked,lock:$('eLock').checked,lockAll:$('eLockAll').checked,wall:editing&&editing.wall,created:editing&&editing.created};
    if(!editing&&events.some(function(v){return v.slug===body.slug})){$('evMsg').textContent='Link itu sudah dipakai event lain.';return}
    $('evMsg').textContent='Menyimpan…';
    fetch('/api/event',{method:'POST',headers:{'x-admin-key':key,'content-type':'application/json'},body:JSON.stringify(body)}).then(function(r){return r.json().then(function(j){return{ok:r.ok,j:j}})})
    .then(function(x){if(!x.ok){$('evMsg').textContent=x.j.error||'Gagal menyimpan';return}$('evForm').hidden=true;loadEvents()}).catch(function(){$('evMsg').textContent='Gagal menyimpan'})};
  function unlocked(){if(key)usage();if(key)fetch('/api/event?list=1',{headers:{'x-admin-key':key}}).then(function(r){return r.ok?r.json():null}).then(function(j){if(j){events=j.events||[];fillEvFilter()}}).catch(function(){})}
  // sudah masuk dashboard /admin? pakai sesi itu, tidak perlu kunci
  var embed=/[?&]embed=1/.test(location.search);if(embed)document.documentElement.classList.add('embed');
  function viaSession(){key='session';$('f').hidden=true;$('out').hidden=true;unlocked();load(true)}
  if(key){unlocked();load(true)}
  else fetch('/api/auth/me',{cache:'no-store'}).then(function(r){return r.json()}).then(function(j){if(j&&j.admin)viaSession();else if(embed)msg('Sesi dashboard habis. Muat ulang halaman dashboard lalu masuk lagi.')}).catch(function(){});
})();
