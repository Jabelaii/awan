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
    var list=items.filter(function(b){return kind==='all'||info(b).kind===kind});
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
      if(!x.ok){msg(x.j.error||'Gagal');if(x.j.error==='Kunci salah'){try{sessionStorage.removeItem('efekKey')}catch(e){}$('tools').hidden=true;$('g').textContent=''}return}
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
  seg('sApp',function(v){app=v;load(true)});
  seg('sKind',function(v){kind=v;render()});
  $('f').onsubmit=function(e){e.preventDefault();key=$('k').value.trim();try{sessionStorage.setItem('efekKey',key)}catch(_){}load(true)};
  $('more').onclick=function(){load(false)};
  $('out').onclick=function(){key='';items=[];try{sessionStorage.removeItem('efekKey')}catch(e){}$('g').textContent='';$('tools').hidden=true;msg('')};
  if(key)load(true);
})();
