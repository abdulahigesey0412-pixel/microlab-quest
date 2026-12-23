(function(){
"use strict";
var D={roles:window.VOICES},root=document.documentElement,KEY="sami_voices_v1";
function $(s,r){return (r||document).querySelector(s)}
function el(t,c,x){var e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e}
var hearts={},line={},cmp=null,now=null,run=0;       /* cmp: {role,a,b} while comparing */
try{hearts=JSON.parse(localStorage.getItem(KEY))||{}}catch(e){}
function keep(){try{localStorage.setItem(KEY,JSON.stringify(hearts))}catch(e){}}
function role(id){return D.roles.filter(function(r){return r.id===id})[0]}
function liked(r,v){return (hearts[r]||[]).indexOf(v)>-1}

/* motion */
var mb=$(".motion");
if(root.classList.contains("asks-calm")){mb.hidden=false;mb.textContent=root.classList.contains("calm")?"Let Sami move":"Keep Sami still";
  mb.onclick=function(){var c=root.classList.toggle("calm");try{c?localStorage.removeItem("sami_motion"):localStorage.setItem("sami_motion","full")}catch(e){}mb.textContent=c?"Let Sami move":"Keep Sami still"}}

/* sound: one player for everything, so an iPhone lets the second voice follow the first */
var au=new Audio();au.preload="auto";
function src(r,v){return "audio/"+r+"/"+line[r]+"/"+v+".mp3"}
function paint(){
  document.querySelectorAll(".v").forEach(function(n){var r=n.dataset.r,v=n.dataset.v;
    n.classList.toggle("on",!!now&&now.r===r&&now.v===v);
    var m=cmp&&cmp.role===r?(cmp.a===v?"A":cmp.b===v?"B":""):"";
    if(m){n.dataset.ab=m;$(".ab",n).textContent=m}else delete n.dataset.ab});
  document.querySelectorAll(".role").forEach(function(s){s.classList.toggle("talking",!!now&&now.r===s.id)});
  bar()}
function stop(){run++;au.pause();now=null;paint()}
function play(r,v,then,tag){var me=++run;now={r:r,v:v,tag:tag||""};au.src=src(r,v);
  au.onended=function(){if(me!==run)return;if(then)setTimeout(function(){if(me===run)then()},450);else{now=null;paint()}};
  au.onerror=function(){if(me!==run)return;now=null;paint();$(".st").textContent="That clip did not load. Tap it again."};
  var p=au.play();if(p&&p.catch)p.catch(function(e){if(me===run&&e.name!=="AbortError"){now=null;paint()}});
  paint()}
function both(){var c=cmp;play(c.role,c.a,function(){play(c.role,c.b,null,"B")},"A")}
var pg=$(".prog");
au.addEventListener("timeupdate",function(){pg.style.transform="scaleX("+(au.duration?au.currentTime/au.duration:0)+")"});

/* the bar at the foot of the screen */
function name(r,v){return role(r).voices.filter(function(x){return x.id===v})[0].name}
function bar(){var st=$(".st"),b1=$("#b1"),b2=$("#b2");st.textContent="";
  function say(b,s){st.appendChild(el("b","",b));st.appendChild(el("span","",s))}
  if(!now)pg.style.transform="scaleX(0)";
  if(cmp){var full=cmp.a&&cmp.b;
    if(!cmp.a)say("Pick voice A","Tap any voice");
    else if(!cmp.b)say("A: "+name(cmp.role,cmp.a),"Now tap voice B, same speaker");
    else if(now&&now.tag)say(now.tag+": "+name(now.r,now.v),"Playing "+(now.tag==="A"?"first":"second"));
    else say("A: "+name(cmp.role,cmp.a),"B: "+name(cmp.role,cmp.b));
    b1.hidden=!full;b1.textContent=now?"Stop":"Play both";b2.textContent="Done"}
  else{if(now)say(name(now.r,now.v),role(now.r).name);else say("Tap a voice to hear it","Or compare two, back to back");
    b1.hidden=!now;b1.textContent="Stop";b2.textContent="Compare two"}}
$("#b1").onclick=function(){now?stop():both()};
$("#b2").onclick=function(){stop();cmp=cmp?null:{role:null,a:null,b:null};paint()};
function tap(r,v){
  if(!cmp){if(now&&now.r===r&&now.v===v)stop();else play(r,v);return}
  if(cmp.role!==r||(cmp.a&&cmp.b)){cmp={role:r,a:v,b:null};play(r,v,null,"A")}
  else if(cmp.a===v){play(r,v,null,"A")}
  else{cmp.b=v;both()}}

/* the speakers */
var HEART='<svg viewBox="0 0 24 24" aria-hidden="true"><path stroke-linejoin="round" d="M12 20.5S3.5 15.4 3.5 9.3A4.6 4.6 0 0 1 12 6.8a4.6 4.6 0 0 1 8.500 2.500c0 6.100-8.500 11.200-8.500 11.200z"/></svg>';
var main=$("#roles");
D.roles.forEach(function(r){line[r.id]=r.lines[0].id;
  var s=el("section","role");s.id=r.id;var w=el("div","wrap");s.appendChild(w);
  var h=el("header"),im=el("img");im.src="assets/"+r.pic;im.alt="";h.appendChild(im);
  var t=el("div");t.appendChild(el("h2","",r.name));t.appendChild(el("p","",r.about));h.appendChild(t);w.appendChild(h);
  var box=el("div","line"),pgn=el("p","pg"),tx=el("p","tx");box.appendChild(pgn);box.appendChild(tx);
  function show(){var l=r.lines.filter(function(x){return x.id===line[r.id]})[0];pgn.textContent=l.page;tx.textContent="";
    l.show.replace(/\n\n/g,"\n").split(/(\[[^\]]*\])/).forEach(function(p){if(p[0]==="[")tx.appendChild(el("i","",p.slice(1,-1)));else tx.appendChild(document.createTextNode(p))});
    s.querySelectorAll(".tab").forEach(function(b){b.setAttribute("aria-pressed",b.dataset.l===line[r.id])});
    s.querySelectorAll(".v").forEach(function(n){n.hidden=l.voices.indexOf(n.dataset.v)<0})}
  if(r.lines.length>1){var tb=el("div","tabs");tb.setAttribute("role","group");tb.setAttribute("aria-label","Which line");
    r.lines.forEach(function(l){var b=el("button","tab",l.tab);b.type="button";b.dataset.l=l.id;b.onclick=function(){line[r.id]=l.id;show();
      if(cmp&&cmp.role===r.id&&cmp.a&&cmp.b&&l.voices.indexOf(cmp.a)>-1&&l.voices.indexOf(cmp.b)>-1)both();
      else{if(cmp&&cmp.role===r.id)cmp={role:null,a:null,b:null};if(now&&now.r===r.id)stop();else paint()}};tb.appendChild(b)});w.appendChild(tb)}
  w.appendChild(box);
  var ul=el("ul","voices");
  r.voices.forEach(function(v){var li=el("li","v");li.dataset.r=r.id;li.dataset.v=v.id;
    var b=el("button","play");b.type="button";b.appendChild(el("span","nm",v.name));b.appendChild(el("span","nt",v.note));
    if(v.kind==="child")b.appendChild(el("span","kid","True child voice"));b.onclick=function(){tap(r.id,v.id)};
    var k=el("button","ht");k.type="button";k.innerHTML=HEART;k.setAttribute("aria-label","Keep "+v.name+" for "+r.name);k.setAttribute("aria-pressed",liked(r.id,v.id));
    k.onclick=function(){heart(r.id,v.id)};
    li.appendChild(b);li.appendChild(k);li.appendChild(el("span","ab"));ul.appendChild(li)});
  w.appendChild(ul);main.appendChild(s);show()});

/* picks */
function heart(r,v){var a=hearts[r]||(hearts[r]=[]),i=a.indexOf(v);i<0?a.push(v):a.splice(i,1);keep();
  $('.v[data-r="'+r+'"][data-v="'+v+'"] .ht').setAttribute("aria-pressed",i<0);picks()}
function text(){var o=["My voices for Sami the Sushi",""];
  D.roles.forEach(function(r){var a=(hearts[r.id]||[]).filter(function(v){return r.voices.some(function(x){return x.id===v})});
    o.push(r.name+": "+(a.length?a.map(function(v){return name(r.id,v)+" ("+v+")"}).join(", "):"nothing chosen yet"))});
  return o.join("\n")}
function picks(){var p=$(".pl");p.textContent="";var n=0;
  D.roles.forEach(function(r){var d=el("div");d.appendChild(el("b","",r.name));var row=el("div","row");
    r.voices.forEach(function(v){if(!liked(r.id,v.id))return;n++;var b=el("button","","Hear "+v.name);b.type="button";b.onclick=function(){
      var l=r.lines.filter(function(x){return x.id===line[r.id]})[0];
      if(l.voices.indexOf(v.id)<0){$("#"+r.id+' .tab[data-l="'+r.lines.filter(function(x){return x.voices.indexOf(v.id)>-1})[0].id+'"]').click()}
      play(r.id,v.id)};row.appendChild(b)});
    d.appendChild(row.children.length?row:el("p","none","Nothing yet"));p.appendChild(d)});
  $(".ptext").value=text();$("#copy").textContent="Copy my picks"}
$("#copy").onclick=function(){var t=$(".ptext"),b=this;
  function ok(){b.textContent="Copied. Now paste it in a message"}
  function hand(){t.focus();t.select();t.setSelectionRange(0,99999);var done=false;try{done=document.execCommand("copy")}catch(e){}
    if(done)ok();else b.textContent="Selected. Now press Copy"}
  if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(t.value).then(ok,hand);else hand()};
picks();paint();
})();
