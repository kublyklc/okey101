// 101 Okey kuralları. Tüm oyun durumu sunucuda tutulur.
const COLORS = ['kırmızı', 'sarı', 'mavi', 'siyah'];
const BOTS = ['Oyuncu 4', 'Oyuncu 1', 'Oyuncu 2', 'Oyuncu 3'];
const tn = t => t.w ? 'okey' : t.fake ? 'sahte okey' : COLORS[t.c] + ' ' + t.n;

function run(ts) {
  if (ts.length < 3) return 0;
  const i = ts.findIndex(t => !t.w); if (i < 0) return 0;
  const c = ts[i].c, s = ts[i].n - i, L = ts.length;
  if (s < 1 || s + L - 1 > 13 || !ts.every((t, j) => t.w || (t.c == c && t.n == s + j))) return 0;
  return { type: 'run', s, c, v: L * s + L * (L - 1) / 2 };
}
function set(ts) {
  const r = ts.filter(t => !t.w);
  if (ts.length < 3 || ts.length > 4 || !r.length || r.some(t => t.n != r[0].n) || new Set(r.map(t => t.c)).size < r.length) return 0;
  return { type: 'set', v: r[0].n * ts.length };
}
const meld = ts => run(ts) || set(ts);
// Per arama: her taşın kaç kopyası olduğunu sayar, böylece eş taşlar ayrı perlere girebilir.
// most=1: en çok taşı perlere koy (eşitse toplamı büyük olan); most=0: en büyük toplam. split: iki okey aynı pere girmez.
function solve(h,split,most){
 const P=Array.from({length:52},()=>[]),W=[];for(const t of h)t.w?W.push(t):P[t.c*13+t.n-1].push(t);
 const cnt=P.map(a=>a.length),at=cnt.map(()=>[]),maxW=split?Math.min(1,W.length):W.length;
 const add=(slots,v)=>{const k=slots.filter(x=>x>=0),w=slots.length-k.length;if(!k.length||w>maxW||k.some(x=>!cnt[x]))return;at[Math.min(...k)].push({slots,k,w,s:most?slots.length*1000+v:v*100+slots.length,v})};
 // okey (-1) pere konabilecek her yerde denenir
 const wild=(a,v,from=0,used=0)=>{add(a,v);if(used<W.length)for(let i=from;i<a.length;i++){const b=a.slice();b[i]=-1;wild(b,v,i+1,used+1)}};
 for(let c=0;c<4;c++)for(let s=1;s<=11;s++)for(let L=3;L<=5&&s+L-1<=13;L++)wild(Array.from({length:L},(_,i)=>c*13+s+i-1),L*s+L*(L-1)/2);
 for(let n=1;n<=13;n++)for(let m=1;m<16;m++){const a=[0,1,2,3].filter(c=>m>>c&1).map(c=>c*13+n-1);
  for(let w=0;w<=maxW;w++){const L=a.length+w;if(L>=3&&L<=4)add([...a,...Array(w).fill(-1)],n*L)}}
 const memo=new Map();
 const go=(i,w)=>{while(i<52&&!cnt[i])i++;if(i==52)return{s:0};
  const key=String.fromCharCode(i,w,...cnt.slice(i));let r=memo.get(key);if(r)return r;
  cnt[i]--;r={s:go(i,w).s,i};cnt[i]++; // bu kopyayı per dışında bırak
  for(const m of at[i]){if(m.w>w||m.k.some(x=>!cnt[x]))continue;m.k.forEach(x=>cnt[x]--);const s=go(i,w-m.w).s+m.s;m.k.forEach(x=>cnt[x]++);if(s>r.s)r={s,i,m}}
  memo.set(key,r);return r};
 const g=[],use=P.map(a=>a.slice()),ws=W.slice();let v=0,i=0,w=W.length;
 for(;;){const r=go(i,w);if(r.i===undefined)break;i=r.i;
  if(r.m){g.push(r.m.slots.map(x=>x<0?ws.pop():use[x].pop()));v+=r.m.v;r.m.k.forEach(x=>cnt[x]--);w-=r.m.w}else{cnt[i]--;use[i].pop()}}
 return{g,v}}
const bestMelds = (h, split, most) => solve(h, split, most);

class Game {
  // onChange: durum değişti. onFx(ses, koltuk): ses efekti (koltuk yoksa herkese).
  constructor(onChange, onFx) {
    this.onChange = onChange; this.fx = onFx;
    this.seats = [null, null, null, null]; // {name, token, online}
    this.botAd = [...BOTS]; // boş koltuklardaki botların adları (kurucu değiştirir)
    this.phase = 'lobby'; this.N = 15; this.T = 0; this.ceza = 1; this.rekor = 1; this.yardim = 1; this.katli = 0; this.H = []; this.log = []; this.seq = 0; this.timer = null;
  }
  name(i) { return this.seats[i] ? this.seats[i].name : this.botAd[i] + ' (bot)'; }
  auto(i) { return !this.seats[i] || !this.seats[i].online; }
  say(text, kind = 'ev', who) { this.log.push({ id: ++this.seq, text, kind, ...who }); if (this.log.length > 150) this.log.shift(); if (kind == 'fine') this.fx('fine'); }

  start() { this.H = []; this.HP = []; this.HO = []; this.log = []; this.newHand(); }
  newHand() {
    const st = this.H.length % 4, D = [];
    for (let c = 0; c < 4; c++) for (let n = 1; n < 14; n++) for (let k = 0; k < 2; k++) D.push({ id: D.length, c, n });
    const sh = () => { for (let i = D.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [D[i], D[j]] = [D[j], D[i]]; } };
    sh();
    const ind = D.pop(), on = ind.n % 13 + 1;
    D.forEach(t => t.w = t.c == ind.c && t.n == on);
    for (let k = 0; k < 2; k++) D.push({ id: 104 + k, c: ind.c, n: on, fake: 1 });
    sh();
    this.ind = ind; this.deck = D;
    this.P = [0, 1, 2, 3].map(i => ({ h: D.splice(0, i == st ? 22 : 21), open: 0, pen: 0, odul: 0, sv: 0, pc: 0, ilk: 0, pile: [], groups: [] }));
    this.table = []; this.tno = 0; this.turn = st; this.first = 1; this.drawn = 1; this.taken = null; this.tk = null; this.snapshot = null;
    this.phase = 'play'; this.result = null;
    this.say(`${this.H.length + 1}. el başladı. İlk taşı atan: ${this.name(st)}.`);
    this.schedule(); this.fx('bell', st);
  }
  // Sırası gelen koltuk için zamanlayıcı: bot, kopan oyuncu ya da 60 sn süre.
  schedule() {
    clearTimeout(this.timer);
    if (this.phase != 'play') return;
    const p = this.turn, ms = (!this.seats[p] ? 900 : !this.seats[p].online ? 15000 : 60000) + (this.anim || 0);
    this.anim = 0;
    this.deadline = Date.now() + ms; this.total = ms;
    this.timer = setTimeout(() => {
      // bir hata çıkarsa sunucu (ve bütün odalar) kapanmasın; sıra yeniden denenir
      try {
        if (this.auto(p) && !this.taken && (!this.drawn || this.first)) this.bot(); else this.timeUp();
        this.onChange();
      } catch (e) { console.error(e); this.schedule(); }
    }, ms);
  }
  stop() { clearTimeout(this.timer); }

  // ---- ortak yardımcılar ----
  isGos(t) { return !t.fake && t.c == this.ind.c && t.n == this.ind.n; }
  wild(t) { return t.w || this.isGos(t); }
  isPair(ts) { return ts.length == 2 && (ts.some(t => this.wild(t)) || (ts[0].c == ts[1].c && ts[0].n == ts[1].n)); }
  pairsOf(h) {
    const rest = h.filter(t => !this.wild(t)), W = h.filter(t => this.wild(t)), g = [];
    for (let i = 0; i < rest.length; i++) {
      const j = rest.findIndex((u, k) => k > i && u.c == rest[i].c && u.n == rest[i].n);
      if (j > 0) { g.push([rest[i], rest[j]]); rest.splice(j, 1); rest.splice(i--, 1); }
    }
    rest.sort((a, b) => b.n - a.n);
    while (W.length && rest.length) g.push([rest.shift(), W.pop()]);
    if (W.length > 1) g.push(W.splice(0, 2));
    return g;
  }
  naturalPairs(h) { return this.pairsOf(h.filter(t => !t.w && !this.isGos(t))); }
  fits(m, t) {
    if (m.type == 'run') {
      const L = m.ts.length;
      if (m.s > 1 && (t.w || (t.c == m.c && t.n == m.s - 1))) if (!t.w || m.s + L > 13) return 'pre';
      if (m.s + L <= 13 && (t.w || (t.c == m.c && t.n == m.s + L))) return 'post';
    } else if (m.type == 'set' && set([...m.ts, t])) return 'post';
  }
  swapIdx(m, t) {
    const r = m.ts.filter(u => !u.w);
    return m.ts.findIndex((u, j) => u.w && !t.w && (m.type == 'run' ? t.c == m.c && t.n == m.s + j
      : m.type == 'set' ? m.ts.length == 4 && r.length > 0 && t.n == r[0].n && !r.some(x => x.c == t.c)
        : r.length > 0 && t.c == r[0].c && t.n == r[0].n));
  }
  used(m, k) { return m.lim && m.lim.n == this.tno ? m.lim[k] : 0; }
  // Seri pere bir turda önden ve arkadan en fazla 2'şer taş işlenir.
  sideFor(m, t, want) { // okey, seride bırakıldığı tarafa (want) konur
    if ((want == 'pre' || want == 'post') && t.w && m.type == 'run')
      return (want == 'pre' ? m.s > 1 : m.s + m.ts.length <= 13) && this.used(m, want) < 2 ? want : undefined;
    const s = this.fits(m, t);
    if (!s || m.type != 'run' || this.used(m, s) < 2) return s;
    const o = s == 'pre' ? 'post' : 'pre';
    if (t.w && this.used(m, o) < 2 && (o == 'pre' ? m.s > 1 : m.s + m.ts.length <= 13)) return o;
  }
  isler(t) { return this.table.some(m => this.fits(m, t) || this.swapIdx(m, t) >= 0); }
  remove(p, ts) { this.P[p].h = this.P[p].h.filter(t => !ts.includes(t)); if (ts.includes(this.taken)) this.taken = null; }

  snap() {
    if (this.snapshot) return;
    const P = this.P[this.turn];
    this.snapshot = { table: this.table.map(m => ({ ...m, ts: [...m.ts] })), h: [...P.h], open: P.open, sv: P.sv, pc: P.pc, ilk: P.ilk, odul: P.odul,
      pen: this.P.map(x => x.pen), seq: this.seq, taken: this.taken, tk: this.tk };
  }
  undo() {
    const u = this.snapshot; if (!u) return false;
    this.table = u.table; this.taken = u.taken; this.tk = u.tk;
    Object.assign(this.P[this.turn], { h: u.h, open: u.open, sv: u.sv, pc: u.pc, ilk: u.ilk, odul: u.odul });
    this.P.forEach((x, i) => x.pen = u.pen[i]);
    this.snapshot = null;
    for (const l of this.log) if (l.kind == 'fine' && l.id > u.seq) l.iptal = 1;
    this.say(`${this.name(this.turn)} taşlarını geri topladı. Bu turda bununla yazılan cezalar silindi.`);
    return true;
  }
  lay(p, list, pair) {
    if (!list.length) return;
    this.snap(); this.fx('open');
    if (!this.P[p].open) this.P[p].at = this.tno;
    for (const ts of list) {
      ts.forEach(t => t.by = p);
      if (pair) this.P[p].pc++; else this.P[p].sv += meld(ts).v;
      this.table.push({ ts: [...ts], ...(pair ? { type: 'pair' } : meld(ts)) });
      this.remove(p, ts);
    }
    // rekor: el açtığı turda 150+ seri ya da 7+ çift indiren oyuncuya -101
    const Q = this.P[p];
    // isim yanında gösterilen değer: açış turundaki toplam, sonraki turlarda sabit
    if (list.length && Q.at == this.tno) Q.ilk = (Q.open ? Q.open == 2 : pair) ? Q.pc : Q.sv;
    if (Q.at == this.tno) Q.odul = this.rekor && (Q.sv >= 150 || Q.pc >= 7) ? 101 : 0;
  }
  work(p, t, m, want) {
    const P = this.P[p], j = this.swapIdx(m, t);
    if (!P.open) return 0;
    if (j >= 0) {
      this.snap();
      const ok = m.ts[j]; m.ts[j] = t; t.by = p; ok.got = p; P.h[P.h.indexOf(t)] = ok;
      if (this.taken == t) this.taken = null;
      this.fx('tak');
      if (this.ceza && ok.by != p && !(this.T && ok.by == (p + 2) % 4)) { this.P[ok.by].pen += 101; this.say(`${this.name(ok.by)} +101 ceza: masadaki okeyi ${this.name(p)} ${tn(t)} taşıyla aldı.`, 'fine'); }
      return 1;
    }
    const side = this.sideFor(m, t, want);
    if (!side || P.h.length < 2) return 0;
    this.snap(); t.by = p; this.fx('tak');
    if (m.type == 'run') m.lim = { n: this.tno, pre: this.used(m, 'pre'), post: this.used(m, 'post'), [side]: this.used(m, side) + 1 };
    if (side == 'pre') { m.ts.unshift(t); m.s--; } else m.ts.push(t);
    this.remove(p, [t]); return 1;
  }
  place(p, t) { return this.table.some(m => this.swapIdx(m, t) >= 0 && this.work(p, t, m)) || this.table.some(m => this.work(p, t, m)); }
  // Yerden alınan taş kullanıldıysa atan oyuncuya ceza yaz.
  claim(p) {
    const t = this.tk, P = this.P[p];
    if (!t || P.h.includes(t)) return;
    this.tk = null;
    if (!this.ceza) return;
    const from = (p + 3) % 4, v = t.n * (P.open == 2 ? 20 : 10);
    this.P[from].pen += v;
    this.say(`${this.name(from)} +${v} ceza: attığı ${tn(t)} taşını ${this.name(p)} alıp kullandı (${P.open == 2 ? 'çift açtığı için 20' : '10'} katı).`, 'fine');
  }

  // ---- oyuncu hamleleri (hata metni döndürür) ----
  groupsFrom(p, ids) {
    const used = new Set(), out = [];
    if (!Array.isArray(ids)) return out;
    for (const g of ids.slice(0, 32)) {
      if (!Array.isArray(g)) continue;
      const ts = g.map(id => this.P[p].h.find(t => t.id === id)).filter(t => t && !used.has(t));
      ts.forEach(t => used.add(t)); if (ts.length) out.push(ts);
    }
    return out;
  }
  act(p, a, d) {
    if (this.phase != 'play') return 'Şu an hamle yapılamaz.';
    if (a == 'rack') { this.P[p].groups = d.groups; return; }
    if (p !== this.turn) return 'Sıra sende değil.';
    const tile = () => this.P[p].h.find(t => t.id === d.id);
    if (a == 'draw') return this.draw(p);
    if (a == 'take') return this.take(p);
    if (a == 'back') return this.giveBack(p);
    if (a == 'undo') return this.undo() ? undefined : 'Geri toplanacak taş yok.';
    if (a == 'discard') return tile() ? this.discard(p, tile()) : 'Taş bulunamadı.';
    if (!this.drawn) return 'Önce taş çek.';
    let err;
    if (a == 'open') err = this.open(p, this.groupsFrom(p, d.groups), !!d.pair);
    else if (a == 'pairwork') err = this.pairWork(p, this.groupsFrom(p, d.groups));
    else if (a == 'autowork') err = this.autoWork(p);
    else if (a == 'work') {
      const t = tile(), m = this.table[d.meld];
      if (!t || !m || !this.work(p, t, m, d.side)) err = t && m && this.P[p].open && this.fits(m, t) && !this.sideFor(m, t) ? 'Bir turda bir perin önüne ve arkasına en fazla 2’şer taş işlenebilir.' : 'Bu taş oraya işlenemez. Önce elini açmış olmalısın.';
    } else return 'Bilinmeyen hamle.';
    this.claim(p);
    return err;
  }
  draw(p) {
    if (this.drawn) return 'Zaten taş çektin.';
    if (!this.deck.length) return void this.end(-1);
    this.P[p].h.push(this.deck.pop()); this.drawn = 1; this.fx('tak');
  }
  take(p) {
    const pile = this.P[(p + 3) % 4].pile, t = pile.at(-1);
    if (this.drawn || !t) return 'Alınacak taş yok.';
    pile.pop(); this.P[p].h.push(t); this.drawn = 1; this.taken = this.tk = t; this.fx('tak');
    this.say(`${this.name(p)}, ${this.name((p + 3) % 4)} oyuncusunun attığı ${tn(t)} taşını aldı.`);
  }
  giveBack(p) {
    if (!this.taken) return 'Geri bırakılacak taş yok.';
    this.undo();
    const t = this.taken; this.tk = null; this.remove(p, [t]);
    this.P[(p + 3) % 4].pile.push(t); this.drawn = 0;
  }
  // katlamalı: açmak için önceki en yüksek açışı geçmek gerekir
  esik(cift, haric) {
    const t = cift ? 5 : 101;
    return this.katli ? Math.max(t, ...this.P.filter((P, i) => i !== haric && P.open == (cift ? 2 : 1)).map(P => P.ilk + 1)) : t;
  }
  // katlamalıda bu turda eşiğin altında açılmışsa taş atılamaz; geri toplanmalı
  eksik(p) {
    const P = this.P[p];
    if (!this.katli || !P.open || P.at !== this.tno) return 0;
    const cift = P.open == 2, e = this.esik(cift, p), b = cift ? ' çift' : '';
    return P.ilk < e ? `en az ${e}${b} gerekli, sen ${P.ilk}${b} açtın` : 0;
  }
  open(p, groups, pair) {
    const P = this.P[p];
    const g = groups.filter(x => pair ? this.isPair(x) : meld(x)), n = g.flat().length;
    if (!g.length) return pair ? 'Istakada yan yana duran çift yok.' : 'Istakada geçerli per yok.';
    if (n >= P.h.length) return 'Atmak için elinde en az bir taş kalmalı.';
    if (!P.open && this.taken && !g.flat().includes(this.taken)) return 'Yerden aldığın taş açtığın perlerde olmalı. Açamıyorsan geri bırak.';
    const v = pair ? 0 : g.reduce((a, x) => a + meld(x).v, 0);
    if (pair) {
      if (P.open == 1) return this.pairWork(p, groups);
      if (!P.open && g.length < 5) return 'Çift açmak için en az 5 çift gerekli.';
    } else {
      if (P.open == 2) return 'Çift açtın, yeni seri açamazsın.';
      if (!P.open && v < 101) return `Toplam ${v}. Açmak için 101 gerekli.`;
    }
    this.lay(p, g, pair);
    this.say(pair ? `${this.name(p)} ${g.length} çift açtı.` : `${this.name(p)} seri açtı (${v}).`);
    P.open = P.open || (pair ? 2 : 1);
    const x = this.eksik(p);
    if (x) { P.hata = this.tno; return `Yetmiyor: ${x}. Geri topla ile taşlarını topla.`; }
  }
  pairWork(p, groups) {
    const P = this.P[p];
    if (!P.open) return 'Çift işlemek için önce elini aç.';
    if (!this.table.some(m => m.type == 'pair')) return 'Masada henüz açılmış çift yok.';
    // seri açan için gösterge joker değildir
    const all = groups.filter(g => this.isPair(g));
    const x = P.open == 1 ? all.filter(g => g.some(t => t.w) || (g[0].c == g[1].c && g[0].n == g[1].n)) : all;
    const used = new Set(x.flat());
    x.push(...this.naturalPairs(P.h.filter(t => !used.has(t))));
    while (x.length && x.length * 2 >= P.h.length) x.pop();
    if (!x.length) return all.length ? 'Göstergeyi yalnızca çift açan oyuncu okey gibi kullanabilir.' : 'İşlenecek çift yok.';
    this.lay(p, x, true); this.say(`${this.name(p)} ${x.length} çift işledi.`);
  }
  autoWork(p) {
    const P = this.P[p];
    if (!P.open) return 'Taş işlemek için önce elini aç.';
    let n = 0, again = true;
    while (again) { again = false; for (const t of [...P.h]) if (!t.w && this.place(p, t)) { n++; again = true; break; } }
    if (!n) return P.h.some(t => this.table.some(m => this.fits(m, t) && !this.sideFor(m, t))) ? 'Bir turda bir perin önüne ve arkasına en fazla 2’şer taş işlenebilir.' : 'İşlenecek taş yok.';
  }
  discard(p, t) {
    if (!this.drawn) return 'Atmadan önce taş çekmelisin.';
    if (this.taken) return 'Yerden aldığın taşı kullan ya da geri bırak.';
    const x = this.eksik(p);
    if (x) return `Taş atamazsın: ${x}. Geri topla ile taşlarını topla.`;
    const P = this.P[p];
    if (this.ceza && P.hata === this.tno && !P.open) { P.pen += 101; this.say(`${this.name(p)} +101 ceza: gereken sayıya ulaşmadan açtı.`, 'fine'); }
    P.hata = -1;
    this.snapshot = null; this.tk = null; this.first = 0; this.fx('tak');
    this.remove(p, [t]); this.P[p].pile.push(t);
    if (!this.P[p].h.length) return void this.end(p, t.w);
    if (this.ceza && (t.w || this.isler(t))) {
      this.P[p].pen += 101;
      const why = t.w ? 'okey atıldı.' : `işlek taş atıldı (${tn(t)} ` + (this.table.some(m => this.fits(m, t)) ? 'masaya işlenebiliyordu).' : 'masadaki okeyi alabiliyordu).');
      this.say(`${this.name(p)} +101 ceza: ${why}`, 'fine');
    }
    // ortadaki son taşı çeken oyuncu taşını atınca el biter, sıra geçmez
    if (!this.deck.length) return void this.end(-1);
    this.next();
  }
  next() {
    // istemcilerdeki açma/atma animasyonu bitmeden sonraki oyuncu oynamasın
    const laid = this.botting ? this.table.filter((m, i) => m.ts.length != this.sizes[i]).length : 0;
    this.anim = 500 + (laid ? laid * 260 + 450 : 0);
    this.tno++; this.turn = (this.turn + 1) % 4; this.drawn = 0; this.schedule(); this.fx('bell', this.turn); }

  timeUp() {
    const p = this.turn;
    if (this.eksik(p)) this.undo();
    if (this.taken) this.giveBack(p);
    if (!this.drawn) this.draw(p);
    if (this.phase != 'play') return;
    const h = this.P[p].h;
    const mine = this.groupsFrom(p, this.P[p].groups).filter(x => meld(x) || this.isPair(x));
    const per = new Set([...mine, ...bestMelds(h).g].flat());
    const ok = h.filter(t => !t.w && !this.isGos(t)), a = ok.filter(t => !per.has(t)), b = a.filter(t => !this.isler(t));
    const c = b.length ? b : a.length ? a : ok.length ? ok : h;
    this.say(`Süre doldu: ${this.name(p)} adına bir taş otomatik atıldı.`);
    this.discard(p, c[Math.random() * c.length | 0]);
  }

  // botlar 101'i bulur bulmaz açmaz: rekor, kafadan ya da yüksek taş cezası için bekler; rakip açınca ya da taş azalınca açar
  acar(p, v, cift, kalan) {
    const P = this.P[p];
    if (this.P.some((x, i) => i != p && x.open && !(this.T && i == (p + 2) % 4))) return true;
    if (kalan <= 1 || this.rekor && v >= (cift ? 7 : 150)) return true;
    if (P.sabir == null) P.sabir = 8 + (Math.random() * 9 | 0); // kimi bot sabırlı, kimi aceleci
    return this.deck.length <= (this.rekor && v >= (cift ? 6 : 120) ? 6 : P.sabir);
  }
  canUse(p, top) {
    const P = this.P[p];
    if (top.w) return 0;
    if (P.open) {
      if (P.h.length < 2) return 0;
      if (this.isler(top) || this.table.some(m => m.type == 'pair') && P.h.some(t => !t.w && t.c == top.c && t.n == top.n)) return 1;
      if (P.open != 1) return 0;
      const f = bestMelds([...P.h, top]).g.flat(); // yeni per kurup atana ceza yazdırır
      return f.includes(top) && f.length <= P.h.length ? 1 : 0;
    }
    const yazdirir = this.ceza && top.n >= 8;
    const h = [...P.h, top], b = bestMelds(h), f = b.g.flat();
    if (b.v >= this.esik(false) && f.includes(top) && f.length < h.length && (yazdirir || this.acar(p, b.v, false, h.length - f.length))) return 1;
    const pr = this.pairsOf(h);
    return pr.length >= this.esik(true) && pr.length * 2 < h.length && pr.flat().includes(top)
      && (yazdirir || this.acar(p, pr.length, true, h.length - pr.length * 2)) ? 2 : 0;
  }
  bot() {
    const p = this.turn, P = this.P[p], prev = this.P[(p + 3) % 4].pile, top = prev.at(-1);
    let want = 0; this.tk = null; this.snapshot = null;
    if (!this.first) {
      if (top && (want = this.canUse(p, top))) { P.h.push(prev.pop()); this.tk = top; }
      else { if (!this.deck.length) return this.end(-1); P.h.push(this.deck.pop()); }
      this.fx('tak');
    }
    this.drawn = 1;
    this.sizes = this.table.map(m => m.ts.length); this.botting = true;
    const b = bestMelds(P.h), pr = this.pairsOf(P.h);
    if (P.open != 2 && want != 2 && (P.open || b.v >= this.esik(false) && (P.h.includes(this.tk) || this.acar(p, b.v, false, P.h.length - b.g.flat().length)))) {
      while (b.g.length && b.g.flat().length >= P.h.length) b.g.pop();
      if (b.g.length && (P.open || b.g.reduce((a, x) => a + meld(x).v, 0) >= this.esik(false))) { this.lay(p, b.g); if (!P.open) this.say(`${this.name(p)} seri açtı (${P.sv}).`); P.open = 1; }
    }
    if (P.open != 1 && (P.open || pr.length >= this.esik(true) && (want == 2 || this.acar(p, pr.length, true, P.h.length - pr.length * 2)))) {
      while (pr.length && pr.length * 2 >= P.h.length) pr.pop();
      if (pr.length && (P.open || pr.length >= this.esik(true))) { this.lay(p, pr, true); if (!P.open) this.say(`${this.name(p)} çift açtı (${pr.length} çift).`); P.open = 2; }
    }
    if (P.open == 1 && this.table.some(m => m.type == 'pair')) {
      const x = this.naturalPairs(P.h);
      while (x.length && x.length * 2 >= P.h.length) x.pop();
      this.lay(p, x, true);
    }
    let again = true;
    while (again) { again = false; for (const t of [...P.h]) if (!t.w && this.place(p, t)) { again = true; break; } }
    if (this.tk && P.h.includes(this.tk)) { // kullanamadı: geri bırak, ortadan çek
      this.remove(p, [this.tk]); prev.push(this.tk); this.tk = null;
      if (this.deck.length) P.h.push(this.deck.pop());
    }
    this.claim(p);
    const keep = new Set([...bestMelds(P.h).g, ...pr].flat());
    const score = t => (t.w ? 100 : 0) + (this.isler(t) ? 50 : 0) + (keep.has(t) ? 20 : 0)
      + P.h.filter(u => u != t && ((u.n == t.n && u.c != t.c) || (u.c == t.c && Math.abs(u.n - t.n) < 3))).length * 3 - t.n / 10;
    this.taken = null;
    this.discard(p, [...P.h].sort((x, y) => score(x) - score(y))[0]);
    this.botting = false;
  }

  end(win, okey) {
    this.stop(); this.phase = 'handEnd';
    const cift = win >= 0 && this.P[win].open == 2, x = (okey ? 2 : 1) * (cift ? 2 : 1); // okeyle ve çiftten bitiş ayrı ayrı 2 kat
    // kafadan: kimse açmamışken oyuncu aynı turda açıp bitirdi (eşin payı 0)
    const kafa = win >= 0 && this.P[win].at == this.tno && this.P.every((P, i) => i == win || !P.open), K4 = 404 * x;
    // eşi biten oyuncuya elindeki taşlar da el açmama cezası da yazılmaz (diğer cezaları kalır)
    const mate = i => this.T && win >= 0 && i == (win + 2) % 4;
    // masadan alınan okey açılmadan rakip biterse taş puanına ek 101 ceza (okeyle/çiftten bitişte katlanır)
    const got = (t, i) => t.w && t.got === i;
    const cz = this.P.map((P, i) => this.ceza && win >= 0 && i != win && !mate(i) ? 101 * x * P.h.filter(t => got(t, i)).length : 0);
    this.P.forEach((P, i) => P.pen += cz[i]);
    const sc = this.P.map((P, i) => (mate(i) ? 0 : kafa ? (i == win ? -K4 : K4) : i == win ? -101 * x
      : x * (!P.open ? 202 : P.h.reduce((a, t) => a + (t.w && !got(t, i) ? 101 : t.n), 0) * (P.open == 2 ? 2 : 1))) + P.pen - P.odul);
    this.HO.push(this.P.map(P => P.odul));
    cz.forEach((v, i) => { if (v) this.say(`${this.name(i)} +${v} ceza: masadan aldığı okeyi açmadı.`, 'fine'); });
    this.P.forEach((P, i) => { if (P.odul) this.say(`${this.name(i)} -101 rekor: ${P.pc >= 7 ? '7 ve üstü çift' : '150 ve üstü seri'} açtı.`); });
    this.H.push(sc); this.HP.push(this.P.map(P => P.pen)); this.result = { win, okey: !!okey, cift, kafa }; this.fx('end');
    this.say(`${win < 0 ? 'Orta bitti' : this.name(win) + (kafa ? ' kafadan bitirdi' : ' eli bitirdi')}${okey ? (kafa ? ' (okeyle)' : ' (okeyle: puanlar 2 kat)') : ''}${cift ? ' (çiftten: puanlar 2 kat)' : ''}.`);
    this.P.forEach((P, i) => { if (i != win && !P.open && !mate(i)) this.say(`${this.name(i)} +${kafa ? K4 : 202 * x}: ${kafa ? 'kafadan bitildi' : 'el açmadı'}.`); });
    if (this.H.length >= this.N) this.phase = 'over';
  }

  // Bir koltuğun görebileceği durum: yalnızca kendi taşları gider.
  view(me) {
    const s = { phase: this.phase, botAd: this.botAd, me, N: this.N, T: this.T, ceza: this.ceza, rekor: this.rekor, yardim: this.yardim, katli: this.katli, H: this.H, HP: this.HP || [], HO: this.HO || [], log: this.log, result: this.result,
      seats: this.seats.map((x, i) => ({ name: this.name(i), bot: !x, online: !!(x && x.online), voice: (x && x.voice) || 0, muted: !!(x && x.muted) })) };
    if (this.phase == 'lobby') return s;
    const tile = t => t && { id: t.id, c: t.c, n: t.n, w: t.w, fake: t.fake };
    return { ...s, ind: tile(this.ind), deck: this.deck.length, turn: this.turn, drawn: this.drawn,
      left: Math.max(0, this.deadline - Date.now()), total: this.total,
      taken: me == this.turn && !!this.taken, canUndo: me == this.turn && !!this.snapshot,
      hand: this.P[me].h.map(tile),
      isl: this.yardim ? this.P[me].h.filter(t => !t.w && this.isler(t)).map(t => t.id) : [],
      players: this.P.map(P => ({ open: P.open, pen: P.pen, sv: P.sv, pc: P.pc, ilk: P.ilk, top: tile(P.pile.at(-1)), alt: tile(P.pile.at(-2)) })),
      table: this.table.map(m => ({ type: m.type, s: m.s, ts: m.ts.map(tile) })) };
  }
}
module.exports = { Game, BOTS };
