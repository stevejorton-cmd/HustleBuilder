import { FONT_DATA, ENERGY_HEAD } from "./font-data.mjs";



export const FONT_CSS = "\n/* Fonts: Barlow and Barlow Condensed. Copyright 2017 The Barlow Project Authors (https://github.com/jpt/barlow).\nThese fonts are licensed under the SIL Open Font License, Version 1.1, reproduced below. They may not be sold by themselves.\n\n-----------------------------------------------------------\nSIL OPEN FONT LICENSE Version 1.1 - 26 February 2007\n-----------------------------------------------------------\n\nPREAMBLE\nThe goals of the Open Font License (OFL) are to stimulate worldwide\ndevelopment of collaborative font projects, to support the font creation\nefforts of academic and linguistic communities, and to provide a free and\nopen framework in which fonts may be shared and improved in partnership\nwith others.\n\nThe OFL allows the licensed fonts to be used, studied, modified and\nredistributed freely as long as they are not sold by themselves. The\nfonts, including any derivative works, can be bundled, embedded,\nredistributed and/or sold with any software provided that any reserved\nnames are not used by derivative works. The fonts and derivatives,\nhowever, cannot be released under any other type of license. The\nrequirement for fonts to remain under this license does not apply\nto any document created using the fonts or their derivatives.\n\nDEFINITIONS\n\"Font Software\" refers to the set of files released by the Copyright\nHolder(s) under this license and clearly marked as such. This may\ninclude source files, build scripts and documentation.\n\n\"Reserved Font Name\" refers to any names specified as such after the\ncopyright statement(s).\n\n\"Original Version\" refers to the collection of Font Software components as\ndistributed by the Copyright Holder(s).\n\n\"Modified Version\" refers to any derivative made by adding to, deleting,\nor substituting -- in part or in whole -- any of the components of the\nOriginal Version, by changing formats or by porting the Font Software to a\nnew environment.\n\n\"Author\" refers to any designer, engineer, programmer, technical\nwriter or other person who contributed to the Font Software.\n\nPERMISSION & CONDITIONS\nPermission is hereby granted, free of charge, to any person obtaining\na copy of the Font Software, to use, study, copy, merge, embed, modify,\nredistribute, and sell modified and unmodified copies of the Font\nSoftware, subject to the following conditions:\n\n1) Neither the Font Software nor any of its individual components,\nin Original or Modified Versions, may be sold by itself.\n\n2) Original or Modified Versions of the Font Software may be bundled,\nredistributed and/or sold with any software, provided that each copy\ncontains the above copyright notice and this license. These can be\nincluded either as stand-alone text files, human-readable headers or\nin the appropriate machine-readable metadata fields within text or\nbinary files as long as those fields can be easily viewed by the user.\n\n3) No Modified Version of the Font Software may use the Reserved Font\nName(s) unless explicit written permission is granted by the corresponding\nCopyright Holder. This restriction only applies to the primary font name as\npresented to the users.\n\n4) The name(s) of the Copyright Holder(s) or the Author(s) of the Font\nSoftware shall not be used to promote, endorse or advertise any\nModified Version, except to acknowledge the contribution(s) of the\nCopyright Holder(s) and the Author(s) or with their explicit written\npermission.\n\n5) The Font Software, modified or unmodified, in part or in whole,\nmust be distributed entirely under this license, and must not be\ndistributed under any other license. The requirement for fonts to\nremain under this license does not apply to any document created\nusing the Font Software.\n\nTERMINATION\nThis license becomes null and void if any of the above conditions are\nnot met.\n\nDISCLAIMER\nTHE FONT SOFTWARE IS PROVIDED \"AS IS\", WITHOUT WARRANTY OF ANY KIND,\nEXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO ANY WARRANTIES OF\nMERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT\nOF COPYRIGHT, PATENT, TRADEMARK, OR OTHER RIGHT. IN NO EVENT SHALL THE\nCOPYRIGHT HOLDER BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY,\nINCLUDING ANY GENERAL, SPECIAL, INDIRECT, INCIDENTAL, OR CONSEQUENTIAL\nDAMAGES, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING\nFROM, OUT OF THE USE OR INABILITY TO USE THE FONT SOFTWARE OR FROM\nOTHER DEALINGS IN THE FONT SOFTWARE.\n*/\n";

const FONT_META={
 workwear:{name:"Workwear",fb:'"Barlow Condensed","Arial Narrow",Impact,sans-serif',w:900,caps:true,wide:false,copy:""},
 bebas:{name:"Bebas Neue",fb:'"HB-bebas","Bebas Neue",Impact,"Arial Narrow",sans-serif',w:400,caps:true,wide:false,copy:"Bebas Neue. Copyright 2019 The Bebas Neue Project Authors (https://github.com/dharmatype/Bebas-Neue)"},
 anton:{name:"Anton",fb:'"HB-anton",Anton,Impact,"Arial Narrow",sans-serif',w:400,caps:true,wide:false,copy:"Anton. Copyright 2020 The Anton Project Authors (https://github.com/googlefonts/AntonFont.git)"},
 bungee:{name:"Bungee",fb:'"HB-bungee",Bungee,Impact,sans-serif',w:400,caps:true,wide:true,copy:"Bungee. Copyright 2023 The Bungee Project Authors (https://github.com/djrrb/Bungee)"},
 blackops:{name:"Black Ops One",fb:'"HB-blackops","Black Ops One",Impact,sans-serif',w:400,caps:true,wide:true,copy:"Black Ops One. Copyright 2022 The Black Ops Project Authors (https://github.com/SorkinType/Black-Ops)"},
 bangers:{name:"Bangers",fb:'"HB-bangers",Bangers,Impact,sans-serif',w:400,caps:true,wide:false,copy:"Bangers. Copyright 2010 The Bangers Project Authors (https://github.com/googlefonts/bangers)"},
 fredoka:{name:"Fredoka",fb:'"HB-fredoka",Fredoka,"Arial Rounded MT Bold",system-ui,sans-serif',w:700,caps:false,wide:true,copy:"Fredoka. Copyright 2016 The Fredoka Project Authors (https://github.com/hafontia/Fredoka-One)"},
 pacifico:{name:"Pacifico",fb:'"HB-pacifico",Pacifico,"Brush Script MT",cursive',w:400,caps:false,wide:true,copy:"Pacifico. Copyright 2018 The Pacifico Project Authors (https://github.com/googlefonts/Pacifico)"},
 playfair:{name:"Playfair",fb:'"HB-playfair","Playfair Display",Georgia,serif',w:900,caps:false,wide:true,copy:"Playfair Display. Copyright 2017 The Playfair Display Project Authors (https://github.com/clauseggers/Playfair-Display), with Reserved Font Name Playfair Display"},
 gochi:{name:"Gochi Hand",fb:'"HB-gochi","Gochi Hand","Comic Sans MS",cursive',w:400,caps:false,wide:false,copy:"Gochi Hand. Copyright (c) 2011, HT Fonts (www.htfonts.com info@htfonts.com), with Reserved Font Names Gochi and Gochi Hand"}
};

const FONT_ORDER=["workwear","bebas","anton","bungee","blackops","bangers","fredoka","pacifico","playfair","gochi"];

function siteFontCss(id){
  if(typeof FONT_DATA==="undefined"||!id||id==="workwear"||!FONT_DATA[id])return "";
  const m=FONT_META[id],sel='h1,h2,h3,.btn,.venmo,.q b,.q span,.mono,.rates .p,.cal-head strong,.rwho,.how b,.season .p,.ba .tg,.std h3,.hero h1';
  let css='@font-face{font-family:"HB-'+id+'";font-weight:'+m.w+';font-style:normal;font-display:swap;src:url(data:font/woff2;base64,'+FONT_DATA[id]+') format("woff2")}\n/* Display font: '+m.copy+'. Licensed under the SIL Open Font License 1.1 (full text above). */\n:root{--display:'+m.fb+'}\n'+sel+'{font-family:var(--display)!important;font-style:normal!important;font-weight:'+m.w+'!important;'+(m.caps?'':'text-transform:none!important;')+'}\n';
  if(m.wide)css+='.hero h1{font-size:clamp(15px,8vw,48px)!important;line-height:1.05!important;overflow-wrap:anywhere;word-break:normal;hyphens:manual}\nsection h2{font-size:clamp(28px,8vw,44px)!important;overflow-wrap:break-word;word-break:normal}\n.btn,.venmo{font-size:18px!important}\n.rates .p{font-size:28px!important}\n';
  return css;
}

let sceneN = 0;

let treeFill = "#07101A";

function silTree(x,y,s){
  let o="";
  for(let i=0;i<3;i++){const hw=(32-i*8)*s,base=y-(4+i*24)*s,apex=base-50*s;o+=`<polygon points="${x},${apex} ${x-hw},${base} ${x+hw},${base}" fill="${treeFill}"/>`;}
  return o+`<rect x="${x-3*s}" y="${y-6*s}" width="${6*s}" height="${10*s}" fill="${treeFill}"/>`;
}

function house(x,y,s,fill,lit){
  return `<g transform="translate(${x} ${y}) scale(${s})"><rect x="0" y="-52" width="130" height="52" fill="${fill}"/><polygon points="-10,-52 65,-96 140,-52" fill="${fill}"/><rect x="100" y="-90" width="12" height="30" fill="${fill}"/><rect x="22" y="-34" width="20" height="18" fill="${lit}" opacity=".95"/><rect x="78" y="-34" width="20" height="18" fill="${lit}" opacity=".55"/></g>`;
}

const SPAL={
 dusk:{sky:{L:[["0","#0A1220"],[".5","#212A3B"],[".82","#8C4C38"],["1","#F08A45"]],S:[["0","#08101C"],[".5","#1B3350"],[".85","#5E86AE"],["1","#AAC7E0"]]},gc:{L:"#FFA559",S:"#A8D2FF"},go:{L:.85,S:.5},cx:{L:.5,S:.62},cy:{L:.57,S:.45},stars:22,sa:.25,moon:"S",sun:"",low:false,tree:"#07101A",dark:{L:"#08100B",S:"#0A1624"},wall:{L:"#0A0F11",S:"#0A1420"},lit:"#FFC46B",roof:"",gr:{L:["#2F6030","#0D2111"],S:["#C3D6E8","#55718F"]},stripe:["#7DD66A",.11],snowline:["#fff",.16,.07],drive:["#3F566F",.75],bb:"#0A1624",bs:"#B9CEE2",fl:false},
 day:{sky:{L:[["0","#58B0EE"],[".5","#8FCBF3"],[".82","#CFE8F6"],["1","#FFF0CF"]],S:[["0","#79B8EC"],[".5","#A9D3F3"],[".85","#D9ECF9"],["1","#F6FAFD"]]},gc:{L:"#FFF1B8",S:"#FFF1B8"},go:{L:.8,S:.8},cx:{L:.72,S:.72},cy:{L:.3,S:.3},stars:0,sa:0,moon:"S",sun:"L",low:false,tree:"#2A5B49",dark:{L:"#2F7D40",S:"#2D5A4C"},wall:{L:"#EFE3D2",S:"#EFE3D2"},lit:"#8CC4EE",roof:"#B25B47",gr:{L:["#5FBF4B","#2D8737"],S:["#F4F9FD","#B9CEE3"]},stripe:["#C5F08A",.3],snowline:["#8FB0D0",.35,.18],drive:["#9DB3CB",.7],bb:"#7F9BB5",bs:"#F2F8FD",fl:true},
 sunrise:{sky:{L:[["0","#2B2A66"],[".45","#8A5A9E"],[".8","#F29A8F"],["1","#FFD79A"]],S:[["0","#3C4F94"],[".45","#9C8CC4"],[".8","#F6B5B0"],["1","#FFE4C4"]]},gc:{L:"#FFC27A",S:"#FFD2A0"},go:{L:.9,S:.8},cx:{L:.3,S:.3},cy:{L:.6,S:.6},stars:0,sa:0,moon:"",sun:"",low:true,tree:"#2B2547",dark:{L:"#2B2547",S:"#3A3560"},wall:{L:"#2B2547",S:"#2B2547"},lit:"#FFE0A0",roof:"",gr:{L:["#4C6B3C","#1D2C25"],S:["#F0E0EC","#9A94C4"]},stripe:["#B5DE8A",.14],snowline:["#fff",.3,.15],drive:["#7C76A8",.7],bb:"#3F3A66",bs:"#F4E6F0",fl:false}
};

function scene(kind,mood){
  const P=SPAL[mood==="day"?"day":mood==="sunrise"?"sunrise":"dusk"];
  const n=++sceneN,W=800,H=460,hz=262,snowy=kind==="snow",both=kind==="both"||kind==="prep",K=snowy?"S":"L";
  treeFill=P.tree;
  let o=`<svg class="scene" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMax slice" aria-hidden="true" focusable="false"><defs>`;
  o+=`<linearGradient id="sk${n}" x1="0" y1="0" x2="0" y2="1">${P.sky[K].map(s=>`<stop offset="${s[0]}" stop-color="${s[1]}"/>`).join("")}</linearGradient>`;
  o+=`<radialGradient id="gl${n}" cx="${P.cx[K]}" cy="${P.cy[K]}" r=".6"><stop offset="0" stop-color="${P.gc[K]}" stop-opacity="${P.go[K]}"/><stop offset="1" stop-color="${P.gc[K]}" stop-opacity="0"/></radialGradient>`;
  o+=`<linearGradient id="gr${n}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${P.gr[K][0]}"/><stop offset="1" stop-color="${P.gr[K][1]}"/></linearGradient></defs>`;
  o+=`<rect width="${W}" height="${H}" fill="url(#sk${n})"/>`;
  for(let i=0;i<P.stars;i++){o+=`<circle cx="${(i*131+40)%W}" cy="${(i*47)%130+10}" r="${i%4?0.9:1.5}" fill="#fff" opacity="${Math.min(1,P.sa+(i%5)*.12)}"/>`;}
  o+=`<rect width="${W}" height="${H}" fill="url(#gl${n})"/>`;
  if(P.sun==="L"&&!snowy){o+=`<circle cx="580" cy="86" r="34" fill="#FFF6C9" opacity=".95"/>`;}
  if(P.low){o+=`<circle cx="250" cy="${hz-6}" r="48" fill="#FFE9B0" opacity=".95"/>`;}
  if(P.moon==="LS"||(P.moon==="S"&&snowy)){o+=`<circle cx="610" cy="84" r="46" fill="#CFE3FF" opacity=".12"/><circle cx="610" cy="84" r="24" fill="#EEF5FF" opacity=".92"/>`;}
  let line="";
  for(let i=0;i<28;i++){const r=15+((i*7)%5)*4,y=hz-2-((i*3)%4)*3;line+=`<circle cx="${i*30-6}" cy="${y}" r="${r}"/>`;}
  o+=`<g fill="${P.dark[K]}">${line}</g>`;
  const roofG=(x,y,s)=>P.roof?`<g transform="translate(${x} ${y}) scale(${s})"><polygon points="-10,-52 65,-96 140,-52" fill="${P.roof}"/></g>`:"";
  if(!snowy){o+=house(640,hz+4,.85,P.wall[K],P.lit)+roofG(640,hz+4,.85);}
  else{o+=house(630,hz+6,.9,P.wall[K],P.lit)+roofG(630,hz+6,.9)+silTree(60,hz+8,1)+silTree(130,hz+12,1.4)+silTree(250,hz+6,.9)+silTree(470,hz+4,.85)+silTree(740,hz+10,1.2);}
  o+=`<rect x="0" y="${hz}" width="${W}" height="${H-hz}" fill="url(#gr${n})"/>`;
  if(!snowy){
    const vx=400,vy=140,k=(hz-vy)/(H-vy);
    for(let bx=-1400,i=0;bx<2200;bx+=190,i++){
      if(i%2)continue;
      const x1=vx+(bx-vx)*k,x2=vx+(bx+190-vx)*k;
      o+=`<polygon points="${x1},${hz} ${x2},${hz} ${bx+190},${H} ${bx},${H}" fill="${P.stripe[0]}" opacity="${P.stripe[1]}"/>`;
    }
    o+=`<rect x="0" y="${hz}" width="${W}" height="${H-hz}" fill="url(#gl${n})" opacity=".55"/>`;
    if(P.fl){const fl=["#FFFFFF","#FFE27A","#FFB3CF","#D9C7FF"];for(let i=0;i<30;i++){o+=`<circle cx="${(i*83+20)%W}" cy="${hz+26+((i*37)%160)}" r="${2.2+(i%3)*.8}" fill="${fl[i%4]}" opacity=".95"/>`;}}
  }else{
    const vx=400,vy=150,k=(hz-vy)/(H-vy);
    for(let bx=-600,i=0;bx<1500;bx+=120,i++){
      const x1=vx+(bx-vx)*k;
      o+=`<line x1="${x1}" y1="${hz}" x2="${bx}" y2="${H}" stroke="${P.snowline[0]}" stroke-opacity="${i%2?P.snowline[1]:P.snowline[2]}" stroke-width="${i%2?3:6}"/>`;
    }
    o+=`<polygon points="360,${hz} 440,${hz} 600,${H} 200,${H}" fill="${P.drive[0]}" opacity="${P.drive[1]}"/>`;
    o+=`<line x1="360" y1="${hz}" x2="200" y2="${H}" stroke="#E4F0FB" stroke-width="3" opacity=".7"/><line x1="440" y1="${hz}" x2="600" y2="${H}" stroke="#E4F0FB" stroke-width="3" opacity=".7"/>`;
  }
  if(both){
    o+=`<path d="M520 ${hz-40} C 470 ${hz+50}, 570 ${hz+120}, 430 ${H} L1400 ${H} L1400 ${hz-40} Z" fill="${P.bb}"/>`;
    o+=`<path d="M520 ${hz-4} C 476 ${hz+60}, 574 ${hz+122}, 436 ${H} L1400 ${H} L1400 ${hz-4} Z" fill="${P.bs}"/><path d="M520 ${hz-4} C 476 ${hz+60}, 574 ${hz+122}, 436 ${H} L1400 ${H} L1400 ${hz-4} Z" fill="url(#gl${n})" opacity=".4"/>`;
    o+=silTree(600,hz+4,1)+silTree(700,hz+20,1.4)+silTree(770,hz+6,.9);
  }
  if(snowy||both){
    for(let i=0;i<34;i++){
      const cx=both?470+((i*97)%330):(i*97)%800,cy=(i*53)%300,r=1.6+(i%3)*.7;
      o+=`<circle class="flake" cx="${cx}" cy="${cy}" r="${r}" style="animation-delay:-${(i%9)}s;animation-duration:${6+(i%5)}s"/>`;
    }
  }
  return o+"</svg>";
}

const SVGH='<svg class="scene" viewBox="0 0 800 460" preserveAspectRatio="xMidYMax slice" aria-hidden="true" focusable="false">';

function pine(x,y,s,c,cap){let o="";for(let i=0;i<3;i++){const hw=(30-i*7)*s,b=y-(i*24)*s,a=b-48*s;o+=`<polygon points="${x},${a} ${x-hw},${b} ${x+hw},${b}" fill="${c}"/>`;if(cap)o+=`<polygon points="${x},${a} ${x-hw*.45},${a+22*s} ${x+hw*.45},${a+22*s}" fill="${cap}"/>`;}return o+`<rect x="${x-3*s}" y="${y}" width="${6*s}" height="${9*s}" fill="${c}"/>`;}

function artRetro(kind){
  const hz=268,snowy=kind==="snow",both=kind==="both"||kind==="prep";
  let o=SVGH+`<rect width="800" height="460" fill="#F6E9CF"/>`;
  for(let i=0;i<20;i++){const a0=-Math.PI+i*(Math.PI/20),a1=a0+Math.PI/40;o+=`<polygon points="400,${hz} ${400+1000*Math.cos(a0)},${hz+1000*Math.sin(a0)} ${400+1000*Math.cos(a1)},${hz+1000*Math.sin(a1)}" fill="#F0D6A0"/>`;}
  o+=`<circle cx="400" cy="${hz}" r="112" fill="#F2A33A"/><circle cx="400" cy="${hz}" r="80" fill="#E4782B"/>`;
  const h=snowy?["#BCD0DE","#8FAEC4","#5F819F"]:["#D9A83F","#8EA23F","#2F6F6B"],gd=snowy?"#F4F6F8":"#3F8A4C";
  o+=`<path d="M0 ${hz} C 120 ${hz-70} 240 ${hz-70} 360 ${hz-20} S 600 ${hz-80} 800 ${hz-30} L800 ${hz+10} L0 ${hz+10}Z" fill="${h[0]}"/><path d="M0 ${hz+6} C 160 ${hz-40} 300 ${hz-40} 440 ${hz} S 680 ${hz-40} 800 ${hz-6} L800 ${hz+30} L0 ${hz+30}Z" fill="${h[1]}"/><path d="M0 ${hz+22} C 200 ${hz-6} 380 ${hz-6} 520 ${hz+16} S 720 ${hz+4} 800 ${hz+14} L800 ${hz+60} L0 ${hz+60}Z" fill="${h[2]}"/><rect y="${hz+30}" width="800" height="${430-hz}" fill="${gd}"/>`;
  if(!snowy)for(let i=0;i<10;i+=2){o+=`<polygon points="${400+(i-5)*22},${hz+30} ${400+(i-5)*22+22},${hz+30} ${(i-5)*190+400+95},460 ${(i-5)*190+400},460" fill="#2F7A3E" opacity=".55"/>`;}
  else for(let i=0;i<5;i++){o+=`<ellipse cx="${100+i*160}" cy="${hz+95+(i%2)*40}" rx="90" ry="12" fill="#CFDCE8"/>`;}
  if(both){o+=`<path d="M470 ${hz+30} C 430 ${hz+110} 520 ${hz+160} 410 460 L800 460 L800 ${hz+30}Z" fill="#F4F6F8"/>`;}
  o+=`<g transform="translate(${snowy?540:560} ${hz+34})"><rect x="0" y="-60" width="140" height="60" fill="#C4562E"/><polygon points="-12,-60 70,-112 152,-60" fill="#7A2E1A"/><rect x="24" y="-40" width="22" height="22" fill="#F6E9CF"/><rect x="96" y="-40" width="22" height="22" fill="#F6E9CF"/><rect x="62" y="-38" width="22" height="38" fill="#7A2E1A"/></g>`;
  if(snowy||both){[60,150,260,730,780].forEach((x,i)=>{o+=pine(x,hz+40+(i%2)*14,1+(i%3)*.25,"#2E5568","#F4F6F8");});}
  if(!snowy){[90,230,400].forEach((x,i)=>{o+=`<rect x="${x-4}" y="${hz+10}" width="8" height="34" fill="#7A2E1A"/><circle cx="${x}" cy="${hz+2}" r="${26+i*3}" fill="#2F6F6B"/>`;});}
  return o+"</svg>";
}

function cineUrl(kind,mood){const v5={snow:"snow",lawn:"lawn",both:"both",prep:"prep",pet:"pet",wash:"wash",help:"help",tutor:"tutor",sit:"sit",odd:"odd",other:"other"}[kind];if(v5)return "/assets/v5/"+v5+".jpg";var use=mood==="day"?"day":"dusk";var name=kind==="prep"?"both":(kind==="snow"||kind==="both"||kind==="lawn"?kind:"lawn");return "/assets/scenes/"+use+"-"+name+".jpg";}

function sceneArt(kind,id){
  if(id&&id.indexOf("cine-")===0)return '<img class="scene" alt="" aria-hidden="true" decoding="async" loading="lazy" src="'+cineUrl(kind,id.slice(5))+'">';
  switch(id){
    case "sunny":return scene(kind,"day");
    case "sunrise":return scene(kind,"sunrise");
    case "retro":return artRetro(kind);
    default:return scene(kind,"night");
  }
}

function siteMain(){
  var C=window.__C;
  var openedAt=Date.now();
  var MONTHS=["January","February","March","April","May","June","July","August","September","October","November","December"];
  var DOW=["Su","Mo","Tu","We","Th","Fr","Sa"];
  var FULL=["Sunday","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"];
  var now=new Date();
  var today=new Date(now.getFullYear(),now.getMonth(),now.getDate());
  var earliest=new Date(today.getFullYear(),today.getMonth(),today.getDate()+1);
  if(C&&Array.isArray(C.days)){
    for(var oi=0;oi<30;oi++){
      var od=new Date(earliest.getFullYear(),earliest.getMonth(),earliest.getDate()+oi);
      if(C.days[od.getDay()]){
        var oLabel="Next open: "+FULL[od.getDay()].slice(0,3)+", "+MONTHS[od.getMonth()].slice(0,3)+" "+od.getDate();
        document.querySelectorAll(".meta").forEach(function(m){
          if(m.querySelector(".hb-next-open"))return;
          var sp=document.createElement("span");sp.className="hb-next-open";sp.innerHTML="<svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"M4 6.5h16v13.5H4zM4 10.5h16M8.5 3.5v4M15.5 3.5v4\"/></svg>";sp.appendChild(document.createTextNode(oLabel));
          m.appendChild(sp);
        });
        break;
      }
    }
  }
  var latest=new Date(today.getFullYear(),today.getMonth(),today.getDate()+120);
  var view=new Date(today.getFullYear(),today.getMonth(),1);
  function monthHasOpen(y,m){var dim=new Date(y,m+1,0).getDate();for(var n=1;n<=dim;n++){var d=new Date(y,m,n);if(d>=earliest&&d<=latest&&C.days[d.getDay()])return true;}return false;}
  if(!monthHasOpen(view.getFullYear(),view.getMonth()))view=new Date(view.getFullYear(),view.getMonth()+1,1);
  var picked=null;
  var monthOpen=true;
  var busy=[],waiting=false,photoData="";
  function postPhoto(bid,name,when){
    var fr=document.createElement("iframe");fr.name="hbph"+Math.floor(Math.random()*1e6);fr.style.display="none";document.body.appendChild(fr);
    var f=document.createElement("form");f.method="POST";f.action=C.inbox.url;f.target=fr.name;f.style.display="none";
    [["key",C.inbox.key],["bid",bid],["name",name],["when",when],["photo",photoData]].forEach(function(p){var i=document.createElement("input");i.type="hidden";i.name=p[0];i.value=p[1];f.appendChild(i);});
    document.body.appendChild(f);f.submit();
    setTimeout(function(){if(f.parentNode)f.parentNode.removeChild(f);if(fr.parentNode)fr.parentNode.removeChild(fr);},20000);
  }
  function heicFile(f){var t=(f.type||"").toLowerCase(),n=(f.name||"").toLowerCase();return t==="image/heic"||t==="image/heif"||/\.(heic|heif)$/.test(n);}
  function loadHeic(cb){
    if(window.heic2any){cb(window.heic2any);return;}
    var s=document.createElement("script");s.src="/assets/heic2any.js";s.onload=function(){cb(window.heic2any||null);};s.onerror=function(){cb(null);};document.head.appendChild(s);
  }
  function shrink(file,cb){
    if(file&&heicFile(file)){loadHeic(function(lib){
      if(!lib){shrinkRaw(file,cb);return;}
      lib({blob:file,toType:"image/jpeg",quality:0.92}).then(function(out){shrinkRaw((out&&out.length)?out[0]:out,cb);},function(){shrinkRaw(file,cb);});
    });return;}
    shrinkRaw(file,cb);
  }
  function shrinkRaw(file,cb){
    var r=new FileReader();
    r.onload=function(){var im=new Image();im.onload=function(){var max=1000,w=im.width,h=im.height,k=Math.min(1,max/Math.max(w,h)),c=document.createElement("canvas");c.width=Math.round(w*k);c.height=Math.round(h*k);c.getContext("2d").drawImage(im,0,0,c.width,c.height);cb(c.toDataURL("image/jpeg",0.7));};im.onerror=function(){cb("");};im.src=r.result;};
    r.onerror=function(){cb("");};r.readAsDataURL(file);
  }
  function pad2(n){return (n<10?"0":"")+n;}
  function parseLocal(s){var m=/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(s);return m?new Date(+m[1],+m[2]-1,+m[3],+m[4],+m[5]):null;}
  function jsonp(params,cb,ms){
    var name="hbcb"+Math.floor(Math.random()*1e9),done=false,s=document.createElement("script");
    var q=Object.keys(params).map(function(k){return encodeURIComponent(k)+"="+encodeURIComponent(params[k]);}).join("&");
    function fin(r){if(done)return;done=true;try{delete window[name];}catch(e){window[name]=undefined;}if(s.parentNode)s.parentNode.removeChild(s);cb(r);}
    window[name]=function(r){fin(r);};
    s.onerror=function(){fin(null);};
    s.src=C.inbox.url+"?"+q+"&prefix="+name;document.head.appendChild(s);setTimeout(function(){fin(null);},ms||8000);
  }
  function conflict(start,m){var end=new Date(start.getTime()+m*60000);for(var i=0;i<busy.length;i++){if(start<busy[i][1]&&end>busy[i][0])return true;}return false;}
  function setBusy(list){busy=[];for(var i=0;i<list.length;i++){var a=parseLocal(list[i][0]),b=parseLocal(list[i][1]);if(a&&b)busy.push([a,b]);}}
  // Someone else was confirmed for this time while the page was open. Keep every
  // answer, line up the closest open time, and let the neighbor decide. They stay
  // beside Send unless the whole day filled up.
  function timeTaken(r){
    var timed=!$("timeWrap").hidden&&!!$("tm").value,was=timed?mins($("tm").value):0,day=longDate(picked),msg=r.message||"That time was just taken. Please pick another.",go=null;
    if(Array.isArray(r.busy))setBusy(r.busy);
    var open=slotsFor(picked);
    if(timed&&open.length&&open.indexOf(was)<0){
      var best=open.reduce(function(a,x){return Math.abs(x-was)<Math.abs(a-was)?x:a;},open[0]);
      render();showPicked();$("tm").value=hhmm(best);updateSummary();
      msg=day+" at "+t12(hhmm(was))+" was just booked. The closest open time is "+t12(hhmm(best))+". Tap Send again to ask for it, or pick another.";fieldErr("errDay",msg,$("tm"));
    }else if(timed&&!open.length){
      picked=null;render();showPicked();msg=day+" just filled up. Please pick another day.";go=document.querySelector(".nday");
    }
    $("sentBox").hidden=true;$("err").textContent=msg;fieldErr("errDay",msg);
    if(go){go.focus({preventScroll:true});if(go.scrollIntoView)go.scrollIntoView({block:"center",behavior:"smooth"});}
  }
  function slotsFor(d){var sc=C.sched&&C.sched[d.getDay()];if(!sc||!sc.on||!sc.from||!sc.to)return [9*60];var a=mins(sc.from),b=mins(sc.to),last=(b-a>=60)?b-60:a,out=[];for(var x=a;x<=last;x+=30){var st=new Date(d.getFullYear(),d.getMonth(),d.getDate(),Math.floor(x/60),x%60);if(!conflict(st,60))out.push(x);}return out;}
  function ymd(d){return d.getFullYear()+"-"+pad2(d.getMonth()+1)+"-"+pad2(d.getDate());}
  function pickedStart(){if(!picked)return null;var v=(!$("timeWrap").hidden&&$("tm").value)?$("tm").value:null;if(!v){var sc=C.sched&&C.sched[picked.getDay()];v=(sc&&sc.from)||"09:00";}var p=v.split(":");return new Date(picked.getFullYear(),picked.getMonth(),picked.getDate(),+p[0],+p[1]);}
  function gcalLink(title,loc,details){var st=pickedStart();if(!st)return "";var en=new Date(st.getTime()+36e5);function f(d){return d.getFullYear()+pad2(d.getMonth()+1)+pad2(d.getDate())+"T"+pad2(d.getHours())+pad2(d.getMinutes())+"00";}return "https://calendar.google.com/calendar/render?action=TEMPLATE&text="+encodeURIComponent(title)+"&dates="+f(st)+"/"+f(en)+"&details="+encodeURIComponent(details||"")+"&location="+encodeURIComponent(loc||"");}
  function $(id){return document.getElementById(id);}
  function longDate(d){return FULL[d.getDay()]+", "+MONTHS[d.getMonth()]+" "+d.getDate();}
  // The next open days as large buttons. The full calendar is one tap away.
  function renderNext(){
    var box=$("nextDays");if(!box)return;box.innerHTML="";
    var shown=0;
    for(var i=0;i<=120&&shown<6;i++){
      var d=new Date(earliest.getFullYear(),earliest.getMonth(),earliest.getDate()+i);
      if(d>latest)break;
      if(!C.days[d.getDay()]||((C.inbox||(C.publish&&busy.length))&&slotsFor(d).length===0))continue;
      var b=document.createElement("button"),sm=document.createElement("small");
      b.type="button";b.className="nday";sm.textContent=FULL[d.getDay()].slice(0,3);b.appendChild(sm);
      b.appendChild(document.createTextNode(MONTHS[d.getMonth()].slice(0,3)+" "+d.getDate()));
      b.setAttribute("aria-label",longDate(d));b.setAttribute("aria-pressed",(picked&&d.getTime()===picked.getTime())?"true":"false");
      (function(dd,at){b.onclick=function(){picked=dd;fieldErr("errDay","",$("tm"));$("err").textContent="";render();showPicked();var again=$("nextDays").children[at];if(again)again.focus({preventScroll:true});};})(d,shown);
      box.appendChild(b);shown++;
    }
    if(!shown){var more=$("moreDays");if(more)more.open=true;}
  }
  function fieldErr(id,msg,field){
    var el=$(id);if(el){el.textContent=msg||"";el.hidden=!msg;}
    if(field){if(msg){field.setAttribute("aria-invalid","true");if(id)field.setAttribute("aria-describedby",id);}else field.removeAttribute("aria-invalid");}
  }
  function render(){
    renderNext();
    $("calTitle").textContent=MONTHS[view.getMonth()]+" "+view.getFullYear();
    var g=$("cal"); g.innerHTML="";
    DOW.forEach(function(n){var s=document.createElement("span");s.className="dow";s.textContent=n;g.appendChild(s);});
    for(var i=0;i<view.getDay();i++){g.appendChild(document.createElement("span"));}
    var dim=new Date(view.getFullYear(),view.getMonth()+1,0).getDate();
    monthOpen=false;
    for(var n=1;n<=dim;n++){
      var d=new Date(view.getFullYear(),view.getMonth(),n);
      var b=document.createElement("button");
      b.type="button"; b.className="day"; b.textContent=String(n);
      var open=d>=earliest && d<=latest && C.days[d.getDay()], isFull=!!(open&&(C.inbox||(C.publish&&busy.length))&&slotsFor(d).length===0);
      if(open)monthOpen=true;
      b.disabled=!open; if(isFull){b.className+=" full";}
      b.setAttribute("aria-pressed",(picked && d.getTime()===picked.getTime())?"true":"false");
      b.setAttribute("aria-label",longDate(d)+(isFull?" (full, join the waitlist)":""));
      (function(dd){b.onclick=function(){picked=dd;fieldErr("errDay","",$("tm"));$("err").textContent="";render();showPicked();};})(d);
      g.appendChild(b);
    }
    $("prev").disabled=(view.getFullYear()===today.getFullYear() && view.getMonth()===today.getMonth());
    $("next").disabled=(view>=new Date(latest.getFullYear(),latest.getMonth(),1));
  }
  function t12(s){var p=s.split(":"),h=+p[0],m=+p[1];return (h%12||12)+":"+(m<10?"0":"")+m+" "+(h>=12?"PM":"AM");}
  function mins(s){var p=s.split(":");return (+p[0])*60+(+p[1]);}
  function hhmm(m){var h=Math.floor(m/60),mm=m%60;return (h<10?"0":"")+h+":"+(mm<10?"0":"")+mm;}
  function syncAwayDates(){
    var fr=$("freq"),af=$("awayFrom"),at=$("awayTo");
    if(!fr||!af||fr.value!=="While I'm away")return;
    if(picked&&(!af.value||af.dataset.auto==="1")){af.value=ymd(picked);af.dataset.auto="1";}
    if(at&&af.value)at.min=af.value;
  }
  function updateSummary(){
    var box=$("bookSummary"); if(!box)return;
    var sName=typeof selectedServiceLabel==="function"?selectedServiceLabel():(sel?sel.value:"");
    var sPrice=typeof selectedServicePriceText==="function"?selectedServicePriceText():"";
    var parts=[];
    if(sName)parts.push(sName+(sPrice?" ("+sPrice+")":""));
    if(picked){
      var tmVal=(!$("timeWrap").hidden&&$("tm").value)?" at "+t12($("tm").value):"";
      parts.push(longDate(picked)+tmVal);
    }
    var fr=$("freq");
    if(fr&&fr.value&&!/^Just /i.test(fr.value))parts.push(fr.value);
    if(!parts.length){box.hidden=true;return;}
    box.hidden=false;
    box.innerHTML="";
    var b=document.createElement("b"); b.textContent="Your request: ";
    var sp=document.createElement("span"); sp.textContent=parts.join(" · ");
    var sm=document.createElement("small"); sm.textContent=picked?"A parent confirms the final price and time.":"Pick a day to finish your request.";
    box.appendChild(b); box.appendChild(sp); box.appendChild(sm);
  }
  function showPicked(){
    var tw=$("timeWrap"),tm=$("tm");
    if(!picked){$("picked").textContent="";tw.hidden=true;waiting=false;updateSummary();return;}
    var sc=(C.sched&&C.sched[picked.getDay()])||null,txt="Selected: "+longDate(picked)+".";
    if(sc&&sc.from&&sc.to){
      txt+=" I’m free "+t12(sc.from)+" to "+t12(sc.to)+".";
      var keep=tm.value;tm.innerHTML="";var a=mins(sc.from),b=mins(sc.to),last=(b-a>=60)?b-60:a;
      var sl=slotsFor(picked);for(var qi=0;qi<sl.length;qi++){var x=sl[qi];var o=document.createElement("option");o.value=hhmm(x);o.textContent=t12(hhmm(x));tm.appendChild(o);}waiting=!sl.length;if(waiting){txt="Selected: "+longDate(picked)+". That day is full. "+(C.inbox?"I can tell you if it opens up. Tap Join the waitlist, or pick another day.":"Please pick another open day.");}
      if(keep){for(var k=0;k<tm.options.length;k++){if(tm.options[k].value===keep)tm.value=keep;}}
      tw.hidden=waiting;
    }else{tw.hidden=true;waiting=false;}
    $("picked").textContent=txt;
    var sb=$("sendInbox");if(sb)sb.textContent=waiting?"Join the waitlist":"Send my request";
    var sh=$("sendHost");if(sh)sh.disabled=waiting;
    syncAwayDates();
    updateSummary();
  }
  $("prev").onclick=function(){view=new Date(view.getFullYear(),view.getMonth()-1,1);render();};
  $("next").onclick=function(){view=new Date(view.getFullYear(),view.getMonth()+1,1);render();};
  var sel=$("svc"), extraSvcs=[];
  var none=document.createElement("option");none.value="";none.textContent="";sel.appendChild(none);
  C.services.forEach(function(s){var o=document.createElement("option");o.value=s.n;o.textContent=s.n+(s.p?" ("+s.p+")":"");if(s.d)o.setAttribute("data-d",s.d);sel.appendChild(o);});
  function svcPriceNum(name){var n=0;(C.services||[]).forEach(function(s){if(s&&s.n===name){var pm=String(s.p||"").match(/\d+(?:\.\d{1,2})?/);if(pm)n=Number(pm[0])||0;}});return n;}
  function selectedServiceNames(){
    if(!sel||!sel.value)return [];
    if(sel.value==="Something else")return ["Something else"];
    var out=[sel.value];
    extraSvcs.forEach(function(nm){if(nm&&out.indexOf(nm)<0)out.push(nm);});
    return out;
  }
  function selectedServiceLabel(){return selectedServiceNames().join(" + ");}
  function selectedServicePriceNum(){
    var names=selectedServiceNames(),sum=0,any=false;
    names.forEach(function(nm){var v=svcPriceNum(nm);if(v>0){sum+=v;any=true;}});
    return any?Math.round(sum*100)/100:0;
  }
  function selectedServicePriceText(){
    var names=selectedServiceNames();
    if(names.length===1){var one="";(C.services||[]).forEach(function(s){if(s&&s.n===names[0])one=s.p||"";});return one;}
    var total=selectedServicePriceNum();
    return total>0?"$"+(total%1===0?total:total.toFixed(2)):"";
  }
  // The ticked jobs drive the one hidden list that pricing and pay links read.
  function jobBoxes(){return Array.prototype.slice.call(document.querySelectorAll('.rates input[name="job"]'));}
  function syncJobs(changed){
    var boxes=jobBoxes();
    if(changed&&changed.checked)boxes.forEach(function(b){if(b!==changed&&(b.value==="Something else"||changed.value==="Something else"))b.checked=false;});
    var on=boxes.filter(function(b){return b.checked;}).map(function(b){return b.value;});
    extraSvcs=on.slice(1);sel.value=on[0]||"";
    if(on.length)fieldErr("errJob","");
    sel.dispatchEvent(new Event("change"));
  }
  var other=document.createElement("option");other.value="Something else";other.textContent="Something else (tell me in the note)";sel.appendChild(other);
  function otherOn(){return sel.value==="Something else";}
  function syncOther(){
    var on=otherOn(), hint=$("otherHint"), note=$("note");
    if(on)extraSvcs=[];
    if(hint)hint.hidden=!on;
    if(!note)return;
    note.placeholder=on?"What job do you need?":"";
    fieldErr("errNote","",note);
    note.setAttribute("aria-required",on?"true":"false");
    var lab=note.parentNode;
    if(lab&&lab.nodeName==="LABEL"&&lab.firstChild&&lab.firstChild.nodeType===3){
      if(!lab.getAttribute("data-base"))lab.setAttribute("data-base",lab.firstChild.nodeValue||"");
      lab.firstChild.nodeValue=on?"What do you need?":(lab.getAttribute("data-base")||lab.firstChild.nodeValue);
    }
  }
  sel.addEventListener("change",function(){syncOther();});
  jobBoxes().forEach(function(b){b.addEventListener("change",function(){syncJobs(b);});});
  function calLine(nm,addr,svc){var l=gcalLink(svc+" for "+nm,addr,"Booked from the "+C.biz+" website. Not confirmed until "+C.first+"’s parent replies.");return l?"\nAdd to calendar: "+l:"";}
  function bookPlain(){
    var svcLabel=selectedServiceLabel(),price=selectedServicePriceText();
    var timeTxt=($("timeWrap").hidden||!$("tm").value)?"":" at "+t12($("tm").value);
    return "Service: "+svcLabel+"\nCustomer: "+$("nm").value.trim()+"\nAddress: "+$("addr").value.trim()+"\nDate/Time: "+(picked?longDate(picked):"")+timeTxt+"\nPrice: "+price+"\nNotes: "+$("note").value.trim();
  }
  function copyPlain(text, btn){
    function ok(){if(!btn)return;var prev=btn.getAttribute("data-label")||"Copy job";btn.textContent="Copied!";clearTimeout(btn._t);btn._t=setTimeout(function(){btn.textContent=prev;},2200);}
    function fallback(){
      var ta=document.createElement("textarea");
      ta.value=text;ta.setAttribute("readonly","readonly");
      ta.style.position="fixed";ta.style.top="0";ta.style.left="0";ta.style.fontSize="16px";ta.style.opacity="0";
      document.body.appendChild(ta);ta.focus();ta.select();
      try{ta.setSelectionRange(0,text.length);}catch(e){}
      var good=false;try{good=document.execCommand("copy");}catch(e){}
      ta.remove();if(good)ok();
    }
    if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(text).then(ok,fallback);
    else fallback();
  }
  var copyBook=$("copyBook");
  if(copyBook){copyBook.setAttribute("data-label","Copy job");copyBook.onclick=function(){if(!build(false))return; copyPlain(bookPlain(),copyBook);};}
  function showCopy(on){if(copyBook)copyBook.hidden=!on;}
  function val(id){var el=$(id);return el?String(el.value||"").trim():"";}
  function petLine(){
    if(!C.pet)return "";
    var away=($("freq")&&$("freq").value==="While I'm away")?(" Away "+val("awayFrom")+" to "+val("awayTo")+"."):"";
    var access=val("access");
    return " Pet: "+val("petKind")+(val("petCount")?" x"+val("petCount"):"")+(val("petNames")?". Names: "+val("petNames"):"")+(val("petSize")?". Dog size: "+val("petSize"):"")+(val("dayPart")?". Time of day: "+val("dayPart"):"")+"."+away+(access?" Access for the parent only: "+access+".":"");
  }
  // Every problem is said beside the field that has it, and the first one is opened.
  function build(needContact){
    var err=$("err"),bad=[]; err.textContent="";
    var nm=$("nm").value.trim(), addr=$("addr").value.trim(), note=$("note").value.trim(), ct=$("ct")?$("ct").value.trim():"";
    function need(id,msg,field){if(typeof fieldErr==="function")fieldErr(id,msg,field&&field.setAttribute?field:null);if(msg)bad.push([msg,field]);}
    need("errJob",sel.value?"":"Pick at least one job.",document.querySelector?document.querySelector('.rates input'):null);
    need("errDay",picked?"":"Pick a day.",document.querySelector?document.querySelector('.nday'):null);
    need("errNm",nm?"":"Add your first name.",$("nm"));
    if(needContact)need("errCt",ct?"":"Add a phone number or email, so a parent can reply.",$("ct"));
    need("errAddr",addr?"":"Add the address for the job.",$("addr"));
    if(C.pet){
      var count=Number(val("petCount"));
      need("errPet",Number.isInteger(count)&&count>=1&&count<=20?"":"Enter a whole number of pets from 1 to 20.",$("petCount"));
      var away="";
      if($("freq").value==="While I'm away"){
        var from=val("awayFrom"),to=val("awayTo");
        if(!/^\d{4}-\d{2}-\d{2}$/.test(from)||!/^\d{4}-\d{2}-\d{2}$/.test(to))away="Add the first and last day you are away.";
        else if(to<from)away="The last day away must be on or after the first day.";
      }
      need("errAway",away,$("awayTo"));
    }
    need("errNote",otherOn()&&!note?"Say what you need. The first words become the job name.":"",$("note"));
    if(bad.length){
      err.textContent=bad.length===1?bad[0][0]:"Please fix the "+bad.length+" things marked above. First: "+bad[0][0];
      var at=bad[0][1];if(at&&at.focus){at.focus({preventScroll:true});if(at.scrollIntoView)at.scrollIntoView({block:"center",behavior:"smooth"});}
      return null;
    }
    var m="Hi "+C.first+"! This is "+nm+". I’d like to book: "+sel.value+" on "+longDate(picked)+(($("timeWrap").hidden||!$("tm").value)?"":" at "+t12($("tm").value))+"."+petLine()+" "+($("sz")&&$("sz").value?"Size: "+$("sz").value+". ":"")+"How often: "+$("freq").value+". Address: "+addr+"."+(note?" Note: "+note:"")+(ct?" Reply to: "+ct+".":"")+" (Sent from the "+C.biz+" website)"+calLine(nm,addr,sel.value);
    $("out").value=m;
    return m;
  }
  var t=$("sendText");
  if(t){t.onclick=function(){var m=build(); if(m){window.location.href="sms:"+C.phoneDigits+"?&body="+encodeURIComponent(m);}};}

  var ph=$("ph");
  if(ph){ph.onchange=function(){var f=ph.files&&ph.files[0];photoData="";$("phPrev").hidden=true;if(!f)return;if(f.size>20*1024*1024){$("phNote").textContent="That photo is too big. Please try a different one.";return;}shrink(f,function(u){if(u&&u.length<580000){photoData=u;$("phPrev").src=u;$("phPrev").hidden=false;}else{$("phNote").textContent="That photo could not be used. Please try a different one.";}});};}
  var si=$("sendInbox");
  if(si){si.onclick=function(){
    var m=build(true); if(!m)return;
    $("outWrap").hidden=true;
    if(waiting){
      si.disabled=true;si.textContent="Sending...";
      var wd={key:C.inbox.key,name:$("nm").value.trim().slice(0,60),contact:$("ct").value.trim().slice(0,80),date:ymd(picked),service:selectedServiceLabel().slice(0,200),note:$("note").value.trim().slice(0,200)};
      showCopy(false);
      jsonp({action:"wait",d:JSON.stringify(wd)},function(r){si.disabled=false;si.textContent="Join the waitlist";var bx=$("sentBox");bx.hidden=false;bx.textContent=(r&&r.ok)?"You’re on the list. "+C.first+"’s parent will message you at "+wd.contact+" if "+longDate(picked)+" opens up.":"I couldn’t send that. Try again in a minute, or use another contact option if one is shown.";if(!(r&&r.ok))$("outWrap").hidden=false;},10000);
      return;
    }
    var st=pickedStart(),iso=ymd(st)+"T"+pad2(st.getHours())+":"+pad2(st.getMinutes()),timeTxt=($("timeWrap").hidden||!$("tm").value)?"":" at "+t12($("tm").value);
    var d={key:C.inbox.key,name:$("nm").value.trim().slice(0,60),contact:$("ct").value.trim().slice(0,80),service:selectedServiceLabel().slice(0,200),size:($("sz")&&$("sz").value)||"",freq:$("freq").value,photo:!!photoData,address:$("addr").value.trim().slice(0,120),note:$("note").value.trim().slice(0,300),start:iso,when:longDate(picked)+timeTxt,biz:C.biz,student:C.first};
    si.disabled=true;si.textContent="Sending...";showCopy(false);
    jsonp({action:"book",d:JSON.stringify(d)},function(r){
      si.disabled=false;si.textContent="Send my request";var box=$("sentBox");box.hidden=false;
      if(r&&r.ok){box.textContent="Request sent! "+C.first+"’s parent got it and will confirm with you at "+d.contact+". Nothing is booked until they confirm.";showCopy(true);if(photoData){postPhoto(r.bid||"",d.name,d.when);box.textContent+=" Your photo is on its way too.";}}
      else if(r&&r.error==="taken"){box.textContent="That time was just taken. Please pick a different time.";jsonp({action:"busy"},function(b){if(b&&b.busy){busy=[];for(var i=0;i<b.busy.length;i++){var a1=parseLocal(b.busy[i][0]),b1=parseLocal(b.busy[i][1]);if(a1&&b1)busy.push([a1,b1]);}render();showPicked();}},8000);}
      else{box.textContent="I couldn’t send that. Try again in a minute, or use another contact option if one is shown.";$("outWrap").hidden=false;}
    },10000);
  };}
  var bookingKey="",bookingFingerprint="";
  var shost=$("sendHost");
  if(shost){shost.onclick=function(){
    if(waiting){$("err").textContent="That day is full. Please pick another open day.";return;}
    var m=build(true); if(!m)return;
    var ct=$("ct")?$("ct").value.trim():"";
    var st=pickedStart(),timeTxt=($("timeWrap").hidden||!$("tm").value)?"":" at "+t12($("tm").value);
    var svcLabel=selectedServiceLabel(),priceNum=selectedServicePriceNum(),price=priceNum>0?String(priceNum):"";
    var payload={slug:C.publish.slug,name:$("nm").value.trim(),contact:ct,service:svcLabel,price:price,when:longDate(picked)+timeTxt,address:$("addr").value.trim(),note:$("note").value.trim(),size:($("sz")&&$("sz").value)||"",freq:$("freq").value,start:ymd(st)+"T"+pad2(st.getHours())+":"+pad2(st.getMinutes()),hp:($("hp")&&$("hp").value)||"",t:Date.now()-openedAt,petKind:val("petKind"),petCount:val("petCount"),petNames:val("petNames"),petSize:val("petSize"),dayPart:val("dayPart"),awayFrom:$("freq").value==="While I'm away"?val("awayFrom"):"",awayTo:$("freq").value==="While I'm away"?val("awayTo"):"",access:val("access")};
    var fingerprint=JSON.stringify(Object.assign({},payload,{t:0}));
    if(fingerprint!==bookingFingerprint){bookingFingerprint=fingerprint;bookingKey=Array.from(crypto.getRandomValues(new Uint8Array(16)),function(b){return b.toString(16).padStart(2,"0");}).join("");}
    payload.requestId=bookingKey;
    shost.disabled=true; shost.textContent="Sending..."; showCopy(false);
    fetch(C.publish.book,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload)}).then(function(r){return r.json();}).then(function(r){
      shost.disabled=false; shost.textContent="Send my request";
      if(r&&r.error==="taken"){timeTaken(r);return;}
      var box=$("sentBox"); box.hidden=false;
      if(r&&r.ok){
        box.innerHTML="";
        var add=function(tag,text,cls){var e=document.createElement(tag);if(text)e.textContent=text;if(cls)e.className=cls;box.appendChild(e);return e;};
        var who=C.first?C.first+"’s parent":"The parent";
        add("h3","Request sent.");
        add("p",svcLabel+(price?" ($"+price+")":"")+" · "+payload.when).style.margin="0";
        var ol=add("ol");
        [who+" has your request now.","They reply to you at "+ct+" to confirm the day, time, and price. Nothing is booked until then.","You pay after the job is done."].forEach(function(t){var li=document.createElement("li");li.textContent=t;ol.appendChild(li);});
        if(r.manageUrl)add("p","No reply by the day before? Open your request and ask.").style.margin="0";
        var actRow=add("div","","sent-acts");
        if(r.manageUrl){
          var mg=document.createElement("a"); mg.className="btn"; mg.href=r.manageUrl; mg.target="_top"; mg.textContent="See or change my request";
          actRow.appendChild(mg);
          var cp=document.createElement("button"); cp.type="button"; cp.className="btn alt"; cp.setAttribute("data-label","Copy the link to my request"); cp.textContent="Copy the link to my request";
          cp.onclick=function(){copyPlain(r.manageUrl,cp);};
          actRow.appendChild(cp);
        }
        var gcal=gcalLink(svcLabel+" with "+C.biz,$("addr").value.trim(),"Requested via "+C.biz+". Not confirmed until "+C.first+"’s parent replies.");
        if(gcal){
          var ga=document.createElement("a"); ga.className="btn alt"; ga.href=gcal; ga.target="_blank"; ga.rel="noopener"; ga.textContent="Add to Google Calendar";
          actRow.appendChild(ga);
        }
        var grow=add("a","Make one for your kid, free for 14 days"); grow.href="https://hustlebuilder.org/?for=parents&ref="+encodeURIComponent((C.publish&&C.publish.slug)||""); grow.style.display="block"; grow.style.marginTop="18px";
        $("askForm").classList.add("is-sent");
        var bk=$("book");if(bk)bk.classList.add("is-sent");if(bk)bk.scrollIntoView({block:"start",behavior:"auto"});box.focus({preventScroll:true});
        $("outWrap").hidden=true;
      }
      else if(r&&r.error==="fast"){box.textContent=r.message||"Wait a few seconds, then send it again.";}
      else if(r&&r.error==="limit"){box.textContent="Too many requests today. Try again tomorrow.";}
      else if(r&&r.message){box.textContent=r.message;}
      else{box.textContent="I couldn’t send that. Please try again in a minute.";}
      if(!(r&&r.ok)){showCopy(true);$("outWrap").hidden=false;}
    }).catch(function(){shost.disabled=false; shost.textContent="Send my request"; var box=$("sentBox"); box.hidden=false; box.textContent="I couldn’t confirm that your request arrived. Try again, or copy your request below to share with the family.";showCopy(true);$("outWrap").hidden=false;});
  };}
  if($("awayFrom")){$("awayFrom").addEventListener("input",function(){$("awayFrom").dataset.auto="0";if($("awayTo")&&$("awayFrom").value)$("awayTo").min=$("awayFrom").value;});}
  if($("freq")){$("freq").addEventListener("change",function(){if($("awayWrap"))$("awayWrap").hidden=$("freq").value!=="While I'm away";syncAwayDates();updateSummary();});}
  if($("tm")){$("tm").addEventListener("change",function(){fieldErr("errDay","",$("tm"));$("err").textContent="";updateSummary();});}
  function venmoHref(){
    var user=String(C.venmo||"").replace(/^@+/,"");
    if(!/^[A-Za-z0-9_-]{1,30}$/.test(user)||!/[A-Za-z]/.test(user))return "";
    var name=selectedServiceLabel();
    var pNum=selectedServicePriceNum(),price=pNum>0?String(pNum):"";
    var note=(C.first?C.first+": ":"")+name;
    var q="txn=pay";
    if(price&&Number(price)>0)q+="&amount="+encodeURIComponent(price);
    if(note.trim())q+="&note="+encodeURIComponent(note.trim());
    return "https://venmo.com/"+encodeURIComponent(user)+"?"+q;
  }
  function syncVenmoPay(){var a=document.getElementById("venmoPay");var href=venmoHref();if(a&&href)a.href=href;}
  function syncRateHighlight(){
    var pickedList=selectedServiceNames();
    document.querySelectorAll(".rates li[data-svc]").forEach(function(li){li.classList.toggle("is-picked",pickedList.indexOf(li.getAttribute("data-svc"))>=0);});
  }
  if(sel){sel.addEventListener("change",function(){syncVenmoPay();syncRateHighlight();updateSummary();});}
  syncVenmoPay(); syncRateHighlight();
  // The first answer clears its own warning.
  [["nm","errNm"],["ct","errCt"],["addr","errAddr"],["petCount","errPet"],["note","errNote"]].forEach(function(p){var el=$(p[0]);if(el)el.addEventListener("input",function(){$("err").textContent="";if(el.value.trim())fieldErr(p[1],"",el);});});
  render(); showPicked(); syncJobs();
  if(C.inbox){jsonp({action:"busy"},function(r){if(r&&r.busy){busy=[];for(var i=0;i<r.busy.length;i++){var a=parseLocal(r.busy[i][0]),b=parseLocal(r.busy[i][1]);if(a&&b)busy.push([a,b]);}render();showPicked();}},8000);}
  else if(C.publish&&C.publish.book&&C.publish.slug){fetch(C.publish.book+"?busy="+encodeURIComponent(C.publish.slug)).then(function(r){return r.ok?r.json():null;}).then(function(r){if(r&&r.ok&&Array.isArray(r.busy)&&r.busy.length){busy=[];for(var i=0;i<r.busy.length;i++){var a=parseLocal(r.busy[i][0]),b=parseLocal(r.busy[i][1]);if(a&&b)busy.push([a,b]);}render();showPicked();}}).catch(function(){});}
  var sh=$("shareSite");
  if(sh){sh.setAttribute("data-label",sh.textContent||"Share this page");sh.onclick=function(){var u=location.href.split("#")[0];if(C.publicUrl&&(location.protocol==="file:"||location.protocol==="blob:"||location.protocol==="data:"||location.href==="about:srcdoc"))u=C.publicUrl;if(navigator.share){navigator.share({title:C.biz,text:C.biz+". Book a day online.",url:u}).catch(function(){});}else{copyPlain(u,sh);}};}
  document.querySelectorAll(".ba").forEach(function(ba){
    var r=ba.querySelector("input");
    function set(){ba.style.setProperty("--pos",r.value+"%");}
    r.addEventListener("input",set);set();
  });
  var hostReview=!!(C.publish&&C.publish.book&&C.publish.slug);
  function rvBuild(){
    var err=$("rvErr"); err.textContent="";
    var nm=$("rvName").value.trim(), tx=$("rvText").value.trim(), st=$("rvStars").value;
    if(!nm){err.textContent="Add your first name.";return null;}
    if(!tx){err.textContent="Write a line or two about the job.";return null;}
    var m="Review for "+C.biz+": "+st+" out of 5 stars. \""+tx+"\" - "+nm+" (OK to share on your website with my first name)";
    $("rvOut").value=m; if(!hostReview)$("rvOutWrap").hidden=false;
    return m;
  }
  var rt=$("sendRvText"), re=$("sendRvMail");
  if(rt){rt.onclick=function(){var m=rvBuild(); if(m){window.location.href="sms:"+C.phoneDigits+"?&body="+encodeURIComponent(m);}};}
  if(re){re.onclick=function(){
    var m=rvBuild(); if(!m)return;
    if(!hostReview){copyPlain(m,re);return;}
    var back=re.getAttribute("data-label"); re.disabled=true; re.textContent="Sending...";
    var stop=function(text){re.disabled=false; re.textContent=back; $("rvErr").textContent=text;};
    fetch(C.publish.book,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({kind:"review",slug:C.publish.slug,name:$("rvName").value.trim(),stars:Number($("rvStars").value),text:$("rvText").value.trim(),hp:($("rvHp")&&$("rvHp").value)||"",t:Date.now()-openedAt})}).then(function(r){return r.json();}).then(function(r){
      if(!r||!r.ok){stop((r&&r.message)||"I couldn’t send that. Please try again in a minute.");return;}
      var done=$("rvSent"); done.textContent="Thank you. "+(C.first?C.first+"’s parent":"The parent")+" will read it and decide if it goes on this page."; done.hidden=false;
      re.hidden=true; ["rvName","rvStars","rvText"].forEach(function(id){$(id).disabled=true;});
    }).catch(function(){stop("I couldn’t send that. Please try again in a minute.");});
  };}
  var dock=$("dock"), heroCta=$("heroCta"), booking=$("book");
  function upd(){
    if(!dock||!heroCta||!booking)return;
    var heroRect=heroCta.getBoundingClientRect(), bookRect=booking.getBoundingClientRect();
    // Measure this page's viewport, including inside the sandboxed phone preview.
    // Never show the dock before layout finishes, at the top of the page, while
    // the hero button is still visible, or while the booking form is on screen.
    var scrolled=(window.scrollY||document.documentElement.scrollTop||0)>20;
    var heroOffscreen=heroRect.height>0 && heroRect.bottom<=0;
    var bookOnscreen=bookRect.height>0 && bookRect.top<window.innerHeight && bookRect.bottom>0;
    dock.classList.toggle("show",scrolled && heroOffscreen && !bookOnscreen);
  }
  window.addEventListener("scroll",upd,{passive:true});
  window.addEventListener("resize",upd);
  window.addEventListener("load",upd);
  if(document.fonts&&document.fonts.ready)document.fonts.ready.then(upd);
  upd();
  function fitHero(){
    var h1=document.querySelector(".hero h1");
    if(!h1)return;
    var box=h1.parentElement;
    var boxCss=box?getComputedStyle(box):null;
    var width=box?box.clientWidth-parseFloat(boxCss.paddingLeft||0)-parseFloat(boxCss.paddingRight||0):0;
    if(!width)return;
    var words=String(h1.textContent||"").toUpperCase().split(/[^A-Z0-9&'\u2019\u2018]+/).filter(Boolean);
    if(!words.length)words=["X"];
    var probe=document.getElementById("hb-hero-probe");
    if(!probe){probe=document.createElement("span");probe.id="hb-hero-probe";probe.setAttribute("aria-hidden","true");probe.style.cssText="position:absolute;left:-9999px;top:0;visibility:hidden;white-space:nowrap;pointer-events:none;";document.body.appendChild(probe);}
    var cs=getComputedStyle(h1);
    probe.style.fontFamily=cs.fontFamily;probe.style.fontStyle=cs.fontStyle;probe.style.fontWeight=cs.fontWeight;probe.style.letterSpacing=cs.letterSpacing;probe.style.textTransform="uppercase";
    function widest(size){probe.style.fontSize=size+"px";var best=0;for(var i=0;i<words.length;i++){probe.textContent=words[i];var w=probe.getBoundingClientRect().width;if(w>best)best=w;}return best;}
    var min=15,max=84,lo=min,hi=max,best=min,mid;
    while(lo<=hi){mid=(lo+hi)>>1;if(widest(mid)<=width){best=mid;lo=mid+1;}else hi=mid-1;}
    h1.style.setProperty("font-size",best+"px","important");
    h1.style.setProperty("overflow-wrap","normal","important");
    h1.style.setProperty("word-break","normal","important");
    h1.style.setProperty("hyphens","manual","important");
    if(widest(best)>width+0.5){if(!h1.getAttribute("lang"))h1.setAttribute("lang","en");h1.style.setProperty("hyphens","auto","important");h1.style.setProperty("overflow-wrap","break-word","important");}
  }
  fitHero();
  window.addEventListener("resize",fitHero);
  window.addEventListener("load",fitHero);
  window.addEventListener("beforeprint",fitHero);
  if(document.fonts&&document.fonts.ready)document.fonts.ready.then(fitHero);
}

function esc(s){return String(s==null?"":s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&#39;");}

function priceNum(p){const t=String(p==null?"":p).trim().replace(/^\$\s*/,"").replace(/,/g,""); return /^-?\d+(\.\d+)?$/.test(t)?parseFloat(t):null;}

function fmtPrice(p){p=String(p||"").trim(); const n=priceNum(p); if(n===null)return p; const v=Math.round(n*100)/100; return v>0?"$"+v:"";}

function cleanPrice(p){p=String(p==null?"":p).trim(); const n=priceNum(p); if(n===null)return p; const v=Math.round(n*100)/100; return v>0?String(v):"";}

const RIGS={
  ember:{name:"Ember",c:"#FF5B14"},
  mower:{name:"Mower red",c:"#CF4335"},
  forest:{name:"Forest",c:"#245B45"},
  gold:{name:"Gold",c:"#F5B800"},
  cobalt:{name:"Cobalt",c:"#3E8BFF"},
  crimson:{name:"Crimson",c:"#FF3B30"},
  rose:{name:"Rose",c:"#F0568A"},
  violet:{name:"Violet",c:"#A78BFA"},
  teal:{name:"Teal",c:"#14B8A6"},
  lime:{name:"Lime",c:"#A3E635"}
};

const NOISE="url(\"data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='160' height='160'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='2' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 1 0 0 0 0 1 0 0 0 0 1 0 0 0 .55 0'/></filter><rect width='100%' height='100%' filter='url(%23n)'/></svg>\")";

const SITE_THEMES={
  hustle:{name:"Energy",blurb:"Mower red, charcoal, and a get-it-done attitude.",dark:true},
  neighbor:{name:"Neighbor",blurb:"Warm cream, forest green, and a welcoming feel.",dark:false},
  bold:{name:"Bold Block",blurb:"The original. Big, blocky, slashed lines.",dark:true},
  clean:{name:"Clean",blurb:"Light and calm, with room to breathe.",dark:false},
  paper:{name:"Paper",blurb:"A classic printed flyer. Serif headlines, neat prices.",dark:false},
  sport:{name:"Sport Stripe",blurb:"Fast stripes, numbered rows, tight and loud.",dark:true},
  friendly:{name:"Friendly",blurb:"Rounded, soft, and warm.",dark:false},
  midnight:{name:"Midnight",blurb:"Dark mode with a quiet glow.",dark:true},
  retro:{name:"Retro Badge",blurb:"Vintage sign-painter style, like a badge.",dark:false}
};

function siteTheme(id){if(!id||id==="energy")return "hustle";return SITE_THEMES[id]?id:"bold";}

function normalizeBrandStyle(s,raw=s){
  const legacy=!raw.theme||raw.theme==="energy";
  s.theme=siteTheme(raw.theme);
  if(legacy){
    Object.assign(s,{palette:"mower",paletteTouched:true,look:"night",sky:"dusk",art:"cine-dusk"});
    if(s.studio)s.studio=Object.assign({},s.studio,{rig:"mower",bg:s.studio.bg==="ink"?"ink":"dark",sky:"dusk",art:"brand-hustle"});
  }
  if(!RIGS[s.palette])s.palette=s.theme==="neighbor"?"forest":"mower";
  return s;
}

function dayCss(acc){const m=(h,k)=>"#"+[1,3,5].map(i=>Math.round(parseInt(h.slice(i,i+2),16)*(1-k)).toString(16).padStart(2,"0")).join("");const ink=m(acc,.42);
  return `
:root{--bg:#FBF8F2;--bg2:#F2EDE3;--card:#FFFFFF;--line:#E2DACB;--bone:#1D2226;--mute:#5C636A;--ink:${ink}}
h1,h2,h3{font-family:"Barlow",system-ui,sans-serif;font-style:normal;text-transform:none;font-weight:700;line-height:1.04;letter-spacing:-.015em}
.hero::after{background:linear-gradient(180deg,rgba(14,28,40,0) 0%,rgba(14,28,40,0) 34%,rgba(14,28,40,.36) 66%,rgba(14,28,40,.62) 100%)}
.hero h1{color:#fff;font-weight:800;line-height:.98;font-size:clamp(44px,12.5vw,92px);text-shadow:0 2px 22px rgba(10,22,34,.55)}
.hero .tag{color:#fff;border-left:0;padding-left:0;font-weight:500;text-shadow:0 1px 14px rgba(10,22,34,.6)}
.hero .meta{color:#fff;text-shadow:0 1px 12px rgba(10,22,34,.6)}
section h2{font-weight:800;font-size:clamp(36px,9vw,54px)}
.std h3{font-weight:800;font-size:clamp(26px,6.5vw,34px)}
.std div{border-left:0;border-top:4px solid var(--accent);padding:14px 0 0}
.btn,.venmo{clip-path:none;border-radius:999px;font-family:"Barlow",system-ui,sans-serif;font-style:normal;font-weight:700;text-transform:none;font-size:20px;letter-spacing:0}
.btn.alt{background:var(--bone);color:var(--bg)}
.hazard{height:6px;background:var(--accent)}
.rates .p{font-family:"Barlow",system-ui,sans-serif;font-style:normal;font-weight:800;font-size:32px;color:var(--ink)}
.panel{border-radius:18px;box-shadow:0 10px 34px rgba(60,50,30,.1)}
.panel::before{display:none}
.q b{clip-path:none;border-radius:50%;font-family:"Barlow",system-ui,sans-serif;font-style:normal;font-weight:800;font-size:20px}
.q span,.cal-head strong,.rwho{font-family:"Barlow",system-ui,sans-serif;font-style:normal;text-transform:none;font-weight:700}
.q span{font-size:24px}.cal-head strong{font-size:21px}.rwho{font-size:18px}
.cal-head button,.day{border-radius:12px}
.day:disabled{color:#9AA0A6}
label{color:var(--bone)}
input,select,textarea{border-radius:12px;background:#fff}
.mono{clip-path:none;border-radius:50%;font-family:"Barlow",system-ui,sans-serif;font-style:normal;font-weight:800;font-size:46px}
.dock{background:rgba(251,248,242,.95)}
.rev{border-radius:14px;border-left:1px solid var(--line);border-top:5px solid var(--accent)}
.ba{border-radius:16px}.ba .kn{clip-path:none;border-radius:999px}
.ba .tg{border-radius:999px;font-family:"Barlow",system-ui,sans-serif;font-style:normal;text-transform:none;font-weight:700;font-size:15px}
.err{color:#B3261E}
.flake{fill:#BFD6EA}
.how b{clip-path:none;border-radius:50%;font-family:"Barlow",system-ui,sans-serif;font-style:normal;font-weight:800;font-size:20px}
.promise{border-radius:14px;border-left:1px solid var(--line);border-top:5px solid var(--accent)}
.season{border-radius:14px;box-shadow:0 10px 30px rgba(60,50,30,.08)}
.season .p{font-family:"Barlow",system-ui,sans-serif;font-style:normal;font-weight:800;font-size:34px;color:var(--ink)}
`;}

function themeCss(id,acc){const m=(h,k)=>"#"+[1,3,5].map(i=>Math.round(parseInt(h.slice(i,i+2),16)*(1-k)).toString(16).padStart(2,"0")).join("");const ink=m(acc,.42);
  const blocks={
clean:`
:root{--bg:#FFFFFF;--bg2:#F4F4F0;--card:#FFFFFF;--line:#E5E5DE;--bone:#191C1E;--mute:#68707A;--ink:#191C1E}
body{font-size:17px;line-height:1.65}
h1,h2,h3{font-family:"Barlow",system-ui,sans-serif;font-style:normal;text-transform:none;font-weight:600;letter-spacing:-.01em;line-height:1.12}
.hero{min-height:520px}
.hero::after{background:linear-gradient(180deg,rgba(10,14,18,0) 0%,rgba(10,14,18,0) 34%,rgba(10,14,18,.36) 66%,rgba(10,14,18,.62) 100%)}
.hero-in{text-align:center;padding-bottom:58px}
.hero h1{color:#fff;font-weight:600;font-size:clamp(40px,11vw,68px);text-shadow:0 2px 20px rgba(10,22,34,.45)}
.hero .tag{color:#fff;border-left:0;padding-left:0;margin:16px auto 24px;max-width:34ch;text-shadow:0 1px 12px rgba(10,22,34,.5)}
.cta{justify-content:center}
.meta{justify-content:center;color:#fff;text-shadow:0 1px 10px rgba(10,22,34,.5)}
.hazard{height:1px;background:var(--line)}
section{padding:56px 22px 8px}
section h2{font-size:14px;font-weight:700;letter-spacing:.24em;text-transform:uppercase;color:var(--mute);margin-bottom:22px}
.std{gap:22px}
.std div{border-left:0;border-top:1px solid var(--line);padding:16px 0 0}
.std h3{font-size:22px}
.btn,.venmo{clip-path:none;border-radius:8px;font-family:"Barlow",system-ui,sans-serif;font-style:normal;font-weight:600;text-transform:none;font-size:17px;letter-spacing:0;padding:0 24px;min-height:50px}
.btn.alt{background:var(--bg2);color:var(--bone);border:1px solid var(--line)}
.rates li{padding:15px 0}
.rates .p{font-family:"Barlow",system-ui,sans-serif;font-style:normal;font-weight:600;font-size:21px;color:var(--bone)}
.panel{border-radius:10px;box-shadow:0 8px 28px rgba(25,28,30,.07)}
.panel::before{display:none}
.q b{clip-path:none;border-radius:50%;font-family:"Barlow",system-ui,sans-serif;font-style:normal;font-weight:700;font-size:18px}
.q span,.cal-head strong,.rwho{font-family:"Barlow",system-ui,sans-serif;font-style:normal;text-transform:none;font-weight:600}
.q span{font-size:22px}.cal-head strong{font-size:19px}.rwho{font-size:16px}
.cal-head button,.day{border-radius:8px}
.day:disabled{color:#A8ADB3}
label{color:var(--bone)}
input,select,textarea{border-radius:8px;background:#fff}
.mono{clip-path:none;border-radius:10px;font-family:"Barlow",system-ui,sans-serif;font-style:normal;font-weight:600;font-size:44px}
.dock{background:rgba(255,255,255,.94);border-top:1px solid var(--line)}
.rev{border-radius:10px;border-left:1px solid var(--line);border-top:4px solid var(--accent)}
.ba{border-radius:10px}.ba .kn{clip-path:none;border-radius:999px}
.ba .tg{border-radius:999px;font-family:"Barlow",system-ui,sans-serif;font-style:normal;text-transform:none;font-weight:600;font-size:14px}
.err{color:#B3261E}
.flake{fill:#BFD6EA}
.how b{clip-path:none;border-radius:50%;font-family:"Barlow",system-ui,sans-serif;font-style:normal;font-weight:700;font-size:18px}
.promise{border-radius:10px;border-left:1px solid var(--line);border-top:4px solid var(--accent)}
.season{border-radius:10px}
.season .p{font-family:"Barlow",system-ui,sans-serif;font-style:normal;font-weight:600;font-size:26px;color:var(--bone)}
.sent{border-radius:10px}`,
paper:`
:root{--bg:#F7F1E3;--bg2:#EFE6CF;--card:#FFFDF6;--line:#D8CBB0;--bone:#2B2118;--mute:#7A6A52;--ink:${ink}}
body{font-family:Georgia,"Times New Roman",serif;font-size:17px;line-height:1.6}
h1,h2,h3{font-family:Georgia,"Times New Roman",serif;font-style:normal;text-transform:none;font-weight:700;letter-spacing:0;line-height:1.05}
.hero{min-height:560px}
.hero::after{background:linear-gradient(180deg,rgba(30,20,8,0) 0%,rgba(30,20,8,0) 34%,rgba(30,20,8,.38) 66%,rgba(30,20,8,.62) 100%)}
.hero-in{text-align:center}
.hero h1{color:#fff;font-size:clamp(40px,11vw,72px);text-shadow:0 2px 18px rgba(30,20,8,.55)}
.hero .tag{color:#fff;border-left:0;padding-left:0;margin:16px auto 24px;font-style:italic;text-shadow:0 1px 12px rgba(30,20,8,.55)}
.cta{justify-content:center}
.meta{justify-content:center;color:#fff;text-shadow:0 1px 10px rgba(30,20,8,.55)}
.hazard{height:5px;background:transparent;border-top:3px solid var(--bone);border-bottom:1px solid var(--bone)}
section{padding:52px 22px 8px}
section h2{font-size:clamp(30px,7.5vw,42px);text-align:center;margin-bottom:20px}
.std div{border-left:0;border-top:4px double var(--line);padding:14px 0 0;text-align:center}
.std h3{font-size:24px}
.rates{border-top:3px double var(--line)}
@media(min-width:680px){.rates{display:grid;grid-template-columns:1fr 1fr;column-gap:40px}}
.rates li{border-bottom:1px dotted var(--mute);padding:13px 0}
.rates .n{font-size:18px}
.rates .p{font-family:Georgia,"Times New Roman",serif;font-style:italic;font-weight:700;font-size:23px;color:var(--ink)}
.btn,.venmo{clip-path:none;border-radius:2px;font-family:Georgia,"Times New Roman",serif;font-style:normal;font-weight:700;text-transform:uppercase;font-size:16px;letter-spacing:.12em;padding:0 26px;min-height:52px}
.btn.alt{background:var(--card);color:var(--bone);border:1px solid var(--bone)}
.panel{border-radius:2px;box-shadow:none;text-align:left}
.panel::before{display:none}
.q b{clip-path:none;border-radius:50%;font-family:Georgia,"Times New Roman",serif;font-style:normal;font-weight:700;font-size:19px}
.q span,.cal-head strong,.rwho{font-family:Georgia,"Times New Roman",serif;font-style:normal;text-transform:none;font-weight:700}
.q span{font-size:23px}.cal-head strong{font-size:20px}.rwho{font-size:17px}
.cal-head button,.day{border-radius:2px}
.day:disabled{color:#B4A888}
label{color:var(--bone)}
input,select,textarea{border-radius:2px;background:#FFFDF6}
.mono{clip-path:none;border-radius:2px;font-family:Georgia,"Times New Roman",serif;font-style:normal;font-weight:700;font-size:44px}
.dock{background:rgba(247,241,227,.96)}
.rev{border-radius:2px}
.ba{border-radius:2px}.ba .kn{clip-path:none;border-radius:2px}
.ba .tg{font-family:Georgia,"Times New Roman",serif;font-style:italic;text-transform:none;font-size:15px}
.err{color:#A02A20}
.flake{fill:#BFD6EA}
.how b{clip-path:none;border-radius:50%;font-family:Georgia,"Times New Roman",serif;font-style:normal;font-size:19px}
.promise{border-radius:2px;border-left:1px solid var(--line);border-top:4px double var(--accent)}
.season{border-radius:2px}
.season .p{font-family:Georgia,"Times New Roman",serif;font-style:italic;font-weight:700;font-size:26px;color:var(--ink)}`,
sport:`
:root{--bg:#0C0E11;--bg2:#12151A;--card:#151920;--line:#262C35}
h1,h2,h3{font-style:normal;letter-spacing:.01em}
.hero{min-height:600px}
.hero h1{font-style:normal}
.hazard{height:12px;background:repeating-linear-gradient(90deg,var(--accent) 0 44px,transparent 44px 56px,rgba(255,255,255,.16) 56px 64px,transparent 64px 76px)}
section{padding:40px 22px 4px}
section h2{font-size:clamp(40px,10vw,60px);border-left:12px solid var(--accent);padding-left:16px;line-height:.95}
.std{gap:18px}
.std div{border-left:8px solid var(--accent);padding-left:14px}
.std h3{font-style:normal;font-size:clamp(28px,7vw,38px)}
.btn,.venmo{clip-path:none;border-radius:0;font-style:normal}
.rates{counter-reset:row;border-top:2px solid var(--line)}
.rates li{counter-increment:row;padding:11px 0;align-items:center}
.rates li::before{content:counter(row,decimal-leading-zero);font-family:var(--display);font-style:normal;font-weight:900;font-size:19px;color:var(--accent);flex:none;width:38px}
.rates .n{font-size:18.5px}
.rates .p{font-style:normal;font-size:34px}
.panel{border-radius:0}
.panel::before{width:120px;height:6px}
.q b{clip-path:none;border-radius:0;font-style:normal}
.q span,.cal-head strong{font-style:normal}
.cal-head button,.day{border-radius:0}
.mono{clip-path:none;border-radius:0;font-style:normal}
.how b{clip-path:none;border-radius:0;font-style:normal}
.rev{border-radius:0}
.ba{border-radius:0}.ba .kn{clip-path:none;border-radius:0}
.ba .tg{font-style:normal}
.season{border-radius:0}
.promise{border-left-width:8px}`,
friendly:`
:root{--bg:#FFFBF5;--bg2:#FFF1DC;--card:#FFFFFF;--line:#F0DFC6;--bone:#33261A;--mute:#8A7360;--ink:#33261A}
body{font-size:17.5px;line-height:1.6}
h1,h2,h3{font-family:"Barlow",system-ui,sans-serif;font-style:normal;text-transform:none;font-weight:800;letter-spacing:0;line-height:1.08}
.hero{min-height:560px}
.hero::after{background:linear-gradient(180deg,rgba(60,32,4,0) 0%,rgba(60,32,4,0) 34%,rgba(60,32,4,.36) 66%,rgba(60,32,4,.6) 100%)}
.hero h1{color:#fff;font-size:clamp(42px,12vw,76px);text-shadow:0 3px 18px rgba(80,40,0,.45)}
.hero .tag{color:var(--bone);border-left:0;padding:8px 16px;background:var(--card);border-radius:999px;display:inline-block;text-shadow:none;box-shadow:0 4px 14px rgba(60,32,4,.18)}
.hazard{height:0;background:none;border-top:4px dashed var(--accent)}
section{padding:54px 22px 8px}
section h2{font-size:clamp(30px,8vw,42px);margin-bottom:20px}
.std{gap:16px}
.std div{border-left:0;background:var(--card);border:1px solid var(--line);border-radius:20px;padding:18px;box-shadow:0 10px 24px rgba(190,130,60,.10)}
.std h3{font-size:23px}
.btn,.venmo{clip-path:none;border-radius:999px;font-family:"Barlow",system-ui,sans-serif;font-style:normal;font-weight:700;text-transform:none;font-size:18px;letter-spacing:0;min-height:54px;padding:0 28px}
.btn.alt{background:var(--bg2);color:var(--bone)}
.rates li{padding:17px 2px;border-bottom:2px dashed var(--line)}
.rates .p{font-family:"Barlow",system-ui,sans-serif;font-style:normal;font-weight:800;font-size:25px;color:var(--bone)}
.panel{border-radius:24px;box-shadow:0 14px 34px rgba(190,130,60,.13)}
.panel::before{display:none}
.q b{clip-path:none;border-radius:50%;font-family:"Barlow",system-ui,sans-serif;font-style:normal;font-weight:800;font-size:19px}
.q span,.cal-head strong,.rwho{font-family:"Barlow",system-ui,sans-serif;font-style:normal;text-transform:none;font-weight:800}
.q span{font-size:23px}.cal-head strong{font-size:20px}.rwho{font-size:17px}
.cal-head button{border-radius:14px}
.day{border-radius:14px}
.day:disabled{color:#C4AE97}
label{color:var(--bone)}
input,select,textarea{border-radius:16px;background:#fff;border-width:2px}
.mono{clip-path:none;border-radius:50%;font-family:"Barlow",system-ui,sans-serif;font-style:normal;font-weight:800;font-size:42px}
.dock{background:rgba(255,251,245,.95)}
.rev{border-radius:20px;border-left:1px solid var(--line);border-top:5px solid var(--accent)}
.ba{border-radius:20px}.ba .kn{clip-path:none;border-radius:999px}
.ba .tg{border-radius:999px;font-family:"Barlow",system-ui,sans-serif;font-style:normal;text-transform:none;font-weight:700;font-size:14px}
.err{color:#B3261E}
.flake{fill:#BFD6EA}
.how b{clip-path:none;border-radius:50%;font-family:"Barlow",system-ui,sans-serif;font-style:normal;font-weight:800;font-size:19px}
.promise{border-radius:20px;border-left:1px solid var(--line);border-top:5px solid var(--accent)}
.season{border-radius:20px}
.season .p{font-family:"Barlow",system-ui,sans-serif;font-style:normal;font-weight:800;font-size:28px;color:var(--bone)}
.sent{border-radius:16px}`,
midnight:`
:root{--bg:#060809;--bg2:#0A0D10;--card:#0E1318;--line:#223040;--bone:#EDF2F5;--mute:#93A1AD}
h1,h2,h3{font-style:normal;letter-spacing:.01em}
.hero h1{font-style:normal}
.hazard{height:2px;background:var(--accent);box-shadow:0 0 14px var(--accent),0 0 4px var(--accent)}
section{padding:52px 22px 8px}
section h2{font-size:clamp(38px,9.5vw,58px)}
.std div{border-left:2px solid var(--accent);box-shadow:-8px 0 16px -10px var(--accent)}
.btn,.venmo{clip-path:none;border-radius:10px;font-style:normal;box-shadow:0 0 20px color-mix(in srgb,var(--accent) 40%,transparent)}
.btn.alt{background:var(--card);color:var(--bone);border:1px solid var(--line);box-shadow:none}
.rates{display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:12px;border-top:0}
.rates li{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:16px;flex-direction:column;align-items:flex-start;gap:4px}
.rates .p{font-style:normal;font-size:30px;text-align:left;max-width:none}
.panel{border-radius:14px}
.panel::before{box-shadow:0 0 10px var(--accent)}
.q b{clip-path:none;border-radius:8px;font-style:normal}
.q span,.cal-head strong{font-style:normal}
.cal-head button,.day{border-radius:8px}
.day:disabled{color:#4A5866}
input,select,textarea{border-radius:10px;background:#0A0D10}
.mono{clip-path:none;border-radius:12px;font-style:normal}
.dock{background:rgba(6,8,9,.94)}
.rev{border-radius:12px}
.ba{border-radius:12px}.ba .kn{clip-path:none;border-radius:10px}
.how b{clip-path:none;border-radius:8px;font-style:normal}
.promise{border-radius:12px}
.season{border-radius:12px}
.sent{border-radius:12px}`,
retro:`
:root{--bg:#F6EDD8;--bg2:#EEE0BE;--card:#FFF9EA;--line:#D3BE96;--bone:#26324B;--mute:#7C6A4F;--ink:#26324B}
body{font-size:17px;line-height:1.6}
h1,h2,h3{font-family:Georgia,"Times New Roman",serif;font-style:normal;text-transform:none;font-weight:700;line-height:1.08}
.hero{min-height:600px}
.hero::after{background:linear-gradient(180deg,rgba(20,16,8,.04) 0%,rgba(20,16,8,.16) 55%,rgba(20,16,8,.42) 100%)}
.hero-in{width:calc(100% - 40px);max-width:640px;margin:0 auto 54px;background:#FFF9EA;color:#26324B;border:3px double #26324B;outline:1px solid #26324B;outline-offset:5px;border-radius:4px;padding:28px 24px 30px;text-align:center;box-shadow:0 14px 34px rgba(30,22,8,.35)}
.hero h1{color:#26324B;font-size:clamp(36px,9.5vw,58px);text-shadow:none}
.hero .tag{color:#26324B;border-left:0;padding-left:0;margin:12px auto 20px;font-style:italic;text-shadow:none}
.cta{justify-content:center}
.meta{justify-content:center;color:#26324B;text-shadow:none}
.hazard{height:0;background:none;border-top:2px dashed var(--mute)}
section{padding:50px 22px 8px}
section h2{font-size:clamp(28px,7.5vw,40px);text-align:center;margin-bottom:22px}
.std div{border-left:0;border-top:3px double var(--line);padding:14px 0 0;text-align:center}
.std h3{font-size:23px}
.btn,.venmo{clip-path:none;border-radius:4px;font-family:Georgia,"Times New Roman",serif;font-style:normal;font-weight:700;text-transform:uppercase;letter-spacing:.1em;font-size:15.5px;padding:0 24px;min-height:52px}
.btn.alt{background:var(--card);color:var(--bone);border:1.5px solid var(--bone)}
.rates{border-top:3px double var(--line)}
.rates li{padding:14px 0;align-items:center}
.rates .n{font-family:Georgia,"Times New Roman",serif;font-size:18.5px}
.rates .p{font-family:Georgia,"Times New Roman",serif;font-style:normal;font-weight:700;font-size:21px;color:var(--accent);border:2px solid var(--accent);border-radius:4px;padding:3px 10px;transform:rotate(-3deg);background:rgba(255,249,234,.6);max-width:none}
.panel{border-radius:4px;border:3px double var(--line);box-shadow:none}
.panel::before{display:none}
.q b{clip-path:none;border-radius:50%;font-family:Georgia,"Times New Roman",serif;font-style:normal;font-weight:700;font-size:19px}
.q span,.cal-head strong,.rwho{font-family:Georgia,"Times New Roman",serif;font-style:normal;text-transform:none;font-weight:700}
.q span{font-size:23px}.cal-head strong{font-size:20px}.rwho{font-size:17px}
.cal-head button,.day{border-radius:4px}
.day:disabled{color:#B7A67F}
label{color:var(--bone)}
input,select,textarea{border-radius:4px;background:#FFF9EA}
.mono{clip-path:none;border-radius:50%;font-family:Georgia,"Times New Roman",serif;font-style:normal;font-weight:700;font-size:40px}
.dock{background:rgba(246,237,216,.96)}
.rev{border-radius:4px}
.ba{border-radius:4px}.ba .kn{clip-path:none;border-radius:4px}
.ba .tg{font-family:Georgia,"Times New Roman",serif;font-style:italic;text-transform:none;font-size:15px}
.err{color:#A02A20}
.flake{fill:#9FB6C9}
.how b{clip-path:none;border-radius:50%;font-family:Georgia,"Times New Roman",serif;font-style:normal;font-size:19px}
.promise{border-radius:4px;border:3px double var(--line)}
.season{border-radius:4px}
.season .p{font-family:Georgia,"Times New Roman",serif;font-style:normal;font-weight:700;font-size:26px;color:var(--accent)}
.sent{border-radius:4px}`
  };
  const onInk = typeof accentInkFor === "function" ? accentInkFor(acc) : "#FFFFFF";
  if(id==="hustle")return "\n/* hb-theme:hustle */"+`
:root{--bg:#20262C;--bg2:#273038;--card:#2F3A44;--line:rgba(255,255,255,.12);--bone:#F6F4EF;--mute:#B8C2CC;--on:${onInk}}
.hero{background:var(--bg)}
.hero::after{background:linear-gradient(180deg,rgba(32,38,44,.08) 0%,rgba(32,38,44,0) 38%,rgba(32,38,44,.65) 74%,#20262C 100%)}
.hazard{height:2px;background:linear-gradient(90deg,transparent,color-mix(in srgb,var(--accent) 45%,var(--line)),transparent)}
.dock{background:rgba(32,38,44,.96)}
`;
  if(id==="neighbor")return "\n/* hb-theme:neighbor */"+dayCss(acc)+`
:root{--bg:#FBF8F2;--bg2:#EDF1E8;--card:#FFFFFF;--line:#DCE2D7;--bone:#203B30;--mute:#4F6358;--ink:#203B30;--on:${onInk}}
.hero{min-height:0;background:var(--bg)}
.hero img.scene{position:relative;inset:auto;width:100%;height:auto;aspect-ratio:16/9;object-fit:cover;object-position:center;-webkit-mask-image:none;mask-image:none;z-index:0}
.hero::after{display:none}.hero-in{position:relative;margin:0 auto;padding:20px 22px 24px;width:100%}
.hero h1{color:var(--bone);text-shadow:none;font-size:clamp(30px,7.6vw,56px);line-height:1.04}
.hero .tag,.hero .meta{color:var(--mute);text-shadow:none}.hero .tag{margin:10px 0 18px}
.hero.pethead,.hero.pethead .hero-in,.petbar{background:var(--bg)}
.hero.pethead h1,.hero.pethead .tag,.petbar .meta{color:var(--bone)}
.btn,.venmo{color:${onInk}}.btn.alt{color:var(--bg)}
.hazard{height:2px;background:linear-gradient(90deg,transparent,color-mix(in srgb,var(--accent) 32%,var(--line)),transparent)}.rates .n{min-width:0;overflow-wrap:anywhere}.rates .p{font-size:26px}
@media(max-width:480px){.hero-in{padding:24px 20px}.rates .p{font-size:24px}}
`;
  return "\n/* hb-theme:"+id+" */"+(blocks[id]||"");
}

function typeInfo(type){
  const all={
    lawn:{label:"Lawn care",target:"yard",right:"Straight lines. Clean edges. No shortcuts.",emoji:"🌿",color:"#1F6B3A",biz:"Lawn Co.",tag:"Straight lines. Clean edges. Done right."},
    snow:{label:"Snow shoveling",target:"driveway",right:"Driveways, sidewalks, and steps. Cleared edge to edge.",emoji:"❄️",color:"#1C3D5A",biz:"Snow Removal",tag:"Up before the sun. Your driveway’s clear before you are."},
    both:{label:"Lawn care and snow removal",target:"property",right:"Straight lines and clean edges, any season.",emoji:"🌦️",color:"#243044",biz:"Yard and Snow Co.",tag:"Every season. Handled."},
    pet:{label:"Pet care",target:"pet",right:"Gentle, on time, and I tell a parent how it went.",emoji:"🐶",color:"#0F6E6A",biz:"Pet Care",tag:"Walks, water, and a note when I’m done."},
    odd:{label:"Yard help",target:"yard",right:"I do the chore you asked for, and I leave it tidy.",emoji:"🧰",color:"#8A5A12",biz:"Yard Help",tag:"Odd jobs. Done right."},
    wash:{label:"Car washing",target:"car",right:"Soap, rinse, and a dry towel.",emoji:"🚗",color:"#1D4E89",biz:"Car Wash",tag:"Clean cars. Careful hands."},
    help:{label:"Parent’s helper",target:"family",right:"A parent is home and in charge. I help with the little jobs.",emoji:"🤝",color:"#8E3A56",biz:"Helper",tag:"I help while a parent is home."},
    tutor:{label:"Reading buddy",target:"reader",right:"We read together. A parent stays nearby.",emoji:"📚",color:"#4C3A8A",biz:"Reading Buddy",tag:"Let’s read. A parent is nearby."},
    sit:{label:"Babysitting",target:"visit",right:"A parent is home. I help with play, snacks, and bedtime.",emoji:"🧸",color:"#C46A3A",biz:"Babysitting",tag:"Play, snacks, and bedtime. A parent is home."},
    prep:{label:"Yard Cleanup / Winter Prep",target:"yard",right:"Leaves cleared and edges tidied.",emoji:"🍂",color:"#3E5C3A",biz:"Yard Cleanup",tag:"Leaves cleared. Yard refreshed."},
    other:{label:"Neighborhood help",target:"job",right:"I show up, do the job, and a parent confirms it.",emoji:"✨",color:"#3D6B16",biz:"Help",tag:"Tell me the job. I’ll show up."}
  };
  const info=all[type]||all.other;
  if(type==="prep"&&!(typeof snowSeasonNow==="function"&&snowSeasonNow()))return Object.assign({},info,{label:"Yard cleanup"});
  return info;
}

const PET_ART={
  dog:{file:"pet-dog.webp",alt:"A beagle puppy"},
  cat:{file:"pet-cat.webp",alt:"An orange tabby cat"},
  fish:{file:"pet-fish.webp",alt:"A goldfish"},
  bird:{file:"pet-bird.webp",alt:"A green parakeet"},
  small:{file:"pet-small.webp",alt:"A hamster"}
};

function petSrc(file, publicUrl){
  const v5Pet={
    "pet-hero.webp":"/assets/v5/pet.jpg",
    "pet-hero-cat.webp":"/assets/v5/pet-cat.jpg",
    "pet-hero-fish.webp":"/assets/v5/pet-fish.jpg",
    "pet-hero-bird.webp":"/assets/v5/pet-bird.jpg",
    "pet-hero-small.webp":"/assets/v5/pet-small.jpg",
    "pet-hero-both.webp":"/assets/v5/pet-both.jpg",
    "pet-dog.webp":"/assets/v5/pet.jpg",
    "pet-cat.webp":"/assets/v5/pet-cat.jpg",
    "pet-fish.webp":"/assets/v5/pet-fish.jpg",
    "pet-bird.webp":"/assets/v5/pet-bird.jpg",
    "pet-small.webp":"/assets/v5/pet-small.jpg"
  };
  const mapped=v5Pet[file];
  if(publicUrl){
    try{
      const host=new URL(publicUrl).hostname;
      const origin=/(^|\.)hustlebuilder\.org$/i.test(host)?"https://hustlebuilder.org":new URL(publicUrl).origin;
      return origin+(mapped||("/assets/pets/"+file));
    }catch(e){}
  }
  return mapped||("assets/pets/"+file);
}

function petFace(kind, label, opt){
  opt=opt||{};
  const name=label||(PET_ART[kind]&&PET_ART[kind].alt)||"Small animal";
  const lazy=opt.lazy?' loading="lazy"':'';
  if(!PET_ART[kind])return `<span class="petemoji" role="img" aria-label="${esc(name)}">🐹</span>`;
  return `<img src="${esc(petSrc(PET_ART[kind].file, opt.root))}" alt="${esc(name)}" width="400" height="400"${lazy} decoding="async">`;
}

function petPortrait(kind, label, opt){
  return `<figure>${petFace(kind, label, opt)}<figcaption>${esc(label)}</figcaption></figure>`;
}

function petHeroPick(pets){
  const order=["dog","cat","fish","bird","small"];
  const files={dog:"pet-hero.webp",cat:"pet-hero-cat.webp",fish:"pet-hero-fish.webp",bird:"pet-hero-bird.webp",small:"pet-hero-small.webp",both:"pet-hero-both.webp"};
  const alts={
    dog:"A friendly golden retriever sitting in a fenced backyard beside a walking leash",
    cat:"An orange tabby cat sitting on a knit blanket on a living room armchair by a window",
    fish:"A goldfish swimming in a bright glass tank near a sunlit window",
    bird:"A green parakeet perched inside a sunlit home",
    small:"A hamster exploring a clean habitat in natural daylight",
    both:"A golden retriever sitting on a living room rug with an orange tabby cat perched on the sofa nearby"
  };
  const ids=[];
  (Array.isArray(pets)?pets:[]).forEach(function(raw){
    const id=String(raw||"");
    if(order.indexOf(id)>=0&&ids.indexOf(id)<0)ids.push(id);
  });
  ids.sort(function(a,b){return order.indexOf(a)-order.indexOf(b);});
  if(!ids.length||(ids.length===1&&ids[0]==="dog"))return {kind:"photo",id:"dog",file:files.dog,alt:alts.dog};
  if(ids.length===1)return {kind:"photo",id:ids[0],file:files[ids[0]],alt:alts[ids[0]]};
  if(ids.length===2&&ids.indexOf("dog")>=0&&ids.indexOf("cat")>=0)return {kind:"photo",id:"both",file:files.both,alt:alts.both};
  return {kind:"collage",ids:ids.slice(0,5)};
}

function petHero(publicUrl, pets){
  const pick=petHeroPick(pets);
  if(pick.kind==="collage"){
    const labels={dog:"A beagle puppy",cat:"An orange tabby cat",fish:"A goldfish",bird:"A green parakeet",small:"A hamster"};
    const label=pick.ids.map(function(id){return labels[id]||"Pet";}).join(" and ");
    const n=pick.ids.length>3?2:pick.ids.length;
    const cells=pick.ids.map(function(id){
      const art=PET_ART[id];
      if(!art)return "";
      return '<img src="'+esc(petSrc(art.file, publicUrl))+'" alt="" width="400" height="400">';
    }).join("");
    return '<div class="scene pthero pthero-set" style="--pet-n:'+n+'" role="img" aria-label="'+esc(label)+'">'+cells+'</div>';
  }
  return '<img class="scene pthero" src="'+esc(petSrc(pick.file, publicUrl))+'" alt="'+esc(pick.alt)+'" width="1280" height="720" decoding="async">';
}

function jobSrc(file, publicUrl){
  const refreshed={"prep.webp":"prep","wash.webp":"wash","wash-hero.webp":"wash","help.webp":"help","help-hero.webp":"help","tutor.webp":"tutor","tutor-hero.webp":"tutor","other.webp":"other","other-hero.webp":"other","sit.webp":"sit","sit-hero.webp":"sit"}[file];
  if(refreshed){let root="";try{root=publicUrl?new URL(publicUrl).origin:"";}catch(e){}return root+"/assets/refresh/"+refreshed+".webp";}
  if(publicUrl){
    try{
      const host=new URL(publicUrl).hostname;
      const origin=/(^|\.)hustlebuilder\.org$/i.test(host)?"https://hustlebuilder.org":new URL(publicUrl).origin;
      return origin+"/assets/jobs/"+file;
    }catch(e){}
  }
  return "assets/jobs/"+file;
}

function brandArt(type,mode,publicUrl){
  if(mode&&mode!=="hustle"&&mode!=="neighbor")return "";
  let root="";
  if(publicUrl){try{const u=new URL(publicUrl);root=/(^|\.)hustlebuilder\.org$/i.test(u.hostname)?"https://hustlebuilder.org":u.origin;}catch(e){root="";}}
  const v5Alts={
    lawn:"A push mower parked beside a freshly mowed neighborhood lawn",
    snow:"A snow shovel leaning against brick steps beside a freshly shoveled driveway",
    both:"A push lawn mower, worn work gloves, and a snow shovel ready in an open garage doorway",
    prep:"Brown paper lawn bags, a metal leaf rake, and work gloves in a neighborhood yard",
    wash:"A clean charcoal hatchback parked on a damp driveway beside a soapy bucket and hose",
    help:"Brown paper grocery bags and a canvas tote on a neighborhood front porch step",
    tutor:"An open book, spiral notebook, and pencils on an oak table beside a sunlit window",
    sit:"Natural wooden toy blocks, board books, and a knit bear on a living room rug",
    odd:"An open scuffed red metal toolbox, hammer, wrench, and work gloves on a garage workbench",
    other:"An olive canvas utility tote with work gloves, brush, and hand tools on a backyard bench"
  };
  if(v5Alts[type]){
    return `<img class="scene" src="${esc(root+"/assets/v5/"+type+".jpg")}" alt="${v5Alts[type]}" width="1280" height="720" decoding="async">`;
  }
  return "";
}

function bannerArt(type, art, pets, publicUrl, mode){
  const branded=brandArt(type,mode,publicUrl);if(branded)return branded;
  if(type==="pet")return petHero(publicUrl, pets);
  if(type==="prep"){
    const file=globalThis.HB_SEASON_FILE;
    if(!file||!(typeof snowSeasonNow==="function"&&snowSeasonNow()))return `<img class="scene" src="${esc(jobSrc("prep.webp", publicUrl))}" alt="Fallen autumn leaves and a rake on a lawn at sunset" width="1280" height="720" decoding="async">`;
    return sceneArt("both", art);
  }
  if(type==="lawn"||type==="snow"||type==="both")return sceneArt(type, art);
  if(JOB_HERO[type])return jobHero(type, publicUrl);
  const info=typeInfo(type);
  return `<svg class="scene" viewBox="0 0 800 460" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><rect width="800" height="460" fill="${info.color}"/><text x="70" y="270" font-size="150">${info.emoji}</text></svg>`;
}

function heroFitPx(name, boxPx){
  var words=String(name||"").toUpperCase().split(/[^A-Z0-9&'\u2019\u2018]+/).filter(Boolean);
  var longest=words.reduce(function(n,w){return Math.max(n,w.length);},1);
  var box=Math.max(120, Number(boxPx)||346);
  var size=Math.floor(box/(longest*0.82));
  if(size<15)return 15;
  if(size>84)return 84;
  return size;
}

function siteMainBrowserSource(){
  const src=siteMain.toString();
  // Wrangler/esbuild keepNames rewrites nested functions to call __name().
  // Published pages serialize siteMain into the browser, where that helper
  // does not exist unless we emit it with the function.
  const helper=src.includes("__name(")?'var __name=function(target,value){try{Object.defineProperty(target,"name",{value:value,configurable:true})}catch(e){}return target;};':"";
  return helper+"("+src+")();";
}

function genSite(c){
  c=normalizeBrandStyle(Object.assign({},c));
  const day=c.look==="day";
  const rig=RIGS[c.palette]||RIGS.mower;
  const th=siteTheme(c.theme);
  const metaBg=({hustle:"#20262C",clean:"#FFFFFF",paper:"#F7F1E3",friendly:"#FFFBF5",neighbor:"#FBF8F2",retro:"#F6EDD8",midnight:"#060809"})[th]||(day?"#FBF8F2":"#0E1012");
  const sched=(Array.isArray(c.sched)&&c.sched.length===7)?c.sched:c.days.map((on,i)=>Object.assign({on:!!on},defHours(i)));
  const cfg={first:c.first,biz:c.biz,venmo:c.venmo||"",phoneDigits:"",email:"",days:sched.map(x=>!!x.on),sched:sched.map(x=>({on:!!x.on,from:x.from,to:x.to})),inbox:(c.inboxUrl?{url:c.inboxUrl,key:c.inboxKey}:null),publicUrl:c.publicUrl||"",publish:(c.publish&&c.publish.slug&&c.publish.book)?{slug:String(c.publish.slug),book:String(c.publish.book)}:null,pet:c.type==="pet",theme:th,services:c.services.map(s=>{const row={n:s.n,p:fmtPrice(s.p)};if(s.d)row.d=s.d;return row;})};
  const cfgJson=JSON.stringify(cfg).replace(/</g,"\\u003c");
  const hasContact=!!(c.phoneDigits||c.email);
  // The price list is the first question on the form, so each job is said once.
  const rows=c.services.map(s=>`<li data-svc="${esc(s.n)}"><label><input type="checkbox" name="job" value="${esc(s.n)}"${c.services.length===1?" checked":""}><span class="n">${esc(s.n)}${s.d?`<small class="jd">${esc(s.d)}</small>`:""}</span><span class="p">${esc(fmtPrice(s.p))}</span></label></li>`).join("")+`<li class="else"><label><input type="checkbox" name="job" value="Something else"><span class="n">Something else</span></label></li>`;
  const kid=esc(c.first||"The kid"),kidParent=c.first?esc(c.first)+"’s parent":"A parent";
  const lowest=(c.services||[]).map(s=>priceNum(s&&s.p)).filter(p=>p>0).sort((a,b)=>a-b)[0]||0;
  const manyPrices=new Set((c.services||[]).map(s=>priceNum(s&&s.p)).filter(p=>p>0)).size>1;
  const dayNames=["Sun","Mon","Tue","Wed","Thu","Fri","Sat"];
  const workDays=dayNames.filter((d,i)=>c.days[i]).join(", ");
  const schedText=schedSummary(sched);
  const nTrig=c.snowTrigger==="any"?0:parseInt(c.snowTrigger,10)||2;
  const snowPlan=(c.type==="snow"||c.type==="both")?`<p class="small"><b>Snow plan:</b> ${nTrig?"I shovel when there is "+nTrig+" inch"+(nTrig>1?"es":"")+" or more of snow.":"I shovel after any snow."} Please move cars first, and tell me about anything that could get buried, like lights or edging.</p>`:"";
  const howHTML=`<section id="how">
  <h2>How it works</h2>
  <ol class="how">
    <li><b>1</b><div><strong>You pick a job and a day.</strong><p>It takes about a minute. No account, and no payment.</p></div></li>
    <li><b>2</b><div><strong>A parent confirms.</strong><p>Your request goes to my parent first, so we can check the day, the time, and the price.</p></div></li>
    <li><b>3</b><div><strong>I show up and get it done.</strong><p>${c.venmo?"You pay after the job is done. A parent arranges cash or an eligible Venmo payment.":"You pay after the job is done. My parent will confirm how to pay."}</p></div></li>
  </ol>
</section>`;
  const promiseHTML=c.promise?`<section id="promise">
  <h2>My promise</h2>
  <p class="promise">${esc(c.promise)}</p>
</section>`:"";
  const freqList=c.type==="snow"?["Just this snowfall","Every snowfall this winter"]:c.type==="both"||(c.type==="prep"&&typeof snowSeasonNow==="function"&&snowSeasonNow())?["Just this time","Every week","Every other week","Every snowfall this winter"]:c.type==="pet"?["Just this visit","Every day","Weekdays","Weekly poop scoop","While I'm away"]:c.type==="tutor"||c.type==="sit"?["Just this time","Once a week","A few days a week"]:["Just this time","Every week","Every other week"];
  const petLabels={dog:"Dog",cat:"Cat",fish:"Fish",bird:"Bird",small:"Small animal"};
  const petRoot=(c.publish&&c.publish.url)||c.publicUrl||"";
  const petSafe=c.type==="pet"?`<section id="petsafe"><h2>Pets I can help</h2><div class="petrow">${(c.pets&&c.pets.length?c.pets:["dog","cat","fish","bird"]).map(k=>petPortrait(k,petLabels[k]||"Pet",{lazy:true,root:petRoot})).join("")}</div><h2>How pet visits work</h2><p class="promise">A parent knows about every visit. We meet the pet with you first. I start with pets I know. I do not walk aggressive dogs. I wash my hands when I am done. Medicine stays with a parent.</p></section>`:"";
  const offersPrep=c.type==="prep"||(c.services||[]).some(s=>/yard cleanup|trim (?:hedges, hand clippers|small hedges)|clear dead plants/i.test(s.n||""));
  const prepTitle=(typeof snowSeasonNow==="function"&&snowSeasonNow())?"Yard cleanup and winter prep":"Yard cleanup";
  const prepSafe=offersPrep?`<section id="prepsafe"><h2>${prepTitle}</h2><p class="promise">Leaf cleanup, weeding, and seasonal yard work. My parent confirms the tasks before we start.</p></section>`:"";
  const petFields=c.type==="pet"?`<div class="two"><label>What kind of pet?<select id="petKind"><option>Dog</option><option>Cat</option><option>Other</option></select></label><label>How many?<input id="petCount" inputmode="numeric" value="1" autocomplete="off"></label></div>`:"";
  const petMore=c.type==="pet"?`<label>Pet name or names<input id="petNames" autocomplete="off"></label><label>Dog size, if it is a dog<select id="petSize"><option value="">Not a dog</option><option>Small</option><option>Medium</option><option>Large</option></select></label><label>Best time of day<select id="dayPart"><option>Morning</option><option>Afternoon</option><option>Evening</option></select></label>`:"";
  const awayFields=c.type==="pet"?`<div id="awayWrap" hidden><label>First day you are away<input id="awayFrom" type="date"></label><label>Last day you are away<input id="awayTo" type="date"></label></div>`:"";
  const sizeField=["pet","tutor","help","sit","other"].includes(c.type)?"":`<label>How big is the ${esc(typeInfo(c.type).target)}?<select id="sz"><option value="">Not sure</option><option>Small</option><option>Medium</option><option>Large</option></select></label>`;
  const jobNote=({lawn:"Gate access, pets, or areas to avoid",snow:"Where to put the snow or any buried obstacles",both:"Gate access, pets, or where to put snow",prep:"Gate access, cleanup tasks, or where to put yard waste",wash:"Vehicle size, water access, or anything to avoid",help:"Tasks, how long you need help, or anything the parent should know",tutor:"Reading level, school subject, or what to practice",sit:"Bedtime, snacks, or anything the parent should know",odd:"The tasks, time needed, or access instructions",other:"Describe the job and what you would like done"})[c.type]||"Anything else about this job";
  const noteField=`<label>Anything else to know? (optional)<small class="eg">${c.type==="pet"?"Leash habits, allergies, or anything else":esc(jobNote)}</small><textarea id="note"></textarea></label><p class="small" id="otherHint" hidden>The first words become the job name, like Dog walking.</p>`;
  const accessField=c.type==="pet"?`<label>How do we get in? Gate, key, or lockbox. This goes only to the parent.<textarea id="access"></textarea></label><p class="small">Medicine stays with a parent. A kid does not give medicine.</p>`:"";
  const freqOpts=freqList.map(f=>`<option>${esc(f)}</option>`).join("");
  const inboxOn=!!c.inboxUrl;
  const hostOn=!!(c.publish&&c.publish.slug&&c.publish.book);
  const publicPhone=false;
  const canEmail=hostOn||inboxOn;
  const contactHTML=`<section id="contact">
  <h2>Contact my parent</h2>
  <p>${esc(c.parentName||"My parent")} helps run this business and answers every request.</p>
  <!--hb-ask-->
  <div class="btns"><button type="button" class="btn alt" id="shareSite">Share this page</button></div>
</section>`;
  const seasonHTML=(c.seasonOn&&c.seasonPrice)?`<div class="season"><div><strong>Snow service package</strong><p>I clear your driveway every time it snows this winter. My parent confirms which visits and tasks the package includes.</p></div><span class="p">${esc(fmtPrice(c.seasonPrice))}</span></div>`:"";
  const pay=c.venmo?`<a class="venmo" id="venmoPay" href="https://venmo.com/${encodeURIComponent(c.venmo)}?txn=pay&amp;note=${encodeURIComponent((c.first?c.first+": ":"")+c.biz)}" target="_blank" rel="noopener">Pay with Venmo</a><p class="small">Pay @${esc(c.venmo)} after the job. Neighbors see this Venmo name. Confirm it in the Venmo app.</p>`:`<p>My parent will confirm how to pay after the job.</p>`;
  const info=typeInfo(c.type);
  const type=info.label;
  const target=info.target;
  const rightLine=info.right;
  const initial=esc((c.first||"A").charAt(0).toUpperCase());
  const pin=`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 21s7-6 7-11a7 7 0 10-14 0c0 5 7 11 7 11z"/><circle cx="12" cy="10" r="2.5"/></svg>`;
  const shield=`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/><path d="M8.5 12.5l2.5 2.5 4.5-5"/></svg>`;
  const priceTag=`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3.5 12.5V5a1.5 1.5 0 011.5-1.5h7.5l8 8a1.5 1.5 0 010 2.1l-6.9 6.9a1.5 1.5 0 01-2.1 0z"/><circle cx="8.2" cy="8.2" r="1.3"/></svg>`;
  const arrows=`<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 6l-6 6 6 6M15 6l6 6-6 6"/></svg>`;
  const star=`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2l3 7 7 .6-5.3 4.7 1.6 7.2L12 17.8 5.7 21.5l1.6-7.2L2 9.6 9 9z"/></svg>`;
  const proofHTML=(c.proof&&c.proof.length)?`<section id="work"><h2>The work</h2><div class="work">${c.proof.map(p=>`<figure class="fig"><div class="ba"><img src="${esc(p.a)}" alt="After"><div class="bef"><img src="${esc(p.b)}" alt="Before"></div><span class="tg l">Before</span><span class="tg r">After</span><i class="ln"></i><i class="kn">${arrows}</i><input type="range" min="0" max="100" value="50" aria-label="Slide to compare before and after"></div>${p.cap?`<figcaption class="capt">${esc(p.cap)}</figcaption>`:""}</figure>`).join("")}</div></section>`:"";
  const revHTML=(c.reviews&&c.reviews.length)?`<section id="reviews"><h2>What neighbors say</h2><div class="revs">${c.reviews.map(r=>`<div class="rev"><div class="stars" role="img" aria-label="${r.r||5} out of 5 stars">${star.repeat(r.r||5)}</div><q>${esc(r.q)}</q><div class="rwho">${esc(r.n)}</div></div>`).join("")}</div></section>`:"";
  const revForm=canEmail?`<section id="review"><h2>Been a customer?</h2><p>${hostOn?`Tell us how it went. ${kidParent} reads it first and decides if it goes on this page.`:"Write a review, then copy it to share with my parent using the contact details you arranged for the job. This form does not send or publish it."}</p><div class="panel"><label>Your first name<input id="rvName" autocomplete="given-name"></label><label>How did I do?<select id="rvStars"><option value="5">5 stars</option><option value="4">4 stars</option><option value="3">3 stars</option></select></label><label>Your review<textarea id="rvText"></textarea></label><div class="btns"><button type="button" class="btn alt" id="sendRvMail" data-label="${hostOn?"Send my review":"Copy my review"}">${hostOn?"Send my review":"Copy my review"}</button></div><div class="hp" aria-hidden="true"><label>Company<input id="rvHp" tabindex="-1" autocomplete="off"></label></div><p class="err" id="rvErr" role="alert"></p><p id="rvSent" class="sent" role="status" hidden></p><div id="rvOutWrap" hidden><label>Your review to share with ${esc(c.parentName||"my parent")}<textarea id="rvOut" readonly></textarea></label></div></div></section>`:"";
  return `<!DOCTYPE html>
<html lang="en"${th?` data-theme="${th}"`:""}><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(c.biz)}${c.town?" - "+esc(c.town):""}</title>
<link rel="icon" href="https://hustlebuilder.org/favicon.svg?v=hustle-pill-1" type="image/svg+xml" sizes="any">
<!-- hb-public -->
<!-- This website was made with Hustle Builder. It embeds the Barlow fonts under the SIL Open Font License 1.1; the notice and license text are in the style block below. -->
<meta name="description" content="${esc(type)}${c.town?" in "+esc(c.town):""}. ${esc(c.first||"I")} can help. Book a day online.">
<meta name="robots" content="${(c.publish&&c.publish.indexable)?"index,follow":"noindex,nofollow"}">
<meta property="og:type" content="website">
<meta property="og:title" content="${esc(c.biz)}">
<meta property="og:description" content="${esc(type)}${c.town?" in "+esc(c.town):""}. Book a day online.">
${c.publish&&c.publish.url?`<meta property="og:url" content="${esc(c.publish.url)}">`:""}
${c.publish&&c.publish.image?`<meta property="og:image" content="${esc(c.publish.image)}">`:""}
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(c.biz)}">
<meta name="twitter:description" content="${esc(type)}${c.town?" in "+esc(c.town):""}. Book a day online.">
${c.publish&&c.publish.image?`<meta name="twitter:image" content="${esc(c.publish.image)}">`:""}
<meta name="theme-color" content="${metaBg}">
<style>
${FONT_CSS}
:root{--bg:#0E1012;--bg2:#14171A;--card:#181C20;--line:#2B3137;--bone:#F1EFEA;--mute:#A3AAB1;--accent:${rig.c};--on:${typeof accentInkFor==="function"?accentInkFor(rig.c):"#FFFFFF"};--display:"Barlow",system-ui,-apple-system,"Segoe UI",sans-serif}
*{box-sizing:border-box}
html{scroll-behavior:smooth}
.hp{position:absolute;left:-10000px;top:auto;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
body{margin:0;background:var(--bg);color:var(--bone);font:16.5px/1.55 "Barlow",system-ui,-apple-system,"Segoe UI",sans-serif;padding-bottom:92px;-webkit-font-smoothing:antialiased}
h1,h2,h3{font-family:var(--display);font-style:normal;font-weight:800;text-transform:none;margin:0;line-height:1.08;letter-spacing:-.022em}
.hero{position:relative;overflow:hidden;min-height:600px;display:flex;flex-direction:column;justify-content:flex-end;isolation:isolate;background:#0B0E12}
.scene{position:absolute;inset:0;width:100%;height:100%;z-index:-3}
img.scene{object-fit:cover;object-position:63% 56%;display:block;height:62%;-webkit-mask-image:linear-gradient(180deg,#000 70%,transparent 100%);mask-image:linear-gradient(180deg,#000 70%,transparent 100%)}
@media(min-width:760px){img.scene{height:100%;object-position:60% 55%;-webkit-mask-image:none;mask-image:none}}
.hero::before{content:"";position:absolute;inset:0;z-index:-1;background:${NOISE};opacity:.06;mix-blend-mode:overlay;pointer-events:none}
.hero::after{content:"";position:absolute;inset:0;z-index:-2;background:linear-gradient(180deg,rgba(14,16,18,.1) 0%,rgba(14,16,18,0) 38%,rgba(14,16,18,.64) 74%,#0B0E12 100%)}
.flake{fill:#fff;opacity:.9;animation:fall linear infinite}
@keyframes fall{from{transform:translate(0,-30px)}to{transform:translate(26px,420px)}}
.hero-in{position:relative;z-index:2;width:100%;max-width:1100px;margin:0 auto;padding:0 22px 66px}
@media (min-width:820px){.hero-in{padding-left:40px;padding-right:40px}}
.hero h1{max-width:100%;font-weight:800;font-size:clamp(15px,9.5vw,64px);line-height:1.04;letter-spacing:-.025em;text-shadow:0 6px 32px rgba(0,0,0,.42);overflow-wrap:anywhere;word-break:normal;hyphens:manual}
.hero .tag{margin:16px 0 24px;font-size:clamp(17px,4.2vw,21px);font-weight:500;line-height:1.42;max-width:34ch;color:#E4E1DB;border-left:3.5px solid var(--accent);padding-left:14px;overflow-wrap:anywhere}
.cta{display:flex;flex-wrap:wrap;gap:12px;align-items:center}
.btn{display:inline-flex;align-items:center;justify-content:center;border:0;border-radius:14px;background:var(--accent);color:var(--on);font-family:"Barlow",system-ui,sans-serif;font-style:normal;font-weight:700;font-size:17px;text-transform:none;letter-spacing:-.005em;padding:12px 26px;min-height:54px;cursor:pointer;text-decoration:none;box-shadow:0 10px 26px -8px color-mix(in srgb,var(--accent) 55%,transparent);transition:filter .15s,transform .12s,box-shadow .15s}
.btn:hover{filter:brightness(1.06);transform:translateY(-1px)}
.btn:active{transform:scale(.98)}
.btn.alt{background:var(--bone);color:var(--bg);box-shadow:0 6px 18px rgba(0,0,0,.16)}
.meta{display:flex;flex-wrap:wrap;gap:8px;margin:20px 0 0;font-size:13.5px;font-weight:600;color:var(--bone)}
.meta span{display:inline-flex;align-items:center;gap:7px;padding:7px 13px;border-radius:999px;background:color-mix(in srgb,var(--card) 92%,transparent);border:1px solid var(--line);line-height:1.25}
.meta svg{width:16px;height:16px;flex:none;color:var(--accent)}
@media (prefers-reduced-motion:no-preference){.hero-in{animation:rise .6s cubic-bezier(.2,.8,.2,1) both}}
@keyframes rise{from{opacity:0;transform:translateY(18px)}to{opacity:1;transform:none}}
@media (prefers-reduced-motion:reduce){.flake{animation:none}html{scroll-behavior:auto}}
.hazard{height:2px;background:linear-gradient(90deg,transparent,color-mix(in srgb,var(--accent) 45%,var(--line)),transparent)}
section{max-width:1100px;margin:0 auto;padding:42px clamp(20px,4vw,40px) 8px}
section h2{font-weight:800;font-size:clamp(28px,6vw,40px);line-height:1.1;letter-spacing:-.022em;margin-bottom:18px}
.std{display:grid;gap:14px}
.std div{background:var(--card);border:1px solid var(--line);border-radius:18px;padding:18px 20px;box-shadow:0 8px 22px -10px rgba(0,0,0,.18);overflow:hidden}
.std h3{font-weight:800;font-size:20px;margin-bottom:6px;line-height:1.2}
.std p{margin:0;color:var(--mute);max-width:48ch;font-size:15.5px;line-height:1.45}
@media (min-width:720px){.std{grid-template-columns:repeat(3,minmax(0,1fr));gap:18px}}
.rates{list-style:none;margin:0;padding:0;display:grid;gap:10px}
@media (min-width:820px){.rates{grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}.work{grid-template-columns:repeat(2,minmax(0,1fr));gap:20px}#book .panel{max-width:820px}}
.rates li{display:flex;align-items:center;justify-content:space-between;gap:16px;padding:16px 18px;background:var(--card);border:1px solid var(--line);border-radius:16px;box-shadow:0 4px 14px -6px rgba(0,0,0,.12);transition:border-color .15s,transform .12s,box-shadow .15s}
.rates li[data-svc]{cursor:pointer}
.rates li[data-svc]:hover{border-color:var(--accent);transform:translateY(-1px)}
.rates li[data-svc]:active{transform:scale(.99)}
.rates li.is-picked{border-color:var(--accent);box-shadow:inset 4px 0 0 var(--accent),0 6px 18px rgba(0,0,0,.14)}
.rates .n{font-size:17.5px;font-weight:700;line-height:1.25;min-width:0;overflow-wrap:anywhere}
.rates .jd{display:block;margin-top:3px;font-size:14px;font-weight:500;line-height:1.4;color:var(--mute);white-space:normal}
.rates .rtap{display:block;font-size:12.5px;font-weight:600;color:var(--mute);margin-top:3px}
.rates .p{font-family:var(--display);font-style:normal;font-weight:800;font-size:clamp(24px,6vw,30px);line-height:1;color:var(--bone);text-align:right;white-space:nowrap;flex:none;font-variant-numeric:tabular-nums}
.bsum{margin:0 0 14px;padding:14px 16px;border-radius:14px;background:var(--bg2);border:1px solid var(--line);box-shadow:inset 4px 0 0 var(--accent);font-size:15px;line-height:1.45;color:var(--bone)}
.bsum small{display:block;margin-top:4px;color:var(--mute);font-size:13.5px}
.sent-acts{display:flex;flex-wrap:wrap;gap:10px;margin-top:12px}
.sent-acts .btn{min-height:46px;font-size:15.5px;padding:8px 18px}
.small{font-size:14.5px;color:var(--mute);margin:14px 0 0;line-height:1.5}
.panel{background:var(--card);border:1px solid var(--line);border-radius:20px;padding:24px 20px;position:relative;overflow:hidden;box-shadow:0 12px 32px -12px rgba(0,0,0,.22)}
.panel::before{content:"";position:absolute;left:0;right:0;top:0;height:3px;background:var(--accent)}
.q{display:flex;align-items:center;gap:12px;margin:0 0 14px}
.q b{width:32px;height:32px;border-radius:999px;background:var(--accent);color:var(--on);display:flex;align-items:center;justify-content:center;font-family:var(--display);font-style:normal;font-weight:800;font-size:16px;flex:none}
.q span{font-family:var(--display);font-style:normal;font-weight:800;font-size:21px;text-transform:none;line-height:1.15}
.cal-head{display:flex;align-items:center;justify-content:space-between;margin-bottom:10px}
.cal-head strong{font-family:var(--display);font-style:normal;font-weight:800;font-size:18px;text-transform:none}
.cal-head button{width:44px;height:44px;border-radius:12px;border:1px solid var(--line);background:var(--bg2);color:var(--bone);font-size:20px;cursor:pointer;line-height:1}
.cal-head button:disabled{opacity:.3;cursor:default}
#cal{display:grid;grid-template-columns:repeat(7,minmax(44px,1fr));gap:5px}
@media(max-width:480px){#book{padding-left:8px;padding-right:8px}#book .panel{padding-left:10px;padding-right:10px}}
.dow{text-align:center;font-weight:700;font-size:12.5px;padding:4px 0;color:var(--mute)}
.day{aspect-ratio:1;min-width:44px;min-height:44px;border-radius:12px;border:1px solid var(--line);background:var(--bg2);color:var(--bone);font:inherit;font-weight:700;font-size:15.5px;cursor:pointer;padding:0;transition:transform .08s,border-color .12s,background .12s}
.day:not(:disabled):hover{border-color:var(--accent)}
.day:not(:disabled):active{transform:scale(.94)}
.day:disabled{background:transparent;border-color:transparent;color:#828B94;opacity:.45;cursor:default}
.day[aria-pressed="true"]{background:var(--accent);color:var(--on);border-color:var(--accent);box-shadow:0 4px 12px color-mix(in srgb,var(--accent) 40%,transparent)}
.picked{font-weight:700;margin:14px 0 22px;color:var(--bone)}
label{display:block;font-weight:600;margin:0 0 15px;font-size:15px;color:var(--bone)}
input,select,textarea{display:block;width:100%;margin-top:6px;padding:12px 14px;min-height:48px;border:1.5px solid var(--line);border-radius:12px;background:var(--bg2);color:var(--bone);font:inherit;font-size:16px;transition:border-color .15s,box-shadow .15s}
input:focus,select:focus,textarea:focus{outline:none;border-color:var(--accent);box-shadow:0 0 0 3px color-mix(in srgb,var(--accent) 28%,transparent)}
textarea{min-height:92px;resize:vertical}
.btns{display:flex;gap:12px;flex-wrap:wrap;margin-top:6px}
.err{color:#FF948A;font-weight:700;min-height:24px;margin:10px 0 0}
#outWrap{margin-top:12px}#outWrap textarea{min-height:120px}
.venmo{display:inline-flex;align-items:center;justify-content:center;border-radius:14px;background:#3D95CE;color:#fff;text-decoration:none;font-family:"Barlow",system-ui,sans-serif;font-style:normal;font-weight:700;font-size:17px;text-transform:none;padding:12px 26px;min-height:54px;box-shadow:0 8px 20px rgba(61,149,206,.28)}
.about{display:flex;gap:16px;align-items:flex-start;background:var(--card);border:1px solid var(--line);border-radius:18px;padding:18px}
.mono{flex:none;width:58px;height:58px;border-radius:16px;background:var(--accent);color:var(--on);display:flex;align-items:center;justify-content:center;font-family:var(--display);font-style:normal;font-weight:800;font-size:30px}
.about p{margin:0;font-size:16.5px;line-height:1.5;max-width:46ch}
.band{background:var(--bg2);margin-top:48px;padding-bottom:48px;border-top:1px solid var(--line)}
footer{padding:0 0 116px;text-align:center;font-size:14.5px;color:var(--mute)}
footer .hazard{margin-bottom:22px}
footer p{margin:0 20px}
footer a{color:var(--bone);font-weight:700;text-decoration:underline;text-underline-offset:3px;font-size:15.5px}
.dock{position:fixed;left:0;right:0;bottom:0;z-index:10;display:flex;justify-content:center;padding:10px 14px calc(10px + env(safe-area-inset-bottom,0px));background:rgba(14,16,18,.94);backdrop-filter:blur(12px);border-top:1px solid var(--line);transform:translateY(110%);transition:transform .25s}
.dock.show{transform:none}
.dock .btn{width:100%;max-width:520px}
.work{display:grid;gap:22px}
.fig{margin:0}
.ba{--pos:50%;position:relative;aspect-ratio:4/3;overflow:hidden;background:#000;border:1px solid var(--line);border-radius:16px;user-select:none;-webkit-user-select:none}
.ba img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;display:block}
.ba .bef{position:absolute;inset:0;clip-path:inset(0 calc(100% - var(--pos)) 0 0)}
.ba .ln{position:absolute;top:0;bottom:0;left:var(--pos);width:3px;margin-left:-1.5px;background:var(--accent)}
.ba .kn{position:absolute;top:50%;left:var(--pos);width:44px;height:44px;border-radius:999px;margin:-22px 0 0 -22px;background:var(--accent);color:var(--on);display:flex;align-items:center;justify-content:center;box-shadow:0 4px 16px rgba(0,0,0,.35)}
.ba input{position:absolute;inset:0;width:100%;height:100%;opacity:0;margin:0;padding:0;cursor:ew-resize;touch-action:pan-y}
.ba .tg{position:absolute;top:12px;padding:5px 12px;border-radius:999px;background:rgba(0,0,0,.74);color:#fff;font-family:"Barlow",system-ui,sans-serif;font-style:normal;font-weight:700;font-size:13px;text-transform:none;pointer-events:none}
.ba .tg.l{left:12px}.ba .tg.r{right:12px}
.ba:focus-within{outline:3px solid var(--accent);outline-offset:2px}
.capt{margin:10px 0 0;color:var(--mute);font-size:15px}
.revs{display:grid;gap:14px}
.rev{background:var(--card);border:1px solid var(--line);border-radius:18px;box-shadow:0 6px 18px -8px rgba(0,0,0,.15);padding:18px 20px;overflow:hidden}
.rev q{display:block;font-size:17.5px;line-height:1.5;quotes:none;margin:8px 0 12px}
.rwho{font-family:var(--display);font-style:normal;font-weight:800;text-transform:none;font-size:16.5px}
.stars{display:inline-flex;gap:3px}.stars svg{width:18px;height:18px;fill:var(--accent)}
#review .panel{margin-top:12px}
:focus-visible{outline:3px solid var(--accent);outline-offset:2px}
.how{list-style:none;margin:0;padding:0;display:grid;gap:12px}
.how li{display:flex;gap:14px;align-items:flex-start;background:var(--card);border:1px solid var(--line);border-radius:16px;padding:16px}
.how b{flex:none;width:34px;height:34px;border-radius:999px;background:var(--accent);color:var(--on);display:flex;align-items:center;justify-content:center;font-family:var(--display);font-style:normal;font-weight:800;font-size:16px}
.how strong{display:block;font-size:17.5px;line-height:1.25}
.how p{margin:4px 0 0;color:var(--mute);font-size:15px;line-height:1.45}
.season{display:flex;justify-content:space-between;align-items:center;gap:16px;border:1.5px solid var(--accent);border-radius:16px;background:var(--card);padding:16px 18px;margin-top:14px}
.season strong{display:block;font-size:18px}
.season p{margin:3px 0 0;color:var(--mute);font-size:14.5px}
.season .p{font-family:var(--display);font-style:normal;font-weight:800;font-size:32px;line-height:1;color:var(--bone);overflow-wrap:anywhere;text-align:right;font-variant-numeric:tabular-nums}
.day.full{border-style:dashed;color:var(--mute);opacity:.75}
.sent{margin:14px 0 0;border:1px solid var(--line);border-radius:14px;box-shadow:inset 5px 0 0 var(--accent);background:var(--bg2);padding:14px 16px 14px 20px;font-size:16.5px;line-height:1.45;overflow:hidden}
.sent a:not(.btn){color:var(--bone);text-decoration:underline;text-underline-offset:3px;font-weight:700}
#copyBook{display:inline-flex;margin-top:12px;background:none;border:0;padding:8px 0;min-height:44px;color:var(--ink,var(--bone));font:inherit;font-weight:700;font-size:17px;text-decoration:underline;cursor:pointer}
.btns a.btn{display:inline-flex;align-items:center;justify-content:center;text-decoration:none}
.promise{margin:0;border:1px solid var(--line);border-radius:16px;box-shadow:inset 5px 0 0 var(--accent);background:var(--card);padding:18px 18px 18px 22px;font-size:18px;line-height:1.5;overflow:hidden}
${th?themeCss(th,rig.c):(day?dayCss(rig.c):"")}
${siteFontCss(c.font)}
${(!th||th==="hustle"||th==="bold")?`
@media(max-width:759px){.hero{min-height:0;background:var(--bg)}.hero img.scene{position:relative;height:auto;aspect-ratio:16/10;object-fit:cover;object-position:center;-webkit-mask-image:linear-gradient(180deg,#000 76%,transparent 100%);mask-image:linear-gradient(180deg,#000 76%,transparent 100%);z-index:0}.hero::after{display:none}.hero-in{position:relative;padding:8px 20px 30px;width:100%}.hero .tag{margin:14px 0 22px}.hero .cta .btn,.petbar .btn,#book .panel .btn,.venmo{width:100%}}
.rates .n{min-width:0;overflow-wrap:anywhere}.rates li{gap:16px}
`:""}
${th==="neighbor"?`
.std div,.rates li,.how li,.about,.promise,.rev{box-shadow:0 6px 20px rgba(32,59,48,.07)}
.std div,.promise,.rev{box-shadow:inset 0 4px 0 var(--accent),0 6px 20px rgba(32,59,48,.07);border-top:1px solid var(--line);border-left:1px solid var(--line);padding:18px}
@media(max-width:759px){.hero img.scene{aspect-ratio:16/10;border-radius:0 0 22px 22px}.hero-in{padding:22px 20px 28px}.hero .cta .btn,.petbar .btn,#book .panel .btn,.venmo{width:100%}}
`:""}
${c.type==="pet"?`.hero.pethead{display:grid;grid-template-columns:minmax(0,1fr);min-height:0;aspect-ratio:auto;max-height:none;background:var(--bg)}
.hero.pethead .scene{grid-area:1/1;position:relative;inset:auto;z-index:0;width:100%;height:auto;aspect-ratio:16/9;object-fit:cover;object-position:center 18%;-webkit-mask-image:none;mask-image:none}
.hero.pethead .hero-in{grid-area:2/1;position:relative;z-index:2;width:100%;max-width:none;margin:0;padding:22px 20px 10px;background:var(--bg)}
.hero.pethead h1{color:var(--bone);text-shadow:none;font-size:clamp(15px,8.4vw,64px);line-height:1.02;overflow-wrap:anywhere;word-break:normal;hyphens:manual}
.hero.pethead .tag{color:var(--mute);text-shadow:none;margin:14px 0 0;font-size:clamp(16px,4vw,22px)}
.hero.pethead .cta,.hero.pethead .meta{display:none}
.petbar{background:var(--bg);padding:8px 20px 26px}
.petbar .btn{display:inline-flex}
.petbar .meta{color:var(--mute);margin:14px 0 0}
.petrow{display:flex;flex-wrap:wrap;gap:12px;margin:0 0 12px}
.petrow figure{margin:0;width:92px}
.petrow img,.petrow .petemoji{width:92px;height:92px;aspect-ratio:1/1;object-fit:cover;object-position:center;border-radius:16px}
.petrow figcaption{font-size:13px;font-weight:700;margin-top:4px}
.pthero-set{display:grid;grid-template-columns:repeat(var(--pet-n,2),minmax(0,1fr));gap:8px;padding:8px;background:#16352c;overflow:hidden}
.pthero-set img{width:100%;height:100%;object-fit:cover;border-radius:12px;position:relative;inset:auto;aspect-ratio:auto}`:""}
/* Made for a neighbor who scanned a flyer: big type, clear edges, large targets. */
body{font-size:18px}
[hidden]{display:none!important}
#book{padding-top:26px;padding-bottom:26px}
#book h2{margin-bottom:8px}
#book .lead{margin:0 0 20px;font-size:18px;line-height:1.5;max-width:60ch}
#book .panel{max-width:720px;padding:24px 20px}
#book fieldset{min-width:0;margin:0 0 30px;padding:0;border:0}
#book legend{display:flex;align-items:center;gap:12px;padding:0;margin:0 0 14px;font-family:var(--display);font-weight:800;font-size:24px;line-height:1.15}
#book legend b{flex:none;width:36px;height:36px;border-radius:999px;background:var(--bone);color:var(--bg);display:flex;align-items:center;justify-content:center;font-size:18px}
#book .rates{display:block;border-top:1px solid var(--line)}
#book .rates li{display:block;margin:0;padding:0;border:0;border-bottom:1px solid var(--line);border-radius:0;background:none;box-shadow:none;transform:none}
#book .rates label{display:flex;align-items:center;gap:14px;min-height:60px;margin:0;padding:10px 4px;cursor:pointer;font-size:18px}
#book .rates input{flex:none;width:28px;height:28px;min-height:0;margin:0;padding:0;accent-color:var(--accent)}
#book .rates .n{flex:1;min-width:0;font-size:18px;font-weight:600;line-height:1.3}
#book .rates .p{font-size:22px}
#book .rates .jd{font-size:16px;color:var(--mute)}
#book .rates li.is-picked{box-shadow:none;background:color-mix(in srgb,var(--accent) 9%,transparent)}
#book .rates li.is-picked .n{font-weight:800}
.nextdays{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;margin:0 0 12px}
.nday{min-height:68px;padding:8px 4px;border:1.5px solid var(--line);border-radius:14px;background:var(--bg2);color:var(--bone);font:inherit;font-weight:700;font-size:18px;line-height:1.25;cursor:pointer}
.nday small{display:block;font-size:16px;font-weight:600;color:var(--mute)}
.nday[aria-pressed="true"]{background:var(--accent);border-color:var(--accent);color:var(--on)}
.nday[aria-pressed="true"] small{color:inherit}
#book details>summary{min-height:48px;display:flex;align-items:center;font-size:17px;font-weight:700;text-decoration:underline;text-underline-offset:4px;cursor:pointer;list-style:none}
#book details>summary::-webkit-details-marker{display:none}
#book details[open]>summary{margin-bottom:8px}
#book .day{font-size:17px}
#book .picked{margin:12px 0 16px;font-size:18px}
#book .panel label{font-size:18px}
#book .panel input,#book .panel select,#book .panel textarea{font-size:18px;min-height:54px}
#book .small{margin:0 0 14px;font-size:16px}
#book #ctHelp{margin-top:-8px}
.eg{display:block;margin-top:2px;font-size:16px;font-weight:500;color:var(--mute)}
#book.is-sent>h2,#book.is-sent>.lead{display:none}
.sent>a{display:block;padding:12px 0}
.two{display:grid;grid-template-columns:minmax(0,1.6fr) minmax(0,1fr);gap:12px}
.ferr{margin:-6px 0 16px;font-size:17px;font-weight:700;color:#FF948A}
#book fieldset>.ferr{margin-top:8px}
#book label+.ferr{margin-top:-8px}
[aria-invalid="true"]{border-color:#FF948A!important}
#book .send .btn{width:100%;min-height:60px;font-size:20px}
#book .bsum{font-size:17px}#book .bsum small{font-size:16px}
#askForm.is-sent>fieldset,#askForm.is-sent>.bsum,#askForm.is-sent>.send,#askForm.is-sent>.err{display:none}
#askForm.is-sent .sent{margin:0;padding:0;border:0;background:none;box-shadow:none;overflow:visible;font-size:18px}
.sent h3{margin:0 0 6px;font-size:28px}
.sent ol{margin:16px 0;padding:0 0 0 24px}.sent li{margin:0 0 10px;padding-left:4px}
.sent .sent-acts .btn{min-height:54px;font-size:17px;width:100%}
.meta{font-size:16.5px}.meta span{padding:8px 14px}
.std p,.how p{font-size:17px}.small{font-size:16px}
${th==="hustle"?`
/* hb-tokens:energy  action #CF4335/#FFFFFF  pick #F6F4EF/#20262C  warn #F2B84B  ok #7FD1A0  radius 4px/6px  head Barlow Condensed 900 italic */
${typeof ENERGY_HEAD!=="undefined"?`@font-face{font-family:"HB Energy";font-weight:900;font-style:italic;font-display:swap;src:url(data:font/woff2;base64,${ENERGY_HEAD}) format("woff2")}`:""}
:root{--pick:#F6F4EF;--on-pick:#20262C}
.btn{border-radius:6px;box-shadow:none}
${!c.font||c.font==="workwear"?`.hero h1,section h2,#book legend,.std h3,.rates .p,.nday b{font-family:"HB Energy","Barlow Condensed","Arial Narrow",sans-serif;font-style:italic;font-weight:900;text-transform:uppercase;letter-spacing:0}
.hero h1{line-height:.88}section h2{font-size:clamp(38px,10vw,56px);line-height:.95}#book legend{font-size:32px}#book .rates .p{font-size:32px}.std h3{font-size:28px}`:""}
.hero .tag{border:0;padding:0;font-size:19px}
.hazard,.panel::before{display:none}
.panel{border:0;border-radius:4px;box-shadow:none}
.nday{border:0;border-radius:4px}
@media(max-width:759px){.hero img.scene,.hero.pethead .scene{-webkit-mask-image:none!important;mask-image:none!important}.hero-in{padding-top:22px}}
`:""}
${th==="neighbor"?`
/* hb-tokens:neighbor  action #245B45/#FFFFFF  pick #FBE3A2/#203B30  warn #7A5200  ok #1F6B43  radius 20px/999px  head Fredoka 700 */
:root{--pick:#FBE3A2;--on-pick:#203B30}
.btn{border-radius:999px;box-shadow:none}
.hazard,.panel::before{display:none}
.panel{border:0;border-radius:24px;box-shadow:0 18px 40px -30px rgba(32,59,48,.55)}
.nday{border:0;border-radius:18px}
#book .rates .p{font-size:24px}
@media(max-width:759px){.hero{padding:14px 14px 0}.hero img.scene,.hero.pethead .scene{border-radius:24px!important;aspect-ratio:2/1}.hero-in{padding:18px 8px 18px!important}}
`:""}
${th==="hustle"||th==="neighbor"?`
/* A choice looks chosen without borrowing the action color. */
#book .rates li.is-picked{background:var(--pick);color:var(--on-pick)}#book .rates li.is-picked :is(label,.n,.p,.jd){color:var(--on-pick)}
#book .rates label{padding:10px 10px}#book .rates input{accent-color:${th==="neighbor"?"var(--accent)":"#20262C"}}
.nday[aria-pressed="true"],.day[aria-pressed="true"]{background:var(--pick);border-color:var(--pick);color:var(--on-pick);box-shadow:none}
.bsum{border:0;box-shadow:none}
/* Four facts in two tidy columns, not four pills. */
.meta{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px 16px;font-size:17px}
.meta span{padding:0;border:0;border-radius:0;background:none;align-items:flex-start;line-height:1.3}
.meta svg{width:22px;height:22px;color:currentColor;opacity:.75}
@media(min-width:760px){.meta{display:flex;gap:26px}}
`:""}
${["clean","paper","friendly","neighbor","retro"].includes(th)||(!th&&day)?`.ferr{color:#B3261E}[aria-invalid="true"]{border-color:#B3261E!important}`:""}
@media(max-width:759px){.hero img.scene,.hero.pethead .scene{aspect-ratio:2/1}.hero-in{padding-bottom:18px}.hero .tag{margin:10px 0 16px}.hero .meta,.petbar .meta{margin-top:16px}}
@media(min-width:760px){.nextdays{grid-template-columns:repeat(6,minmax(0,1fr))}.sent .sent-acts .btn{width:auto}}
${(th==="neighbor"||(th==="hustle"&&c.type==="pet"))?`
@media(min-width:1000px){
.hero,.hero.pethead{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);align-items:center;gap:36px;max-width:1280px;margin:0 auto;padding:40px 28px;min-height:520px}
.hero img.scene,.hero.pethead .scene{grid-area:auto;grid-column:2;grid-row:1;position:relative;inset:auto;width:100%;height:auto;aspect-ratio:16/9;object-fit:contain;border-radius:18px;z-index:0}
.hero .hero-in,.hero.pethead .hero-in{grid-area:auto;grid-column:1;grid-row:1;padding:0;margin:0;max-width:none;width:100%}
.hero.pethead .cta{display:block;margin-top:24px}
.hero.pethead .meta{display:flex}
.petbar{display:none}
}`:""}
@media(max-width:759px){.hero h1{font-size:min(56px,11vw)!important}}
.svc-multi{margin:-4px 0 14px}
.svc-multi-lbl{margin:0 0 8px;font-size:13.5px;font-weight:700;color:var(--mute)}
.svc-multi-grid{display:flex;flex-wrap:wrap;gap:8px}
.svc-extra{display:inline-flex!important;flex-direction:row!important;align-items:center;gap:8px;margin:0!important;padding:9px 13px;border-radius:10px;border:1.5px solid var(--line);background:var(--card,transparent);font-size:14px;font-weight:600;color:var(--bone);cursor:pointer;min-height:42px}
.svc-extra input{width:18px!important;height:18px!important;min-height:0!important;margin:0!important;accent-color:var(--accent);flex:none}
.svc-extra.is-on{border-color:var(--accent);box-shadow:0 0 0 1px var(--accent)}
@media(max-width:360px){
section{padding-left:16px;padding-right:16px}section h2{font-size:36px}
.panel{padding:20px 14px}.cal-head{gap:6px}.cal-head strong{font-size:21px;text-align:center}
.cal-head button{width:42px;height:42px;flex:none}
.btn,.venmo{font-size:20px;padding-left:18px;padding-right:18px;max-width:100%;min-width:0;white-space:normal;overflow-wrap:anywhere}
.btns>*{max-width:100%;min-width:0}.q span{font-size:25px;min-width:0}
.about{gap:12px}.about p{min-width:0;overflow-wrap:anywhere}.meta span{min-width:0;max-width:100%}
}
</style></head>
<body>
<header class="hero${c.type==="pet"?" pethead":""}">
  ${bannerArt(c.type,c.art,c.pets,(c.publish&&c.publish.url)||c.publicUrl||"",th)}
  <div class="hero-in">
    <h1 style="font-size:min(${heroFitPx(c.biz,346)}px,11vw)">${esc(c.biz)}</h1>
    <p class="tag">${esc(c.tagline)}</p>
    ${c.type==="pet"?`<div class="cta"><a class="btn" id="heroCta" href="#book">Request a job</a></div>`:`<div class="cta"><a class="btn" id="heroCta" href="#book">Request a job</a></div>`}
    <p class="meta">${c.town?`<span>${pin}Serving ${esc(c.town)}</span>`:""}${lowest?`<span>${priceTag}${manyPrices?"From ":""}$${lowest}</span>`:""}<span>${shield}A parent confirms every job</span></p>
  </div>
</header>
${c.type==="pet"?`<div class="petbar"><a class="btn" id="heroCtaMobile" href="#book">Request a job</a><p class="meta">${c.town?`<span>${pin}Serving ${esc(c.town)}</span>`:""}${lowest?`<span>${priceTag}${manyPrices?"From ":""}$${lowest}</span>`:""}<span>${shield}A parent confirms every job</span></p></div>`:""}
<div class="hazard"></div>

<main>
<section id="book">
  <h2>Request a job</h2>
  <p class="lead">This goes to ${kidParent} first. Nothing is booked until they say yes, and you pay after the job is done.</p>
  <form class="panel" id="askForm" novalidate onsubmit="return false">
    <fieldset id="askJob"><legend><b>1</b>What do you need?</legend>
      <ul class="rates">${rows}</ul>
      <select id="svc" hidden aria-hidden="true" tabindex="-1"></select><span id="svcMulti" hidden></span>
      <p class="ferr" id="errJob" hidden></p>
    </fieldset>
    <fieldset id="askDay"><legend><b>2</b>Which day?</legend>
      <p class="small">${schedText?"I’m free: "+esc(schedText)+" ":(workDays?"I work "+esc(workDays)+". ":"")}${c.hours?esc(c.hours):""}</p>
      <div class="nextdays" id="nextDays" role="group" aria-label="Next open days"></div>
      <details id="moreDays"><summary>Pick another day</summary>
        <div class="cal-head"><button type="button" id="prev" aria-label="Previous month">&lsaquo;</button><strong id="calTitle"></strong><button type="button" id="next" aria-label="Next month">&rsaquo;</button></div>
        <div id="cal"></div>
      </details>
      <p class="picked" id="picked" aria-live="polite"></p>
      <div id="timeWrap" hidden><label>What time should I start?<select id="tm"></select></label></div>
      <p class="ferr" id="errDay" hidden></p>
    </fieldset>
    <fieldset id="askYou"><legend><b>3</b>How do we reach you?</legend>
      <label>Your first name<input id="nm" autocomplete="given-name"></label><p class="ferr" id="errNm" hidden></p>
      ${(inboxOn||hostOn)?`<label>Phone or email<input id="ct" autocomplete="email" aria-describedby="ctHelp"></label><p class="ferr" id="errCt" hidden></p><p class="small" id="ctHelp">Only the parent uses this, to reply to you.</p>`:""}
      <label>Address for the job<input id="addr" autocomplete="street-address"></label><p class="ferr" id="errAddr" hidden></p>
      ${petFields}<p class="ferr" id="errPet" hidden></p>
      ${c.type==="pet"?`<label>How often?<select id="freq">${freqOpts}</select></label>${awayFields}<p class="ferr" id="errAway" hidden></p>`:""}
      ${noteField}<p class="ferr" id="errNote" hidden></p>
      <details id="moreAsk"><summary>Add more details (optional)</summary>
      ${c.type==="pet"?petMore:sizeField+`<label>How often?<select id="freq">${freqOpts}</select></label>`}
      ${accessField}
      </details>
      <div class="hp" aria-hidden="true"><label>Company<input id="hp" name="company" tabindex="-1" autocomplete="off"></label></div>
      ${inboxOn?`<label>A photo of the ${target}, if you want (optional)<input type="file" id="ph" accept="image/*"></label><p class="small" id="phNote" style="margin:-6px 0 12px">Photos of your yard or driveway only, please. No people. It goes to my parent only.</p><img id="phPrev" alt="Your photo" hidden style="max-width:100%;max-height:180px;border-radius:8px;margin:0 0 12px">`:""}
    </fieldset>
      <div id="bookSummary" class="bsum" hidden aria-live="polite"></div>
      ${(inboxOn||hostOn)?`<div class="btns send">${hostOn?`<button type="button" class="btn" id="sendHost">Send my request</button>`:`<button type="button" class="btn" id="sendInbox">Send my request</button>`}</div>`:`<p class="small">This is a draft preview. A parent publishes the website at Go live to enable booking requests.</p>${c.publicUrl?`<p><a class="btn" href="${esc(c.publicUrl)}" target="_blank" rel="noopener">Request on my live website</a></p>`:""}`}
      <p class="err" id="err" role="alert"></p>
      <div id="sentBox" class="sent" hidden role="status" tabindex="-1"></div>
      <button type="button" id="copyBook" hidden>Copy job</button>
      <div id="outWrap" hidden><label>Copy these job details to share with ${esc(c.parentName||"my parent")}<textarea id="out" readonly></textarea></label></div>
  </form>
</section>

<section id="rates">
  <h2>About the price</h2>
  <p>${esc(({pet:"Prices are per walk or visit, for the time listed. A parent confirms the number of pets and care needed.",tutor:"Prices are per session. A parent confirms the session length and subject before we start.",help:"Prices are per listed task or session. A parent stays home and confirms the time and tasks.",sit:"Prices are per listed visit. A parent stays home and confirms the time.",wash:"Prices are per vehicle. A parent confirms its size, condition, and what cleaning is included.",snow:"Prices are per clearing unless a season plan is listed. Depth, ice, and driveway size can change the quote.",both:"Prices are per listed job. Yard size, snow depth, and extra tasks can change the quote."})[c.type]||"Prices are per listed job. Yard size, condition, and cleanup time can change the quote.")} A parent confirms the final price before work starts.</p>
  ${snowPlan}
  ${seasonHTML}
</section>

${howHTML}

${proofHTML}

${revHTML}

${petSafe}
${prepSafe}

<section id="standard">
  <h2>The standard</h2>
  <div class="std">
    <div><h3>Show up.</h3><p>When I say Tuesday, I mean Tuesday.</p></div>
    <div><h3>Do it right.</h3><p>${esc(rightLine)}</p></div>
    <div><h3>${["pet","help","tutor","sit"].includes(c.type)?"Keep you informed.":"Leave it better."}</h3><p>${esc(({pet:"I tell a parent how each visit went.",help:"A parent stays home and in charge while I help.",tutor:"I tell a parent what we practiced and what to work on next.",sit:"A parent stays home. I help with play, snacks, and bedtime.",wash:"A clean car, with care taken around your belongings."})[c.type]||"Walkways swept, gates shut, zero mess left behind.")}</p></div>
  </div>
</section>

${promiseHTML}

<div class="band">
  <section id="pay">
    <h2>Pay when it’s done</h2>
    ${pay}
  </section>
  <section id="about">
    <h2>Who’s behind it</h2>
    <div class="about"><div class="mono" aria-hidden="true">${initial}</div><p>${esc(c.about)}</p></div>
  </section>
  ${revForm}
  ${contactHTML}
</div>
</main>

<footer><div class="hazard"></div><p>${esc(c.biz)}${c.town?", "+esc(c.town):""}. Kid-owned. Parent-backed.</p><p class="small"><a href="/privacy">Privacy</a> · <a href="/security">Security</a> · <a href="/retention">Retention</a> · <a href="/terms">Terms</a></p>${c.publish&&c.publish.slug?`<p class="small"><a href="/api/report/${esc(c.publish.slug)}">Report this page</a></p>`:""}</footer>

<div class="dock" id="dock"><a class="btn" href="#book">Request a job</a></div>
<script>window.__C=${cfgJson};<\/script>
<script>${siteMainBrowserSource()}<\/script>
</body></html>`;
}

const TAGS={lawn:"Straight lines. Clean edges. Done right.",snow:"Up before the sun. Your driveway’s clear before you are.",both:"Every season. Handled.",pet:"Walks, water, and a note when I’m done.",prep:"Leaves cleared. Yard refreshed.",odd:"Odd jobs. Done right.",wash:"Clean cars. Careful hands.",help:"I help while a parent is home.",tutor:"Let’s read. A parent is nearby.",sit:"Play, snacks, and bedtime. A parent is home.",other:"Tell me the job. I’ll show up."};

function defHours(i){return (i===0||i===6)?{from:"09:00",to:"17:00"}:{from:"16:00",to:"20:00"};}

function t12(v){const p=String(v).split(":"),h=+p[0],m=+p[1];return (h%12||12)+":"+(m<10?"0":"")+m+" "+(h>=12?"PM":"AM");}

function schedSummary(sc){
  if(!Array.isArray(sc))return "";const groups={},order=[];
  sc.forEach((x,i)=>{if(!x||!x.on)return;const k=x.from+"|"+x.to;if(!groups[k]){groups[k]=[];order.push(k);}groups[k].push(["Sun","Mon","Tue","Wed","Thu","Fri","Sat"][i]);});
  return order.map(k=>{const t=k.split("|");return groups[k].join(", ")+": "+t12(t[0])+" to "+t12(t[1])+".";}).join(" ");
}

function inboxValid(u){return /^https:\/\/script\.google\.com\/(a\/macros\/[^\/]+\/|macros\/)s\/[A-Za-z0-9_-]+\/exec$/.test(String(u||"").trim());}



export function sanitizeSiteCfg(raw, { forcedPublish = null } = {}) {
  const s = (v, n) => String(v == null ? "" : v).replace(/\u0000/g, "").slice(0, n);
  const src = raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
  const validPets = new Set(["dog", "cat", "fish", "bird", "small"]);
  const validImg = (u) => {
    const t = String(u || "").trim();
    if (/^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=\s]+$/.test(t) && t.length <= 2_200_000) return t;
    if (/^\/assets\/[a-zA-Z0-9._/-]+$/.test(t) && !t.includes("..")) return t;
    return "";
  };
  const validInbox = (u) => (inboxValid(u) ? String(u).trim().slice(0, 300) : "");
  const validPublicUrl = (u) => {
    const t = String(u || "").trim();
    return /^https?:\/\/[^\s"'<>]+$/i.test(t) ? t.slice(0, 200) : "";
  };
  const sched = Array.isArray(src.sched) && src.sched.length === 7
    ? src.sched.map((x, i) => ({
        on: !!(x && x.on),
        from: /^\d{2}:\d{2}$/.test(String(x && x.from || "")) ? String(x.from) : defHours(i).from,
        to: /^\d{2}:\d{2}$/.test(String(x && x.to || "")) ? String(x.to) : defHours(i).to
      }))
    : [0, 1, 2, 3, 4, 5, 6].map((i) => ({ on: i >= 1 && i <= 5, ...defHours(i) }));
  const days = Array.isArray(src.days) && src.days.length === 7 ? src.days.map(Boolean) : sched.map((x) => x.on);
  const services = Array.isArray(src.services)
    ? src.services.slice(0, 30).map((it) => {
        const n = s(it && it.n, 80).trim();
        const p = cleanPrice(s(it && it.p, 20));
        const d = s(it && it.d, 180).trim();
        return d ? { n, p, d } : { n, p };
      }).filter((it) => it.n)
    : [];
  const proof = Array.isArray(src.proof)
    ? src.proof.slice(0, 8).map((it) => ({
        a: validImg(it && it.a),
        b: validImg(it && it.b),
        cap: s(it && it.cap, 120)
      })).filter((it) => it.a && it.b)
    : [];
  const reviews = Array.isArray(src.reviews)
    ? src.reviews.slice(0, 12).map((it) => ({
        n: s(it && it.n, 40).trim(),
        q: s(it && it.q, 240).trim(),
        ...(it && it.stars ? { stars: Math.max(1, Math.min(5, Math.round(Number(it.stars) || 5))) } : {})
      })).filter((it) => it.n && it.q)
    : [];
  const type = s(src.type || "lawn", 20);
  const theme = siteTheme(s(src.theme, 24));
  const palette = Object.hasOwn(RIGS, s(src.palette, 20)) ? s(src.palette, 20) : (theme === "neighbor" ? "forest" : "mower");
  const showPhone = !!src.showPhone;
  return {
    type,
    look: src.look === "day" ? "day" : "night",
    theme,
    sky: src.sky === "sunny" ? "sunny" : "dusk",
    art: s(src.art || "cine-dusk", 24),
    font: Object.hasOwn(FONT_META, s(src.font, 24)) ? s(src.font, 24) : "",
    pets: Array.isArray(src.pets) ? [...new Set(src.pets.map((v) => String(v)))].filter((v) => validPets.has(v)).slice(0, 5) : [],
    snowTrigger: s(src.snowTrigger || "2", 10),
    inboxUrl: validInbox(src.inboxUrl),
    inboxKey: s(src.inboxKey, 80),
    publicUrl: validPublicUrl(src.publicUrl),
    parent2: s(src.parent2, 60).trim(),
    phone2Digits: showPhone ? s(src.phone2Digits, 20).replace(/\D/g, "") : "",
    email2: s(src.email2, 100).trim(),
    seasonOn: !!src.seasonOn && type !== "lawn",
    seasonPrice: cleanPrice(s(src.seasonPrice, 20)),
    promise: s(src.promise, 260).trim(),
    first: s(src.first, 40).trim(),
    town: s(src.town, 60).trim(),
    biz: s(src.biz, 80).trim(),
    tagline: s(src.tagline, 120).trim(),
    parentName: s(src.parentName, 60).trim(),
    phone: s(src.phone, 40).trim(),
    phoneDigits: showPhone ? s(src.phoneDigits, 20).replace(/[^\d+]/g, "") : "",
    showPhone,
    email: s(src.email, 100).trim(),
    venmo: s(src.venmo, 40).trim().replace(/^@/, ""),
    about: s(src.about, 480).trim(),
    services,
    palette,
    days,
    sched,
    hours: s(src.hours, 120).trim(),
    proof,
    reviews,
    publish: forcedPublish || null
  };
}

export function renderSiteHtml(cfg) {

  return genSite(cfg);

}

export { genSite, siteTheme, normalizeBrandStyle, SITE_THEMES, RIGS, TAGS, FONT_META, FONT_ORDER, PET_ART, fmtPrice, priceNum, cleanPrice, petFace, petSrc, petHeroPick, petHero, jobSrc, siteFontCss, heroFitPx, typeInfo, defHours, esc, t12, schedSummary, inboxValid, brandArt, bannerArt, sceneArt, cineUrl, themeCss, dayCss, siteMain, SPAL, SVGH, house, silTree, scene, petPortrait };
