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
    var rows=document.querySelectorAll("[data-example-pair]");
    for(var i=0;i<rows.length;i++){
      var r=v.rates&&v.rates[i];if(!r)continue;
      var nm=rows[i].querySelector("span"),pr=rows[i].querySelector("strong");
      if(nm)nm.textContent=r.n;
      if(pr)pr.textContent="$"+r.p;
    }
  }catch(e){}
  if("serviceWorker" in navigator){navigator.serviceWorker.register("/sw.js").catch(function(){});}
})();
