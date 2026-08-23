const DAY = 86400000;
const d = s => new Date(s + 'T00:00:00Z');
const IMG = id => 'https://gametora.com/images/umamusume/gacha/img_bnr_gacha_30' + id + '.png';
const imgTag = (id, cls) => '<img '+(cls?'class="'+cls+'" ':'')+'src="'+IMG(id)+'" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer" onerror="var f=this.closest(\'figure\');(f||this).remove()">';
const TODAY = d(META.fetched);
const F_JP = d(META.frontierJp), F_EN = d(META.frontierEn);
const TH_M = ['ม.ค.','ก.พ.','มี.ค.','เม.ย.','พ.ค.','มิ.ย.','ก.ค.','ส.ค.','ก.ย.','ต.ค.','พ.ย.','ธ.ค.'];
const TH_MF = ['มกราคม','กุมภาพันธ์','มีนาคม','เมษายน','พฤษภาคม','มิถุนายน','กรกฎาคม','สิงหาคม','กันยายน','ตุลาคม','พฤศจิกายน','ธันวาคม'];

let pace = META.pace;
const wish = new Map(); // Changed from Set to Map to store priorities
const wishPriorities = { // Define priority data
  must: { label: 'Must Pull', en: 'ต้องได้', desc: 'ตู้ที่จำเป็นต้องดึง' },
  target: { label: 'Target', en: 'อยากได้', desc: 'ตู้ที่เป็นเป้าหมายหลัก' },
  maybe: { label: 'Maybe', en: 'อยากได้ แต่ดูก่อน', desc: 'ตู้ที่อยากได้แต่ไม่เร่ง' },
  neutral: { label: 'Neutral', en: 'ไม่ขนาดนั้น', desc: 'ตู้ที่อยากได้แต่ไม่ขนาดนั้น' }
};
const filt = { q:'', type:new Set(), rar:new Set(), stat:new Set(), onlyUp:true, onlyW:false, sort:'soon' };
let tab = 'list';
let priorityModal = null;

/* ---------- prediction ---------- */
function predict(b, p){
  if (b.en) return { date:d(b.en), actual:true };
  const off = (d(b.jp) - F_JP) / DAY / (p||pace);
  return { date:new Date(F_EN.getTime() + Math.round(off)*DAY), actual:false };
}
function monthsFrom(date){
  return (date.getUTCFullYear()-TODAY.getUTCFullYear())*12 + (date.getUTCMonth()-TODAY.getUTCMonth())
       + (date.getUTCDate()-TODAY.getUTCDate())/30.44;
}
function fmtMon(dt){ return TH_M[dt.getUTCMonth()] + ' ' + dt.getUTCFullYear(); }
function fmtMonY(dt){ return TH_MF[dt.getUTCMonth()] + ' ' + dt.getUTCFullYear(); }
function fmtDate(dt){ return dt.getUTCDate() + ' ' + TH_M[dt.getUTCMonth()] + ' ' + dt.getUTCFullYear(); }
function etaText(m){
  if (m < 0.2) return 'กำลังจะเข้าเร็ว ๆ นี้';
  if (m < 1) return 'ในอีกไม่ถึง 1 เดือน';
  const y = Math.floor(m/12), mm = Math.round(m%12);
  if (y >= 1) return 'อีก ~' + y + ' ปี' + (mm ? ' ' + mm + ' เดือน' : '');
  return 'อีก ~' + Math.round(m) + ' เดือน';
}
function conf(m){
  if (m <= 6) return ['hi','แม่นสูง'];
  if (m <= 18) return ['mid','แม่นปานกลาง'];
  return ['lo','แม่นต่ำ'];
}
function bandText(b){
  const lo = predict(b, pace*1.08).date, hi = predict(b, pace*0.92).date;
  if (lo.getUTCFullYear()===hi.getUTCFullYear() && lo.getUTCMonth()===hi.getUTCMonth()) return fmtMonY(lo);
  return fmtMon(lo) + ' – ' + fmtMon(hi);
}

/* ---------- filtering ---------- */
function unitText(b){
  return b.u.map(u => u.n + ' ' + (u.t||'')).join(' ').toLowerCase();
}
function match(b){
  if (filt.onlyW && !wish.has(b.id)) return false;
  if (filt.onlyUp && b.en) return false;
  if (filt.type.size && !filt.type.has(b.type)) return false;
  if (filt.rar.size){
    if (b.type !== 'S') return false;
    if (!b.u.some(u => u.r && filt.rar.has(u.r))) return false;
  }
  if (filt.stat.size){
    if (b.type !== 'S') return false;
    if (!b.u.some(u => u.s && filt.stat.has(u.s))) return false;
  }
  if (filt.q){
    const q = filt.q.toLowerCase();
    if (!unitText(b).includes(q)) return false;
  }
  return true;
}
function visible(){
  const r = BANNERS.filter(match);
  r.sort((a,b) => filt.sort==='soon' ? a.jp.localeCompare(b.jp) : b.jp.localeCompare(a.jp));
  return r;
}

/* ---------- render: tiles ---------- */
function latestGlobalEntries(){
  const ls = BANNERS.filter(b => b.en).map(b => ({ ...b, enDate: d(b.en) }));
  if (!ls.length) return [];
  const latestTs = Math.max(...ls.map(x => x.enDate.getTime()));
  return ls.filter(x => x.enDate.getTime() === latestTs);
}
function renderTiles(){
  const behind = monthsFrom(F_JP) * -1;
  const by = Math.floor(behind/12), bm = Math.round(behind%12);
  const backlogMonths = META.backlogDays / pace / 30.44;
  const latest = latestGlobalEntries();
  const latestLabel = latest.length
    ? latest.map(b => b.u.map(u => u.n).join(', ')).join(' • ')
    : '—';

  const primaryTiles = [
    ['Global ตอนนี้อยู่ที่', fmtMonY(F_JP), 'เทียบกับไทม์ไลน์ JP (ตู้ล่าสุด ' + fmtDate(F_EN) + ')'],
    ['ตามหลัง JP', by + ' ปี ' + bm + ' เดือน', 'ระยะห่างของเนื้อหาสองเซิฟ'],
    ['ตู้ที่ยังไม่เข้า Global', META.upcoming + ' ตู้', 'ไล่ให้ทัน JP ต้องใช้อีก ~' + Math.round(backlogMonths) + ' เดือน']
  ];

  const latestGallery = latest.length > 1
    ? '<div class="tile-art-grid">' + latest.map(b => imgTag(b.id, 'tile-art-item')).join('') + '</div>'
    : latest.length
      ? imgTag(latest[0].id, 'tile-art')
      : '';

  const latestTile = latest.length
    ? '<div class="tile tile-latest">'
      + '<div class="tile-inner">'
      + '<div class="lab">เข้า Global ล่าสุด</div>'
      + '<div class="val">' + latest.length + ' ตู้</div>'
      + '<div class="note">' + fmtDate(latest[0].enDate) + ' · ' + latestLabel + '</div>'
      + '</div>'
      + latestGallery
      + '</div>'
    : '<div class="tile tile-latest"><div class="tile-inner"><div class="lab">เข้า Global ล่าสุด</div><div class="val">—</div><div class="note">ยังไม่มีตู้ที่เข้า Global</div></div></div>';

  document.getElementById('tiles').innerHTML = primaryTiles.map(t => '<div class="tile"><div class="lab">'+t[0]+'</div><div class="val">'+t[1]+'</div><div class="note">'+t[2]+'</div></div>').join('') + latestTile;}
function unitHTML(b){
  return '<div class="units">' + b.u.map(u => {
    let r = '';
    if (u.r) r = '<span class="rar '+(u.r==='SSR'?'ssr':'')+'">'+u.r+'</span>';
    const tag = u.r ? (u.s||'') : (u.t||'');    return '<div class="unit">'+r+'<span class="nm">'+esc(u.n)+'</span>'+(tag?'<span class="tg">'+esc(tag)+'</span>':'')+'</div>';
  }).join('') + '</div>';
}
function esc(s){ return String(s).replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c])); }

function renderList(){
  const rows = visible();
  document.getElementById('cnt-list').textContent = '(' + rows.length + ')';
  const el = document.getElementById('panel-list');
  if (!rows.length){ el.innerHTML = '<div class="empty">ไม่พบตู้กาชาที่ตรงกับตัวกรอง — ลองล้างตัวกรองดูครับ</div>'; return; }
  el.innerHTML = '<div class="legend">'
    + '<span><i style="background:var(--series-char)"></i>Character Gacha</span>'
    + '<span><i style="background:var(--series-sup)"></i>Support Card Gacha</span>'
    + '<span><span class="dot hi"></span> แม่นสูง (≤6 ด.) <span class="dot mid" style="margin-left:8px"></span> ปานกลาง (≤18 ด.) <span class="dot lo" style="margin-left:8px"></span> ต่ำ (&gt;18 ด.)</span>'
    + '</div><div class="list">' + rows.map(cardHTML).join('') + '</div>';
}
function cardHTML(b){
  const p = predict(b), m = monthsFrom(p.date), [cls,clab] = conf(m);
  const w = wish.has(b.id);
  const pri = wish.get(b.id);
  let priAttr = '';
  if (w) priAttr = ' data-priority="' + pri + '"';
  return '<article class="card'+(b.type==='S'?' sup':'')+(w?' wished':'')+(p.actual?' past':'')+'">'
    + '<button class="star" data-id="'+b.id+'" aria-pressed="'+w+'" title="เพิ่ม/เอาออกจาก Wishlist"'+priAttr+'>'+(w?'★':'☆')+'</button>'
    + '<figure class="thumb">'+imgTag(b.id)+'</figure>'
    + '<div class="cbody">'
    + '<div class="chead"><span class="badge'+(b.type==='S'?' sup':'')+'">'+(b.type==='C'?'CHARACTER':'SUPPORT')+'</span></div>'
    + (p.actual
        ? '<div class="eta"><span class="relnow">เข้า Global แล้ว</span><small>'+fmtDate(p.date)+'</small></div>'
        : '<div class="eta">'+etaText(m)+'<small>คาดว่า '+bandText(b)+'</small></div>')
    + unitHTML(b)
    + '<div class="meta-line"><span>JP: '+fmtDate(d(b.jp))+'</span><span>'+b.dur+' วัน</span>'
    + (p.actual ? '' : '<span class="conf"><span class="dot '+cls+'"></span>'+clab+'</span>')
    + '</div></div></article>';
}

/* ---------- render: calendar ---------- */
function renderCal(){
  const rows = visible().filter(b => !b.en);
  const byMonth = new Map();
  rows.forEach(b => {
    const p = predict(b).date;
    const k = p.getUTCFullYear()+'-'+String(p.getUTCMonth()+1).padStart(2,'0');
    if (!byMonth.has(k)) byMonth.set(k, []);
    byMonth.get(k).push([p,b]);
  });
  const keys = [...byMonth.keys()].sort();
  const el = document.getElementById('panel-cal');
  if (!keys.length){ el.innerHTML = '<div class="empty">ไม่มีตู้ที่ตรงกับตัวกรองในช่วงคาดการณ์</div>'; return; }
  const years = [...new Set(keys.map(k => k.slice(0,4)))];
  let html = '<div class="legend">'
    + '<span><i style="background:var(--series-char)"></i>Character</span>'
    + '<span><i style="background:var(--series-sup)"></i>Support Card</span>'
    + '<span><i style="background:color-mix(in srgb,var(--accent) 40%,transparent)"></i>อยู่ใน Wishlist</span>'
    + '<span class="note">วันที่แสดงเป็นค่ากลางของการคาดการณ์ ±2–4 สัปดาห์</span></div>';
  years.forEach(y => {
    html += '<h2 class="sec">ปี ' + y + '</h2><div class="cal">';
    keys.filter(k => k.startsWith(y)).forEach(k => {
      const items = byMonth.get(k).sort((a,b) => a[0]-b[0]);
      const hasW = items.some(([,b]) => wish.has(b.id));
      html += '<div class="mon'+(hasW?' hasw':'')+'"><h3>'+TH_MF[+k.slice(5)-1]+' <span class="n">'+items.length+' ตู้</span></h3>'
        + items.map(([p,b]) => {
            const names = b.u.map(u => u.n + (u.r? ' ('+u.r+' '+(u.s||'')+')' : (u.t? ' ('+u.t+')':''))).join(', ');
            return '<div class="ev'+(b.type==='S'?' sup':'')+(wish.has(b.id)?' w':'')+'">'
              + '<span class="bar"></span><span class="d">'+String(p.getUTCDate()).padStart(2,'0')+'</span>'
              + '<span class="t">'+(wish.has(b.id)?'★ ':'')+esc(names)+'</span></div>';
          }).join('')
        + '</div>';
    });
    html += '</div>';
  });
  el.innerHTML = html;
}

/* ---------- render: wishlist ---------- */
function renderWish(){
  document.getElementById('cnt-wish').textContent = wish.size ? '(' + wish.size + ')' : '';
  const el = document.getElementById('panel-wish');
  const items = BANNERS.filter(b => wish.has(b.id)).map(b => ({b, p:predict(b), pri:wish.get(b.id)}))
    .sort((a,b) => a.p.date - b.p.date);
  if (!items.length){
    el.innerHTML = '<div class="empty">ยังไม่มีตู้ใน Wishlist<br><span class="note">กดรูปดาว ☆ ที่มุมขวาบนของการ์ดในแท็บ “รายการตู้กาชา” เพื่อเพิ่ม</span></div>';
    return;
  }
  const pending = items.filter(x => !x.p.actual);
  const next = pending[0];
  let html = '';
  if (next){
    const m = monthsFrom(next.p.date);
    html += '<div class="hero">'+imgTag(next.b.id,'herothumb')+'<div class="big">'+etaText(m)+'</div>'
      + '<div class="cap">ตู้ถัดไปใน Wishlist: <strong>'+esc(next.b.u.map(u=>u.n+(u.t?' ('+u.t+')':'')).join(', '))+'</strong>'
      + ' — คาดว่าเข้า Global ' + bandText(next.b) + '</div>'
      + '<div class="cap note">Wishlist ทั้งหมด '+items.length+' ตู้ · ยังไม่เข้า '+pending.length+' ตู้ · ตู้สุดท้ายคาดว่า '
      + fmtMonY(pending[pending.length-1].p.date) + '</div></div>';
  }
  html += timelineHTML(pending);
  html += '<div class="tblwrap"><table><thead><tr>'
    + '<th></th><th>ตู้กาชา</th><th>ประเภท</th><th>คาดว่าเข้า Global</th><th>อีกกี่เดือน</th><th>ความแม่น</th><th>ความสำคัญ</th><th></th>'
    + '</tr></thead><tbody>'
    + items.map(({b,p,pri}) => {
        const m = monthsFrom(p.date), [cls,clab] = conf(m);
        const priLabel = pri ? (wishPriorities[pri].en || pri) : '—';
        return '<tr><td>'+imgTag(b.id,'wthumb')+'</td><td><strong>'+esc(b.u.map(u=>u.n).join(', '))+'</strong><br><span class="note">'
          + esc(b.u.map(u => u.r ? u.r+' '+(u.s||'') : (u.t||'')).join(' · ')) + '</span></td>'
          + '<td>'+(b.type==='C'?'Character':'Support')+'</td>'
          + '<td class="num">'+(p.actual ? '<span class="relnow">เข้าแล้ว '+fmtDate(p.date)+'</span>' : bandText(b))+'</td>'
          + '<td class="num">'+(p.actual ? '—' : etaText(m).replace('อีก ~',''))+'</td>'
          + '<td>'+(p.actual ? '—' : '<span class="conf"><span class="dot '+cls+'"></span>'+clab+'</span>')+'</td>'
          + '<td><span class="pri-badge '+(pri||'neutral')+'" data-bid="'+b.id+'" style="cursor:pointer">'+priLabel+'</span></td>'
          + '<td><button class="ghost" data-rm="'+b.id+'">เอาออก</button></td></tr>';
      }).join('')
    + '</tbody></table></div>';
  el.innerHTML = html;
}
function timelineHTML(pending){
  if (!pending.length) return '';
  const W = 1000, rowH = 26, padL = 200, padR = 30, padT = 34, padB = 26;
  const H = padT + pending.length*rowH + padB;
  const t0 = TODAY.getTime(), t1 = Math.max(...pending.map(x => x.p.date.getTime()));
  const span = Math.max(t1 - t0, DAY*60);
  const x = t => padL + (t - t0)/span * (W - padL - padR);
  let ticks = '', cur = new Date(Date.UTC(TODAY.getUTCFullYear(), TODAY.getUTCMonth(), 1));
  const totalM = (new Date(t1).getUTCFullYear()-cur.getUTCFullYear())*12 + (new Date(t1).getUTCMonth()-cur.getUTCMonth());
  const step = totalM > 40 ? 12 : totalM > 18 ? 6 : totalM > 8 ? 3 : 1;
  for (let i=0; i<=totalM+step; i+=step){
    const dt = new Date(Date.UTC(cur.getUTCFullYear(), cur.getUTCMonth()+i, 1));
    if (dt.getTime() < t0 - DAY*40 || dt.getTime() > t1 + DAY*40) continue;
    const px = x(dt.getTime());
    ticks += '<line x1="'+px+'" y1="'+(padT-8)+'" x2="'+px+'" y2="'+(H-padB)+'" stroke="var(--grid)" stroke-width="1"/>'
      + '<text x="'+px+'" y="'+(padT-14)+'" fill="var(--muted)" font-size="11" text-anchor="middle">'+fmtMon(dt)+'</text>';
  }
  const marks = pending.map((it,i) => {
    const y = padT + i*rowH + rowH/2;
    const px = x(it.p.date.getTime());
    const lo = x(predict(it.b, pace*1.08).date.getTime()), hi = x(predict(it.b, pace*0.92).date.getTime());
    // Use priority color, or fallback to type color
    let col;
    if (it.pri === 'must') col = 'var(--pri-must)';
    else if (it.pri === 'target') col = 'var(--pri-target)';
    else if (it.pri === 'maybe') col = 'var(--pri-maybe)';
    else if (it.pri === 'neutral') col = 'var(--pri-neutral)';
    else col = it.b.type==='S' ? 'var(--series-sup)' : 'var(--series-char)';
    const lbl = it.b.u.map(u=>u.n).join(', ');
    const short = lbl.length > 26 ? lbl.slice(0,25)+'…' : lbl;
    return '<text x="'+(padL-10)+'" y="'+(y+4)+'" fill="var(--text-secondary)" font-size="11.5" text-anchor="end">'+esc(short)+'</text>'
      + '<line x1="'+lo+'" y1="'+y+'" x2="'+hi+'" y2="'+y+'" stroke="'+col+'" stroke-width="2" stroke-linecap="round" opacity="0.42"/>'
      + '<circle cx="'+px+'" cy="'+y+'" r="5" fill="'+col+'" stroke="var(--surface-1)" stroke-width="2">'
      + '<title>'+esc(lbl)+' — คาดว่า '+bandText(it.b)+'</title></circle>';
  }).join('');
  return '<div class="tl"><div class="note" style="margin-bottom:6px">ไทม์ไลน์ Wishlist — จุดคือเดือนที่คาดการณ์ แถบคือช่วงความคลาดเคลื่อน (±8% ของอัตราเร่ง)</div>'
    + '<svg viewBox="0 0 '+W+' '+H+'" role="img" aria-label="ไทม์ไลน์คาดการณ์ของตู้ใน Wishlist">'
    + ticks
    + '<line x1="'+x(t0)+'" y1="'+(padT-8)+'" x2="'+x(t0)+'" y2="'+(H-padB)+'" stroke="var(--accent)" stroke-width="2" stroke-dasharray="3 3"/>'
    + '<text x="'+(x(t0)+5)+'" y="'+(H-padB+15)+'" fill="var(--accent)" font-size="11">วันนี้</text>'
    + marks + '</svg></div>';
}
function renderBackup(){
  const el = document.getElementById('panel-backup');
  el.innerHTML = '<div class="box">'
    + '<p class="note" style="margin:0">Wishlist ถูกบันทึกไว้ในเบราว์เซอร์อัตโนมัติด้วย localStorage เพื่อไม่ต้องใช้ URL hash เมื่อแชร์ลิงก์ให้คนอื่น\n'
    + 'ถ้าต้องการกู้คืนแบบ manual ให้คัดลอกโค้ดด้านล่างแล้ววางกลับมาใช้ได้เช่นกัน</p>'
    + '<div class="code-wrap"><textarea id="wcode">'+[...wish].map(([id,pri]) => pri ? id+':'+pri : id).join(',')+'</textarea>'
    + '<button class="ghost copy-btn" id="wcopy" title="คัดลอกโค้ด" aria-label="คัดลอกโค้ด Wishlist">📋</button></div>'
    + '<div class="btn-row">'
    + '<button class="ghost" id="wrestore">กู้คืนจากโค้ดนี้</button>'
    + '<button class="ghost danger" id="wclear">ล้าง Wishlist ทั้งหมด</button>'
    + '</div></div>';
}

function persistWishlist(){
  try {
    const data = [...wish].map(([id, pri]) => pri ? `${id}:${pri}` : id).join(',');
    localStorage.setItem('umamusume-wishlist', data);
  } catch (e) {}
}
function loadWishlist(){
  try {
    const raw = localStorage.getItem('umamusume-wishlist');
    if (raw) {
      raw.split(',').map(s => s.trim()).filter(Boolean).forEach(entry => {
        const [id, pri] = entry.split(':');
        if (BANNERS.some(b => b.id === id)) {
          wish.set(id, pri || 'neutral');
        }
      });
      return;
    }
    loadHash();
  } catch (e) {}
}
function render(){
  renderTiles();
  document.getElementById('paceval').textContent = pace.toFixed(2) + '×';
  document.getElementById('pacenote').textContent =
    pace >= META.pace + 0.06 ? 'เร่งกว่าที่ผ่านมา — ตู้จะเข้าเร็วขึ้น'
    : pace <= META.pace - 0.06 ? 'ช้ากว่าที่ผ่านมา — ตู้จะเข้าช้าลง'
    : 'ค่าจากข้อมูลจริง (ค่าเริ่มต้น ' + META.pace.toFixed(2) + '×)';
  document.getElementById('cnt-list').textContent = '(' + visible().length + ')';
  document.getElementById('cnt-wish').textContent = wish.size ? '(' + wish.size + ')' : '';
  if (tab==='list') renderList();
  else if (tab==='cal') renderCal();
  else if (tab==='backup') renderBackup();
  else renderWish();
  persistWishlist();
}
function syncHash(){
  try {
    const hasOldShare = /^#w=/.test(location.hash);
    if (hasOldShare) {
      history.replaceState(null, '', location.pathname + location.search + '#w=' + [...wish].join(','));
    }
  } catch (e) {}
}
function loadHash(){
  const m = /#w=([\d,a-z:]+)/.exec(location.hash);
  if (m) m[1].split(',').filter(Boolean).forEach(entry => {
    const [id, pri] = entry.split(':');
    if (BANNERS.some(b => b.id === id)) {
      wish.set(id, pri || 'neutral');
    }
  });
}

/* ---------- priority modal ---------- */
function showPriorityModal(id){
  const b = BANNERS.find(x => x.id === id);
  if (!b) return;
  
  const isNew = !wish.has(id);
  const banner = b.u.map(u => u.n).join(', ');
  let html = '<div class="modal-overlay" id="priModal">'
    + '<div class="modal">'
    + '<h3>เลือกความสำคัญ</h3>'
    + '<div class="note">'+esc(banner)+'</div>'
    + '<div class="pri-option" data-pri="must"><span class="pri-dot must"></span>'
    + '<div class="pri-label"><strong>Must Pull</strong><span>ต้องได้</span></div></div>'
    + '<div class="pri-option" data-pri="target"><span class="pri-dot target"></span>'
    + '<div class="pri-label"><strong>Target</strong><span>อยากได้</span></div></div>'
    + '<div class="pri-option" data-pri="maybe"><span class="pri-dot maybe"></span>'
    + '<div class="pri-label"><strong>Maybe</strong><span>อยากได้ แต่ดูก่อน</span></div></div>'
    + '<div class="pri-option" data-pri="neutral"><span class="pri-dot neutral"></span>'
    + '<div class="pri-label"><strong>Neutral</strong><span>ไม่ขนาดนั้น</span></div></div>'
    + '<div class="modal-buttons">'
    + '<button class="modal-btn" id="priCancel">ยกเลิก</button>'
    + (isNew ? '' : '<button class="modal-btn" id="priRemove">เอาออก Wishlist</button>')
    + '</div></div></div>';
  
  document.body.insertAdjacentHTML('beforeend', html);
  const modal = document.getElementById('priModal');
  
  modal.querySelectorAll('.pri-option').forEach(opt => {
    opt.addEventListener('click', () => {
      const pri = opt.dataset.pri;
      wish.set(id, pri);
      modal.remove();
      render();
    });
  });
  
  document.getElementById('priCancel').addEventListener('click', () => {
    modal.remove();
  });
  
  const removeBtn = document.getElementById('priRemove');
  if (removeBtn) {
    removeBtn.addEventListener('click', () => {
      wish.delete(id);
      modal.remove();
      render();
    });
  }
  
  modal.addEventListener('click', (e) => {
    if (e.target === modal) modal.remove();
  });
}

/* ---------- events ---------- */
document.addEventListener('click', e => {
  const star = e.target.closest('.star');
  if (star){ 
    const id = star.dataset.id;
    showPriorityModal(id);
    return;
  }
  const rm = e.target.closest('[data-rm]');
  if (rm){ wish.delete(rm.dataset.rm); render(); return; }
  const priBadge = e.target.closest('[data-bid]');
  if (priBadge){ showPriorityModal(priBadge.dataset.bid); return; }
  const chip = e.target.closest('.chip[data-f]');
  if (chip){
    const s = filt[chip.dataset.f], v = chip.dataset.v;
    s.has(v) ? s.delete(v) : s.add(v);
    chip.setAttribute('aria-pressed', s.has(v));
    render(); return;
  }
  const t = e.target.closest('.tab');
  if (t){
    tab = t.dataset.tab;
    document.querySelectorAll('.tab').forEach(x => x.setAttribute('aria-selected', x===t));
    document.getElementById('panel-list').hidden = tab!=='list';
    document.getElementById('panel-cal').hidden  = tab!=='cal';
    document.getElementById('panel-wish').hidden = tab!=='wish';
    document.getElementById('panel-backup').hidden = tab!=='backup';
    document.getElementById('filters').hidden = tab==='wish' || tab==='backup';
    render(); return;
  }
  if (e.target.id === 'only-up'){ filt.onlyUp = !filt.onlyUp; e.target.setAttribute('aria-pressed', filt.onlyUp); render(); return; }
  if (e.target.id === 'only-w'){ filt.onlyW = !filt.onlyW; e.target.setAttribute('aria-pressed', filt.onlyW); render(); return; }
  if (e.target.id === 'clearf'){
    filt.q=''; filt.type.clear(); filt.rar.clear(); filt.stat.clear(); filt.onlyW=false; filt.onlyUp=true;
    document.getElementById('q').value='';
    document.querySelectorAll('.chip[data-f]').forEach(c => c.setAttribute('aria-pressed','false'));
    document.getElementById('only-w').setAttribute('aria-pressed','false');
    document.getElementById('only-up').setAttribute('aria-pressed','true');
    render(); return;
  }
  if (e.target.id === 'wrestore'){
    const v = document.getElementById('wcode').value.split(',').map(s=>s.trim()).filter(Boolean);
    wish.clear(); 
    v.forEach(entry => { 
      const [id, pri] = entry.split(':');
      if (BANNERS.some(b=>b.id===id)) wish.set(id, pri || 'neutral'); 
    }); 
    render(); 
    return;
  }
  if (e.target.id === 'wclear'){ wish.clear(); render(); return; }
  if (e.target.id === 'wcopy'){
    const btn = e.target, code = document.getElementById('wcode').value;
    navigator.clipboard.writeText(code).then(() => {
      const prev = btn.textContent;
      btn.textContent = '✅';
      setTimeout(() => { btn.textContent = prev; }, 1200);
    });
    return;
  }
  if (e.target.id === 'imgtog'){
    const off = document.body.classList.toggle('noimg');
    e.target.setAttribute('aria-pressed', String(!off));
    e.target.textContent = off ? '🖼 รูปภาพ: ปิด' : '🖼 รูปภาพ: เปิด';
    return;
  }
  if (e.target.id === 'theme'){
    const cur = document.documentElement.getAttribute('data-theme');
    document.documentElement.setAttribute('data-theme', cur==='dark' ? 'light' : 'dark');
    return;
  }
});
document.getElementById('q').addEventListener('input', e => { filt.q = e.target.value.trim(); render(); });
document.getElementById('sort').addEventListener('change', e => { filt.sort = e.target.value; render(); });
document.getElementById('pace').addEventListener('input', e => { pace = +e.target.value; render(); });

/* ---------- init ---------- */
document.getElementById('fetched').textContent = fmtDate(TODAY);
document.getElementById('f-rel').textContent = META.released;
document.getElementById('pace').value = META.pace;
loadWishlist();
loadHash();
document.getElementById('filters').hidden = false;

const backtop = document.getElementById('backtop');
window.addEventListener('scroll', () => {
  backtop.classList.toggle('show', window.scrollY > 400);
}, { passive: true });
backtop.addEventListener('click', () => window.scrollTo({ top: 0, behavior: 'smooth' }));
render();
