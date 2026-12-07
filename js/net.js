// Kết nối hai máy. Mặc định dùng PeerJS (WebRTC, máy chủ PeerJS miễn phí).
// Thêm ?net=bc vào link để thử hai tab trên cùng một máy (BroadcastChannel).
const PREFIX = 'skybetweenus-v1-';
const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
export const newCode = () => Array.from({ length: 4 }, () => LETTERS[Math.floor(Math.random() * LETTERS.length)]).join('');
export const cleanCode = s => (s || '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4);

const useBC = new URLSearchParams(location.search).get('net') === 'bc';

class Base {
  constructor() { this.handlers = { msg: [], status: [] }; this.connected = false; this.lastRecv = 0; }
  on(ev, fn) { this.handlers[ev].push(fn); }
  emit(ev, a) { for (const f of this.handlers[ev]) f(a); }
  setConnected(v) {
    if (this.connected === v) return;
    this.connected = v; this.emit('status', v ? 'connected' : 'lost');
  }
  recv(m) {
    this.lastRecv = performance.now();
    if (m && m.t === 'hb') return;
    this.emit('msg', m);
  }
  startHeartbeat() {
    clearInterval(this.hbT);
    this.hbT = setInterval(() => {
      if (this.connected) this.send({ t: 'hb' });
      if (this.connected && performance.now() - this.lastRecv > 7000) this.setConnected(false);
    }, 1500);
  }
}

// ---------- PeerJS ----------
class PeerNet extends Base {
  constructor(isHost, code) { super(); this.isHost = isHost; this.code = code; this.conn = null; }
  open() {
    return new Promise((resolve, reject) => {
      if (!window.Peer) { reject(new Error('Không tải được thư viện kết nối.')); return; }
      const id = this.isHost ? PREFIX + this.code : undefined;
      const peer = this.peer = new window.Peer(id, { debug: 0 });
      let done = false;
      peer.on('open', () => {
        done = true; resolve();
        if (!this.isHost) this.dial();
      });
      peer.on('connection', c => { if (this.isHost) this.attach(c); else c.close(); });
      peer.on('disconnected', () => { try { peer.reconnect(); } catch (e) { /* bỏ qua */ } });
      peer.on('error', e => {
        if (!done) { done = true; reject(e); return; }
        if (e.type === 'peer-unavailable' && !this.isHost) {
          this.emit('status', 'notfound');
          this.retry();
        }
      });
      this.startHeartbeat();
    });
  }
  dial() {
    if (this.closed) return;
    const c = this.peer.connect(PREFIX + this.code, { reliable: true, serialization: 'json' });
    this.attach(c);
  }
  retry() {
    clearTimeout(this.retryT);
    this.retryT = setTimeout(() => { if (!this.connected && !this.closed) this.dial(); }, 3000);
  }
  attach(c) {
    if (this.conn && this.conn !== c) { try { this.conn.close(); } catch (e) { /* bỏ qua */ } }
    this.conn = c;
    c.on('open', () => { if (this.conn !== c) return; this.lastRecv = performance.now(); this.setConnected(true); });
    c.on('data', d => { if (this.conn === c) this.recv(d); });
    c.on('close', () => {
      if (this.conn !== c) return;
      this.setConnected(false);
      if (!this.isHost) this.retry();
    });
    c.on('error', () => { if (this.conn === c && !this.isHost) this.retry(); });
  }
  send(m) { if (this.conn && this.conn.open) { try { this.conn.send(m); } catch (e) { /* bỏ qua */ } } }
  close() { this.closed = true; clearInterval(this.hbT); try { this.peer && this.peer.destroy(); } catch (e) { /* bỏ qua */ } }
}

// ---------- BroadcastChannel (chỉ để thử trên một máy) ----------
class BCNet extends Base {
  constructor(isHost, code) { super(); this.isHost = isHost; this.code = code; this.me = Math.random().toString(36).slice(2); }
  open() {
    this.ch = new BroadcastChannel(PREFIX + this.code);
    this.ch.onmessage = e => {
      const { from, to, m, ctl } = e.data;
      if (from === this.me || (to && to !== this.me)) return;
      if (ctl === 'hello' && this.isHost) { this.peerId = from; this.ch.postMessage({ from: this.me, to: from, ctl: 'welcome' }); this.lastRecv = performance.now(); this.setConnected(true); return; }
      if (ctl === 'welcome' && !this.isHost) { this.peerId = from; this.lastRecv = performance.now(); this.setConnected(true); return; }
      if (from !== this.peerId) return;
      this.recv(m);
    };
    if (!this.isHost) {
      const hello = () => { if (!this.connected && !this.closed) { this.ch.postMessage({ from: this.me, ctl: 'hello' }); setTimeout(hello, 1000); } };
      hello();
    }
    this.startHeartbeat();
    this.on('status', s => { if (s === 'lost' && !this.isHost) { const hello = () => { if (!this.connected && !this.closed) { this.ch.postMessage({ from: this.me, ctl: 'hello' }); setTimeout(hello, 1000); } }; hello(); } });
    return Promise.resolve();
  }
  send(m) { if (this.ch && this.peerId) this.ch.postMessage({ from: this.me, to: this.peerId, m }); }
  close() { this.closed = true; clearInterval(this.hbT); this.ch && this.ch.close(); }
}

export function makeNet(isHost, code) { return useBC ? new BCNet(isHost, code) : new PeerNet(isHost, code); }
