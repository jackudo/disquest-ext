(function(){'use strict';
/* ============================================================
   DisQuest — Discord Quest Manager (UI Layer)
   Hanya lapisan antarmuka. Logic quest tidak diubah.
   ============================================================ */

/* ---------- Konstanta ---------- */
var POS_KEY='disquestWidgetPosition';
var LANG_KEY='disquestLanguage';
var LAUNCHER_SIZE=52;
var VIEWPORT_MARGIN=12;
var DRAG_THRESHOLD=6;
var MIN_PANEL_W=300,MAX_PANEL_W=380;
var MIN_PANEL_H=320,MAX_PANEL_H=520;
var SVG_NS='http://www.w3.org/2000/svg';

/* ---------- Warna (Fun Pixel Arcade: HIJAU NEON dominan, pink aksen, flat color) ---------- */
var THEME={
  bg:'rgba(8, 15, 11, 0.78)',card:'rgba(16, 28, 20, 0.90)',elevated:'rgba(12, 22, 16, 0.88)',
  green:'#39FF14',greenBright:'#66FF66',greenSoft:'#98FF98',
  pink:'#FF1493',pinkBright:'#FF3EB5',
  success:'#39FF14',warning:'#FFD400',error:'#FF4D6D',
  text:'#F4FFF6',textMuted:'#C7E8CE',
  border:'rgba(57, 255, 20, 0.6)',borderPink:'rgba(255, 20, 147, 0.6)',
  scrollTrack:'rgba(8, 15, 11, 0.82)',scrollThumb:'rgba(57, 255, 20, 0.7)',
  scrollThumbHover:'rgba(255, 62, 181, 0.85)'};



/* ---------- Font pixel (dengan fallback aman) ---------- */
var FONT_HEAD='"Silkscreen","Pixelify Sans",ui-monospace,monospace,sans-serif';
var FONT_BODY='"Pixelify Sans","Segoe UI",system-ui,sans-serif';



/* ---------- Teks UI ---------- */
var UI={
id:{appName:'DisQuest',subtitle:'Discord Quest Manager',active:'Aktif',
  loadingQuests:'Memuat quest...',
  summaryUnfinished:function(n){return n+' quest belum selesai';},
  emptyTitle:'Tidak ada data quest.',
  emptyBody:'Buka halaman Discord Quest Home, lalu tekan tombol DisQuest untuk memuat daftar quest.',
  doneTitle:'Semua beres!',doneBody:'Tidak ada quest yang belum selesai.',
  emptyAfterRunTitle:'Tidak ada quest aktif',
  emptyAfterRunBody:'Quest baru mungkin belum termuat. Muat ulang halaman, lalu tekan DisQuest lagi. Bisa juga gunakan tombol Muat ulang daftar.',
  errNoRuntime:'Extension tidak dapat dijalankan pada halaman ini.',
  errRuntime:'Terjadi kesalahan saat menjalankan DisQuest.',
  errTitle:'Terjadi kesalahan',
  footer:'DisQuest \u2022 Versi',
  sNotStarted:'Belum dimulai',sWaiting:'Menunggu',sProcessing:'Sedang diproses',
  sDone:'Selesai \u2713',sFailed:'Gagal',sNoData:'Data tidak tersedia',
  reloadTitle:'Muat ulang daftar',helpTitle:'Bantuan',
  helpHeading:'Cara Menggunakan DisQuest',
  helpSteps:['Buka halaman Discord Quest Home.','Terima (Accept) quest yang ingin dijalankan di Discord.','Klik tombol DisQuest di kanan bawah untuk memulai.','Buka panel lewat tombol panah untuk melihat progres.','Quest berjalan satu per satu sampai selesai, bukan bersamaan.','Jika quest baru tidak muncul, klik Muat ulang daftar atau reload halaman.'],
  helpNote:'DisQuest hanya menampilkan progres dari data yang dikirim halaman. Data tampilan tidak dikirim ke server eksternal.',
  helpBack:'Kembali',closePanel:'Tutup panel',openPanel:'Buka panel DisQuest',minimizeTitle:'Minimalkan DisQuest',
  btnAria:'DisQuest - mulai dan pantau quest',langAria:'Pilih bahasa',langId:'ID',langEn:'EN'},
en:{appName:'DisQuest',subtitle:'Discord Quest Manager',active:'Active',
  loadingQuests:'Loading quests...',
  summaryUnfinished:function(n){return n+' unfinished quests';},
  emptyTitle:'No quest data.',
  emptyBody:'Open the Discord Quest Home page, then press the DisQuest button to load the quest list.',
  doneTitle:'All clear!',doneBody:'No unfinished quests.',
  emptyAfterRunTitle:'No active quests',
  emptyAfterRunBody:'New quests may not have loaded yet. Reload the page, then press DisQuest again. Or use the Reload list button.',
  errNoRuntime:'Extension cannot run on this page.',
  errRuntime:'An error occurred while running DisQuest.',
  errTitle:'Error',
  footer:'DisQuest \u2022 Version',
  sNotStarted:'Not started',sWaiting:'Waiting',sProcessing:'Processing',
  sDone:'Done \u2713',sFailed:'Failed',sNoData:'No data available',
  reloadTitle:'Reload list',helpTitle:'Help',
  helpHeading:'How to Use DisQuest',
  helpSteps:['Open the Discord Quest Home page.','Accept the quests you want to run in Discord.','Click the DisQuest button at the bottom right to start.','Open the panel with the arrow button to see progress.','Quests run one at a time, not simultaneously.','If new quests do not appear, click Reload list or reload the page.'],
  helpNote:'DisQuest only displays progress from data provided by the page. Display data is not sent to an external server.',
  helpBack:'Back',closePanel:'Close panel',openPanel:'Open DisQuest panel',minimizeTitle:'Minimize DisQuest',
  btnAria:'DisQuest - start and monitor quests',langAria:'Select language',langId:'ID',langEn:'EN'}
};

/* ---------- State runtime ---------- */
var isOpen=false,activeView='quests',buttonBusy=false,hasRun=false,isExecuting=false;
var currentLang='id',langLoaded=false,extensionVersion='';
var questStateCache=new Map();
var observer=null,lastUrl=window.location.href,urlCheckTimer=null;
var resizeListenerAttached=false;

var root=null,launcher=null,shell=null,contentEl=null,summaryEl=null;
var footerEl=null,headerBadgeEl=null,langToggleEl=null;
var titleNameEl=null,titleSubEl=null,countEl=null,headerLogoBtnEl=null;

var anchorX=0,anchorY=0;
var isPointerDown=false,isDragging=false;
var startPX=0,startPY=0,startAX=0,startAY=0;
var dragStartLeft=0,dragStartTop=0;

var animState='closed';
var geo=null;
var fallbackTimer=null;

/* ---------- Helper umum ---------- */
function t(key){var args=[].slice.call(arguments,1);var tr=UI[currentLang]||UI.id;var v=tr[key];if(v===undefined)return key;if(typeof v==='function')return v.apply(null,args);return v;}
function clamp(v,min,max){return Math.min(Math.max(v,min),max);}
function el(tag,opts){opts=opts||{};var e=document.createElement(tag);if(opts.c)e.className=opts.c;if(opts.t!=null)e.textContent=opts.t;if(opts.a)Object.keys(opts.a).forEach(function(k){e.setAttribute(k,opts.a[k])});return e;}
function isQuestHome(){return window.location.pathname.indexOf('/quest-home')!==-1;}

/* ---------- Persentase & format (tidak mengubah data quest) ---------- */
function pct(progress,target){return target>0?Math.min(100,Math.max(0,(progress/target)*100)):0;}
function fmtProgress(q){if(typeof q.progress==='number'&&typeof q.target==='number'&&q.target>0)return q.progress+' / '+q.target;return '';}
function qStatus(q){if(q.completed)return{text:t('sDone'),state:'done'};if(typeof q.target!=='number'||q.target<=0)return{text:t('sNoData'),state:'nodata'};if(typeof q.progress==='number'&&q.progress>0)return{text:t('sProcessing'),state:'active'};return{text:t('sNotStarted'),state:'idle'};}
function countActive(){var n=0;questStateCache.forEach(function(q){if(!q.completed)n++});return n;}
function readVer(){if(!extensionVersion){try{if(typeof chrome!=='undefined'&&chrome.runtime&&chrome.runtime.getManifest)extensionVersion=chrome.runtime.getManifest().version||'';}catch(e){extensionVersion='';}}return extensionVersion;}

/* ---------- Logo & ikon lokal (HTML/CSS/SVG) ---------- */
function mkBadge(){
  /* Wrapper badge berisi: logoImage (PNG) + fallbackDQ. Default tampilkan PNG,
     fallback DQ hanya muncul jika gambar benar-benar gagal dimuat. */
  var b=el('span',{c:'dq-badge',a:{'aria-hidden':'true'}});
  if(isExecuting)b.classList.add('is-loading');
  var fallback=el('span',{c:'dq-badge__fallback',t:'DQ'});
  var src='';
  try{if(typeof chrome!=='undefined'&&chrome.runtime&&chrome.runtime.getURL)src=chrome.runtime.getURL('assets/disquest-logo.png');}catch(e){src='';}
  if(src){
    var img=el('img',{c:'dq-badge__img',a:{src:src,alt:'DisQuest',draggable:'false',decoding:'async'}});
    /* Sembunyikan fallback dulu; tunggu hasil load PNG. */
    fallback.hidden=true;
    img.addEventListener('load',function(){
      b.classList.add('has-logo');   /* badge jadi transparan, kotak hilang */
      img.hidden=false;fallback.hidden=true;
    });
    img.addEventListener('error',function(){
      b.classList.remove('has-logo');
      img.hidden=true;fallback.hidden=false;
    });
    b.appendChild(img);
  }
  b.appendChild(fallback);
  return b;
}
function mkLogo(){var w=el('span',{c:'dq-logo-wrap',a:{'aria-hidden':'true'}});w.appendChild(mkBadge());return w;}
function setLauncherLoading(loading){
  isExecuting=loading;
  if(!launcher)return;
  var badge=launcher.querySelector('.dq-badge');
  if(badge){
    if(loading)badge.classList.add('is-loading');
    else badge.classList.remove('is-loading');
  }
}
function mkIcon(name){
  var s=document.createElementNS(SVG_NS,'svg');
  s.setAttribute('viewBox','0 0 24 24');s.setAttribute('width','14');s.setAttribute('height','14');s.setAttribute('aria-hidden','true');
  if(name==='chevron'){s.setAttribute('class','dq-chevron');
    var p=document.createElementNS(SVG_NS,'path');
    p.setAttribute('d','M6 9l6 6 6-6');p.setAttribute('fill','none');p.setAttribute('stroke','currentColor');
    p.setAttribute('stroke-width','2.4');p.setAttribute('stroke-linecap','round');p.setAttribute('stroke-linejoin','round');
    s.appendChild(p);
  }else if(name==='refresh'){
    ['M1 4v6h6','M23 14v6h-6','M20.49 9A9 9 0 0 0 5.64 5.64L1 10m22 4l-4.64 4.36A9 9 0 0 1 3.51 15'].forEach(function(d){
      var p=document.createElementNS(SVG_NS,'path');
      p.setAttribute('d',d);p.setAttribute('fill','none');p.setAttribute('stroke','currentColor');
      p.setAttribute('stroke-width','2');p.setAttribute('stroke-linecap','round');p.setAttribute('stroke-linejoin','round');
      s.appendChild(p);
    });
  }else if(name==='help'){
    var c=document.createElementNS(SVG_NS,'circle');
    c.setAttribute('cx','12');c.setAttribute('cy','12');c.setAttribute('r','10');c.setAttribute('fill','none');c.setAttribute('stroke','currentColor');c.setAttribute('stroke-width','2');
    s.appendChild(c);
    var tx=document.createElementNS(SVG_NS,'text');
    tx.setAttribute('x','12');tx.setAttribute('y','17');tx.setAttribute('text-anchor','middle');
    tx.setAttribute('font-size','13');tx.setAttribute('font-weight','800');tx.setAttribute('fill','currentColor');tx.setAttribute('font-family','sans-serif');
    tx.textContent='?';s.appendChild(tx);
  }
  return s;
}

/* ============================================================
   CSS
   ============================================================ */
function injectFonts(){
  /* Muat font pixel dari Google Fonts secara ringan. Aman jika gagal: ada fallback. */
  if(document.getElementById('disquest-fonts'))return;
  try{
    var l=document.createElement('link');
    l.id='disquest-fonts';l.rel='stylesheet';
    l.href='https://fonts.googleapis.com/css2?family=Silkscreen:wght@400;700&family=Pixelify+Sans:wght@400;500;600;700&display=swap';
    (document.head||document.documentElement).appendChild(l);
  }catch(e){}
}
function injectStyles(){
  if(document.getElementById('disquest-styles'))return;
  injectFonts();
  var T=THEME;
  /* Flat color, tanpa gradient. Glow solid hijau (dominan) + pink (aksen). */
  var px='0 4px 0 rgba(0,0,0,.5)';
  var glowGreen='0 0 16px rgba(57,255,20,.6)';
  var glowGreenStrong='0 0 22px rgba(57,255,20,.7),0 0 10px rgba(102,255,102,.5)';
  var glowPink='0 0 12px rgba(255,20,147,.6)';
  var blur='backdrop-filter:blur(5px);-webkit-backdrop-filter:blur(5px);';
  var rules=[
    '.dq-font{font-family:'+FONT_BODY+'}',
    /* Launcher: outline hijau neon dominan, aksen pink di badge */
    '.dq-root{position:fixed;z-index:2147483000;width:'+LAUNCHER_SIZE+'px;height:'+LAUNCHER_SIZE+'px;border:3px solid '+T.green+';border-radius:8px;background:'+T.bg+';'+blur+'color:'+T.text+';box-shadow:'+px+','+glowGreenStrong+';overflow:hidden;box-sizing:border-box;display:flex;flex-direction:column;image-rendering:pixelated;transition:width .12s steps(6),height .12s steps(6),left .12s steps(6),top .12s steps(6),box-shadow .2s}',
    '.dq-root.is-dragging{transition:none!important;cursor:grabbing}',
    '.dq-root.is-open{border-radius:10px;border-color:'+T.green+';box-shadow:0 8px 0 rgba(0,0,0,.55),0 0 26px rgba(57,255,20,.6),4px 4px 0 rgba(255,20,147,.32),0 0 14px rgba(255,20,147,.3);cursor:default}',
    '.dq-root.is-open .dq-launcher{opacity:0;pointer-events:none}',
    '.dq-launcher{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;cursor:grab;touch-action:none;user-select:none;-webkit-user-select:none;pointer-events:auto;transition:opacity .12s ease}',
    '.dq-launcher:hover .dq-badge{box-shadow:0 0 18px rgba(57,255,20,.85);transform:translateY(-1px) rotate(-3deg)}',
    '.dq-logo-wrap{display:inline-flex;align-items:center;justify-content:center;width:36px;height:36px;pointer-events:none}',
    /* Badge: default kotak fallback (border pink + bg gelap). Saat PNG termuat -> transparan. */
    '.dq-badge{position:relative;display:inline-flex;align-items:center;justify-content:center;width:36px;height:36px;border-radius:6px;border:2px solid '+T.pink+';font-family:'+FONT_HEAD+';font-size:12px;letter-spacing:.5px;color:'+T.pink+';background:'+T.elevated+';box-shadow:inset 0 0 0 1px rgba(0,0,0,.2),'+glowPink+';transition:box-shadow .15s,transform .15s;animation:dq-bob 3s ease-in-out infinite}',
    '.dq-badge.has-logo{border:none;background:transparent;box-shadow:none;color:transparent}',
    '.dq-badge.is-loading{background:'+T.elevated+';border:2px solid '+T.green+';color:transparent;text-shadow:none;box-shadow:'+glowGreen+';animation:dq-pulse 1s steps(2) infinite}',
    '.dq-badge__img{width:32px;height:32px;object-fit:contain;image-rendering:pixelated;image-rendering:crisp-edges;user-select:none;-webkit-user-drag:none;pointer-events:none;filter:drop-shadow(0 0 6px rgba(57,255,20,.55))}',
    '.dq-badge__img[hidden]{display:none}',
    '.dq-badge__fallback{display:inline-flex;align-items:center;justify-content:center}',
    '.dq-badge__fallback[hidden]{display:none}',
    '.dq-badge.is-loading .dq-badge__img{opacity:0}',
    /* Count: aksen pink kecil */
    '.dq-quest-count{position:absolute;top:1px;right:1px;min-width:16px;height:16px;padding:0 3px;font-family:'+FONT_HEAD+';font-size:9px;color:#0A100C;background:'+T.pink+';border:1px solid rgba(0,0,0,.4);border-radius:4px;display:flex;align-items:center;justify-content:center;box-shadow:'+glowPink+';pointer-events:none;animation:dq-pop 1.6s ease-in-out infinite}',
    '.dq-quest-count[hidden]{display:none}',
    /* Shell */
    '.dq-shell{position:relative;flex:1 1 auto;min-height:0;display:flex;flex-direction:column;opacity:0;visibility:hidden;transition:opacity .16s ease}',
    '.dq-shell.dq-visible{opacity:1;visibility:visible}',
    /* Header: flat hijau gelap, border hijau neon */
    '.dq-header{position:relative;flex:0 0 auto;display:flex;align-items:center;gap:8px;padding:11px 13px;background:'+T.elevated+';border-bottom:3px solid '+T.green+';overflow:hidden}',
    '.dq-header::after{content:"\\2727 \\2661 \\2727";position:absolute;top:4px;right:8px;font-size:8px;letter-spacing:2px;color:'+T.pink+';opacity:.7;pointer-events:none;animation:dq-twinkle 2.4s ease-in-out infinite}',
    '.dq-header[data-dq-drag-handle]{cursor:grab;touch-action:none;user-select:none;-webkit-user-select:none}',
    '.dq-header[data-dq-drag-handle].is-grabbing{cursor:grabbing}',
    '.dq-logo-btn{pointer-events:auto;cursor:pointer;border-radius:6px;transition:transform .12s}',
    '.dq-logo-btn:hover{transform:translateY(-1px) rotate(-4deg)}',
    '.dq-logo-btn:focus-visible{outline:2px solid '+T.green+';outline-offset:2px}',
    '.dq-header__titles{flex:1 1 auto;min-width:0}',
    '.dq-header__name{font-family:'+FONT_HEAD+';font-size:14px;letter-spacing:.5px;line-height:1.2;color:'+T.green+';text-shadow:0 0 8px rgba(57,255,20,.7),2px 2px 0 rgba(0,0,0,.5);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
    '.dq-header__subtitle{font-size:10px;color:'+T.greenSoft+';margin-top:3px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
    /* Header badge quest aktif: aksen PINK */
    '.dq-header__badge{flex:0 0 auto;font-family:'+FONT_HEAD+';font-size:9px;color:#0A100C;background:'+T.pink+';border:1px solid rgba(0,0,0,.35);border-radius:4px;padding:3px 6px;box-shadow:'+glowPink+';animation:dq-pop 1.8s ease-in-out infinite}',
    '.dq-header__badge[hidden]{display:none}',
    /* Action buttons: flat, hover hijau */
    '.dq-actions{flex:0 0 auto;display:flex;align-items:center;gap:4px;margin-left:auto}',
    '.dq-action-btn{display:inline-flex;align-items:center;justify-content:center;width:28px;height:28px;min-width:28px;min-height:28px;border-radius:6px;border:2px solid '+T.border+';background:'+T.elevated+';color:'+T.textMuted+';cursor:pointer;padding:0;box-shadow:0 3px 0 rgba(0,0,0,.45);transition:transform .1s,box-shadow .12s,color .12s,border-color .12s}',
    '.dq-action-btn:hover{color:'+T.green+';border-color:'+T.green+';transform:translateY(-2px);box-shadow:0 5px 0 rgba(0,0,0,.45),'+glowGreen+'}',
    '.dq-action-btn:active{transform:translateY(1px);box-shadow:0 1px 0 rgba(0,0,0,.45)}',
    '.dq-action-btn:focus-visible{outline:2px solid '+T.green+';outline-offset:1px}',
    '.dq-chevron{transition:transform .2s steps(3)}',
    '.dq-chevron--up{transform:rotate(180deg)}',
    /* Summary */
    '.dq-summary{padding:8px 13px;font-family:'+FONT_HEAD+';font-size:9px;letter-spacing:.3px;color:'+T.greenSoft+';border-bottom:2px solid '+T.border+';flex:0 0 auto}',
    '.dq-summary[hidden]{display:none}',
    /* Content + scrollbar hijau */
    '.dq-content{flex:1 1 auto;min-height:0;padding:11px 13px;overflow-y:auto;overflow-x:hidden;display:flex;flex-direction:column;gap:10px;animation:dq-slidein .2s ease}',
    '.dq-content::-webkit-scrollbar{width:10px}',
    '.dq-content::-webkit-scrollbar-track{background:'+T.scrollTrack+';border-left:2px solid rgba(57,255,20,.25)}',
    '.dq-content::-webkit-scrollbar-thumb{background:'+T.scrollThumb+';border:2px solid rgba(10,16,12,.6);border-radius:4px}',
    '.dq-content::-webkit-scrollbar-thumb:hover{background:'+T.scrollThumbHover+'}',
    '@supports(scrollbar-width:thin){.dq-content{scrollbar-width:thin;scrollbar-color:'+T.scrollThumb+' '+T.scrollTrack+'}}',
    /* Quest card: flat, border hijau, hover hijau */
    '.dq-card{background:'+T.card+';border:2px solid '+T.border+';border-radius:8px;padding:10px 12px;box-shadow:0 3px 0 rgba(0,0,0,.45),inset 0 0 0 1px rgba(57,255,20,.06);transition:transform .1s,box-shadow .12s,border-color .12s}',
    '.dq-card:hover{transform:translateY(-2px);border-color:'+T.green+';box-shadow:0 5px 0 rgba(0,0,0,.45),'+glowGreen+'}',
    '.dq-card.is-done{border-color:'+T.green+';box-shadow:0 3px 0 rgba(0,0,0,.45),'+glowGreen+'}',
    '.dq-card.is-active{border-color:'+T.greenBright+';box-shadow:0 3px 0 rgba(0,0,0,.45),'+glowGreen+'}',
    '.dq-card__head{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:7px}',
    '.dq-card__name{font-family:'+FONT_HEAD+';font-size:11px;letter-spacing:.2px;color:'+T.text+';overflow:hidden;text-overflow:ellipsis;white-space:nowrap;flex:1 1 auto;min-width:0}',
    '.dq-card__pct{font-family:'+FONT_HEAD+';font-size:10px;font-variant-numeric:tabular-nums;color:'+T.greenSoft+';flex:0 0 auto}',
    '.dq-card.is-done .dq-card__pct{color:'+T.green+'}',
    '.dq-card.is-active .dq-card__pct{color:'+T.greenBright+'}',
    /* Progress bar: blok pixel FLAT hijau (tanpa gradient) */
    '.dq-bar{position:relative;height:14px;border-radius:4px;background:'+T.elevated+';border:2px solid rgba(0,0,0,.45);overflow:hidden;box-shadow:inset 0 1px 0 rgba(0,0,0,.4)}',
    '.dq-bar__fill{height:100%;width:0%;border-radius:2px;background-color:'+T.green+';background-image:repeating-linear-gradient(90deg,rgba(0,0,0,.32) 0,rgba(0,0,0,.32) 2px,transparent 2px,transparent 7px);box-shadow:0 0 8px rgba(57,255,20,.6);transition:width .3s steps(12)}',
    '.dq-card.is-active .dq-bar__fill{animation:dq-barglow 1.6s ease-in-out infinite}',
    '.dq-card.is-done .dq-bar__fill{background-color:'+T.greenBright+';box-shadow:0 0 12px rgba(57,255,20,.8)}',
    '.dq-card.is-error .dq-bar__fill{background-color:'+T.error+';box-shadow:0 0 10px rgba(255,77,109,.6)}',
    '.dq-card__status{margin-top:7px;font-size:11px;color:'+T.textMuted+'}',
    '.dq-card.is-done .dq-card__status{color:'+T.green+'}',
    /* States */
    '.dq-state{padding:16px 6px;text-align:center}',
    '.dq-state__mascot{font-size:34px;line-height:1;margin-bottom:6px;display:inline-block;color:'+T.green+';animation:dq-bob 2.6s ease-in-out infinite;filter:drop-shadow(0 0 8px rgba(57,255,20,.6))}',
    '.dq-state--error .dq-state__mascot{color:'+T.error+';filter:drop-shadow(0 0 8px rgba(255,77,109,.6))}',
    '.dq-state__title{font-family:'+FONT_HEAD+';font-size:12px;letter-spacing:.3px;margin-bottom:6px;color:'+T.text+'}',
    '.dq-state__body{font-size:12px;color:'+T.textMuted+';line-height:1.55}',
    '.dq-state--error .dq-state__title{color:'+T.error+'}',
    /* Loading: pixel dots flat hijau + 1 aksen pink */
    '.dq-loading{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;padding:18px 4px;font-family:'+FONT_HEAD+';font-size:10px;letter-spacing:.4px;color:'+T.greenSoft+'}',
    '.dq-loading__mascot{font-size:26px;line-height:1;color:'+T.green+';animation:dq-bob 1.8s ease-in-out infinite;filter:drop-shadow(0 0 6px rgba(57,255,20,.6))}',
    '.dq-loading__dots{display:flex;gap:6px}',
    '.dq-loading__dot{width:9px;height:9px;border-radius:2px;background:'+T.green+';border:1px solid rgba(0,0,0,.4);box-shadow:'+glowGreen+';animation:dq-blink 1s steps(2) infinite}',
    '.dq-loading__dot:nth-child(2){background:'+T.greenBright+';animation-delay:.16s}',
    '.dq-loading__dot:nth-child(3){background:'+T.pink+';box-shadow:'+glowPink+';animation-delay:.32s}',
    /* Keyframes */
    '@keyframes dq-blink{0%{opacity:.25;transform:translateY(0)}50%{opacity:1;transform:translateY(-4px)}100%{opacity:.25;transform:translateY(0)}}',
    '@keyframes dq-pulse{0%{opacity:.65}50%{opacity:1}100%{opacity:.65}}',
    '@keyframes dq-pop{0%{transform:scale(1)}50%{transform:scale(1.12)}100%{transform:scale(1)}}',
    '@keyframes dq-bob{0%{transform:translateY(0)}50%{transform:translateY(-3px)}100%{transform:translateY(0)}}',
    '@keyframes dq-twinkle{0%{opacity:.3}50%{opacity:.9}100%{opacity:.3}}',
    '@keyframes dq-barglow{0%{filter:brightness(1)}50%{filter:brightness(1.3)}100%{filter:brightness(1)}}',
    '@keyframes dq-fade{from{opacity:0}to{opacity:1}}',
    '@keyframes dq-slidein{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:translateY(0)}}',
    /* Help */
    '.dq-help{padding:4px 2px;animation:dq-slidein .2s ease}',
    '.dq-help__title{font-family:'+FONT_HEAD+';font-size:12px;letter-spacing:.3px;margin-bottom:12px;color:'+T.green+';text-shadow:'+glowGreen+'}',
    '.dq-help__list{list-style:none;margin:0;padding:0;counter-reset:dqstep}',
    '.dq-help__list li{position:relative;padding-left:26px;margin-bottom:11px;font-size:12px;color:'+T.textMuted+';line-height:1.55}',
    '.dq-help__list li::before{counter-increment:dqstep;content:counter(dqstep);position:absolute;left:0;top:0;width:18px;height:18px;border-radius:5px;border:1px solid rgba(0,0,0,.35);background:'+T.green+';color:#0A100C;font-family:'+FONT_HEAD+';font-size:9px;text-align:center;line-height:18px;box-shadow:'+glowGreen+'}',
    /* Langkah genap memakai aksen pink (selang-seling 60/40) */
    '.dq-help__list li:nth-child(even)::before{background:'+T.pink+';color:#0A100C;box-shadow:'+glowPink+'}',
    '.dq-help__note{margin-top:12px;padding:10px;border-radius:6px;background:'+T.elevated+';border:2px solid '+T.borderPink+';font-size:11px;color:'+T.text+';line-height:1.55;box-shadow:inset 0 0 0 1px rgba(255,20,147,.15)}',
    '.dq-help__back{margin-top:12px;width:100%;padding:9px 12px;border-radius:6px;border:2px solid '+T.border+';background:'+T.elevated+';color:'+T.text+';font-family:'+FONT_HEAD+';font-size:10px;letter-spacing:.4px;cursor:pointer;box-shadow:0 3px 0 rgba(0,0,0,.45);transition:transform .1s,box-shadow .12s,border-color .12s}',
    '.dq-help__back:hover{border-color:'+T.green+';color:'+T.green+';transform:translateY(-2px);box-shadow:0 5px 0 rgba(0,0,0,.45),'+glowGreen+'}',
    '.dq-help__back:active{transform:translateY(1px);box-shadow:0 1px 0 rgba(0,0,0,.45)}',
    /* Footer: aksen pink heart + green star */
    '.dq-panel__footer{padding:8px 13px;font-family:'+FONT_HEAD+';font-size:8px;letter-spacing:.4px;color:'+T.textMuted+';text-align:center;border-top:2px solid '+T.border+';flex:0 0 auto}',
    '.dq-panel__footer::before{content:"\\2661 ";color:'+T.pink+'}',
    '.dq-panel__footer::after{content:" \\2727";color:'+T.green+'}',
    /* Lang toggle: flat, aktif hijau solid */
    '.dq-lang-toggle{display:flex;align-items:center;border-radius:6px;overflow:hidden;border:2px solid '+T.border+';flex:0 0 auto;box-shadow:0 2px 0 rgba(0,0,0,.45)}',
    '.dq-lang-toggle__btn{padding:4px 8px;font-family:'+FONT_HEAD+';font-size:9px;cursor:pointer;border:none;background:transparent;color:'+T.textMuted+';transition:background .15s,color .15s}',
    '.dq-lang-toggle__btn:hover{color:'+T.pink+'}',
    '.dq-lang-toggle__btn:focus-visible{outline:2px solid '+T.green+';outline-offset:-2px}',
    '.dq-lang-toggle__btn--active{background:'+T.green+';color:#0A100C}',
    /* Reduced motion */
    '@media(prefers-reduced-motion:reduce){.dq-root,.dq-shell,.dq-bar__fill,.dq-chevron,.dq-content,.dq-help,.dq-card,.dq-action-btn,.dq-help__back{transition:none;animation:none}.dq-loading__dot,.dq-loading__mascot,.dq-state__mascot,.dq-quest-count,.dq-header__badge,.dq-badge,.dq-badge.is-loading,.dq-header::after,.dq-card.is-active .dq-bar__fill{animation:none}}'
  ].join('');
  var s=document.createElement('style');s.id='disquest-styles';s.textContent=rules;
  (document.head||document.documentElement).appendChild(s);
}

/* ============================================================
   POSISI & PENYIMPANAN
   ============================================================ */
function clampAnchor(){
  anchorX=clamp(anchorX,VIEWPORT_MARGIN,window.innerWidth-LAUNCHER_SIZE-VIEWPORT_MARGIN);
  anchorY=clamp(anchorY,VIEWPORT_MARGIN,window.innerHeight-LAUNCHER_SIZE-VIEWPORT_MARGIN);
}
function applyAnchorPos(){
  if(!root)return;
  root.style.left=anchorX+'px';root.style.top=anchorY+'px';
  root.style.width=LAUNCHER_SIZE+'px';root.style.height=LAUNCHER_SIZE+'px';
  root.style.right='auto';root.style.bottom='auto';
}
function savePos(){
  try{localStorage.setItem(POS_KEY,JSON.stringify({x:anchorX,y:anchorY}));}catch(e){}
  try{if(typeof chrome!=='undefined'&&chrome.storage&&chrome.storage.local)chrome.storage.local.set({disquestWidgetPosition:{x:anchorX,y:anchorY}});}catch(e){}
}
function setDefaultPos(){
  anchorX=window.innerWidth-LAUNCHER_SIZE-VIEWPORT_MARGIN;
  anchorY=window.innerHeight-LAUNCHER_SIZE-VIEWPORT_MARGIN;
  clampAnchor();
}
function loadPos(cb){
  if(typeof chrome!=='undefined'&&chrome.storage&&chrome.storage.local){
    chrome.storage.local.get([POS_KEY],function(r){
      var p=r&&r[POS_KEY];
      if(p&&typeof p.x==='number'&&typeof p.y==='number'){anchorX=p.x;anchorY=p.y;clampAnchor();cb();return;}
      tryLocalAndDefault(cb);
    });
  }else{tryLocalAndDefault(cb);}
}
function tryLocalAndDefault(cb){
  try{var ls=localStorage.getItem(POS_KEY);
    if(ls){var p=JSON.parse(ls);if(p&&typeof p.x==='number'&&typeof p.y==='number'){anchorX=p.x;anchorY=p.y;clampAnchor();cb();return;}}
  }catch(e){}
  setDefaultPos();cb();
}

/* ============================================================
   GEOMETRI PANEL
   ============================================================ */
function computeExpandGeometry(){
  var m=VIEWPORT_MARGIN,s=LAUNCHER_SIZE;
  var vw=window.innerWidth,vh=window.innerHeight;
  var aR=anchorX+s,aB=anchorY+s;
  var cX=anchorX+s/2,cY=anchorY+s/2;
  var hDir=cX>=vw/2?'left':'right';
  var vDir=cY>=vh/2?'up':'down';
  var spaceR=vw-anchorX-m,spaceL=aR-m,spaceD=vh-anchorY-m,spaceU=aB-m;
  var tw,tl,th,tt;
  if(hDir==='right'){tw=clamp(spaceR,MIN_PANEL_W,MAX_PANEL_W);if(spaceR<MIN_PANEL_W)tw=Math.max(spaceR,180);tl=anchorX;}
  else{tw=clamp(spaceL,MIN_PANEL_W,MAX_PANEL_W);if(spaceL<MIN_PANEL_W)tw=Math.max(spaceL,180);tl=aR-tw;}
  if(vDir==='down'){th=clamp(spaceD,MIN_PANEL_H,MAX_PANEL_H);if(spaceD<MIN_PANEL_H)th=Math.max(spaceD,200);tt=anchorY;}
  else{th=clamp(spaceU,MIN_PANEL_H,MAX_PANEL_H);if(spaceU<MIN_PANEL_H)th=Math.max(spaceU,200);tt=aB-th;}
  tw=Math.min(tw,vw-m*2);th=Math.min(th,vh-m*2);
  if(tl<m)tl=m;if(tt<m)tt=m;
  if(tl+tw>vw-m)tl=vw-m-tw;if(tt+th>vh-m)tt=vh-m-th;
  if(tl<m)tl=m;if(tt<m)tt=m;
  return{hDir:hDir,vDir:vDir,targetLeft:tl,targetTop:tt,targetWidth:tw,targetHeight:th};
}
function recomputeAnchorFromPanel(){
  if(!root||!geo)return;
  var rect=root.getBoundingClientRect();
  var pw=rect.width,ph=rect.height,pl=rect.left,pt=rect.top;
  if(geo.hDir==='right'){anchorX=pl;}else{anchorX=pl+pw-LAUNCHER_SIZE;}
  if(geo.vDir==='down'){anchorY=pt;}else{anchorY=pt+ph-LAUNCHER_SIZE;}
  clampAnchor();
}

/* ============================================================
   ANIMASI DUA TAHAP
   ============================================================ */
function clearFallback(){if(fallbackTimer){clearTimeout(fallbackTimer);fallbackTimer=null;}}
function hideShell(){if(shell)shell.classList.remove('dq-visible');}
function showShell(){if(shell)shell.classList.add('dq-visible');}

function startOpen(){
  isOpen=true;geo=computeExpandGeometry();hideShell();animState='expanding-w';
  root.classList.add('is-open');
  requestAnimationFrame(function(){
    root.style.width=geo.targetWidth+'px';root.style.left=geo.targetLeft+'px';
    root.style.right='auto';root.style.bottom='auto';
    clearFallback();fallbackTimer=setTimeout(function(){if(animState==='expanding-w')startHeightStage();},200);
  });
}
function startHeightStage(){
  clearFallback();animState='expanding-h';
  requestAnimationFrame(function(){
    root.style.height=geo.targetHeight+'px';root.style.top=geo.targetTop+'px';
    root.style.right='auto';root.style.bottom='auto';
    clearFallback();fallbackTimer=setTimeout(function(){if(animState==='expanding-h')finishOpen();},200);
  });
}
function finishOpen(){clearFallback();animState='open';showShell();renderContent();}
function startClose(){
  isOpen=false;hideShell();animState='collapsing-h';
  requestAnimationFrame(function(){
    root.style.height=LAUNCHER_SIZE+'px';root.style.top=anchorY+'px';
    root.style.right='auto';root.style.bottom='auto';
    clearFallback();fallbackTimer=setTimeout(function(){if(animState==='collapsing-h')startCloseWidth();},200);
  });
}
function startCloseWidth(){
  clearFallback();animState='collapsing-w';
  requestAnimationFrame(function(){
    root.style.width=LAUNCHER_SIZE+'px';root.style.left=anchorX+'px';
    root.style.right='auto';root.style.bottom='auto';
    clearFallback();fallbackTimer=setTimeout(function(){if(animState==='collapsing-w')finishClose();},200);
  });
}
function finishClose(){clearFallback();animState='closed';root.classList.remove('is-open');applyAnchorPos();}

function onTransitionEnd(e){
  var prop=e.propertyName;
  if(animState==='expanding-w'&&(prop==='width'||prop==='left'))startHeightStage();
  else if(animState==='expanding-h'&&(prop==='height'||prop==='top'))finishOpen();
  else if(animState==='collapsing-h'&&(prop==='height'||prop==='top'))startCloseWidth();
  else if(animState==='collapsing-w'&&(prop==='width'||prop==='left'))finishClose();
}

function toggleOpen(){
  if(animState!=='closed'&&animState!=='open')return;
  if(!root){buildWidget();return;}
  if(isOpen)startClose();else startOpen();
}

/* ============================================================
   DRAG (Pointer Events)
   ============================================================ */
function onPointerDown(e){
  if(e.button!==0)return;
  if(e.target.closest('[data-dq-no-drag]'))return;
  if(isOpen){var hdr=e.target.closest('[data-dq-drag-handle]');if(!hdr)return;}
  e.preventDefault();
  isPointerDown=true;isDragging=false;
  startPX=e.clientX;startPY=e.clientY;startAX=anchorX;startAY=anchorY;
  dragStartLeft=parseFloat(root.style.left)||anchorX;
  dragStartTop=parseFloat(root.style.top)||anchorY;
  try{root.setPointerCapture(e.pointerId);}catch(err){}
}
function onPointerMove(e){
  if(!isPointerDown)return;
  var dx=e.clientX-startPX,dy=e.clientY-startPY;
  if(!isDragging&&Math.hypot(dx,dy)>DRAG_THRESHOLD){
    isDragging=true;root.classList.add('is-dragging');
    if(isOpen){var hdr=root.querySelector('[data-dq-drag-handle]');if(hdr)hdr.classList.add('is-grabbing');}
  }
  if(!isDragging)return;
  if(isOpen){
    var rect=root.getBoundingClientRect();
    var nl=clamp(dragStartLeft+dx,VIEWPORT_MARGIN,window.innerWidth-rect.width-VIEWPORT_MARGIN);
    var nt=clamp(dragStartTop+dy,VIEWPORT_MARGIN,window.innerHeight-rect.height-VIEWPORT_MARGIN);
    root.style.left=nl+'px';root.style.top=nt+'px';root.style.right='auto';root.style.bottom='auto';
  }else{
    anchorX=startAX+dx;anchorY=startAY+dy;clampAnchor();
    root.style.left=anchorX+'px';root.style.top=anchorY+'px';
  }
}
function onPointerUp(e){
  if(!isPointerDown)return;
  isPointerDown=false;
  try{root.releasePointerCapture(e.pointerId);}catch(err){}
  if(isDragging){
    isDragging=false;root.classList.remove('is-dragging');
    var hdr=root.querySelector('[data-dq-drag-handle]');if(hdr)hdr.classList.remove('is-grabbing');
    if(isOpen){recomputeAnchorFromPanel();geo=computeExpandGeometry();}
    savePos();
  }else if(!isOpen){
    /* Launcher tertutup: klik mana saja membuka panel & memulai eksekusi quest */
    toggleOpen();
    handleBtnClick();
  }else if(isMinimizeTarget(e.target)){
    /* Panel terbuka: hanya logo DQ atau tombol panah (data-dq-action=minimize) */
    toggleOpen();
  }
  /* Klik di area header biasa tidak melakukan apa pun */
}
function isMinimizeTarget(target){
  return !!(target&&target.closest&&target.closest('[data-dq-action="minimize"]'));
}
function onPointerCancel(e){
  if(!isPointerDown)return;
  isPointerDown=false;isDragging=false;root.classList.remove('is-dragging');
  var hdr=root.querySelector('[data-dq-drag-handle]');if(hdr)hdr.classList.remove('is-grabbing');
  try{root.releasePointerCapture(e.pointerId);}catch(err){}
}
function onRootKey(e){
  if(e.key==='Enter'||e.key===' '||e.key==='Spacebar'){e.preventDefault();toggleOpen();}
}
function stopProp(e){e.stopPropagation();}

function onResize(){
  clampAnchor();
  if(animState==='open'&&geo){
    geo=computeExpandGeometry();
    root.style.width=geo.targetWidth+'px';root.style.height=geo.targetHeight+'px';
    root.style.left=geo.targetLeft+'px';root.style.top=geo.targetTop+'px';
  }else{applyAnchorPos();}
  savePos();
}

/* ============================================================
   PEMBANGUNAN WIDGET
   ============================================================ */
function buildWidget(){
  if(root)return;
  injectStyles();
  root=el('div',{c:'dq-root dq-font',a:{id:'DisQuestWidgetRoot','data-dq-patch':'open-drag-v2','aria-label':t('btnAria'),role:'button',tabindex:'0',title:t('btnAria')}});
  applyAnchorPos();
  root.addEventListener('pointerdown',onPointerDown);
  root.addEventListener('pointermove',onPointerMove);
  root.addEventListener('pointerup',onPointerUp);
  root.addEventListener('pointercancel',onPointerCancel);
  root.addEventListener('transitionend',onTransitionEnd);
  root.addEventListener('keydown',onRootKey);

  launcher=el('div',{c:'dq-launcher'});
  launcher.appendChild(mkLogo());
  countEl=el('span',{c:'dq-quest-count',a:{hidden:''}});
  launcher.appendChild(countEl);
  root.appendChild(launcher);

  shell=el('div',{c:'dq-shell'});
  var header=el('div',{c:'dq-header',a:{'data-dq-drag-handle':''}});

  /* Logo DQ di header -> tombol minimize */
  headerLogoBtnEl=el('span',{c:'dq-logo-btn',a:{role:'button',tabindex:'0','aria-label':t('minimizeTitle'),title:t('minimizeTitle'),'data-dq-no-drag':'','data-dq-action':'minimize'}});
  headerLogoBtnEl.appendChild(mkLogo());
  headerLogoBtnEl.addEventListener('click',function(e){e.preventDefault();e.stopPropagation();toggleOpen();});
  headerLogoBtnEl.addEventListener('keydown',function(e){
    if(e.key==='Enter'||e.key===' '||e.key==='Spacebar'){e.preventDefault();e.stopPropagation();toggleOpen();}
  });
  header.appendChild(headerLogoBtnEl);

  var titles=el('div',{c:'dq-header__titles'});
  titleNameEl=el('div',{c:'dq-header__name',t:t('appName')});
  titleSubEl=el('div',{c:'dq-header__subtitle',t:t('subtitle')});
  titles.appendChild(titleNameEl);titles.appendChild(titleSubEl);
  header.appendChild(titles);
  headerBadgeEl=el('span',{c:'dq-header__badge',a:{hidden:''}});
  header.appendChild(headerBadgeEl);

  var actions=el('div',{c:'dq-actions',a:{'data-dq-no-drag':''}});
  var langTog=el('div',{c:'dq-lang-toggle',a:{'aria-label':t('langAria'),role:'group','data-dq-no-drag':''}});
  var bId=el('button',{c:'dq-lang-toggle__btn dq-lang-toggle__btn--active',a:{type:'button','aria-pressed':'true'},t:t('langId')});
  var bEn=el('button',{c:'dq-lang-toggle__btn',a:{type:'button','aria-pressed':'false'},t:t('langEn')});
  bId.addEventListener('pointerdown',stopProp);
  bId.addEventListener('click',function(e){e.stopPropagation();e.preventDefault();setLang('id');});
  bEn.addEventListener('pointerdown',stopProp);
  bEn.addEventListener('click',function(e){e.stopPropagation();e.preventDefault();setLang('en');});
  langTog.appendChild(bId);langTog.appendChild(bEn);
  langToggleEl={toggle:langTog,btnId:bId,btnEn:bEn};
  actions.appendChild(langTog);

  var refBtn=el('button',{c:'dq-action-btn',a:{type:'button','aria-label':t('reloadTitle'),title:t('reloadTitle'),'data-dq-no-drag':''}});
  refBtn.appendChild(mkIcon('refresh'));
  refBtn.addEventListener('pointerdown',stopProp);
  refBtn.addEventListener('click',function(e){e.stopPropagation();reloadQuestList();});
  actions.appendChild(refBtn);

  var helpBtn=el('button',{c:'dq-action-btn',a:{type:'button','aria-label':t('helpTitle'),title:t('helpTitle'),id:'dq-help-btn','aria-pressed':'false','data-dq-no-drag':''}});
  helpBtn.appendChild(mkIcon('help'));
  helpBtn.addEventListener('pointerdown',stopProp);
  helpBtn.addEventListener('click',function(e){e.stopPropagation();openHelpView();});
  actions.appendChild(helpBtn);

  var closeBtn=el('button',{c:'dq-action-btn',a:{type:'button','aria-label':t('closePanel'),title:t('closePanel'),'aria-expanded':'true','data-dq-no-drag':'','data-dq-action':'minimize'}});
  var ch=mkIcon('chevron');
  closeBtn.appendChild(ch);
  closeBtn.addEventListener('pointerdown',stopProp);
  closeBtn.addEventListener('click',function(e){e.stopPropagation();toggleOpen();});
  actions.appendChild(closeBtn);
  header.appendChild(actions);
  shell.appendChild(header);

  summaryEl=el('div',{c:'dq-summary',a:{hidden:''}});shell.appendChild(summaryEl);
  contentEl=el('div',{c:'dq-content'});shell.appendChild(contentEl);
  footerEl=el('div',{c:'dq-panel__footer'});shell.appendChild(footerEl);
  root.appendChild(shell);
  document.body.appendChild(root);

  updateFooterVer();updateBtnCount();updateHeaderBadge();
  if(!resizeListenerAttached){resizeListenerAttached=true;window.addEventListener('resize',onResize);}
}

/* ============================================================
   EKSEKUSI QUEST (logic tidak diubah)
   ============================================================ */
function handleBtnClick(){
  if(buttonBusy)return;
  hasRun=true;
  if(typeof chrome==='undefined'||!chrome.runtime){setLauncherLoading(false);if(isOpen&&activeView==='quests')renderError(t('errNoRuntime'));return;}
  buttonBusy=true;
  setLauncherLoading(true);
  if(isOpen&&activeView==='quests')renderLoading();
  try{
    chrome.runtime.sendMessage({action:'executeQuestCode'},function(resp){
      buttonBusy=false;
      setLauncherLoading(false);
      if(chrome.runtime.lastError){console.error('DisQuest:',chrome.runtime.lastError);if(isOpen&&activeView==='quests')renderError(t('errRuntime'));}
      else if(resp&&resp.success){if(isOpen&&activeView==='quests')renderQuestList();}
      else{if(isOpen&&activeView==='quests')renderError(t('errRuntime'));}
    });
  }catch(err){buttonBusy=false;setLauncherLoading(false);console.error('DisQuest:',err);if(isOpen&&activeView==='quests')renderError(t('errRuntime'));}
}

/* ============================================================
   RENDER STATE UI
   ============================================================ */
function updateBtnCount(){
  if(!countEl)return;
  var n=countActive();
  if(questStateCache.size>0&&n>0){countEl.textContent=n>99?'99+':String(n);countEl.removeAttribute('hidden');}
  else countEl.setAttribute('hidden','');
}
function updateHeaderBadge(){
  if(!headerBadgeEl)return;
  var n=countActive();
  if(questStateCache.size>0&&n>0){headerBadgeEl.textContent=n+' '+t('active');headerBadgeEl.removeAttribute('hidden');}
  else headerBadgeEl.setAttribute('hidden','');
}
function updateFooterVer(){
  if(!footerEl)return;
  while(footerEl.firstChild)footerEl.removeChild(footerEl.firstChild);
  footerEl.appendChild(el('span',{t:t('footer')+' '+readVer()}));
}
function updateSummary(){
  if(!summaryEl)return;
  var n=countActive();
  if(questStateCache.size===0){summaryEl.setAttribute('hidden','');return;}
  while(summaryEl.firstChild)summaryEl.removeChild(summaryEl.firstChild);
  if(n>0){summaryEl.appendChild(el('span',{t:t('summaryUnfinished',n)}));summaryEl.removeAttribute('hidden');}
  else summaryEl.setAttribute('hidden','');
}
function updateLangUI(){
  if(!root)return;
  root.setAttribute('aria-label',t('btnAria'));root.setAttribute('title',t('btnAria'));
  if(headerLogoBtnEl){headerLogoBtnEl.setAttribute('aria-label',t('minimizeTitle'));headerLogoBtnEl.setAttribute('title',t('minimizeTitle'));}
  if(titleNameEl)titleNameEl.textContent=t('appName');
  if(titleSubEl)titleSubEl.textContent=t('subtitle');
  if(langToggleEl){
    langToggleEl.toggle.setAttribute('aria-label',t('langAria'));
    if(currentLang==='id'){langToggleEl.btnId.classList.add('dq-lang-toggle__btn--active');langToggleEl.btnId.setAttribute('aria-pressed','true');langToggleEl.btnEn.classList.remove('dq-lang-toggle__btn--active');langToggleEl.btnEn.setAttribute('aria-pressed','false');}
    else{langToggleEl.btnEn.classList.add('dq-lang-toggle__btn--active');langToggleEl.btnEn.setAttribute('aria-pressed','true');langToggleEl.btnId.classList.remove('dq-lang-toggle__btn--active');langToggleEl.btnId.setAttribute('aria-pressed','false');}
  }
}
function setLang(lang){
  if(lang!==currentLang){currentLang=lang;try{localStorage.setItem(LANG_KEY,lang);}catch(e){}updateLangUI();renderContent();}
}

function clearContent(){if(contentEl){while(contentEl.firstChild)contentEl.removeChild(contentEl.firstChild);}}

/* Mascot chibi original berbasis karakter teks (bukan karakter berhak cipta) */
function mkMascot(face,cls){
  return el('div',{c:cls||'dq-state__mascot',t:face,a:{'aria-hidden':'true'}});
}
function renderLoading(){
  if(!contentEl)return;clearContent();
  var box=el('div',{c:'dq-loading'});
  box.appendChild(mkMascot('(\u2299\u203F\u2299)','dq-loading__mascot'));
  var dots=el('div',{c:'dq-loading__dots',a:{'aria-hidden':'true'}});
  dots.appendChild(el('span',{c:'dq-loading__dot'}));
  dots.appendChild(el('span',{c:'dq-loading__dot'}));
  dots.appendChild(el('span',{c:'dq-loading__dot'}));
  box.appendChild(dots);
  box.appendChild(el('span',{t:t('loadingQuests')}));
  contentEl.appendChild(box);
}
function renderError(msg){
  if(!contentEl)return;clearContent();
  var box=el('div',{c:'dq-state dq-state--error'});
  box.appendChild(mkMascot('(\u00D7_\u00D7)'));
  box.appendChild(el('div',{c:'dq-state__title',t:t('errTitle')}));
  box.appendChild(el('div',{c:'dq-state__body',t:msg}));
  contentEl.appendChild(box);
}
function renderEmpty(){
  if(!contentEl)return;clearContent();
  var title,body,face;
  if(hasRun){title=t('emptyAfterRunTitle');body=t('emptyAfterRunBody');face='(\u30FB_\u30FB)';}
  else if(questStateCache.size>0){title=t('doneTitle');body=t('doneBody');face='(\u2267\u25BD\u2266)';}
  else{title=t('emptyTitle');body=t('emptyBody');face='(\u0298\u203F\u0298)';}
  var box=el('div',{c:'dq-state'});
  box.appendChild(mkMascot(face));
  box.appendChild(el('div',{c:'dq-state__title',t:title}));
  box.appendChild(el('div',{c:'dq-state__body',t:body}));
  contentEl.appendChild(box);
}
function renderQuestList(){
  if(!contentEl)return;
  /* Selalu sinkronkan ringkasan/badge/count dengan isi cache terbaru. */
  updateSummary();updateBtnCount();updateHeaderBadge();
  clearContent();
  if(questStateCache.size===0){renderEmpty();return;}
  var list=document.createDocumentFragment();
  questStateCache.forEach(function(q){list.appendChild(buildQuestCard(q));});
  contentEl.appendChild(list);
  var n=countActive();
  if(n===0){
    var box=el('div',{c:'dq-state'});
    box.appendChild(el('div',{c:'dq-state__title',t:t('doneTitle')}));
    box.appendChild(el('div',{c:'dq-state__body',t:t('doneBody')}));
    contentEl.appendChild(box);
  }
}
function buildQuestCard(q){
  var st=qStatus(q);
  var percent=pct(q.progress,q.target);
  var cls='dq-card';
  if(st.state==='done')cls+=' is-done';
  else if(st.state==='active')cls+=' is-active';
  var card=el('div',{c:cls});
  var head=el('div',{c:'dq-card__head'});
  var nameEl=el('span',{c:'dq-card__name'});
  nameEl.textContent=q.name!=null?String(q.name):t('sNoData');
  head.appendChild(nameEl);
  head.appendChild(el('span',{c:'dq-card__pct',t:Math.round(percent)+'%'}));
  card.appendChild(head);
  var bar=el('div',{c:'dq-bar'});
  var fill=el('div',{c:'dq-bar__fill'});fill.style.width=percent+'%';
  bar.appendChild(fill);card.appendChild(bar);
  var info=el('div',{c:'dq-card__status'});
  var fp=fmtProgress(q);
  info.textContent=(fp?fp+' \u2022 ':'')+st.text;
  card.appendChild(info);
  return card;
}
function openHelpView(){activeView='help';renderHelp();}
function closeHelpView(){activeView='quests';renderQuestList();}
function renderHelp(){
  if(!contentEl)return;clearContent();
  var wrap=el('div',{c:'dq-help'});
  wrap.appendChild(el('div',{c:'dq-help__title',t:t('helpHeading')}));
  var ol=el('ol',{c:'dq-help__list'});
  t('helpSteps').forEach(function(s){var li=el('li');li.textContent=s;ol.appendChild(li);});
  wrap.appendChild(ol);
  var note=el('div',{c:'dq-help__note'});note.textContent=t('helpNote');wrap.appendChild(note);
  var back=el('button',{c:'dq-help__back',t:t('helpBack')});
  back.addEventListener('click',function(e){e.stopPropagation();closeHelpView();});
  wrap.appendChild(back);
  contentEl.appendChild(wrap);
}
function renderContent(){
  updateBtnCount();updateHeaderBadge();updateSummary();updateFooterVer();
  if(!contentEl)return;
  if(activeView==='help'){renderHelp();return;}
  renderQuestList();
}

/* ============================================================
   MESSAGE HANDLER (prefix & type tidak diubah)
   ============================================================ */
function refreshAfterData(){
  /* Selalu segarkan ringkasan, badge, dan count tiap kali data quest berubah.
     renderQuestList tidak menyentuh summary/badge, jadi harus dipanggil terpisah. */
  updateSummary();updateBtnCount();updateHeaderBadge();
  if(isOpen&&activeView==='quests')renderQuestList();
}
window.addEventListener('message',function(ev){
  var source=ev.source,data=ev.data;
  if(source!==window||!data||data.prefix!=='DISCORD_QUEST_COMPLETER')return;
  if(data.type==='QUEST_LIST'){
    questStateCache.clear();
    (data.data||[]).forEach(function(q){if(q&&q.id!=null)questStateCache.set(q.id,q);});
    refreshAfterData();
  }else if(data.type==='QUEST_UPDATE'){
    if(data.data&&data.data.id!=null)questStateCache.set(data.data.id,data.data);
    refreshAfterData();
  }
});

function reloadQuestList(){
  if(!isOpen||activeView!=='quests')return;
  /* Pakai jalur executeQuestCode yang sama dengan tombol utama.
     quest-code.js akan di-inject ulang lalu mengirim QUEST_LIST. */
  handleBtnClick();
}

function loadLang(cb){
  if(langLoaded){cb();return;}
  langLoaded=true;
  function apply(lang){if(lang==='id'||lang==='en')currentLang=lang;cb();}
  if(typeof chrome!=='undefined'&&chrome.storage&&chrome.storage.local){
    chrome.storage.local.get([LANG_KEY],function(r){apply(r&&r[LANG_KEY]);});
  }else{var ls=null;try{ls=localStorage.getItem(LANG_KEY);}catch(e){}apply(ls);}
}

function destroyWidget(){
  if(fallbackTimer){clearTimeout(fallbackTimer);fallbackTimer=null;}
  if(root&&root.parentNode)root.parentNode.removeChild(root);
  root=null;launcher=null;shell=null;contentEl=null;summaryEl=null;
  footerEl=null;headerBadgeEl=null;langToggleEl=null;titleNameEl=null;titleSubEl=null;countEl=null;headerLogoBtnEl=null;
  isOpen=false;animState='closed';clearFallback();
  isPointerDown=false;isDragging=false;activeView='quests';
}

function ensureWidget(){
  if(!isQuestHome()){if(root)destroyWidget();return;}
  if(!root){
    loadLang(function(){loadPos(function(){buildWidget();updateLangUI();renderContent();});});
  }
}
function onMutation(){
  if(urlCheckTimer)return;
  urlCheckTimer=setTimeout(function(){
    urlCheckTimer=null;
    var cur=window.location.href;
    if(cur!==lastUrl){lastUrl=cur;ensureWidget();}
  },250);
}
function onUrlChange(){
  var cur=window.location.href;
  if(cur!==lastUrl){lastUrl=cur;ensureWidget();}
}
function init(){
  ensureWidget();
  
  // SPA navigation detection (Discord pakai client-side routing)
  var origPush=history.pushState;
  var origReplace=history.replaceState;
  history.pushState=function(){origPush.apply(this,arguments);onUrlChange();};
  history.replaceState=function(){origReplace.apply(this,arguments);onUrlChange();};
  window.addEventListener('popstate',onUrlChange);
  window.addEventListener('hashchange',onUrlChange);
  
  if(!observer){observer=new MutationObserver(onMutation);observer.observe(document.body,{childList:true,subtree:true});}
  if(!resizeListenerAttached){resizeListenerAttached=true;window.addEventListener('resize',onResize);}
}

if(document.readyState==='loading'){document.addEventListener('DOMContentLoaded',init);}
else{init();}

})();
