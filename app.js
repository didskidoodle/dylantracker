(function(){
  // Your Google Apps Script web app URL (the database)
  var SHEETS_URL="https://script.google.com/macros/s/AKfycbzE4ZyHNreffhoNu31cUukVNcKbbJqU7RLINDthkZ-ueaLiSXHthhzIrOztT4vI9XJX/exec";

  // Menu icons: light/dark pairs in ./icons/menu/ (home-light.png, home-dark.png, trends-light.png, ...)
  // Change MENU_ICON_EXT if your files are svg/webp/jpg.
  var MENU_ICON_DIR="./icons/menu/",MENU_ICON_EXT="webp";
  var MENU_ICON_NAME={navHome:"home",navTrends:"trends",navHistory:"history",navMore:"more"};
  var menuIconWarned=false;
  function menuIconSrc(id,dark){return MENU_ICON_DIR+MENU_ICON_NAME[id]+"-"+(dark?"dark":"light")+"."+MENU_ICON_EXT}

  var ICON={feed:"🍼",sleep:"😴",diaper:"🧷",pump:"🥛"};
  var LABEL={feed:"Feed",sleep:"Sleep",diaper:"Diaper",pump:"Pump"};
  var BURST={feed:["🍼","💛","✨"],sleep:["🌙","⭐","💤"],diaper:["💧","💚","✨"],pump:["💧","💗","✨"]};
  var settings={gapMin:120},db=null,me=null,assets=null,tab="feed",entries=[],started=false,seen=null,last={feed:-1,sleep:-1,diaper:-1,pump:-1};
  var $=function(id){return document.getElementById(id)};
  $("verTxt").textContent="Dylan’s Log · v3.34";
  var THEME_KEY="dylanlog-theme-v1",PHOTO_KEY="dylanlog-photo-v1";
  function themeIsDark(){
    var explicit=document.documentElement.getAttribute("data-theme");
    return explicit==="dark"||(explicit!=="light"&&window.matchMedia&&window.matchMedia("(prefers-color-scheme: dark)").matches);
  }
  function updateNavLogos(){
    var dark=themeIsDark();
    document.querySelectorAll("img[data-light-src][data-dark-src]").forEach(function(img){
      var wanted=dark?img.getAttribute("data-dark-src"):img.getAttribute("data-light-src");
      if(img.getAttribute("src")!==wanted)img.setAttribute("src",wanted);
    });
  }
  function applyTheme(v){if(v==="system")document.documentElement.removeAttribute("data-theme");else document.documentElement.setAttribute("data-theme",v);updateNavLogos();try{localStorage.setItem(THEME_KEY,v)}catch(e){}}
  try{var savedTheme=localStorage.getItem(THEME_KEY)||"system";applyTheme(savedTheme)}catch(e){applyTheme("system")}
  if(window.matchMedia){
    var systemDark=window.matchMedia("(prefers-color-scheme: dark)");
    var onSystemThemeChange=function(){if(!document.documentElement.hasAttribute("data-theme"))updateNavLogos()};
    if(systemDark.addEventListener)systemDark.addEventListener("change",onSystemThemeChange);
    else if(systemDark.addListener)systemDark.addListener(onSystemThemeChange);
  }
  function pad(n){return String(n).padStart(2,"0")}
  function toLocal(ms){var d=new Date(ms);return d.getFullYear()+"-"+pad(d.getMonth()+1)+"-"+pad(d.getDate())+"T"+pad(d.getHours())+":"+pad(d.getMinutes())}
  function fmt(ms){return new Date(ms).toLocaleString([],{month:"short",day:"numeric",hour:"numeric",minute:"2-digit",hour12:true})}
  function dur(min){min=Math.round(min);var h=Math.floor(min/60),m=min%60;return h?h+"h "+m+"m":m+"m"}
  function durS(ms){var t=Math.max(0,Math.floor(ms/1000)),h=Math.floor(t/3600),m=Math.floor(t%3600/60),s=t%60;return h?h+"h "+pad(m)+"m "+pad(s)+"s":m+"m "+pad(s)+"s"}
  function ago(ms){var m=Math.floor((Date.now()-ms)/60000);if(m<1)return "just now";if(m<60)return m+"m ago";var h=Math.floor(m/60);if(h<24)return h+"h "+(m%60)+"m ago";return Math.floor(h/24)+"d ago"}

  // stars
  (function(){
    var g=$("stars"),ns="http://www.w3.org/2000/svg",s=7;
    for(var i=0;i<26;i++){
      s=(s*9301+49297)%233280;var x=(s/233280)*360;
      s=(s*9301+49297)%233280;var y=(s/233280)*120;
      s=(s*9301+49297)%233280;var r=0.8+(s/233280)*1.8;
      var c=document.createElementNS(ns,"circle");
      c.setAttribute("cx",x.toFixed(1));c.setAttribute("cy",y.toFixed(1));c.setAttribute("r",r.toFixed(1));
      c.setAttribute("fill","var(--star)");c.setAttribute("class","star");
      c.style.animationDelay=(i*0.37%3).toFixed(2)+"s";
      g.appendChild(c);
    }
  })();

  function burst(x,y,list,n){
    for(var i=0;i<(n||9);i++){
      var p=document.createElement("span");p.className="p";p.textContent=list[i%list.length];
      p.style.left=x+"px";p.style.top=y+"px";
      var a=Math.random()*Math.PI*2,d=50+Math.random()*80;
      p.style.setProperty("--dx",Math.cos(a)*d+"px");p.style.setProperty("--dy",(Math.sin(a)*d-50)+"px");
      p.style.setProperty("--r",(Math.random()*80-40)+"deg");
      document.body.appendChild(p);setTimeout(function(el){el.remove()}.bind(null,p),1200);
    }
  }
  function toast(t){var el=$("toast");el.textContent=t;el.classList.add("on");clearTimeout(toast.t);toast.t=setTimeout(function(){el.classList.remove("on")},2200)}

  // cute saving screen
  var svT=0,SVMSG={feed:["Writing down Dylan’s feed…","Yum! Saving his feed…","Full tummy noted…"],sleep:["Saving Dylan’s sweet dreams…","Writing down his nap…","Logging the zzz’s…"],diaper:["Saving the diaper news…","Fresh diaper, fresh log…","Writing it in the book…"],pump:["Saving your pump session…","Every drop counts…","Writing it in the book…"]};
  function showSaving(t,msg){
    var m=msg?[msg]:t==="login"?["Logging in…","Opening Dylan’s log…"]:(SVMSG[t]||["Saving…"]);
    $("svMsg").textContent=m[Math.floor(Math.random()*m.length)];
    $("svBox").style.setProperty("--c",t==="login"?"var(--accent)":"var(--"+t+")");
    svT=Date.now();$("saving").classList.add("on");
  }
  function hideSaving(){
    var w=Math.max(0,900-(Date.now()-svT));
    return new Promise(function(res){setTimeout(function(){$("saving").classList.remove("on");res()},w)});
  }

  // sky follows Philippine time (Asia/Manila)
  var dayNow=false,preview=0,pvT=null;
  var STOPS=[[0,"#14123a","#2f2a73","#7a4f95"],[4.5,"#1a1848","#3b3585","#8a5a9e"],[5.5,"#3d4a8f","#e58aa6","#ffc58a"],[7,"#6bb8f5","#bfe3ff","#fff0cf"],[10,"#4aa8f2","#a9d8ff","#e6f4ff"],[13,"#3b9bf0","#9fd3ff","#e3f2ff"],[16,"#5fb0f0","#bfe0ff","#fff1c9"],[17.5,"#6f8fd8","#f4a98f","#ffd58a"],[18.5,"#3b3a85","#b0589b","#ff9a6b"],[19.5,"#1f1c52","#4a3d94","#b0589b"],[21,"#15133c","#2f2a73","#7a4f95"],[24,"#14123a","#2f2a73","#7a4f95"]];
  function hx(c){return[1,3,5].map(function(i){return parseInt(c.substr(i,2),16)})}
  function mix(a,b,t){var x=hx(a),y=hx(b);return "#"+x.map(function(v,i){var n=Math.round(v+(y[i]-v)*t);return (n<16?"0":"")+n.toString(16)}).join("")}
  function lum(c){var x=hx(c);return (0.299*x[0]+0.587*x[1]+0.114*x[2])/255}
  function manila(){
    var h=0,m=0;
    new Intl.DateTimeFormat("en-US",{timeZone:"Asia/Manila",hour:"numeric",minute:"numeric",hourCycle:"h23"}).formatToParts(new Date()).forEach(function(x){if(x.type==="hour")h=+x.value;if(x.type==="minute")m=+x.value});
    return h+m/60;
  }
  function nightness(h){if(h>=20.5||h<4.5)return 1;if(h<7)return 1-(h-4.5)/2.5;if(h<=17.5)return 0;return (h-17.5)/3}
  function paintSky(){
    var h=(manila()+preview)%24,i=0;
    while(i<STOPS.length-2&&h>=STOPS[i+1][0])i++;
    var a=STOPS[i],b=STOPS[i+1],t=(h-a[0])/(b[0]-a[0]);
    var s1=mix(a[1],b[1],t),s2=mix(a[2],b[2],t),s3=mix(a[3],b[3],t),nf=nightness(h),r=document.documentElement.style;
    r.setProperty("--sky1",s1);r.setProperty("--sky2",s2);r.setProperty("--sky3",s3);
    r.setProperty("--cloud",mix("#ffffff","#6f64b8",nf));
    var white=lum(mix(s1,s2,.35))<.55;
    r.setProperty("--headc",white?"#fff":"#2a2552");
    r.setProperty("--heads",white?"0 1px 10px rgba(30,20,80,.35)":"none");
    $("stars").style.opacity=Math.max(0,(nf-.2)/.8);
    var moon=h>=18.5||h<5.5,tt=moon?((h-18.5+24)%24)/11:(h-5.5)/13;
    var x=60+260*tt,y=150-95*Math.sin(Math.PI*tt),orb=$("orb"),cut=$("cut");
    orb.setAttribute("cx",x.toFixed(1));orb.setAttribute("cy",y.toFixed(1));orb.style.fill=moon?"#ffe7a3":"#ffc94d";
    cut.setAttribute("cx",(x+12).toFixed(1));cut.setAttribute("cy",(y-8).toFixed(1));
    var f=Math.min(1,y/230);
    cut.setAttribute("fill",f<.6?mix(s1,s2,f/.6):mix(s2,s3,(f-.6)/.4));cut.setAttribute("opacity",moon?1:0);
    dayNow=nf<.5;
    updateMood();
    var hh=Math.floor(h),mm=Math.floor((h-hh)*60);
    var em=nf>.7?"🌙":h<7?"🌅":(h>=17.5&&h<19.5)?"🌇":"☀️";
    $("clk").textContent=em+" "+((hh%12)||12)+":"+(mm<10?"0":"")+mm+" "+(hh>=12?"PM":"AM")+(preview?" · preview":" · PH");
    $("greet").textContent=(h<5?"Up in the night shift":h<12?"Good morning":h<18?"Good afternoon":h<21?"Good evening":"Sweet dreams")+(me&&me.name?", "+me.name.split(" ")[0]:"");
  }
  $("clk").onclick=function(){preview=(preview+3)%24;paintSky();clearTimeout(pvT);pvT=setTimeout(function(){preview=0;paintSky()},8000)};
  paintSky();setInterval(paintSky,60000);

  // Dylan's mood follows the feeding clock and the sleep timer
  function updateMood(){
    var sc=$("scene"),sl=!!settings.sleepStart,lf=last.feed,gap=(settings.gapMin||120)*60000,diff=lf>0?lf+gap-Date.now():1e12;
    var cry=!sl&&diff<=0,fuss=!sl&&!cry&&diff<=900000;
    sc.classList.toggle("cry",cry);sc.classList.toggle("fuss",fuss);
    sc.classList.toggle("awake",!sl&&(cry||fuss||dayNow));
    $("hint").textContent=sl?"Shh, Dylan is sleeping 😴":cry?"Dylan is hungry! 🍼":fuss?"Dylan is getting fussy…":"Tap Dylan to say hi";
  }
  setInterval(updateMood,10000);

  // tap baby
  $("scene").addEventListener("click",function(e){
    var s=$("scene");s.classList.add("awake");if(s.classList.contains("cry")||s.classList.contains("fuss")){toast("Dylan is hungry! Time to feed him 🍼");burst(e.clientX,e.clientY,["🍼","💛"],6);return}
    burst(e.clientX,e.clientY,["💖","💛","✨","👶"],7);
    clearTimeout(s.t);s.t=setTimeout(updateMood,1800);
  });

  // chips
  function chipSel(id){var el=$(id);if(el&&el.tagName==="SELECT")return el.value;var on=el&&el.querySelector(".chip.on");return on?on.textContent:""}
  ["diaperKind"].forEach(function(id){
    $(id).addEventListener("click",function(e){
      if(!e.target.classList.contains("chip"))return;
      $(id).querySelectorAll(".chip").forEach(function(c){c.classList.remove("on")});e.target.classList.add("on");
    });
  });

  // sheet
  function resetTimes(){var n=Date.now();$("feedAt").value=toLocal(n);$("diaperAt").value=toLocal(n);$("sleepEnd").value=toLocal(n);$("sleepStart").value=toLocal(n-3600000);$("pumpAt").value=toLocal(n)}
  var editing=null,histDay=null,histType=null;
  function openSheet(t,keep){
    if(!keep){editing=null;$("cancelEdit").classList.add("hide")}
    tab=t;$("sheet").style.setProperty("--c","var(--"+t+")");
    $("sTitle").textContent="Log a "+LABEL[t].toLowerCase();$("save").textContent="Save "+LABEL[t].toLowerCase();
    ["feed","sleep","diaper","pump"].forEach(function(k){$("f-"+k).classList.toggle("hide",k!==t)});setWho(t==="pump"||(t==="feed"&&chipSel("feedKind")==="Breast")?"mommy":(settings.duty||"mommy"));sheetUI();
    $("err").textContent="";resetTimes();["feedAt","diaperAt","sleepStart","sleepEnd","pumpAt"].forEach(function(i){$(i).sync&&$(i).sync()});
    $("sheet").classList.add("on");$("back").classList.add("on");
  }
  function closeSheet(){document.querySelectorAll("#sheet,.sh").forEach(function(s){s.classList.remove("on")});$("back").classList.remove("on");editing=null;$("cancelEdit").classList.add("hide")}
  $("back").onclick=function(){closeSheet();if(typeof setNavActive==="function")setNavActive("navHome")};
  document.addEventListener("keydown",function(e){if(e.key==="Escape")closeSheet()});
  document.querySelectorAll(".act").forEach(function(b){b.onclick=function(){openSheet(b.dataset.t)}});

  function describe(e){
    if(e.type==="feed"){var p=[e.kind||"Feed"];if(e.oz)p.push(e.oz+" oz");else if(e.ml)p.push((Math.round(e.ml/29.5735*10)/10)+" oz");if(e.side)p.push(e.side+(e.minutes?" · "+e.minutes+" min":""));else if(e.minutes)p.push(e.minutes+" min");return p.join(", ")}
    if(e.type==="pump"){var q=["Pumped"];if(e.oz)q.push(e.oz+" oz"+((e.side==="Both"&&e.ozL&&e.ozR)?" (L "+e.ozL+" · R "+e.ozR+")":e.side?" · "+e.side:""));if(e.minutes)q.push(e.minutes+" min");return q.join(", ")}
    if(e.type==="sleep")return "Slept "+dur(e.minutes||0);
    return "Diaper: "+(e.kind||"").toLowerCase();
  }

  function setText(id,v){var el=$(id);if(el.textContent!==String(v)){el.textContent=v;el.classList.remove("bump");void el.offsetWidth;el.classList.add("bump")}}
  function nextCard(o){
    var n=$(o.card),p=$(o.prg),gap=o.gapMin*60000,lf=o.last;
    n.classList.remove("soon","late");
    if(!(lf>0)){$(o.time).textContent="—";$(o.left).textContent=o.empty;p.style.strokeDashoffset=326.7;return}
    var due=lf+gap,diff=due-Date.now(),t=new Date(due);
    var tm=t.toLocaleTimeString([],{hour:"numeric",minute:"2-digit",hour12:true});
    if(t.toDateString()!==new Date().toDateString())tm=t.toLocaleDateString([],{weekday:"short"})+" "+tm;
    $(o.time).textContent=tm;
    $(o.left).textContent=diff>60000?"in "+dur(diff/60000):diff>-60000?"due now":"overdue by "+dur(-diff/60000);
    if(diff<=0)n.classList.add("late");else if(diff<=900000)n.classList.add("soon");
    p.style.strokeDashoffset=326.7*(1-Math.min(1,Math.max(0,(Date.now()-lf)/gap)));
  }
  function updateNext(){
    nextCard({card:"next",prg:"prg",time:"nTime",left:"nLeft",last:last.feed,gapMin:settings.gapMin||120,empty:"Log a feed to start the clock"});
    nextCard({card:"nextPump",prg:"prgP",time:"nTimeP",left:"nLeftP",last:last.pump,gapMin:settings.pumpGapMin||180,empty:"Log a pump to start the clock"});
  }
  function markGap(){
    document.querySelectorAll("#gapChips .chip").forEach(function(c){c.classList.toggle("on",Number(c.dataset.m)===settings.gapMin)});
    document.querySelectorAll("#gapChipsP .chip").forEach(function(c){c.classList.toggle("on",Number(c.dataset.m)===(settings.pumpGapMin||180))});
  }
  function since(){updateNext();updateMood();renderMeds();
    ["feed","sleep","diaper","pump"].forEach(function(t){
      var l="l"+t[0].toUpperCase()+t.slice(1);
      $(l).textContent=(t==="sleep"&&settings.sleepStart)?"😴 "+dur((Date.now()-settings.sleepStart)/60000)+" so far":last[t]>0?ago(last[t]):"none yet";
    });
  }

  function render(){
    var d0=new Date();d0.setHours(0,0,0,0);var s0=d0.getTime();
    var f=0,di=0,sl=0,pz=0,pc=0;last={feed:-1,sleep:-1,diaper:-1,pump:-1};
    entries.forEach(function(e){
      if(e.at>last[e.type])last[e.type]=e.at;
      if(e.at>=s0){if(e.type==="feed")f++;else if(e.type==="diaper")di++;else if(e.type==="sleep")sl+=e.minutes||0;else if(e.type==="pump"){pz+=Number(e.oz)||0;pc++}}
    });
    setText("nFeed",f);setText("nDiaper",di);setText("nSleep",dur(sl));setText("nPump",(Math.round(pz*10)/10)+" oz · "+pc+"×");since();drawTrends();var L=entries[0];$("lastLine").textContent=L?"Latest: "+(ICON[L.type]||"")+" "+describe(L)+" · "+fmt(L.at):"No activity logged yet";

    var box=$("list");box.textContent="";histFilterUI();
    if(!entries.length){var m=document.createElement("div");m.className="empty";m.textContent="Nothing logged yet. Tap Feed, Sleep, Diaper or Pump to add Dylan’s first entry.";box.appendChild(m);seen={};return}
    var first=seen===null;var now={};entries.forEach(function(e){now[e.id]=1});
    var dayList=histDay?entries.filter(function(e){return dayKeyOf(e.at)===histDay}):entries,cnt={feed:0,sleep:0,diaper:0,pump:0};
    dayList.forEach(function(e){if(cnt[e.type]!=null)cnt[e.type]++});
    document.querySelectorAll("#histTypes .tc").forEach(function(s){s.textContent=histDay?cnt[s.parentNode.dataset.t]:""});
    var base=histType?dayList.filter(function(e){return e.type===histType}):dayList;
    var view=histDay?base:base.slice(0,50),n=view.length,tl=histType?histType+" ":"",noun=n===1?"entry":"entries";
    $("hfMeta").textContent=histDay?histDayLabel(histDay)+" · "+n+" "+tl+noun:"Showing the latest "+n+" "+tl+noun;
    if(!n){var m2=document.createElement("div");m2.className="empty";m2.textContent=histDay?(histType?"No "+histType+" entries on this day.":"Nothing logged on this day."):(histType?"No "+histType+" entries logged yet.":"Nothing logged yet.");box.appendChild(m2);seen=now;return}
    view.forEach(function(e){
      var row=document.createElement("div");row.className="item "+e.type;if(!first&&!seen[e.id])row.classList.add("pop");
      var ic=document.createElement("span");ic.className="bub";ic.textContent=ICON[e.type]||"•";
      var mid=document.createElement("div");
      var a=document.createElement("b");a.textContent=describe(e)+(e.who?(e.who==="daddy"?" · 👨":" · 👩"):"");
      var b=document.createElement("div");b.className="t";b.textContent=fmt(e.at)+(e.note?" · "+e.note:"");
      mid.appendChild(a);mid.appendChild(b);
      var x=document.createElement("button");x.className="x";x.textContent="Delete";
      x.onclick=function(){
        if(x.dataset.sure!=="1"){x.dataset.sure="1";x.textContent="Sure?";setTimeout(function(){x.dataset.sure="0";x.textContent="Delete"},3000);return}
        x.disabled=true;showSaving(e.type,"Deleting entry…");
        db.doc("babylogs/"+e.id).delete()
          .then(function(){return db.ping?db.ping().catch(function(){}):null})
          .then(hideSaving).then(function(){toast("Entry deleted")})
          .catch(function(){$("saving").classList.remove("on");x.disabled=false;toast("Couldn’t delete. Check your connection.")});
      };
      var ed=document.createElement("button");ed.className="x ed";ed.type="button";ed.textContent="Edit";ed.setAttribute("aria-label","Edit this entry");ed.onclick=function(){startEdit(e)};
      var acts=document.createElement("div");acts.className="acts";acts.appendChild(ed);acts.appendChild(x);
      row.appendChild(ic);row.appendChild(mid);row.appendChild(acts);box.appendChild(row);
    });
    seen=now;if($("summarySheet").classList.contains("on"))dailySummary();
  }

  $("save").onclick=function(){
    $("err").textContent="";
    var d={type:tab,note:$("note").value.trim(),who:tab==="pump"?"mommy":whoNow(),by:editing?(editing.by||null):(me&&me.id||null),created:editing?(editing.created||Date.now()):Date.now()};
    if(tab==="feed"){
      d.at=new Date($("feedAt").value).getTime();d.kind=chipSel("feedKind");
      if(d.kind==="Breast"){var sd=chipSel("sideKind"),l=+$("minL").value||0,r=+$("minR").value||0,tot=sd==="Left"?l:sd==="Right"?r:l+r;d.side=sd;if(sd!=="Right"&&l)d.minL=l;if(sd!=="Left"&&r)d.minR=r;if(tot)d.minutes=tot}else{if(!$("feedMl").value){askOz();return}d.oz=Number($("feedMl").value);if(d.kind==="Formula"){if(!$("formulaBrand").value){$("formulaBrand").classList.add("bad");$("formulaBrand").focus();return}d.formulaBrand=$("formulaBrand").value}}
      if(d.kind!=="Breast"&&$("feedMin").value)d.minutes=Number($("feedMin").value);
    }else if(tab==="diaper"){
      d.at=new Date($("diaperAt").value).getTime();d.kind=chipSel("diaperKind");
    }else if(tab==="pump"){
      d.at=new Date($("pumpAt").value).getTime();
      var psd=chipSel("pumpSide"),ozl=+$("pumpOzL").value||0,ozr=+$("pumpOzR").value||0;
      if(psd==="Left")ozr=0;if(psd==="Right")ozl=0;
      if(!(ozl+ozr>0)){askPumpOz();return}
      d.side=psd;if(ozl)d.ozL=ozl;if(ozr)d.ozR=ozr;d.oz=Math.round((ozl+ozr)*10)/10;
      var pms=$("pumpMinSel").value;if(pms==="custom"){var pc=Number($("pumpMin").value);if(!(pc>0)){$("err").textContent="Enter how many minutes you pumped, or choose 10 or 20.";return}d.minutes=pc}else if(pms)d.minutes=Number(pms);
    }else{
      var s=new Date($("sleepStart").value).getTime(),e=new Date($("sleepEnd").value).getTime();
      if(!(e>s)){$("err").textContent="Wake-up time must be after the time Dylan fell asleep.";return}
      d.at=e;d.start=s;d.minutes=Math.round((e-s)/60000);
    }
    if(!d.at){$("err").textContent="Pick a time for this entry.";return}
    $("save").disabled=true;var t=tab;
    showSaving(t);
    var ed=editing,delFail=false,req=db.collection("babylogs").add(d);
    if(ed)req=req.then(function(){return db.doc("babylogs/"+ed.id).delete().catch(function(){delFail=true})});
    req.then(hideSaving).then(function(){
      closeSheet();
      if(ed){toast(delFail?"Saved, but the old entry is still listed. Please delete it.":LABEL[t]+" updated");openPanel("histSheet");setNavActive("navHistory")}
      else{var r=document.querySelector('.act[data-t="'+t+'"]').getBoundingClientRect();burst(r.left+r.width/2,r.top+30,BURST[t],10);toast(LABEL[t]+" saved")}
      $("note").value="";$("feedMl").value="";$("feedMin").value="";$("minL").value="";$("minR").value="";$("pumpOzL").value="";$("pumpOzR").value="";$("pumpMin").value="";$("pumpMinSel").value="";
    }).catch(function(x){
      $("saving").classList.remove("on");
      $("err").textContent="Couldn’t save: "+((x&&x.message)||"unknown error");
    }).then(function(){$("save").disabled=false});
  };

  // ---- History: day filter ----
  function dayKeyOf(ms){var d=new Date(ms);return d.getFullYear()+"-"+pad(d.getMonth()+1)+"-"+pad(d.getDate())}
  function shiftDay(key,n){var p=key.split("-"),d=new Date(+p[0],+p[1]-1,+p[2]+n);return dayKeyOf(d.getTime())}
  function histDayLabel(k){var tk=dayKeyOf(Date.now());if(k===tk)return "Today";if(k===shiftDay(tk,-1))return "Yesterday";var p=k.split("-");return new Date(+p[0],+p[1]-1,+p[2]).toLocaleDateString([],{weekday:"long",month:"short",day:"numeric"})}
  function setHistDay(k){histDay=k;render()}
  function histFilterUI(){
    var tk=dayKeyOf(Date.now()),yk=shiftDay(tk,-1);
    document.querySelectorAll("#histChips .chip").forEach(function(c){var h=c.dataset.h;c.classList.toggle("on",(h==="all"&&!histDay)||(h==="today"&&histDay===tk)||(h==="yest"&&histDay===yk))});
    document.querySelectorAll("#histTypes .chip").forEach(function(c){c.classList.toggle("on",(c.dataset.t==="all"&&!histType)||c.dataset.t===histType)});
    $("hfDate").value=histDay||"";$("hfDate").max=tk;$("hfNext").disabled=!histDay||histDay>=tk;
  }
  $("histChips").addEventListener("click",function(e){var h=e.target.dataset&&e.target.dataset.h;if(!h)return;var tk=dayKeyOf(Date.now());setHistDay(h==="all"?null:h==="today"?tk:shiftDay(tk,-1))});
  $("histTypes").addEventListener("click",function(e){var b=e.target.closest&&e.target.closest(".chip");if(!b)return;var t=b.dataset.t;histType=t==="all"?null:t;render()});
  $("hfDate").addEventListener("change",function(){setHistDay(this.value||null)});
  $("hfPrev").onclick=function(){setHistDay(histDay?shiftDay(histDay,-1):dayKeyOf(Date.now()))};
  $("hfNext").onclick=function(){if(histDay&&histDay<dayKeyOf(Date.now()))setHistDay(shiftDay(histDay,1))};

  // ---- History: edit an entry (saved as a new entry, then the old one is removed) ----
  function startEdit(e){
    editing=e;
    $("histSheet").classList.remove("on");
    openSheet(e.type,true);
    $("sTitle").textContent="Edit "+LABEL[e.type].toLowerCase();
    $("save").textContent="Save changes";
    $("cancelEdit").classList.remove("hide");
    setWho(e.who==="daddy"?"daddy":"mommy");
    $("note").value=e.note||"";
    function pick(id,txt){$(id).querySelectorAll(".chip").forEach(function(c){c.classList.toggle("on",c.textContent===txt)})}
    if(e.type==="feed"){
      var k=e.kind||"Breast";pick("feedKind",k);
      if(k==="Breast"){
        var sd=e.side||"Left",l=e.minL,r=e.minR;pick("sideKind",sd);
        if(l==null&&r==null&&e.minutes){if(sd==="Left")l=e.minutes;else if(sd==="Right")r=e.minutes}
        $("minL").value=l||"";$("minR").value=r||"";
      }else{
        var oz=e.oz!=null?e.oz:(e.ml?Math.round(e.ml/29.5735*10)/10:""),sel=$("feedMl");
        if(oz!==""&&!Array.prototype.some.call(sel.options,function(o){return +o.value===+oz})){var op=document.createElement("option");op.value=oz;op.textContent=oz+" oz";sel.appendChild(op)}
        sel.value=oz===""?"":String(oz);$("feedMin").value=e.minutes||"";$("formulaBrand").value=e.formulaBrand||"";
      }
      $("feedAt").value=toLocal(e.at);
    }else if(e.type==="diaper"){
      pick("diaperKind",e.kind||"Wet");$("diaperAt").value=toLocal(e.at);
    }else if(e.type==="pump"){
      var ps=e.side||"Both",oL=e.ozL,oR=e.ozR;pick("pumpSide",ps);
      if(oL==null&&oR==null&&e.oz){if(ps==="Right")oR=e.oz;else oL=e.oz}
      setOzSel("pumpOzL",oL);setOzSel("pumpOzR",oR);var pmn=e.minutes;$("pumpMinSel").value=!pmn?"":(pmn===10||pmn===20)?String(pmn):"custom";$("pumpMin").value=(pmn&&pmn!==10&&pmn!==20)?pmn:"";$("pumpAt").value=toLocal(e.at);
    }else{
      $("sleepStart").value=toLocal(e.start||e.at-(e.minutes||0)*60000);$("sleepEnd").value=toLocal(e.at);
    }
    ["feedAt","diaperAt","sleepStart","sleepEnd","pumpAt"].forEach(function(i){$(i).sync&&$(i).sync()});
    sheetUI();
  }
  $("cancelEdit").onclick=function(){openPanel("histSheet");setNavActive("navHistory")};

  function setAvatar(id){
    var b=$("avatar");b.textContent="";var src=null;try{src=localStorage.getItem(PHOTO_KEY)}catch(e){}
    if(src){var im=document.createElement("img");im.src=src;im.alt="Dylan";b.appendChild(im)}else{var sp=document.createElement("span");sp.textContent="👶";b.appendChild(sp)}
  }

  $("nowBtn").onclick=function(){openSheet("feed")};$("nowBtnP").onclick=function(){openSheet("pump")};
  function askOz(){var m=$("feedMl");m.classList.remove("bad");void m.offsetWidth;m.classList.add("bad");popFocus="feedMl";$("popMsg").textContent="Please choose how many oz Dylan drank";$("pop").classList.add("on")}
  var popFocus="feedMl";
  function askPumpOz(){var ps=chipSel("pumpSide"),ids=ps==="Right"?["pumpOzR"]:ps==="Left"?["pumpOzL"]:["pumpOzL","pumpOzR"];ids.forEach(function(i){var m=$(i);m.classList.remove("bad");void m.offsetWidth;m.classList.add("bad")});popFocus=ids[0];$("popMsg").textContent="Please choose how many oz you pumped";$("pop").classList.add("on")}
  function setOzSel(id,v){var sel=$(id);if(v==null||v===""||!(+v>0)){sel.value="";return}if(!Array.prototype.some.call(sel.options,function(o){return o.value!==""&&+o.value===+v})){var op=document.createElement("option");op.value=v;op.textContent=v+" oz";sel.appendChild(op)}sel.value=String(v)}
  $("popOk").onclick=function(){$("pop").classList.remove("on");var t=$(popFocus);if(t)t.focus()};
  $("pop").addEventListener("click",function(e){if(e.target===$("pop"))$("pop").classList.remove("on")});
  $("feedMl").addEventListener("change",function(){this.classList.remove("bad")});
  $("formulaBrand").addEventListener("change",function(){this.classList.remove("bad")});
  function saveSet(p){settings=Object.assign({},settings,p);return db.doc("settings/baby").set(settings)}
  function whoNow(){var c=document.querySelector("#whoKind .chip.on");return c&&c.textContent.indexOf("Daddy")>=0?"daddy":"mommy"}
  function setWho(w){document.querySelectorAll("#whoKind .chip").forEach(function(c){c.classList.toggle("on",c.textContent.indexOf(w==="daddy"?"Daddy":"Mommy")>=0)})}
  var lastTheme="";
  function dutyUI(){
    var d=settings.duty||"mommy";
    document.querySelectorAll("#dutyChips .chip").forEach(function(c){c.classList.toggle("on",c.dataset.d===d)});
    document.documentElement.setAttribute("data-duty",d);
    $("shift").textContent=d==="daddy"?"👨 Daddy’s shift":"👩 Mommy’s shift";
    if(lastTheme!==d){
      lastTheme=d;var em=d==="daddy"?["⭐","🚀","💙","🧢","🌟"]:["💗","🌸","🎀","🦋","🤍"],box=$("decor");box.textContent="";
      for(var i=0;i<9;i++){var s=document.createElement("span");s.textContent=em[i%em.length];s.style.left=((6+i*11)%96)+"%";s.style.animationDuration=(7+(i*1.7)%6)+"s";s.style.animationDelay=(-i*1.3)+"s";box.appendChild(s)}
    }
  }
  function tickSleep(){var s=settings.sleepStart;$("sleepBar").classList.toggle("hide",!s);if(!s)return;var t=durS(Date.now()-s);$("sleepClock").textContent=t;$("sbTime").textContent=t;$("sleepSince").textContent=fmt(s)}
  function sheetUI(){
    var kind=chipSel("feedKind"),br=kind==="Breast",sl=!!settings.sleepStart&&!editing,sd=chipSel("sideKind");
    $("sideBox").classList.toggle("hide",!br);$("amtRow").classList.toggle("hide",br);$("formulaBox").classList.toggle("hide",kind!=="Formula");
    $("mL").classList.toggle("hide",sd==="Right");$("mR").classList.toggle("hide",sd==="Left");
    var psd2=chipSel("pumpSide"),isPump=tab==="pump";$("pL").classList.toggle("hide",psd2==="Right");$("pR").classList.toggle("hide",psd2==="Left");
    $("pumpMinBox").classList.toggle("hide",$("pumpMinSel").value!=="custom");
    $("whoKind").classList.toggle("hide",isPump);$("whoKind").previousElementSibling.classList.toggle("hide",isPump);
    $("sleepLive").classList.toggle("hide",!sl);$("sleepIdle").classList.toggle("hide",sl||!!editing);
    $("f-sleep").querySelector(".row").classList.toggle("hide",sl);
    $("save").classList.toggle("hide",tab==="sleep"&&sl);tickSleep();
  }
  function makeTP(inp){
    var w=document.createElement("div");w.className="tp";
    function sel(o){var s=document.createElement("select");o.forEach(function(x){var e=document.createElement("option");e.value=x[0];e.textContent=x[1];s.appendChild(e)});w.appendChild(s);return s}
    var xo=null,dy=sel([[0,"Today"],[1,"Yesterday"]]),hr=sel(Array.from({length:12},function(_,i){return [i+1,i+1]})),mn=sel(Array.from({length:60},function(_,i){return [i,(i<10?"0":"")+i]})),ap=sel([["AM","AM"],["PM","PM"]]);
    var nb=document.createElement("button");nb.type="button";nb.textContent="Now";w.appendChild(nb);
    function write(){var d=new Date();d.setDate(d.getDate()-(+dy.value));d.setHours((+hr.value%12)+(ap.value==="PM"?12:0),+mn.value,0,0);inp.value=toLocal(d.getTime())}
    function read(){var d=new Date(inp.value||Date.now()),t0=new Date(),d0=new Date(d);t0.setHours(0,0,0,0);d0.setHours(0,0,0,0);var diff=Math.max(0,Math.round((t0-d0)/864e5));if(diff>1){if(!xo){xo=document.createElement("option");dy.appendChild(xo)}xo.value=diff;xo.textContent=d.toLocaleDateString([],{weekday:"short",month:"short",day:"numeric"})}else if(xo){xo.remove();xo=null}dy.value=diff;hr.value=(d.getHours()%12)||12;mn.value=d.getMinutes();ap.value=d.getHours()>=12?"PM":"AM"}
    w.addEventListener("change",write);nb.onclick=function(){inp.value=toLocal(Date.now());read()};
    inp.style.display="none";inp.parentNode.insertBefore(w,inp);inp.sync=read;read();
  }
  ["pumpOzL","pumpOzR"].forEach(function(id){var s=$(id);s.appendChild(new Option("Choose oz…",""));for(var v=.5;v<=12;v+=.5){var o=document.createElement("option");o.value=v;o.textContent=v+" oz";s.appendChild(o)}s.addEventListener("change",function(){this.classList.remove("bad")})});
  $("pumpMinSel").addEventListener("change",function(){sheetUI();if(this.value==="custom")$("pumpMin").focus()});
  ["feedAt","diaperAt","sleepStart","sleepEnd","pumpAt"].forEach(function(i){makeTP($(i))});
  ["sideKind","whoKind","pumpSide"].forEach(function(id){$(id).addEventListener("click",function(e){if(!e.target.classList.contains("chip"))return;$(id).querySelectorAll(".chip").forEach(function(c){c.classList.remove("on")});e.target.classList.add("on");sheetUI()})});
  $("feedKind").addEventListener("click",function(e){var c=e.target.closest(".chip");if(!c)return;this.querySelectorAll(".chip").forEach(function(x){x.classList.toggle("on",x===c)});if(chipSel("feedKind")==="Breast")setWho("mommy");sheetUI()});
  $("manageVitaminsHome").onclick=function(){renderVitamins();openPanel("vitaminsSheet")};
  $("dutyChips").addEventListener("click",function(e){
    var d=e.target.dataset&&e.target.dataset.d;if(!d||!db)return;
    var chips=$("dutyChips").querySelectorAll(".chip"),tally=$("dutyTally");
    chips.forEach(function(c){c.disabled=true;c.style.opacity=".55"});
    tally.textContent="Updating…";
    saveSet({duty:d}).then(function(){
      toast((d==="daddy"?"Daddy":"Mommy")+" is on duty");
      burst(e.clientX,e.clientY,d==="daddy"?["💙","⭐","🚀"]:["💗","🌸","🎀"],10);
    }).catch(function(){toast("Couldn’t switch duty")}).then(function(){
      chips.forEach(function(c){c.disabled=false;c.style.opacity=""});
      dutyUI();
    });
  });
  $("startSleep").onclick=function(){
    var b=$("startSleep");b.disabled=true;
    showSaving("sleep","Starting Dylan’s sleep timer…");
    saveSet({sleepStart:Date.now(),sleepWho:whoNow()}).then(hideSaving).then(function(){
      closeSheet();toast("Sleep timer started 🌙");paintSky();since();
    }).catch(function(){
      settings.sleepStart=null;$("saving").classList.remove("on");toast("Couldn’t start the timer");
    }).then(function(){b.disabled=false});
  };
  $("wakeBtn").onclick=function(){
    var s=settings.sleepStart;if(!s||!db)return;var n=Date.now(),m=Math.max(1,Math.round((n-s)/60000));
    showSaving("sleep");
    db.collection("babylogs").add({type:"sleep",start:s,at:n,minutes:m,who:settings.sleepWho||"mommy",note:$("note").value.trim(),by:me&&me.id||null,created:n}).then(function(){return saveSet({sleepStart:null})}).then(hideSaving).then(function(){closeSheet();toast("Slept "+dur(m));$("note").value="";paintSky();since()}).catch(function(){$("saving").classList.remove("on");toast("Couldn’t save sleep")});
  };
  setInterval(tickSleep,1000);
  $("sleepBar").onclick=function(){openSheet("sleep")};
  var trTab="feeds";
  function dayData(){
    var o=[];for(var i=13;i>=0;i--){var d=new Date();d.setHours(0,0,0,0);d.setDate(d.getDate()-i);o.push({t:d.getTime(),lab:d.toLocaleDateString([],{month:"numeric",day:"numeric"}),feeds:0,oz:0,bmin:0,pump:0,sleep:0,wet:0,dirty:0,mom:0,dad:0})}
    entries.forEach(function(e){
      var j=-1;o.forEach(function(x,i){if(e.at>=x.t)j=i});if(j<0)return;var x=o[j],k=(e.kind||"").toLowerCase();
      if(e.type==="pump")x.pump+=Number(e.oz)||0;
      else if(e.type==="feed"){x.feeds++;if(k==="breast")x.bmin+=e.minutes||0;else x.oz+=e.oz||(e.ml?e.ml/29.5735:0)}
      else if(e.type==="sleep")x.sleep+=(e.minutes||0)/60;
      else{if(k.indexOf("wet")>=0)x.wet++;if(k.indexOf("dirty")>=0)x.dirty++}
      if(e.who){if(e.who==="daddy")x.dad++;else x.mom++}
    });
    return o;
  }
  function bars(vals,labs,max,band,col){
    var W=320,H=150,pl=26,pb=22,pt=10,iw=W-pl-6,ih=H-pb-pt,bw=iw/vals.length;
    function y(v){return pt+ih-ih*Math.min(v,max)/max}
    var s='<svg viewBox="0 0 '+W+' '+H+'" width="100%" role="img">';
    if(band)s+='<rect x="'+pl+'" y="'+y(band[1])+'" width="'+iw+'" height="'+(y(band[0])-y(band[1]))+'" fill="'+col+'" opacity=".16"/>';
    [0,.5,1].forEach(function(f){var v=max*f;s+='<line x1="'+pl+'" x2="'+(W-6)+'" y1="'+y(v)+'" y2="'+y(v)+'" stroke="var(--line)"/><text x="'+(pl-4)+'" y="'+(y(v)+3)+'" font-size="9" text-anchor="end" fill="var(--mute)">'+Math.round(v)+'</text>'});
    vals.forEach(function(v,i){
      var x=pl+i*bw+bw*.18,h=ih*Math.min(v,max)/max,cx=x+bw*.32;
      s+='<rect x="'+x+'" y="'+(pt+ih-h)+'" width="'+bw*.64+'" height="'+h+'" rx="5" fill="'+col+'"><animate attributeName="height" from="0" to="'+h+'" dur=".6s"/><animate attributeName="y" from="'+(pt+ih)+'" to="'+(pt+ih-h)+'" dur=".6s"/></rect>';
      if(v>0)s+='<text x="'+cx+'" y="'+(pt+ih-h-3)+'" font-size="9" font-weight="800" text-anchor="middle" fill="var(--ink)">'+Math.round(v*10)/10+'</text>';
      s+='<text x="'+cx+'" y="'+(H-6)+'" font-size="9" text-anchor="middle" fill="var(--mute)">'+labs[i]+'</text>';
    });
    return s+'</svg>';
  }
  function drawTrends(){
    var D=dayData(),k=trTab,labs=D.map(function(d){return d.lab}),t=D[D.length-1],h="",v="";
    var full=D.slice(0,D.length-1).filter(function(d){return d.feeds||d.sleep||d.wet||d.dirty||d.pump});
    function av(f){return full.length?full.reduce(function(a,d){return a+d[f]},0)/full.length:null}
    function r(n){return Math.round(n*10)/10}
    function col(f){return D.map(function(d){return r(d[f])})}
    function mx(a,b){return Math.max(b||0,Math.ceil(Math.max.apply(null,a)*1.15)||4)}
    var F=col("feeds"),S=col("sleep"),W=col("wet"),O=col("oz"),B=col("bmin"),P=col("pump"),a;
    var none="Log a few days to see averages and patterns here.";
    if(k==="feeds"){
      a=av("feeds");h='<p class="cap">Feeds per day · last 14 days (illustrative, not a target)</p>'+bars(F,labs,mx(F,0),null,"var(--feed)");
      v=a==null?none:"Average recorded feeds per day across the previous days: "+r(a)+". Compare patterns over time and discuss feeding questions with Dylan’s pediatrician.";
    }else if(k==="sleep"){
      a=av("sleep");h='<p class="cap">Sleep hours per day · last 14 days</p>'+bars(S,labs,mx(S,0),null,"var(--sleep)");
      v=a==null?none:"Average recorded sleep: "+r(a)+" hours per day across the previous days. Sleep needs vary with age and from baby to baby.";
    }else if(k==="pump"){
      a=av("pump");h='<p class="cap">Pumped milk per day (oz) · last 14 days</p>'+bars(P,labs,mx(P,0),null,"var(--pump)");
      v=a==null?none:"Average recorded pumping: "+r(a)+" oz per day across the previous days. Output varies a lot from day to day and session to session.";
    }else if(k==="diaper"){
      a=av("wet");var b=av("dirty");h='<p class="cap">Wet diapers per day · last 14 days</p>'+bars(W,labs,mx(W,0),null,"var(--diaper)");
      v=a==null?none:"Average recorded wet diapers: "+r(a)+" per day; dirty diapers: "+r(b)+" per day. These counts are for tracking only; ask your pediatrician what is expected at Dylan’s age.";
    }else{
      a=av("oz");var m=av("bmin");h='<p class="cap">Bottle milk per day (oz)</p>'+bars(O,labs,mx(O,0),null,"var(--feed)")+'<p class="cap">Nursing per day (minutes)</p>'+bars(B,labs,mx(B,0),null,"var(--sleep)");
      v=a==null?none:"Recorded bottle or pumped milk averages "+r(a)+" oz per day, plus about "+Math.round(m)+" minutes of nursing. Nursing time is not a volume measurement, so these figures are not directly comparable.";
    }
    $("chart").innerHTML=h;
    $("verdict").innerHTML=v+"<small>A guide based on typical newborn ranges, not medical advice. Call your pediatrician if you’re worried.</small>";
    $("dutyTally").textContent=(t.mom||t.dad)?"Today’s entries: 👩 "+t.mom+" · 👨 "+t.dad:"";
  }
  $("trendsSlot").appendChild(document.querySelector(".card2"));$("histSlot").appendChild($("list"));
  function dailySummary(){
    var start=new Date();start.setHours(0,0,0,0);var todays=entries.filter(function(e){return Number(e.at)>=start.getTime()});
    var f=0,d=0,mins=0,wet=0,dirty=0,oz=0,nurse=0,pz=0;
    todays.forEach(function(e){if(e.type==="feed"){f++;if((e.kind||"").toLowerCase()==="breast")nurse+=e.minutes||0;else oz+=Number(e.oz)||0}else if(e.type==="sleep")mins+=Number(e.minutes)||0;else if(e.type==="pump")pz+=Number(e.oz)||0;else if(e.type==="diaper"){d++;var k=(e.kind||"").toLowerCase();if(k.indexOf("wet")>=0)wet++;if(k.indexOf("dirty")>=0)dirty++}});
    $("summaryContent").innerHTML='<div class="summary-grid"><div class="summary-tile"><b>'+f+'</b><small>Feeds</small></div><div class="summary-tile"><b>'+dur(mins)+'</b><small>Logged sleep</small></div><div class="summary-tile"><b>'+wet+'</b><small>Wet diapers</small></div><div class="summary-tile"><b>'+dirty+'</b><small>Dirty diapers</small></div></div><p class="settings-note">Bottle / pumped milk logged: '+Math.round(oz*10)/10+' oz · Pumped: '+Math.round(pz*10)/10+' oz · Breastfeeding time logged: '+nurse+' min · Total diaper changes: '+d+'.</p><p class="settings-note">This summary reflects entries recorded today in Dylan’s log. It may be incomplete if a caregiver used another device or entries were not synced.</p>';
  }
  function downloadFile(name,type,content){var blob=new Blob([content],{type:type}),url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(function(){URL.revokeObjectURL(url)},1500)}
  function exportBackup(){var payload={app:"Dylan’s Log",version:"3.14",exportedAt:new Date().toISOString(),entries:entries,settings:settings};downloadFile("dylan-log-backup-"+new Date().toISOString().slice(0,10)+".json","application/json",JSON.stringify(payload,null,2));toast("Backup exported")}
  function csvCell(v){var x=String(v==null?"":v);return '"'+x.replace(/"/g,'""')+'"'}
  function exportLogs(){var cols=["id","type","at","date","kind","side","minutes","oz","start","who","note","by","created"],rows=[cols];entries.forEach(function(e){rows.push([e.id,e.type,e.at,e.at?new Date(e.at).toISOString():"",e.kind,e.side,e.minutes,e.oz,e.start,e.who,e.note,e.by,e.created])});downloadFile("dylan-log-logs-"+new Date().toISOString().slice(0,10)+".csv","text/csv;charset=utf-8",rows.map(function(r){return r.map(csvCell).join(",")}).join("\r\n"));toast("CSV exported")}
  function openSummary(){dailySummary();openPanel("summarySheet")}
  function openSettings(){var th="system";try{th=localStorage.getItem(THEME_KEY)||"system"}catch(e){}$("themeChoice").value=th;var ph=null;try{ph=localStorage.getItem(PHOTO_KEY)}catch(e){}$("profilePreview").src=ph||"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='80' height='80'%3E%3Crect width='80' height='80' rx='40' fill='%23f5d9e8'/%3E%3Ctext x='40' y='54' text-anchor='middle' font-size='38'%3E%F0%9F%91%B6%3C/text%3E%3C/svg%3E";openPanel("settingsSheet")}
  $("moreSummary").onclick=openSummary;
  $("moreSettings").onclick=openSettings;
  function todayKey(){var d=new Date();return d.getFullYear()+"-"+pad(d.getMonth()+1)+"-"+pad(d.getDate())}
  function vitaminItems(){var items=Array.isArray(settings.vitamins)?settings.vitamins:[];var progressToday=settings.vitaminsProgressDate===todayKey()||settings.vitaminsDoneDate===todayKey();return progressToday?items:items.map(function(v){return Object.assign({},v,{done:false})})}
  // Evening nudge: from 8 PM the card shows "due today", from 10 PM "last call" (device local time)
  var vitState="";
  function vitHour(){var n=new Date();return n.getHours()+n.getMinutes()/60}
  function vitaminUrgency(){
    var home=$("vitaminHome");if(!home)return;
    var items=vitaminItems(),pending=items.filter(function(v){return !v.done}).length,hrs=vitHour(),state="";
    if(items.length&&pending){if(hrs>=22)state="late";else if(hrs>=20)state="soon"}
    var changed=state!==vitState;vitState=state;
    home.classList.toggle("vit-soon",state==="soon");home.classList.toggle("vit-late",state==="late");
    if(state)$("vitaminHomeStatus").textContent=pending+(pending===1?" vitamin":" vitamins")+" still to give · day ends in "+dur(Math.max(1,(24-hrs)*60));
    else if(changed)renderVitamins();
  }
  setInterval(vitaminUrgency,60000);
  var vitaminSaving=false;
  function setVitaminSaving(on){
    vitaminSaving=!!on;
    var home=$("vitaminHomeList").closest(".vitamin-home");
    if(home)home.classList.toggle("is-saving",vitaminSaving);
    var hs=$("vitaminHomeSaving"); if(hs)hs.classList.toggle("on",vitaminSaving);
    var ps=$("vitaminPanelSaving"); if(ps)ps.classList.toggle("on",vitaminSaving);
    var sheet=$("vitaminsSheet"); if(sheet)sheet.classList.toggle("is-saving",vitaminSaving);
    if(vitaminSaving)$("vitaminStatus").textContent="Saving your update…";
  }
  var pendingVitaminToggle=null;
  function closeVitaminConfirm(){
    $("vitaminConfirm").classList.remove("on");
    $("vitaminConfirm").setAttribute("aria-hidden","true");
    pendingVitaminToggle=null;
  }
  function askVitaminConfirmation(index,checked){
    var items=vitaminItems(),item=items[index];if(!item)return;
    pendingVitaminToggle={index:index,checked:checked};
    $("vitaminConfirmTitle").textContent=checked?"Mark vitamin as given?":"Undo vitamin confirmation?";
    $("vitaminConfirmMessage").textContent=checked
      ?"Are you sure "+item.name+" has been given to Dylan today?"
      :"Are you sure you want to change "+item.name+" back to not yet given?";
    $("vitaminConfirmYes").textContent=checked?"Yes, confirm":"Yes, undo";
    $("vitaminConfirm").classList.add("on");
    $("vitaminConfirm").setAttribute("aria-hidden","false");
    $("vitaminConfirmYes").focus();
  }
  function saveVitaminToggle(index,checked){
    var next=vitaminItems().map(function(x,j){return j===index?Object.assign({},x,{done:checked}):x});
    var allDone=next.length&&next.every(function(x){return x.done});
    setVitaminSaving(true);
    saveSet({vitamins:next,vitaminsProgressDate:todayKey(),vitaminsDoneDate:allDone?todayKey():null})
      .then(function(){setVitaminSaving(false);renderVitamins()})
      .catch(function(){setVitaminSaving(false);toast("Couldn’t update vitamin");renderVitamins()});
  }
  $("vitaminConfirmCancel").onclick=closeVitaminConfirm;
  $("vitaminConfirmYes").onclick=function(){
    if(!pendingVitaminToggle)return;
    var action=pendingVitaminToggle;
    closeVitaminConfirm();
    saveVitaminToggle(action.index,action.checked);
  };
  $("vitaminConfirm").addEventListener("click",function(e){if(e.target===$("vitaminConfirm"))closeVitaminConfirm()});
  function renderVitaminHome(items,done){
    var box=$("vitaminHomeList");if(!box)return;box.textContent="";
    var completed=items.filter(function(v){return !!v.done}).length,total=items.length,pct=total?Math.round(completed/total*100):0;
    $("vitaminHomeCount").textContent=completed+" / "+total;
    $("vitaminHomeProgress").style.width=pct+"%";$("vitaminHomeProgressTrack").setAttribute("aria-valuenow",String(pct));
    if(!items.length){
      var empty=document.createElement("div");empty.className="vitamin-home-empty";
      var ico=document.createElement("i");ico.textContent="✨";
      var msg=document.createElement("span");msg.textContent="Add Dylan’s daily vitamins to start your checklist.";
      empty.appendChild(ico);empty.appendChild(msg);box.appendChild(empty);
    }
    items.forEach(function(v,i){
      var row=document.createElement("label");row.className="vitamin-home-row"+(v.done?" done":"");
      var cb=document.createElement("input");cb.type="checkbox";cb.checked=!!v.done;
      cb.setAttribute("aria-label","Mark "+v.name+" as given");
      cb.onchange=function(){var requested=cb.checked;cb.checked=!!v.done;askVitaminConfirmation(i,requested)};
      var name=document.createElement("span");name.textContent=v.name;row.appendChild(cb);row.appendChild(name);box.appendChild(row);
    });
    $("vitaminHomeStatus").textContent=items.length?(done?"All done for today ✓":completed+" of "+items.length+" completed today"):"Your daily care checklist";
  }
  function renderVitamins(){
    var box=$("vitaminList"),items=vitaminItems(),done=settings.vitaminsDoneDate===todayKey();
    renderVitaminHome(items,done);
    var completed=items.filter(function(v){return !!v.done}).length,total=items.length,pct=total?Math.round(completed/total*100):0;
    $("vitaminCount").textContent=completed+"/"+total;
    $("vitaminCountRing").style.setProperty("--vitamin-angle",(pct*3.6)+"deg");
    $("vitaminSheetProgress").style.width=pct+"%";
    $("vitaminListLabel").textContent=total+" "+(total===1?"item":"items");
    $("vitaminSummaryTitle").textContent=!total?"Ready when you are":(done?"Lovely work — all done!":completed===0?"A fresh start for today":completed+" of "+total+" completed");
    $("vitaminSummaryText").textContent=!total?"Add items to build your checklist.":(done?"Today’s checklist is complete.":(total-completed)+" remaining for today");
    box.textContent="";
    if(!items.length){
      var empty=document.createElement("div");empty.className="vitamin-empty";
      var ico=document.createElement("span");ico.textContent="🌿";
      var title=document.createElement("b");title.textContent="Your list is still empty";
      var hint=document.createElement("small");hint.textContent="Add a vitamin below to make your daily checklist.";
      empty.appendChild(ico);empty.appendChild(title);empty.appendChild(hint);box.appendChild(empty);
    }
    items.forEach(function(v,i){
      var row=document.createElement("div");row.className="vitamin-item"+(v.done?" is-done":"");
      var cb=document.createElement("input");cb.type="checkbox";cb.className="vitamin-item-check";cb.checked=!!v.done;cb.setAttribute("aria-label","Mark "+v.name+" as given");
      cb.onchange=function(){var requested=cb.checked;cb.checked=!!v.done;askVitaminConfirmation(i,requested)};
      var icon=document.createElement("div");icon.className="vitamin-item-icon";icon.textContent="💊";
      var copy=document.createElement("div");copy.className="vitamin-item-copy";
      var name=document.createElement("b");name.textContent=v.name;
      var status=document.createElement("small");status.textContent=v.done?"Marked as given today":"Not yet marked today";
      copy.appendChild(name);copy.appendChild(status);
      var del=document.createElement("button");del.className="vitamin-remove";del.type="button";del.textContent="Remove";del.setAttribute("aria-label","Remove "+v.name);
      del.onclick=function(){var next=vitaminItems().filter(function(_,j){return j!==i});setVitaminSaving(true);saveSet({vitamins:next,vitaminsProgressDate:todayKey(),vitaminsDoneDate:null}).then(function(){setVitaminSaving(false);renderVitamins()}).catch(function(){setVitaminSaving(false);toast("Couldn’t remove vitamin")})};
      row.appendChild(cb);row.appendChild(icon);row.appendChild(copy);row.appendChild(del);box.appendChild(row);
    });
    $("vitaminsDone").textContent=done?"✓ Today’s checklist is complete":"Mark all as done for today";
    $("vitaminsDone").disabled=!items.length||done;
    $("vitaminStatus").textContent=done?"All listed vitamins marked done for today.":total?completed+" of "+total+" completed · "+(total-completed)+" remaining.":"Your checklist will appear here once you add an item.";
    vitaminUrgency();
  }
  $("moreVitamins").onclick=function(){renderVitamins();openPanel("vitaminsSheet")};
  renderVitamins();
  $("addVitamin").onclick=function(){
    var name=$("newVitamin").value.trim();if(!name){toast("Enter a vitamin name");return}
    var items=vitaminItems();if(items.some(function(v){return v.name.toLowerCase()===name.toLowerCase()})){toast("That vitamin is already listed");return}
    setVitaminSaving(true);saveSet({vitamins:items.concat([{name:name,done:false}]),vitaminsProgressDate:todayKey(),vitaminsDoneDate:null}).then(function(){$("newVitamin").value="";setVitaminSaving(false);renderVitamins();toast("Vitamin added")}).catch(function(){setVitaminSaving(false);toast("Couldn’t add vitamin")});
  };
  $("vitaminsDone").onclick=function(){
    var items=vitaminItems().map(function(v){return Object.assign({},v,{done:true})});
    setVitaminSaving(true);saveSet({vitamins:items,vitaminsProgressDate:todayKey(),vitaminsDoneDate:todayKey()}).then(function(){setVitaminSaving(false);renderVitamins();toast("Vitamins done for today 💛")}).catch(function(){setVitaminSaving(false);toast("Couldn’t save vitamin status")});
  };
  // ---- Medicine (kept apart from vitamins) ----
  var medBusy=false;
  function medList(){return Array.isArray(settings.medicines)?settings.medicines:[]}
  function clock(t){var p=t.split(":"),d=new Date();d.setHours(+p[0],+p[1],0,0);return d.toLocaleTimeString([],{hour:"numeric",minute:"2-digit"})}
  function isToday(ms){return new Date(ms).toDateString()===new Date().toDateString()}
  function medEl(tag,cls,text){var e=document.createElement(tag);e.className=cls;if(text)e.textContent=text;return e}
  function medLoad(text){showSaving("sleep",text);$("svBox").style.setProperty("--c","#3b82c4")}
  function medWrite(next,msg){
    var old=medList();medBusy=true;renderMeds();if(!$("saving").classList.contains("on"))medLoad("Saving medicine…");
    return saveSet({medicines:next}).then(function(){return hideSaving().then(function(){toast(msg);return true})}).catch(function(){settings.medicines=old;$("saving").classList.remove("on");toast("Medicine not saved. Check your connection.");return false}).then(function(ok){medBusy=false;renderMeds();return ok});
  }
  // Get the latest records first, so one parent sees a dose the other already gave.
  function medChange(id,change,loading){
    if(!db||medBusy)return;medBusy=true;renderMeds();if(loading)medLoad(loading);
    (db.ping?db.ping():Promise.resolve()).then(function(){
      medBusy=false;
      var next=medList().slice(),i=next.findIndex(function(m){return m.id===id});
      if(i<0){$("saving").classList.remove("on");renderMeds();return}
      var m=Object.assign({},next[i]),msg=change(m,next,i);
      if(msg)medWrite(next,msg);else{$("saving").classList.remove("on");renderMeds()}
    }).catch(function(){medBusy=false;$("saving").classList.remove("on");renderMeds();toast("Couldn’t check the latest doses. Try again when online.")});
  }
  var medYes=null;
  function medAsk(title,msg,yes,fn){$("medPopTitle").textContent=title;$("medPopMsg").textContent=msg;$("medPopYes").textContent=yes;medYes=fn;$("medPop").classList.add("on");$("medPopNo").focus()}
  function medClose(){$("medPop").classList.remove("on");medYes=null}
  $("medPopNo").onclick=medClose;
  $("medPopYes").onclick=function(){var fn=medYes;medClose();if(fn)fn()};
  $("medPop").addEventListener("click",function(e){if(e.target===$("medPop"))medClose()});
  document.addEventListener("keydown",function(e){if(e.key==="Escape")medClose()});
  function medTap(id,slot){
    medChange(id,function(m){
      var log=m.log||[],last=log[log.length-1],seenLog=JSON.stringify(log);
      var given=slot&&log.find(function(x){return x.slot===slot&&isToday(x.at)});
      medAsk(given?"Undo this dose?":"Mark medicine as given?",
        given?m.name+" was marked given at "+fmt(given.at)+".":m.name+(m.dose?" · "+m.dose:"")+(last?"\nLast given: "+fmt(last.at):"\nNot given before"),
        given?"Yes, undo":"Yes, given",
        function(){medChange(id,function(now,next,i){
          var l=(now.log||[]).slice();
          if(JSON.stringify(l)!==seenLog){toast("The doses just changed. Please check and tap again.");return}
          if(given)l=l.filter(function(x){return !(x.at===given.at&&x.slot===given.slot)});else l.push({at:Date.now(),slot:slot||"",by:me&&me.id||""});
          now.log=l.slice(-12);next[i]=now;return given?"Dose undone":"Dose recorded";
        },"Saving the dose…")});
    });
  }
  function medMinsLeft(t){var p=t.split(":"),d=new Date();d.setHours(+p[0],+p[1],0,0);return (d.getTime()-Date.now())/60000}
  // Glow when a dose is within 30 minutes, shake when its time has passed.
  function medUrgency(){
    var soon=false,late=false;
    medList().forEach(function(m){(m.times||[]).forEach(function(t){
      if((m.log||[]).some(function(x){return x.slot===t&&isToday(x.at)}))return;
      var left=medMinsLeft(t);if(left<=0)late=true;else if(left<=30)soon=true;
    })});
    $("meds").classList.toggle("late",late);$("meds").classList.toggle("soon",soon&&!late);
  }
  function renderMeds(){
    var box=$("medList");box.textContent="";
    if(!medList().length)box.appendChild(medEl("p","med-empty","No medicines listed."));
    medList().forEach(function(m){
      var row=medEl("div","med"),top=medEl("div","med-top"),info=medEl("div",""),log=m.log||[],last=log[log.length-1];
      info.appendChild(medEl("b","",m.name));if(m.dose)info.appendChild(medEl("small","",m.dose));
      info.appendChild(medEl("small","",last?"Last given "+fmt(last.at):"Not given yet"));
      var del=medEl("button","med-del","Remove");del.type="button";del.disabled=medBusy;
      del.onclick=function(){medAsk("Remove medicine?","Remove "+m.name+" and its dose times?","Yes, remove",function(){medChange(m.id,function(x,next,i){next.splice(i,1);return "Medicine removed"},"Removing medicine…")})};
      top.appendChild(info);top.appendChild(del);row.appendChild(top);
      var slots=medEl("div","med-slots");
      (m.times.length?m.times:[""]).forEach(function(t){
        var done=t&&log.find(function(x){return x.slot===t&&isToday(x.at)}),due=t&&!done&&medMinsLeft(t)<=30;
        var b=medEl("button","med-slot"+(done?" done":due?" due":""),!t?"Give now":clock(t)+(done?" · given ✓":due?(medMinsLeft(t)>0?" · soon":" · due"):""));
        b.type="button";b.disabled=medBusy;b.onclick=function(){medTap(m.id,t)};slots.appendChild(b);
      });
      row.appendChild(slots);box.appendChild(row);
    });
    $("medSave").disabled=medBusy;medUrgency();
  }
  $("medSave").onclick=function(){
    var name=$("medName").value.trim();if(!name){toast("Enter the medicine name");return}
    if(!db||medBusy)return;
    var ids=["medT1","medT2","medT3","medT4"],times=ids.map(function(i){return $(i).value}).filter(function(t,i,a){return t&&a.indexOf(t)===i}).sort();
    medWrite(medList().concat([{id:"m"+Date.now().toString(36),name:name,dose:$("medDose").value.trim(),times:times,log:[]}]),"Medicine added").then(function(ok){
      if(!ok)return;["medName","medDose"].concat(ids).forEach(function(i){$(i).value=""});$("medAdd").open=false;
    });
  };
  function setNavActive(id){["navHome","navHistory","navTrends","navMore"].forEach(function(k){var b=$(k),on=k===id;b.classList.toggle("active",on);if(on)b.setAttribute("aria-current","page");else b.removeAttribute("aria-current")})}
  $("navHome").onclick=function(){setNavActive("navHome");closeSheet();window.scrollTo({top:0,behavior:"smooth"})};
  $("navHistory").onclick=function(){setNavActive("navHistory");openPanel("histSheet")};
  $("navTrends").onclick=function(){setNavActive("navTrends");drawTrends();openPanel("trendsSheet")};
  $("navMore").onclick=function(){setNavActive("navMore");openPanel("moreSheet")};

  // ---- Center "+" fan menu ----
  var FAN=[["navHome","🏠","Home",-108,50],["navTrends","📈","Trends",-46,108],["navHistory","📖","History",46,108],["navMore","☰","More",108,50]];
  var fanBox=document.createElement("div");
  fanBox.id="fanBox";
  fanBox.setAttribute("aria-hidden","true");
  document.body.appendChild(fanBox);
  FAN.forEach(function(f,i){
    var b=document.createElement("button");
    b.type="button";
    b.className="fan-item";
    b.setAttribute("aria-label",f[2]);
    b.style.cssText="left:calc(50% + "+f[3]+"px - 29px);bottom:calc(46px + "+f[4]+"px - 29px + env(safe-area-inset-bottom,0px));"+
      "--fx:"+(-f[3])+"px;--fy:"+f[4]+"px;--i:"+i+";--r:"+(FAN.length-1-i);
    var ic=document.createElement("span"),lb=document.createElement("span"),im=document.createElement("img");
    ic.className="fan-ic has-img";lb.className="fan-lb";lb.textContent=f[2];
    im.className="fan-img";im.alt="";im.draggable=false;
    im.setAttribute("data-light-src",menuIconSrc(f[0],false));im.setAttribute("data-dark-src",menuIconSrc(f[0],true));
    im.setAttribute("src",menuIconSrc(f[0],themeIsDark()));
    im.onerror=function(){ic.classList.remove("has-img");ic.textContent=f[1];if(!menuIconWarned){menuIconWarned=true;toast("Menu icon not found: "+im.getAttribute("src"));if(window.console)console.warn("Menu icon failed to load:",im.src)}};
    ic.appendChild(im);b.appendChild(ic);b.appendChild(lb);
    b.onclick=function(e){
      e.stopPropagation();
      var rs=document.documentElement.style;
      rs.setProperty("--ox",f[3]+"px");
      rs.setProperty("--oy","calc("+(46+f[4])+"px + env(safe-area-inset-bottom,0px))");
      fabToggle(false);
      setTimeout(function(){var t=$(f[0]);if(t)t.click()},100);
    };
    fanBox.appendChild(b);
    var old=$(f[0]);if(old)old.style.display="none";
  });
  fanBox.addEventListener("click",function(e){if(e.target===fanBox)fabToggle(false)});
  function fabToggle(on){
    $("bottomNav").classList.toggle("open",on);
    $("navFab").classList.toggle("open",on);
    $("navFab").setAttribute("aria-expanded",on?"true":"false");
    fanBox.classList.toggle("on",on);
    fanBox.setAttribute("aria-hidden",on?"false":"true");
  }
  fabToggle(false);

  $("navFab").onclick=function(){fabToggle(!$("bottomNav").classList.contains("open"))};

  ["navHome","navHistory","navTrends","navMore"].forEach(function(id){$(id).addEventListener("click",function(){fabToggle(false)})});
  document.addEventListener("keydown",function(e){if(e.key==="Escape")fabToggle(false)});
  $("themeChoice").onchange=function(){applyTheme(this.value);toast("Appearance updated")};
  $("profilePhoto").onchange=function(){var file=this.files&&this.files[0];if(!file)return;if(file.size>2*1024*1024){toast("Please choose a photo under 2 MB");this.value="";return}var reader=new FileReader();reader.onload=function(){var im=new Image();im.onload=function(){var c=document.createElement("canvas"),scale=Math.min(1,480/Math.max(im.width,im.height));c.width=Math.round(im.width*scale);c.height=Math.round(im.height*scale);c.getContext("2d").drawImage(im,0,0,c.width,c.height);var data=c.toDataURL("image/jpeg",.78);try{localStorage.setItem(PHOTO_KEY,data);$("profilePreview").src=data;setAvatar(null);toast("Photo saved on this device")}catch(e){toast("Photo could not be saved; browser storage may be full")}};im.src=reader.result};reader.readAsDataURL(file)};
  $("exportJson").onclick=exportBackup;$("exportCsv").onclick=exportLogs;
  function updateConnection(){var off=!navigator.onLine;$("syncStatus").classList.toggle("offline",off);$("syncText").textContent=off?"Offline · changes may not sync":"Online · cloud sync checks periodically"}
  window.addEventListener("online",updateConnection);window.addEventListener("offline",updateConnection);updateConnection();
  function openPanel(id){closeSheet();$(id).classList.add("on");$("back").classList.add("on")}
  // Panels are opened from the compact bottom navigation and More menu.
  document.querySelectorAll("#histSheet [data-close],#trendsSheet [data-close],#summarySheet [data-close],#settingsSheet [data-close],#vitaminsSheet [data-close],#moreSheet [data-close]").forEach(function(b){b.addEventListener("click",function(){setNavActive("navHome")})});
  document.querySelectorAll("[data-close]").forEach(function(b){b.onclick=closeSheet});
  $("trTabs").addEventListener("click",function(e){var k=e.target.dataset&&e.target.dataset.k;if(!k)return;trTab=k;document.querySelectorAll("#trTabs .chip").forEach(function(c){c.classList.toggle("on",c===e.target)});drawTrends()});
  dutyUI();
  $("gapChips").addEventListener("click",function(e){
    var m=Number(e.target.dataset&&e.target.dataset.m);if(!m||!db)return;
    settings.gapMin=m;markGap();updateNext();
    db.doc("settings/baby").set(Object.assign({},settings,{gapMin:m})).then(function(){toast("Next feeding set to every "+dur(m))}).catch(function(){toast("Couldn’t save the interval. Check your connection.")});
  });
  $("gapChipsP").addEventListener("click",function(e){
    var m=Number(e.target.dataset&&e.target.dataset.m);if(!m||!db)return;
    settings.pumpGapMin=m;markGap();updateNext();
    db.doc("settings/baby").set(Object.assign({},settings,{pumpGapMin:m})).then(function(){toast("Next pumping set to every "+dur(m))}).catch(function(){toast("Couldn’t save the interval. Check your connection.")});
  });
  function startApp(){
    if(started)return;started=true;
    document.addEventListener("visibilitychange",function(){if(document.visibilityState==="visible"&&navigator.onLine&&db&&db.ping)db.ping().catch(function(){})});
    $("gate").classList.add("hide");$("app").classList.remove("hide");
    paintSky();
    var timer=setTimeout(function(){$("list").textContent="Still loading… check your connection."},10000);
    db.collection("babylogs").orderBy("at","desc").limit(300).onSnapshot(function(snap){
      clearTimeout(timer);
      entries=snap.docs.map(function(d){var x=d.data()||{};x.id=d.id;return x});
      render();renderFormula();
    },function(){clearTimeout(timer);$("list").textContent="Couldn’t load entries."});
    db.doc("settings/baby").onSnapshot(function(s){var d=(s.exists&&s.data())||{};settings=Object.assign({gapMin:120},d);
      // auto-set On duty from the username (once per app open)
      if(!startApp.auto){startApp.auto=1;var mid=me&&me.id;if((mid==="mommy"||mid==="daddy")&&settings.duty!==mid){settings.duty=mid;saveSet({duty:mid}).catch(function(){})}}
      setAvatar(null);markGap();updateNext();paintSky();dutyUI();tickSleep();since();renderVitamins();renderMeds();renderCare()},function(){});
    setInterval(since,30000);
  }
  $("enter").onclick=function(e){burst(e.clientX,e.clientY,["⭐","🌙","✨"],8);startApp()};

  // ---- Tummy time and formula supply (saved in the shared settings) ----
  var careBusy=false,DAY=86400000;
  // Get the latest records first, so one parent doesn't overwrite the other.
  function careSave(make,msg){
    if(!db||careBusy)return;careBusy=true;
    (db.ping?db.ping():Promise.resolve()).then(function(){
      var patch=make();if(!patch){careBusy=false;renderCare();return}
      var old=settings;
      return saveSet(patch).then(function(){careBusy=false;renderCare();toast(msg)},function(e){settings=old;throw e});
    }).catch(function(){careBusy=false;renderCare();toast("Not saved. Check your connection.")});
  }
  function tummyLog(){return Array.isArray(settings.tummy)?settings.tummy:[]}
  function tummyWith(sec){
    return tummyLog().filter(function(x){return Date.now()-x.at<7*DAY}).concat([{at:Date.now(),sec:sec}]).slice(-60);
  }
  function tummyLen(){return (settings.tummyLen||3)*60000}
  var tummyRang=0;
  function renderCountdown(){
    var start=settings.tummyStart;$("tummyBar").classList.toggle("hide",!start);
    if(!start){if($("tummySheet").classList.contains("on"))closeSheet();return}
    var left=start+tummyLen()-Date.now(),over=left<=0,text=over?"Time’s up!":durS(left+999);
    $("tbTime").textContent=$("tsClock").textContent=text;
    $("tbNote").textContent=over?"Tap to save tummy time":"Tummy time · tap to open";
    $("tsNote").textContent=over?"Tap save to record "+dur(tummyLen()/60000)+".":"Stay with Dylan while he is on his tummy.";
    $("tsStop").textContent=over?"Save tummy time":"Stop early and save";
    // Buzz once, and only if it just ended while the app is open.
    if(over&&tummyRang!==start&&left>-5000){tummyRang=start;toast("Tummy time is done 🐢");if(navigator.vibrate)navigator.vibrate([300,150,300])}
  }
  function renderTummy(){
    renderCountdown();$("tmLen").value=String(settings.tummyLen||3);
    var start=settings.tummyStart,today=tummyLog().filter(function(x){return isToday(x.at)});
    var total=today.reduce(function(a,x){return a+x.sec},0),last=tummyLog()[tummyLog().length-1];
    var goal=settings.tummyGoal||0,done=today.length;
    $("tmGoal").value=String(goal);
    $("tmBig").textContent=start?$("tbTime").textContent:goal?done+" of "+goal+(goal===1?" time":" times")+(done>=goal?" ✓":""):dur(total/60)+" today";
    $("tmSub").textContent=start?"Timer running · "+dur(total/60)+" done earlier today":(goal?dur(total/60)+" today":today.length+(today.length===1?" session":" sessions"))+(last?" · last "+ago(last.at):"")+" · only while awake and watched";
    $("tmGo").textContent=start?"Open countdown":"Start tummy time";
    $("tmAdd").classList.toggle("hide",!!start);$("tmUndo").classList.toggle("hide",!!start||!last);
  }
  $("tmGoal").onchange=function(){var n=+this.value;careSave(function(){return {tummyGoal:n}},"Target saved")};
  $("tmLen").onchange=function(){var n=+this.value;careSave(function(){return {tummyLen:n}},"Countdown set")};
  $("tmGo").onclick=function(){
    if(settings.tummyStart){openPanel("tummySheet");return}
    var len=+$("tmLen").value;
    careSave(function(){
      if(settings.tummyStart)return null;
      setTimeout(function(){if(settings.tummyStart)openPanel("tummySheet")},0);
      return {tummyStart:Date.now(),tummyLen:len};
    },"Tummy time started");
  };
  $("tummyBar").onclick=function(){openPanel("tummySheet")};
  $("tsStop").onclick=function(){
    var seen=settings.tummyStart;
    careSave(function(){
      if(!seen||settings.tummyStart!==seen)return null;
      // A forgotten timer never records more than the countdown length.
      return {tummyStart:null,tummy:tummyWith(Math.max(1,Math.round(Math.min(Date.now()-seen,tummyLen())/1000)))};
    },"Tummy time saved");
  };
  $("tsCancel").onclick=function(){careSave(function(){return {tummyStart:null}},"Timer cancelled")};
  $("tmAdd").onclick=function(){careSave(function(){return {tummy:tummyWith(300)}},"Added 5 minutes")};
  $("tmUndo").onclick=function(){medAsk("Undo last tummy time?","This removes the most recent session.","Yes, remove",function(){careSave(function(){return {tummy:tummyLog().slice(0,-1)}},"Removed")})};

  // Formula is tracked in ml. One can's total is typed in, or learned from a full can.
  var OZ_ML=29.5735;
  function formulaMl(since){
    return entries.reduce(function(a,e){
      if(e.type!=="feed"||e.kind!=="Formula"||e.at<since)return a;
      return a+(e.oz?Number(e.oz)*OZ_ML:Number(e.ml)||0);
    },0);
  }
  function formulaNow(){var f=settings.formula;return f&&f.frac?f:null}
  function cutOff(since){return entries.length>=300&&entries[entries.length-1].at>since}
  function fmtMl(n){return Math.round(n).toLocaleString()+" ml"}
  function renderFormula(){
    var f=formulaNow(),box=$("formula");
    $("fmOpen").classList.toggle("hide",!f);$("fmBought").classList.toggle("hide",!f);
    if(!f){box.classList.remove("soon");return}
    var used=formulaMl(f.since),now=Date.now(),cans=f.spare+" unopened";
    var recent=entries.filter(function(e){return e.type==="feed"&&e.kind==="Formula"&&e.at>now-3*DAY});
    var span=recent.length?(now-Math.min.apply(null,recent.map(function(e){return e.at})))/DAY:0;
    var rate=span>=1?formulaMl(now-3*DAY)/span:0;
    var left=f.canMl?Math.max(0,f.frac*f.canMl-used):null;
    var days=left!==null&&rate?Math.floor((left+f.spare*f.canMl)/rate):null;
    var buy=days!==null?days<=f.warn:!f.spare;
    var d=days+(days===1?" day":" days");
    box.classList.toggle("soon",buy);
    $("fmBig").textContent=buy?"🛒 Time to buy formula":days!==null?"About "+d+" left":cans+(f.spare===1?" can":" cans");
    $("fmSub").textContent=(left!==null?"≈ "+fmtMl(left)+" left in the open can":fmtMl(used)+" fed from this can so far")+" · "+cans+(buy?(days!==null?" · about "+d+" left":" · this is your last can"):"")+(left===null?" · days left shows after you finish one full can":"")+(cutOff(f.since)?" · history is cut off, please set up again":"");
  }
  function renderCare(){renderTummy();renderFormula()}
  $("fmEdit").addEventListener("toggle",function(){
    var f=formulaNow();if(!this.open||!f)return;
    var now=f.canMl?Math.max(0,f.frac-formulaMl(f.since)/f.canMl):f.frac;
    $("fmFrac").value=String(Math.max(.25,Math.round(now*4)/4));
    $("fmSpare").value=f.spare;$("fmMl").value=f.canMl||"";$("fmWarn").value=f.warn;
  });
  $("fmSave").onclick=function(){
    var f={frac:+$("fmFrac").value,spare:Math.max(0,Math.floor(+$("fmSpare").value||0)),canMl:Math.max(0,+$("fmMl").value||0),warn:+$("fmWarn").value||3,since:Date.now()};
    careSave(function(){$("fmEdit").open=false;return {formula:f}},"Formula saved");
  };
  $("fmBought").onclick=function(){careSave(function(){var f=formulaNow();return f&&{formula:Object.assign({},f,{spare:f.spare+1})}},"Added 1 can")};
  $("fmOpen").onclick=function(){medAsk("Opened a new can?","Tap this when the old can is finished.","Yes, opened",function(){careSave(function(){
    var f=formulaNow();if(!f)return null;
    // Learn the can size only from a can tracked from full (ignore accidental taps).
    var used=formulaMl(f.since),learn=f.frac===1&&used>=1000&&!cutOff(f.since);
    return {formula:Object.assign({},f,{frac:1,since:Date.now(),spare:Math.max(0,f.spare-1),canMl:learn?Math.round(used):f.canMl})};
  },"New can started")})};
  setInterval(function(){if(settings.tummyStart)renderTummy()},1000);
  setInterval(renderCare,60000);

  // ---- Care cards fold to one line; tap a title to open ----
  var FOLD_KEY="dylanlog-open-v1",openCards={};
  try{openCards=JSON.parse(localStorage.getItem(FOLD_KEY))||{}}catch(e){}
  var folds=[["vitaminHome",".vitamin-home-head"],["meds","h3"],["tummy","h3"],["formula","h3"]].map(function(c){
    var box=$(c[0]),head=box.querySelector(c[1]),sum=medEl("span","fold-sum");
    box.classList.add("fold");head.classList.add("fold-head");head.appendChild(sum);
    head.setAttribute("role","button");head.tabIndex=0;
    function set(on){box.classList.toggle("unfold",on);head.setAttribute("aria-expanded",on?"true":"false")}
    function flip(e){
      if(e.target.closest("button:not(.fold-head)"))return;
      e.preventDefault();var on=!box.classList.contains("unfold");set(on);openCards[c[0]]=on;
      try{localStorage.setItem(FOLD_KEY,JSON.stringify(openCards))}catch(x){}
    }
    head.addEventListener("click",flip);
    head.addEventListener("keydown",function(e){if(e.key==="Enter"||e.key===" ")flip(e)});
    set(!!openCards[c[0]]);
    return sum;
  });
  function foldSummaries(){
    var m=$("meds").classList,n=medList().length,goal=settings.tummyGoal||0;
    var today=tummyLog().filter(function(x){return isToday(x.at)});
    var f=formulaNow(),big=$("fmBig").textContent;
    // [headline, caption, progress 0-1 or null]
    var v=$("vitaminHomeCount").textContent.split("/").map(Number);
    var slots=$("medList").querySelectorAll(".med-slot"),given=$("medList").querySelectorAll(".med-slot.done");
    var mins=today.reduce(function(a,x){return a+x.sec},0)/60;
    var buy=$("formula").classList.contains("soon"),days=big.match(/About (\d+ days?)/);
    var info=[
      v[1]?[v[0]+" of "+v[1],"given today",v[0]/v[1]]:["Set up","tap to add",null],
      [m.contains("late")?"Due now":m.contains("soon")?"Due soon":n?n+" listed":"None",slots.length?given.length+" of "+slots.length+" doses":"added",slots.length?given.length/slots.length:null],
      settings.tummyStart?[$("tbTime").textContent,"counting down",null]:goal?[today.length+" of "+goal,"times today",Math.min(1,today.length/goal)]:[dur(mins),"today",null],
      !f?["Set up","tap to start",null]:[buy?"Buy now":days?days[1]:f.spare+" spare",buy?"running low":days?"left":"unopened",f.canMl?Math.max(0,f.frac-formulaMl(f.since)/f.canMl):null]
    ];
    folds.forEach(function(s,i){
      var x=info[i],html="<strong></strong><small></small>"+(x[2]===null?"":"<i></i>");
      if(s.dataset.k===x.join("|"))return;s.dataset.k=x.join("|");
      s.innerHTML=html;s.firstChild.textContent=x[0];s.children[1].textContent=x[1];
      if(x[2]!==null)s.lastChild.style.setProperty("--p",Math.round(x[2]*100)+"%");
    });
  }
  setInterval(foldSummaries,1000);foldSummaries();

  // ---- Google Sheets database (via Apps Script, with login token) ----
  function sheetsDb(URL){
    var logs=[],cfg={},who=null,token=null,subs={logs:[],settings:[]},timer=null,busy=0,KEY="dylanlog-token";
    try{token=localStorage.getItem(KEY)}catch(e){}
    var api={
      onAuthFail:null,
      hasToken:function(){return !!token},
      user:function(){return who},
      login:function(u,p){
        return fetch(URL,{method:"POST",headers:{"Content-Type":"text/plain;charset=utf-8"},body:JSON.stringify({action:"login",username:u,password:p})})
          .then(function(r){return r.json()})
          .then(function(j){
            if(!j||!j.ok)throw new Error(j&&j.error||"server");
            token=j.token;who=j.user;try{localStorage.setItem(KEY,token)}catch(e){}return j;
          });
      },
      logout:function(){token=null;try{localStorage.removeItem(KEY)}catch(e){}location.reload()},
      ping:fetchAll,
      collection:function(){return {
        orderBy:function(){return {limit:function(){return {onSnapshot:function(next){
          poll();
          var f=function(){next({docs:logs.map(function(d){return {id:d.id,data:function(){return d}}})})};
          subs.logs.push(f);f();
        }}}}},
        add:function(d){return post({action:"add",data:d}).then(function(r){pull();return r})}
      }},
      doc:function(p){
        var id=p.split("/")[1];
        if(p.indexOf("babylogs/")===0)return {delete:function(){return post({action:"delete",id:id}).then(function(r){pull();return r})}};
        return {
          onSnapshot:function(next){
            poll();
            var f=function(){next({exists:true,data:function(){return cfg}})};
            subs.settings.push(f);f();
          },
          set:function(d){
            cfg=d;
            return post({action:"settings",data:d}).then(function(result){
              pull(); // Refresh in the background after the save is confirmed.
              return result;
            });
          }
        };
      }
    };
    function post(body){
      busy++;
      body.token=token;
      // text/plain avoids a CORS preflight, which Apps Script doesn't support.
      // Abort requests that do not receive a response within 15 seconds.
      var controller=new AbortController();
      var timeoutId=setTimeout(function(){controller.abort()},15000);
      var finished=false;
      function finish(){
        if(!finished){
          finished=true;
          busy=Math.max(0,busy-1);
          clearTimeout(timeoutId);
        }
      }
      return fetch(URL,{
        method:"POST",
        headers:{"Content-Type":"text/plain;charset=utf-8"},
        body:JSON.stringify(body),
        signal:controller.signal
      })
      .then(function(r){
        if(!r.ok)throw new Error("Server returned HTTP "+r.status);
        return r.json();
      })
      .then(function(j){
        finish();
        if(j&&j.error==="auth"){
          token=null;
          try{localStorage.removeItem(KEY)}catch(e){}
          if(api.onAuthFail)api.onAuthFail();
          throw new Error("auth");
        }
        if(!j||j.ok===false)throw new Error(j&&j.error||"Save failed");
        return j;
      })
      .catch(function(e){
        finish();
        if(e.name==="AbortError"){
          throw new Error("The server took too long to respond. Please check your connection.");
        }
        throw e;
      });
    }
    function fetchAll(){
      return post({action:"list"}).then(function(j){
        if(!j.logs)throw new Error("bad response");
        if(busy>0)return;
        logs=j.logs;cfg=j.settings||{};who=j.user||who;
        subs.logs.forEach(function(f){f()});subs.settings.forEach(function(f){f()});
      });
    }
    function pull(){return fetchAll().catch(function(){})}
    function poll(){if(!timer)timer=setInterval(function(){if(document.visibilityState!=="hidden"&&navigator.onLine)pull()},30000)}
    return api;
  }

  // ---- This-phone-only fallback ----
  function localDb(){
    var KEY="dylanlog-v1",mem=null,subs=[];
    function load(){try{var s=localStorage.getItem(KEY);if(s)return JSON.parse(s)}catch(e){}return mem||{logs:{},settings:{}}}
    function save(o){mem=o;try{localStorage.setItem(KEY,JSON.stringify(o))}catch(e){}}
    function emit(){subs.forEach(function(f){f()})}
    function logsSnap(){var o=load();return {docs:Object.keys(o.logs).map(function(id){var d=o.logs[id];return {id:id,data:function(){return d}}}).sort(function(a,b){return b.data().at-a.data().at}).slice(0,300)}}
    function sub(f){subs.push(f);f();return function(){subs=subs.filter(function(x){return x!==f})}}
    return {
      collection:function(){return {
        orderBy:function(){return {limit:function(){return {onSnapshot:function(next){return sub(function(){next(logsSnap())})}}}}},
        add:function(d){var o=load(),id="l"+Date.now().toString(36)+Math.random().toString(36).slice(2,6);o.logs[id]=d;save(o);emit();return Promise.resolve({id:id})}
      }},
      doc:function(p){
        var id=p.split("/")[1];
        if(p.indexOf("babylogs/")===0)return {delete:function(){var o=load();delete o.logs[id];save(o);emit();return Promise.resolve()}};
        return {onSnapshot:function(next){return sub(function(){var s=load().settings||{};next({exists:true,data:function(){return s}})})},set:function(d){var o=load();o.settings=d;save(o);emit();return Promise.resolve()}};
      }
    };
  }
  function useLocal(){db=localDb();assets=null;$("help").classList.add("hide");$("login").classList.add("hide");$("gateMsg").textContent="Using this phone only.";$("verTxt").textContent+=" · this phone only";startApp()}
  function noDb(){
    $("gateMsg").textContent="Couldn’t reach Dylan’s Google Sheet. Check your internet, and make sure the Apps Script is deployed with access set to “Anyone”.";
    $("help").classList.remove("hide");$("reload").onclick=function(){location.reload()};$("local").onclick=useLocal;
  }

  // ---- Login ----
  var sdb=sheetsDb(SHEETS_URL);
  function ready(){
    db=sdb;assets=null;me=sdb.user();setAvatar(null);paintSky();
    $("login").classList.add("hide");$("help").classList.add("hide");
    $("gateMsg").textContent="Welcome back"+(me&&me.name?", "+me.name:"")+". Dylan’s asleep.";
    $("enter").classList.remove("hide");$("logout").classList.remove("hide");
  }
  function showLogin(){
    $("gateMsg").textContent="Please sign in to see Dylan’s log.";
    $("login").classList.remove("hide");
  }
  function doLogin(){
    var u=$("lgUser").value.trim(),p=$("lgPass").value;$("lgErr").textContent="";
    if(!u||!p){$("lgErr").textContent="Enter your username and password.";return}
    $("lgBtn").disabled=true;
    showSaving("login");
    sdb.login(u,p).then(function(){return sdb.ping()}).then(hideSaving).then(ready).catch(function(e){
      $("saving").classList.remove("on");
      var m=e.message;
      $("lgErr").textContent=m==="bad"?"Wrong username or password.":m==="locked"?"Too many tries. Please wait 15 minutes.":"Couldn’t connect. Check your internet and try again.";
      $("lgPass").value="";
    }).then(function(){$("lgBtn").disabled=false});
  }
  $("lgBtn").onclick=doLogin;
  $("lgPass").addEventListener("keydown",function(e){if(e.key==="Enter")doLogin()});
  $("logout").onclick=function(){sdb.logout()};
  sdb.onAuthFail=function(){location.reload()};
  if(sdb.hasToken())sdb.ping().then(ready).catch(function(e){if(e.message!=="auth")noDb()});
  else showLogin();
})();

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js")
      .catch(error => {
        console.error("PWA registration failed:", error);
      });
  });
}

// Ask before exiting the installed app (Android back swipe / back button).
// Back first closes any open panel or dialog. From the home screen the first back swipe shows
// "Swipe back once more to exit"; a second swipe lets the phone close the app.
// (A web app cannot close itself, so the real exit has to be the phone's own back gesture.)
// Swiping the app away from the recent-apps screen or pressing Home cannot be intercepted.
(function(){
  var standalone=(window.matchMedia&&matchMedia("(display-mode: standalone)").matches)||window.navigator.standalone===true;
  if(!standalone||!window.history||!history.pushState)return;
  var box=document.getElementById("exitConfirm"),stay=document.getElementById("exitConfirmStay");
  if(!box||!stay)return;
  var armed=false,exitTimer=null;
  function arm(){if(armed||box.classList.contains("on"))return;armed=true;try{history.pushState({dylanGuard:1},"")}catch(e){}}
  // Browsers ignore history entries added before the first tap, so arm on first interaction.
  ["pointerdown","touchstart","keydown"].forEach(function(ev){window.addEventListener(ev,arm,{passive:true})});
  function showExit(){
    box.classList.add("on");box.setAttribute("aria-hidden","false");stay.focus();
    clearTimeout(exitTimer);exitTimer=setTimeout(function(){hideExit();arm()},4000);   // no second swipe: carry on
  }
  function hideExit(){clearTimeout(exitTimer);box.classList.remove("on");box.setAttribute("aria-hidden","true")}
  window.addEventListener("popstate",function(){
    armed=false;
    var vc=document.getElementById("vitaminConfirm");
    if(box.classList.contains("on")){hideExit();arm();return}
    if(vc&&vc.classList.contains("on")){document.getElementById("vitaminConfirmCancel").click();arm();return}
    if(document.querySelector("#sheet.on,.sh.on")){var b=document.getElementById("back");if(b)b.click();arm();return}
    showExit();   // home screen: ask; the next back swipe closes the app
  });
  stay.onclick=function(){hideExit();arm()};
  box.addEventListener("click",function(e){if(e.target===box){hideExit();arm()}});
})();
