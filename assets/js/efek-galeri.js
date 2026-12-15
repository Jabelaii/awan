(function(){
  var $=function(id){return document.getElementById(id)};
  var key='',cursor=null,lastDay='';
  try{key=sessionStorage.getItem('efekKey')||''}catch(e){}
  function msg(t){$('msg').textContent=t}
  function fmt(n){return n>1e6?(n/1e6).toFixed(1)+' MB':Math.round(n/1e3)+' KB'}
  function card(b){
    var d=document.createElement('div');d.className='it';
    var isV=/\.(mp4|webm)$/i.test(b.pathname),m;
    if(isV){m=document.createElement('video');m.controls=true;m.preload='metadata';m.playsInline=true;m.muted=true}
    else{m=document.createElement('img');m.loading='lazy';m.alt=b.pathname}
    m.src=b.url;d.appendChild(m);
    var meta=document.createElement('div');meta.className='meta';
    var t=new Date(b.uploadedAt);
    var s=document.createElement('span');s.textContent=t.toLocaleTimeString('id-ID',{hour:'2-digit',minute:'2-digit'})+' · '+fmt(b.size)+' · '+(b.pathname.split('/').pop().split('-')[0]);
    var a=document.createElement('a');a.className='btn';a.href=b.url;a.target='_blank';a.rel='noopener';a.textContent='Buka';
    var x=document.createElement('button');x.className='btn';x.type='button';x.textContent='Hapus';
    x.onclick=function(){
      if(x.dataset.c!=='1'){x.dataset.c='1';x.textContent='Yakin?';setTimeout(function(){x.dataset.c='';x.textContent='Hapus'},3000);return}
      x.disabled=true;
      fetch('/api/efek-list?path='+encodeURIComponent(b.pathname),{method:'DELETE',headers:{'x-admin-key':key}}).then(function(r){if(r.ok)d.remove();else{x.disabled=false;x.textContent='Gagal'}});
    };
    meta.appendChild(s);var w=document.createElement('span');w.appendChild(a);w.appendChild(document.createTextNode(' '));w.appendChild(x);meta.appendChild(w);
    d.appendChild(meta);return d;
  }
  function load(reset){
    if(reset){$('g').textContent='';cursor=null;lastDay=''}
    msg('Memuat…');
    fetch('/api/efek-list'+(cursor?'?cursor='+encodeURIComponent(cursor):''),{headers:{'x-admin-key':key}})
    .then(function(r){return r.json().then(function(j){return{ok:r.ok,j:j}})})
    .then(function(x){
      if(!x.ok){msg(x.j.error||'Gagal');if(x.j.error==='Kunci salah'){try{sessionStorage.removeItem('efekKey')}catch(e){}$('tools').hidden=true}return}
      $('tools').hidden=false;$('f').querySelector('input').value='';
      x.j.blobs.forEach(function(b){
        var day=String(b.uploadedAt).slice(0,10);
        if(day!==lastDay){lastDay=day;var h=document.createElement('div');h.className='day';h.textContent=new Date(b.uploadedAt).toLocaleDateString('id-ID',{weekday:'long',day:'numeric',month:'long',year:'numeric'});$('g').appendChild(h)}
        $('g').appendChild(card(b));
      });
      cursor=x.j.hasMore?x.j.cursor:null;$('more').hidden=!cursor;
      msg($('g').querySelectorAll('.it').length+' hasil');
    }).catch(function(){msg('Gagal memuat')});
  }
  $('f').onsubmit=function(e){e.preventDefault();key=$('k').value.trim();try{sessionStorage.setItem('efekKey',key)}catch(_){ }load(true)};
  $('more').onclick=function(){load(false)};
  $('out').onclick=function(){key='';try{sessionStorage.removeItem('efekKey')}catch(e){}$('g').textContent='';$('tools').hidden=true;msg('')};
  if(key)load(true);
})();
