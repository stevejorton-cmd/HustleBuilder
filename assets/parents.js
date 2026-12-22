(function(){
  try{
    var f=window.HB_SEASON_FILE;
    if(!f||typeof f.seasonView!=="function")return;
    var v=f.seasonView();
    if(!v)return;
    var $=function(id){return document.getElementById(id);};
    if($("parentsExampleName"))$("parentsExampleName").textContent=v.parentsBiz;
    if($("parentsExampleTown"))$("parentsExampleTown").textContent=v.parentsTown;
    if($("parentsExampleTag")&&v.tagline)$("parentsExampleTag").textContent=v.tagline;
    if($("parentsExampleUrl"))$("parentsExampleUrl").textContent="hustlebuilder.org/"+(String(v.parentsBiz||"taylor").toLowerCase().split(/[^a-z0-9]+/)[0]||"taylor");
    if($("parentsPrice")&&v.priceLead)$("parentsPrice").textContent=v.priceLead;
    if($("parentsCost")&&v.priceFaq)$("parentsCost").textContent=v.priceFaq;
    var p=$("parentsExamplePhoto");
    if(p){
      if(v.sampleType==="snow"){p.src="/assets/v5/snow.jpg";p.alt="Snow shovel leaning against brick steps beside a freshly shoveled neighborhood driveway";}
      else if(v.sampleType==="lawn"){p.src="/assets/v5/lawn.jpg";p.alt="Push lawn mower parked beside a freshly mowed neighborhood yard";}
      else{p.src="/assets/v5/prep.jpg";p.alt="Brown paper lawn bags, a metal leaf rake, and work gloves in a neighborhood yard";}
    }
    var fl=$("parentsFlyer");
    if(fl)fl.src="/assets/v5/flyer-"+(v.sampleType==="snow"||v.sampleType==="lawn"?v.sampleType:"prep")+".jpg";
    var rows=document.querySelectorAll("[data-example-pair]");
    for(var i=0;i<rows.length;i++){
      var r=v.rates&&v.rates[i];if(!r)continue;
      var nm=rows[i].querySelector("span"),pr=rows[i].querySelector("strong");
      if(nm)nm.textContent=r.n;
      if(pr)pr.textContent="$"+r.p;
    }
  }catch(e){}
  try{
    var warmDone=false;
    var warm=function(){
      if(warmDone)return;warmDone=true;
      fetch("/?build=1",{credentials:"same-origin",priority:"low"}).catch(function(){});
    };
    var navBtns=document.querySelectorAll('#parentsStart,#parentsKid,.parents-preview-link');
    for(var j=0;j<navBtns.length;j++){
      (function(btn){
        btn.addEventListener("pointerenter",warm,{passive:true,once:true});
        btn.addEventListener("touchstart",warm,{passive:true,once:true});
        btn.addEventListener("click",function(){
          btn.style.opacity="0.72";
          btn.style.pointerEvents="none";
          btn.setAttribute("aria-busy","true");
          if(btn.id==="parentsKid")btn.textContent="Opening builder…";
          else if(btn.id==="parentsStart")btn.textContent="Opening builder…";
          else btn.textContent="Opening…";
        });
      })(navBtns[j]);
    }
    window.addEventListener("pageshow",function(){
      for(var k=0;k<navBtns.length;k++){
        var b=navBtns[k];
        b.style.opacity="";b.style.pointerEvents="";b.removeAttribute("aria-busy");
        if(b.id==="parentsKid")b.textContent="I'm a kid, let me build";
        else if(b.id==="parentsStart")b.textContent="Build a free draft";
        else b.textContent="Make a website like this";
      }
    });
  }catch(e){}
  if("serviceWorker" in navigator){navigator.serviceWorker.register("/sw.js").catch(function(){});}
})();
