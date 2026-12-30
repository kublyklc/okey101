// Bağımlılık yok: node server.js
const http = require('http'), fs = require('fs'), path = require('path'), crypto = require('crypto'), zlib = require('zlib');
const { Game, BOTS } = require('./game');

const PORT = process.env.PORT || 3000;
const PAGE = path.join(__dirname, 'public', 'index.html');
// Sayfa bir kez okunur ve sıkıştırılır: her girişte diskten okunmaz, telefonda daha hızlı iner.
const HTML = fs.readFileSync(PAGE), GZ = zlib.gzipSync(HTML);
// Sesli sohbet: ses oyuncular arasında doğrudan akar (WebRTC), sunucu yalnızca tanıştırır.
// Bazı mobil ağlarda doğrudan bağlantı kurulamaz; o zaman TURN_URL, TURN_USER, TURN_PASS değişkenleri tanımlanır.
const ICE = [{ urls: 'stun:stun.l.google.com:19302' }];
if (process.env.TURN_URL) ICE.push({ urls: process.env.TURN_URL.split(','), username: process.env.TURN_USER, credential: process.env.TURN_PASS });
let voiceSeq = 0;
const rooms = new Map(); // kod -> {game, streams:Set, idleSince}

const clean = (s, max) => String(s ?? '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, max);
// bot adları: ilk koltuk numarasından başlayarak yazılır; boş bırakılan varsayılana döner
const botNames = (g, list, from) => Array.isArray(list) && list.slice(0, 4 - from).forEach((v, i) => { g.botAd[i + from] = clean(String(v ?? '').replace(/[<>&"'`]/g, ''), 12) || BOTS[i + from]; });
const newCode = () => crypto.randomBytes(4).toString('hex').toUpperCase();
const send = (res, event, data) => res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
// kurucu: odaya en önce giren çevrim içi oyuncu (sandalye değiştirmek kurucuyu değiştirmez)
const hostSeat = g => g.seats.indexOf(g.seats.filter(s => s && s.online).sort((a, b) => a.no - b.no)[0]);

function broadcast(room) {
  const g = room.game, host = hostSeat(g);
  for (const c of room.streams) if (c.seat >= 0) send(c.res, 'state', { ...g.view(c.seat), code: room.code, host });
}
function createRoom() {
  let code; do code = newCode(); while (rooms.has(code));
  const room = { code, streams: new Set(), idleSince: Date.now() };
  room.game = new Game(() => broadcast(room), (k, seat) => {
    for (const c of room.streams) if (seat === undefined || c.seat === seat) send(c.res, 'fx', k);
  });
  rooms.set(code, room);
  return room;
}
function seatPlayer(room, name) {
  const g = room.game;
  // Eşli oyunda ikinci oyuncu karşıya otursun diye sıra: 0, 2, 1, 3
  const i = [0, 2, 1, 3].find(i => !g.seats[i]);
  if (i === undefined) return null;
  const token = crypto.randomBytes(16).toString('hex');
  g.seats[i] = { name, token, online: false, no: room.joins = (room.joins || 0) + 1 };
  if (g.phase != 'lobby') g.say(`${name} oyuna katıldı ve ${i + 1}. koltuktaki botun yerine geçti.`);
  return token;
}

function api(route, d) {
  if (route == '/api/create') {
    if (rooms.size >= 500) return { error: 'Sunucu dolu, biraz sonra dene.' };
    const room = createRoom();
    const token = seatPlayer(room, clean(d.name, 14) || 'Kurucu');
    room.game.ceza = d.ceza === 0 ? 0 : 1; room.game.rekor = d.rekor === 0 ? 0 : 1; room.game.yardim = d.yardim === 0 ? 0 : 1; room.game.katli = d.katli === 1 ? 1 : 0;
    botNames(room.game, d.bots, 1);
    if (d.solo) { room.game.T = d.team ? 1 : 0; room.game.start(); } // tek oyunculu: boş koltuklar bot, hemen başlar
    return { code: room.code, token };
  }
  const room = rooms.get(clean(d.code, 8).toUpperCase());
  if (!room) return { error: 'Oda bulunamadı.', gone: true };
  const g = room.game, seat = g.seats.findIndex(s => s && s.token === d.token);
  if (route == '/api/join') {
    if (seat >= 0) return { code: room.code, token: d.token };
    const token = seatPlayer(room, clean(d.name, 14) || 'Oyuncu');
    if (!token) return { error: 'Oda dolu.' };
    broadcast(room);
    return { code: room.code, token };
  }
  if (route != '/api/act' || seat < 0) return { error: 'Bu odada değilsin.', gone: true };

  if (d.a == 'rtc') { // bağlantı bilgisini yalnızca karşıdaki oyuncuya ilet
    const from = g.seats[seat].voice, to = g.seats.findIndex(s => s && s.voice && s.voice === d.to);
    if (from && to >= 0 && (d.type == 'offer' || d.type == 'answer') && typeof d.sdp == 'string')
      for (const c of room.streams) if (c.seat === to) send(c.res, 'rtc', { from, type: d.type, sdp: d.sdp });
    return {};
  }
  if (d.a == 'voice') {
    const me = g.seats[seat];
    me.voice = d.on ? me.voice || ++voiceSeq : 0;
    me.muted = !!d.muted;
    broadcast(room);
    return { ice: ICE };
  }

  const host = seat === hostSeat(g);
  let error;
  if (d.a == 'chat') {
    const text = clean(d.text, 120), now = Date.now();
    if (text && now - (g.seats[seat].lastChat || 0) > 600) {
      g.seats[seat].lastChat = now;
      g.say(text, 'chat', { by: seat, name: g.seats[seat].name }); g.fx('msg');
    }
  } else if (d.a == 'leave') { // ana menüye dönen oyuncunun koltuğu bota geçer
    const name = g.seats[seat].name;
    g.seats[seat] = null;
    if (g.phase != 'lobby') g.say(`${name} oyundan ayrıldı, yerine bot oynayacak.`);
    if (g.phase == 'play' && g.turn === seat) g.schedule();
    for (const c of room.streams) if (c.seat === seat) c.seat = -1;
  } else if (d.a == 'sit') {
    const to = d.seat | 0;
    if (g.phase == 'lobby' && to >= 0 && to < 4 && !g.seats[to]) { g.seats[to] = g.seats[seat]; g.seats[seat] = null; for (const c of room.streams) if (c.seat === seat) c.seat = to; }
  } else if (['settings', 'start', 'next', 'lobby'].includes(d.a)) {
    if (!host) error = 'Bunu yalnızca oda kurucusu yapabilir.';
    else if (d.a == 'settings' && g.phase == 'lobby') { g.N = Math.min(50, Math.max(1, parseInt(d.N) || 15)); g.T = d.T ? 1 : 0; g.ceza = d.ceza === 0 ? 0 : 1; g.rekor = d.rekor === 0 ? 0 : 1; g.yardim = d.yardim === 0 ? 0 : 1; g.katli = d.katli === 1 ? 1 : 0; botNames(g, d.bots, 0); }
    else if (d.a == 'start' && g.phase == 'lobby') g.start();
    else if (d.a == 'next' && g.phase == 'handEnd') g.newHand();
    else if (d.a == 'lobby' && g.phase == 'over') { g.phase = 'lobby'; g.H = []; g.log = []; }
  } else {
    error = g.act(seat, d.a, d);
  }
  if (d.a != 'rack') broadcast(room);
  return error ? { error } : {};
}

http.createServer((req, res) => {
  const url = new URL(req.url, 'http://x');
  if (req.method == 'GET' && url.pathname == '/') {
    const gz = /\bgzip\b/.test(req.headers['accept-encoding'] || '');
    res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-cache', vary: 'accept-encoding', ...(gz && { 'content-encoding': 'gzip' }) });
    return res.end(gz ? GZ : HTML);
  }
  if (req.method == 'GET' && url.pathname == '/api/stream') {
    const room = rooms.get(url.searchParams.get('code')), token = url.searchParams.get('token');
    const seat = room ? room.game.seats.findIndex(s => s && s.token === token) : -1;
    if (seat < 0) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-cache', 'x-accel-buffering': 'no', connection: 'keep-alive' });
    const client = { res, seat }, g = room.game;
    room.streams.add(client);
    const player = g.seats[seat], was = player.online;
    player.online = true;
    if (!was && g.phase == 'play' && g.turn === seat) g.schedule();
    broadcast(room);
    const ping = setInterval(() => res.write(': ping\n\n'), 20000);
    req.on('close', () => {
      clearInterval(ping); room.streams.delete(client);
      const s = g.seats.indexOf(player);
      if (s >= 0 && ![...room.streams].some(c => c.seat === s)) {
        player.online = false;
        player.voice = 0;
        if (g.phase == 'play' && g.turn === s) g.schedule();
      }
      room.idleSince = Date.now();
      broadcast(room);
    });
    return;
  }
  if (req.method == 'POST' && url.pathname.startsWith('/api/')) {
    let body = '';
    req.on('data', c => { body += c; if (body.length > 20000) req.destroy(); });
    req.on('end', () => {
      let out;
      try { out = api(url.pathname, JSON.parse(body || '{}') || {}); }
      catch (e) { console.error(e); out = { error: 'İstek işlenemedi.' }; }
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end(JSON.stringify(out));
    });
    return;
  }
  res.writeHead(404); res.end();
}).listen(PORT, () => console.log(`101 Okey hazır: http://localhost:${PORT}`));

// Bir saat boyunca kimsenin bağlı olmadığı odaları sil.
setInterval(() => {
  for (const [code, r] of rooms) if (!r.streams.size && Date.now() - r.idleSince > 3600000) { r.game.stop(); rooms.delete(code); }
}, 60000);
