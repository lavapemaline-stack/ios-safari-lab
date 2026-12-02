// Observe une page publique dans le vrai Safari d'un simulateur iPhone (Appium XCUITest + WebdriverIO).
// Parcours : accueil -> fiche produit (ajout d'un article à un panier anonyme) -> panier -> /checkout.
// Aucun bouton de paiement n'est touché, aucun champ n'est rempli.
import { execSync, exec, spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { remote } from 'webdriverio';

const OUT = process.env.OUT || './out';
const BASE = 'https://www.lavapemaline.com';
const PRODUIT = '/product-page/peach-10ml-lemontime';
const DEVICE = process.env.DEVICE || 'iPhone 16';
const EXTRA = (process.env.EXTRA_URL || '').trim();
const FIX_CSS = (process.env.FIX_CSS || '').trim() ||
  'html,body{overflow-x:hidden!important}#lvm-mineurs{-webkit-transform:translateZ(0);transform:translateZ(0)}';
const DEBUT = Date.now();
const LIMITE = DEBUT + 26 * 60 * 1000;
const R = { debut: new Date().toISOString(), etapes: [] };
const log = (...a) => console.log(`[${((Date.now() - DEBUT) / 1000).toFixed(1)}s]`, ...a);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const save = () => writeFileSync(`${OUT}/resultats.json`, JSON.stringify(R, null, 1));
const temps = () => Date.now() < LIMITE;

// ---------- simulateur ----------
let SDK = ''; try { SDK = execSync('xcrun --sdk iphonesimulator --show-sdk-version').toString().trim(); } catch (e) {}
function choisirAppareil() {
  const j = JSON.parse(execSync('xcrun simctl list devices available -j').toString());
  const rts = Object.keys(j.devices).filter((k) => /iOS-\d+/.test(k)).map((k) => {
    const m = k.match(/iOS-(\d+)-(\d+)/); return { k, v: m ? +m[1] * 100 + +m[2] : 0, ver: m ? `${m[1]}.${m[2]}` : '?' };
  }).sort((a, b) => b.v - a.v).filter((r) => { const m = SDK.match(/(\d+)\.(\d+)/); return !m || r.v <= +m[1] * 100 + +m[2]; });
  const IOSM = (process.env.IOS || '').trim();
  if (IOSM) { const f = rts.filter((r) => r.ver.startsWith(IOSM + '.')); if (f.length) rts.splice(0, rts.length, ...f); }
  for (const nom of [DEVICE, 'iPhone 16', 'iPhone 15', 'iPhone 14']) {
    for (const rt of rts) { const d = j.devices[rt.k].find((x) => x.name === nom); if (d) return { nom, udid: d.udid, ios: rt.ver }; }
  }
  for (const rt of rts) { const d = j.devices[rt.k].find((x) => /^iPhone/.test(x.name)); if (d) return { nom: d.name, udid: d.udid, ios: rt.ver }; }
  throw new Error('aucun iPhone disponible');
}
let UDID = '';
const capture = (nom) => new Promise((res) => {
  const t = Date.now();
  exec(`xcrun simctl io ${UDID} screenshot --type=png "${OUT}/${nom}.png"`, (e) => res({ nom, ms: Date.now() - t, err: e ? String(e.message).slice(0, 120) : undefined }));
});
function video(nom) {
  const p = spawn('xcrun', ['simctl', 'io', UDID, 'recordVideo', '--codec=h264', '--force', `${OUT}/${nom}.mp4`], { stdio: 'ignore' });
  return async () => { try { p.kill('SIGINT'); } catch (e) {} await new Promise((r) => { p.on('exit', r); setTimeout(r, 8000); }); };
}

// ---------- code exécuté dans la page ----------
const H = `
var Q=function(s){try{return document.querySelector(s)}catch(e){return null}};
var rc=function(e){if(!e)return null;var r=e.getBoundingClientRect();return {t:+r.top.toFixed(1),b:+r.bottom.toFixed(1),l:+r.left.toFixed(1),w:+r.width.toFixed(1),h:+r.height.toFixed(1)}};
var banniere=function(){var b=document.getElementById('lvm-mineurs');if(b)return b;
  var w=document.createTreeWalker(document.body||document.documentElement,NodeFilter.SHOW_TEXT);var n;
  while((n=w.nextNode())){if(/mineurs/i.test(n.nodeValue)){var e=n.parentElement;while(e&&e!==document.body){var p=getComputedStyle(e).position;if(p==='fixed'||p==='sticky')return e;e=e.parentElement}}}return null};
var express=function(){return Q('[data-hook="FullFlow.expressCheckout"]')};
var mail=function(){return Q('input[type="email"]')||Q('[data-hook*="email" i] input')||Q('input[autocomplete="email"]')};
var vvo=function(){var v=window.visualViewport;return v?{s:+v.scale.toFixed(3),ot:+v.offsetTop.toFixed(1),ol:+v.offsetLeft.toFixed(1),w:+v.width.toFixed(1),h:+v.height.toFixed(1),pt:+v.pageTop.toFixed(1)}:null};
var probe=function(){var b=banniere(),x=express(),m=mail(),de=document.documentElement;
  var fx=[];var all=document.querySelectorAll('body *');for(var i=0;i<all.length&&fx.length<8;i++){var cs=getComputedStyle(all[i]);if(cs.position==='fixed'||cs.position==='sticky'){var r=all[i].getBoundingClientRect();if(r.height>0&&r.top<200)fx.push({id:all[i].id||all[i].tagName,cls:String(all[i].className).slice(0,40),pos:cs.position,r:rc(all[i])})}}
  return {u:location.pathname,rs:document.readyState,iw:innerWidth,ih:innerHeight,cw:de.clientWidth,sw:de.scrollWidth,sh:de.scrollHeight,sy:+scrollY.toFixed(1),sx:+scrollX.toFixed(1),vv:vvo(),
   meta:(Q('meta[name=viewport]')||{}).content,ban:rc(b),banPos:b?getComputedStyle(b).position:null,exp:rc(x),expMin:x?getComputedStyle(x).minHeight:null,mail:rc(m),bodyPT:document.body?document.body.style.paddingTop:null,
   pinned:[].slice.call(document.querySelectorAll('[id$="-pinned-layer"]')).map(function(e){var c=getComputedStyle(e);return {id:e.id,pos:c.position,top:c.top,ov:c.overflowY,r:rc(e)}}),fixes:fx,
   ifr:[].slice.call(document.querySelectorAll('iframe')).filter(function(f){var r=f.getBoundingClientRect();return r.height>0}).map(function(f){var o='';try{o=new URL(f.src).host}catch(e){};return {o:o,t:f.title.slice(0,30),r:rc(f)}}).slice(0,10)}};
var details=function(){var b=banniere(),out={anc:[],scrollers:[],lsSupport:(window.PerformanceObserver&&PerformanceObserver.supportedEntryTypes)||[]};
  var e=b;while(e){var c=getComputedStyle(e);out.anc.push({tag:e.tagName,id:e.id,cls:String(e.className).slice(0,40),position:c.position,transform:c.transform,filter:c.filter,backdrop:c.webkitBackdropFilter||c.backdropFilter,willChange:c.willChange,contain:c.contain,perspective:c.perspective,overflowX:c.overflowX,overflowY:c.overflowY,height:c.height,zIndex:c.zIndex});e=e.parentElement}
  var all=document.querySelectorAll('*');for(var i=0;i<all.length&&out.scrollers.length<6;i++){var el=all[i];if(el.scrollHeight>el.clientHeight+10&&el.clientHeight>200){var cs=getComputedStyle(el);if(/(auto|scroll)/.test(cs.overflowY))out.scrollers.push({tag:el.tagName,id:el.id,cls:String(el.className).slice(0,40),ch:el.clientHeight,sh:el.scrollHeight,st:el.scrollTop})}}
  var de=document.documentElement,bo=document.body,c1=getComputedStyle(de),c2=getComputedStyle(bo);out.html={ov:c1.overflowX+'/'+c1.overflowY,h:c1.height};out.body={ov:c2.overflowX+'/'+c2.overflowY,h:c2.height,pos:c2.position,tr:c2.transform};
  out.scrollingElement=document.scrollingElement&&document.scrollingElement.tagName;
  var large=[];var a2=document.querySelectorAll('body *');for(var j=0;j<a2.length&&large.length<8;j++){var r=a2[j].getBoundingClientRect();if(r.right>de.clientWidth+1&&r.width>0&&getComputedStyle(a2[j]).position!=='fixed')large.push({tag:a2[j].tagName,id:a2[j].id,cls:String(a2[j].className).slice(0,40),hook:a2[j].getAttribute('data-hook'),right:+r.right.toFixed(1),w:+r.width.toFixed(1)})}
  out.depasseLargeur=large;return out};
var installer=function(){if(window.__lvmS)return 'deja';window.__lvmS=[];window.__lvmLS=[];var t0=performance.now();
  try{new PerformanceObserver(function(l){l.getEntries().forEach(function(e){window.__lvmLS.push({t:Math.round(e.startTime),v:+e.value.toFixed(4)})})}).observe({type:'layout-shift',buffered:true})}catch(e){window.__lvmLS.push({err:String(e).slice(0,80)})}
  var f=function(){var b=banniere(),x=express(),m=mail(),v=window.visualViewport;var rb=b&&b.getBoundingClientRect(),rx=x&&x.getBoundingClientRect(),rm=m&&m.getBoundingClientRect();
   if(window.__lvmS.length<5000)window.__lvmS.push([Math.round(performance.now()),Math.round(scrollY),v?+v.offsetTop.toFixed(1):null,v?+v.scale.toFixed(3):null,rb?+rb.top.toFixed(1):null,rb?+rb.height.toFixed(1):null,rx?+rx.top.toFixed(1):null,rx?+rx.height.toFixed(1):null,rm?+rm.top.toFixed(1):null,innerHeight,v?+v.height.toFixed(1):null,(function(){var z=document.querySelector('.sMImz1n');return z?Math.round(z.scrollTop):null})(),document.activeElement?document.activeElement.tagName:null]);
   requestAnimationFrame(f)};requestAnimationFrame(f);return 'ok'};
var paiements=function(){return {origin:performance.timeOrigin,nav:(performance.getEntriesByType('navigation')[0]||{}).name,res:performance.getEntriesByType('resource').filter(function(e){return /paypal|apple|google|pay\\.|payments|express|cashier/i.test(e.name)}).slice(0,25).map(function(e){return [Math.round(e.startTime),Math.round(e.responseEnd),e.name.slice(0,90)]})}};
var lire=function(){var s=window.__lvmS||[];window.__lvmS=window.__lvmS?[]:undefined;return {cols:'t,scrollY,vvOffsetTop,vvScale,banTop,banH,expTop,expH,mailTop,innerH,vvH,innerScrollTop,active',s:s,ls:window.__lvmLS||[]}};
`;
let B;
const js = async (corps) => { try { return await B.execute(H + corps); } catch (e) { return { err: String(e.message || e).slice(0, 200) }; } };

// ---------- contextes ----------
async function ctxWeb() {
  let l = []; try { l = await B.getAppiumContexts(); } catch (e) { l = await B.getContexts(); }
  const w = l.map((c) => (typeof c === 'string' ? c : c.id)).find((c) => /^WEBVIEW/.test(c));
  if (w) { try { await B.switchAppiumContext(w); } catch (e) { await B.switchContext(w); } }
  return w;
}
async function ctxNatif() { try { await B.switchAppiumContext('NATIVE_APP'); } catch (e) { await B.switchContext('NATIVE_APP'); } }

// Balayage tactile réel (W3C touch) dans le contexte natif. sens 'haut' = le doigt monte (la page descend).
async function balayer(nom, sens, dureeMs, zone = [0.72, 0.32]) {
  const res = { nom, sens, dureeMs };
  await js('installer();lire();return 1');
  const shots = [];
  try {
    await ctxNatif();
    const { width: W, height: Ht } = await B.getWindowSize();
    const x = Math.round(W * 0.85); const yA = Math.round(Ht * zone[0]); const yB = Math.round(Ht * zone[1]);
    const [y0, y1] = sens === 'haut' ? [yA, yB] : [yB, yA];
    res.ecran = { W, H: Ht, x, y0, y1 };
    for (const d of [150, 500, 1100, 2200]) shots.push(sleep(d).then(() => capture(`${nom}-${String(d).padStart(4, '0')}ms`)));
    try {
      await B.performActions([{ type: 'pointer', id: 'doigt', parameters: { pointerType: 'touch' }, actions: [
        { type: 'pointerMove', duration: 0, x, y: y0 }, { type: 'pointerDown', button: 0 }, { type: 'pause', duration: 60 },
        { type: 'pointerMove', duration: dureeMs, x, y: y1 }, { type: 'pointerUp', button: 0 }] }]);
      await B.releaseActions().catch(() => {});
      res.methode = 'w3c-touch';
    } catch (e) {
      res.w3cErr = String(e.message).slice(0, 200);
      await B.execute('mobile: swipe', { direction: sens === 'haut' ? 'up' : 'down', velocity: dureeMs < 300 ? 2500 : 300 });
      res.methode = 'mobile: swipe';
    }
  } catch (e) { res.err = String(e.message).slice(0, 200); }
  await sleep(2600);
  res.captures = await Promise.all(shots);
  await ctxWeb();
  const L = await js('return lire()');
  res.apres = await js('return probe()');
  if (L && L.s) {
    const s = L.s; const col = (i) => s.map((r) => r[i]).filter((v) => v !== null && v !== undefined);
    const mm = (a) => (a.length ? [Math.min(...a), Math.max(...a)] : null);
    res.resume = { n: s.length, scrollY: mm(col(1)), vvOffsetTop: mm(col(2)), vvScale: mm(col(3)), banTop: mm(col(4)), banH: mm(col(5)), innerH: mm(col(9)), vvH: mm(col(10)) };
    res.echantillons = s.filter((_, i) => i % 3 === 0).slice(0, 400); res.cols = L.cols;
  } else res.lireErr = L;
  log('balayage', nom, res.methode || res.err, JSON.stringify(res.resume || {}));
  return res;
}

async function aller(chemin, attente = 9000) {
  const t = Date.now();
  try { await B.url(chemin.startsWith('http') ? chemin : BASE + chemin); } catch (e) { log('url', chemin, String(e.message).slice(0, 150)); }
  await sleep(attente);
  return Date.now() - t;
}

async function etape(nom, fn) {
  if (!temps()) { log('saut (temps)', nom); R.etapes.push({ nom, saute: 'temps' }); return; }
  log('>>', nom);
  try { R[nom] = await fn(); R.etapes.push({ nom, ok: true }); } catch (e) { log('ERREUR', nom, e.message); R.etapes.push({ nom, err: String(e.message).slice(0, 300) }); }
  save();
}

// ---------- déroulé ----------
try {
  const app = choisirAppareil(); UDID = app.udid; app.sdk = SDK; R.appareil = app; log('appareil', JSON.stringify(app));
  try { execSync(`xcrun simctl boot ${UDID}`, { stdio: 'ignore' }); } catch (e) {}
  execSync(`xcrun simctl bootstatus ${UDID} -b`, { stdio: 'ignore', timeout: 600000 });
  log('simulateur démarré');
  for (let i = 0; i < 60; i++) { try { const r = await fetch('http://127.0.0.1:4723/status'); if (r.ok) break; } catch (e) {} await sleep(2000); }
  B = await remote({
    hostname: '127.0.0.1', port: 4723, path: '/', logLevel: 'warn', connectionRetryTimeout: 1200000, connectionRetryCount: 0,
    capabilities: {
      platformName: 'iOS', browserName: 'Safari', 'appium:automationName': 'XCUITest', 'appium:udid': UDID,
      'appium:platformVersion': app.ios, 'appium:deviceName': app.nom, 'appium:newCommandTimeout': 900,
      'appium:wdaLaunchTimeout': 900000, 'appium:wdaConnectionTimeout': 900000, 'appium:safariIgnoreFraudWarning': true,
      'appium:webviewConnectTimeout': 60000, 'appium:isHeadless': true, 'appium:pageLoadStrategy': 'none', 'appium:simulatorStartupTimeout': 600000,
    },
  });
  try { await B.setTimeout({ script: 15000, pageLoad: 60000 }); } catch (e) {}
  log('session Safari ouverte');
  R.session = { ms: Date.now() - DEBUT };

  await etape('accueil', async () => {
    await aller('/', 6000);
    await js("try{localStorage.setItem('lvm_age_ok','1');localStorage.setItem('lvm_age_verified_v3','1')}catch(e){};return 1");
    await aller('/', 8000);
    await capture('accueil'); const p = await js('return probe()');
    const chauffe = await balayer('accueil-chauffe', 'haut', 140); return { probe: p, chauffe: chauffe.resume };
  });

  await etape('produit', async () => {
    await aller(PRODUIT, 9000);
    await capture('produit');
    const probe = await js('return probe()');
    const ajout = await js(`var deep=function(r,s,o){r.querySelectorAll(s).forEach(function(e){o.push(e)});r.querySelectorAll('*').forEach(function(e){if(e.shadowRoot)deep(e.shadowRoot,s,o)});return o};
      var ps=deep(document,'lvm-product',[]);if(!ps.length)return 'pas de lvm-product';var p=ps[0];var root=p.shadowRoot||p;
      var rad=deep(root,'[role="radio"],input[type="radio"]',[]);if(rad.length)rad[0].click();
      var bs=deep(root,'[data-cta]',[]).filter(function(b){var r=b.getBoundingClientRect();return r.width>0&&/^\\s*Ajouter/.test(b.textContent)});
      if(!bs.length)return 'bouton Ajouter introuvable ('+deep(root,'[data-cta]',[]).length+' data-cta)';bs[0].click();return 'clic sur: '+bs[0].textContent.trim().slice(0,40)`);
    await sleep(6000);
    return { probe, ajout };
  });

  await etape('panier', async () => {
    await aller('/cart-page', 10000);
    await capture('panier');
    return { probe: await js('return probe()'), texte: await js("return document.body.innerText.replace(/\\s+/g,' ').slice(0,500)") };
  });

  await etape('caisse_chargement', async () => {
    const stop = video('caisse-chargement');
    const tv = Date.now(); await sleep(2500);
    const clic = await js(`var c=[].slice.call(document.querySelectorAll('[data-hook="CheckoutButtonDataHook.button"]')).filter(function(e){return e.getBoundingClientRect().width>0});if(!c.length)return {clic:false};c[0].click();return {clic:true,n:c.length}`);
    const t0 = Date.now(); const clicVideoMs = t0 - tv;
    const frise = []; let arrivee = null;
    while (Date.now() - t0 < 30000) {
      const p = await js('installer();return probe()');
      const ms = Date.now() - t0; frise.push({ ms, p });
      if (!arrivee && p && /^\/checkout/.test(p.u || '')) arrivee = ms;
      if (arrivee && ms - arrivee > 16000) break;
      await sleep(150);
    }
    await sleep(1500); await stop();
    const L = await js('return lire()');
    return { clic, clicVideoMs, arrivee, frise, paiements: await js('return paiements()'), echantillons: L && L.s ? L.s.slice(0, 1500) : L, cols: L && L.cols };
  });

  await etape('caisse_details', async () => {
    await sleep(3000);
    const d = await js('return details()');
    const p = await js('return probe()');
    // Hauteur naturelle du bloc express sans la réservation min-height (mesurée puis remise en place).
    const nat = await js(`var x=express();if(!x)return null;var a=x.style.getPropertyValue('min-height'),pr=x.style.getPropertyPriority('min-height');x.style.setProperty('min-height','0px','important');var h=x.getBoundingClientRect().height;var kids=[].slice.call(x.querySelectorAll('iframe')).map(function(f){return rc(f)});x.style.removeProperty('min-height');if(a)x.style.setProperty('min-height',a,pr);return {naturelle:+h.toFixed(1),avec:+x.getBoundingClientRect().height.toFixed(1),minHeightCalcule:getComputedStyle(x).minHeight,iframes:kids}`);
    await capture('caisse-stable');
    return { details: d, probe: p, expressNaturel: nat };
  });

  R.defilement = [];
  await etape('caisse_defilement', async () => {
    for (const [n, s2, d] of [['rapide-haut', 'haut', 140], ['rapide-bas', 'bas', 140]]) R.defilement.push(await balayer('caisse-' + n, s2, d));
    return { n: R.defilement.length };
  });

  // Clavier : appui réel sur le champ e-mail (rien n'est saisi), mesures, puis même chose avec le correctif visualViewport.
  const FIX_JS = (process.env.FIX_JS || '').trim() || "(function(){var b=document.getElementById('lvm-mineurs'),v=window.visualViewport;if(!b||!v||window.__lvmFix)return 'absent';window.__lvmFix=1;var f=function(){b.style.transform='translateY('+Math.max(0,v.offsetTop)+'px)'};v.addEventListener('scroll',f);v.addEventListener('resize',f);f();return 'pose'})()";
  async function clavier(nom) {
    const r = { nom };
    r.avant = await js("var m=mail();if(m)m.scrollIntoView({block:'center'});installer();lire();return probe()");
    await sleep(1200);
    const stop = video(nom);
    await sleep(1000);
    try {
      await ctxNatif();
      let el = await B.$(`-ios predicate string:type == 'XCUIElementTypeTextField' AND (label CONTAINS[c] 'mail' OR placeholderValue CONTAINS[c] 'mail' OR value CONTAINS[c] 'mail')`);
      if (!(await el.isExisting())) el = await B.$('(//XCUIElementTypeWebView//XCUIElementTypeTextField)[1]');
      r.champ = await el.getAttribute('label').catch(() => '?');
      await el.click(); r.tap = 'ok';
    } catch (e) { r.tapErr = String(e.message).slice(0, 200); }
    await sleep(2500);
    await ctxWeb();
    r.ouvert = await js('return probe()');
    r.actif = await js('return document.activeElement&&(document.activeElement.type||document.activeElement.tagName)');
    await capture(nom + '-clavier');
    r.balayage = await balayer(nom + '-clavier-rapide-haut', 'haut', 140, [0.45, 0.2]);
    r.apresBalayage = await js('return probe()');
    await capture(nom + '-clavier-apres-balayage');
    await js('if(document.activeElement)document.activeElement.blur();return 1');
    await sleep(2000); r.ferme = await js('return probe()');
    await stop();
    const L = await js('return lire()'); r.echantillons = L && L.s ? L.s.filter((_, i) => i % 2 === 0).slice(0, 600) : L;
    return r;
  }
  await etape('clavier_actuel', () => clavier('clavier-actuel'));
  await etape('clavier_correctif', async () => {
    const inj = await js('return ' + FIX_JS);
    const r = await clavier('clavier-correctif'); r.inj = inj; r.fixJs = FIX_JS; return r;
  });

  const autres = [];
  if (EXTRA) autres.unshift(['autre_url', EXTRA]);
  for (const [nom, u] of autres) {
    await etape(nom, async () => {
      await aller(u, 9000); await capture(nom);
      const p = await js('return probe()');
      const a = await balayer(nom + '-rapide-haut', 'haut', 140);
      const b = await balayer(nom + '-rapide-bas', 'bas', 140);
      return { probe: p, balayages: [a, b] };
    });
  }
} catch (e) {
  log('ERREUR GLOBALE', e.stack || e.message); R.erreurGlobale = String(e.stack || e.message).slice(0, 1500);
} finally {
  R.fin = new Date().toISOString(); R.dureeS = Math.round((Date.now() - DEBUT) / 1000); save();
  if (B) { try { await B.deleteSession(); } catch (e) {} }
  log('fin');
}
