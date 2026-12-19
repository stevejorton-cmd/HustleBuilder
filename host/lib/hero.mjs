// Phone hero width after the 22px side padding on a 390px screen.
export const HERO_BOX_PX = 346;

// First-paint size, from 15 to 84. 0.82em leaves room for a wide italic
// word such as HANDSOME, which is the same length as HENLEE'S but wider.
// The live page then measures every word and only hyphenates at 15px.
export function heroFitPx(name, boxPx) {
  const words = String(name || "").toUpperCase().split(/[^A-Z0-9&'\u2019\u2018]+/).filter(Boolean);
  const longest = words.reduce((n, w) => Math.max(n, w.length), 1);
  const box = Math.max(120, Number(boxPx) || HERO_BOX_PX);
  const size = Math.floor(box / (longest * 0.82));
  return Math.max(15, Math.min(84, size));
}

// Largest size whose widest measured word fits. widthsAt(size) is the
// rendered width of the widest word at that font size.
export function heroFitSize(widthsAt, boxPx, min = 15, max = 84) {
  const box = Math.max(1, Number(boxPx) || HERO_BOX_PX);
  let lo = min;
  let hi = max;
  let best = min;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (widthsAt(mid) <= box) {
      best = mid;
      lo = mid + 1;
    } else hi = mid - 1;
  }
  return best;
}

const PET_ORDER = ["dog", "cat", "fish", "bird", "small"];
const PET_HERO_FILE = {
  dog: "pet-hero.webp",
  cat: "pet-hero-cat.webp",
  fish: "pet-hero-fish.webp",
  bird: "pet-hero-bird.webp",
  small: "pet-hero-small.webp",
  both: "pet-hero-both.webp"
};
const PET_HERO_ALT = {
  dog: "A friendly golden retriever sitting in a fenced backyard beside a walking leash",
  cat: "An orange tabby cat sitting on a knit blanket on a living room armchair by a window",
  fish: "A goldfish swimming in a bright glass tank near a sunlit window",
  bird: "A green parakeet perched inside a sunlit home",
  small: "A hamster exploring a clean habitat in natural daylight",
  both: "A golden retriever sitting on a living room rug with an orange tabby cat perched on the sofa nearby"
};

// One wide photo when the choice is a single animal, or dog and cat together.
// Any other mix is a collage of those animals so the picture does not add a
// pet the kid turned off. An empty choice stays the original dog photo.
export function petHeroPick(pets) {
  const ids = [];
  for (const raw of Array.isArray(pets) ? pets : []) {
    const id = String(raw || "");
    if (PET_ORDER.includes(id) && !ids.includes(id)) ids.push(id);
  }
  ids.sort((a, b) => PET_ORDER.indexOf(a) - PET_ORDER.indexOf(b));
  if (!ids.length || (ids.length === 1 && ids[0] === "dog")) {
    return { kind: "photo", id: "dog", file: PET_HERO_FILE.dog, alt: PET_HERO_ALT.dog };
  }
  if (ids.length === 1) return { kind: "photo", id: ids[0], file: PET_HERO_FILE[ids[0]], alt: PET_HERO_ALT[ids[0]] };
  if (ids.length === 2 && ids.includes("dog") && ids.includes("cat")) {
    return { kind: "photo", id: "both", file: PET_HERO_FILE.both, alt: PET_HERO_ALT.both };
  }
  return { kind: "collage", ids: ids.slice(0, 5) };
}

export function heroFitBoot() {
  return `<script id="hb-hero-fit">(function(){function fitHero(){var h1=document.querySelector(".hero h1");if(!h1)return;var box=h1.parentElement;var boxCss=box?getComputedStyle(box):null;var width=box?box.clientWidth-parseFloat(boxCss.paddingLeft||0)-parseFloat(boxCss.paddingRight||0):0;if(!width)return;var words=String(h1.textContent||"").toUpperCase().split(/[^A-Z0-9&'\u2019\u2018]+/).filter(Boolean);if(!words.length)words=["X"];var probe=document.getElementById("hb-hero-probe");if(!probe){probe=document.createElement("span");probe.id="hb-hero-probe";probe.setAttribute("aria-hidden","true");probe.style.cssText="position:absolute;left:-9999px;top:0;visibility:hidden;white-space:nowrap;pointer-events:none;";document.body.appendChild(probe);}var cs=getComputedStyle(h1);probe.style.fontFamily=cs.fontFamily;probe.style.fontStyle=cs.fontStyle;probe.style.fontWeight=cs.fontWeight;probe.style.letterSpacing=cs.letterSpacing;probe.style.textTransform="uppercase";function widest(size){probe.style.fontSize=size+"px";var best=0;for(var i=0;i<words.length;i++){probe.textContent=words[i];var w=probe.getBoundingClientRect().width;if(w>best)best=w;}return best;}var min=15,max=84,lo=min,hi=max,best=min,mid;while(lo<=hi){mid=(lo+hi)>>1;if(widest(mid)<=width){best=mid;lo=mid+1;}else hi=mid-1;}h1.style.setProperty("font-size",best+"px","important");h1.style.setProperty("overflow-wrap","normal","important");h1.style.setProperty("word-break","normal","important");h1.style.setProperty("hyphens","manual","important");if(widest(best)>width+0.5){if(!h1.getAttribute("lang"))h1.setAttribute("lang","en");h1.style.setProperty("hyphens","auto","important");h1.style.setProperty("overflow-wrap","break-word","important");}}fitHero();window.addEventListener("resize",fitHero);window.addEventListener("beforeprint",fitHero);if(document.fonts&&document.fonts.ready)document.fonts.ready.then(fitHero);})();</script>`;
}
