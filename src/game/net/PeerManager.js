import Peer from 'peerjs';

const ROOM_PREFIX = 'vita-fight-';
const ROOM_CODE_PATTERN = /^\d{6}$/;
const CONNECTION_TIMEOUT_MS = 20000;

class PeerManager {
    constructor() {
        this.peer = null;
        this.conn = null;
        this.role = null; // 'host' | 'guest' | null
        this.roomCode = null;
        this.pingMs = 0;
        this.handlers = new Set();
        this.pingTimer = null;
    }

    onMessage(fn) {
        this.handlers.add(fn);
        return () => this.handlers.delete(fn);
    }

    emit(msg) {
        this.handlers.forEach((fn) => fn(msg));
    }

    isOnline() {
        return this.role !== null && this.conn && this.conn.open;
    }

    createRoom() {
        this.disconnect();
        this.role = 'host';
        this.roomCode = String(Math.floor(100000 + Math.random() * 900000));

        return new Promise((resolve, reject) => {
            let settled = false;
            const timeout = setTimeout(() => {
                fail(new Error('Timed out while creating the room.'));
            }, CONNECTION_TIMEOUT_MS);
            const peer = new Peer(`${ROOM_PREFIX}${this.roomCode}`);
            this.peer = peer;

            const finish = (callback, value) => {
                if (settled) return;
                settled = true;
                clearTimeout(timeout);
                callback(value);
            };
            const fail = (error) => {
                if (settled) return;
                finish(reject, error);
                if (this.peer === peer) {
                    this.disconnect();
                }
            };

            peer.on('open', () => {
                finish(resolve, this.roomCode);
            });

            peer.on('connection', (conn) => {
                if (this.conn) {
                    conn.close();
                    return;
                }
                this.setupConnection(conn);
            });

            peer.on('error', (err) => {
                this.emit({ type: 'net_error', message: err.message || 'Peer error' });
                fail(err);
            });
        });
    }

    joinRoom(code) {
        const roomCode = String(code || '').trim();
        if (!ROOM_CODE_PATTERN.test(roomCode)) {
            return Promise.reject(new Error('Room codes must be 6 digits.'));
        }

        this.disconnect();
        this.role = 'guest';
        this.roomCode = roomCode;

        return new Promise((resolve, reject) => {
            let settled = false;
            const timeout = setTimeout(() => {
                fail(new Error('Timed out while connecting. Check the room code and try again.'));
            }, CONNECTION_TIMEOUT_MS);
            const peer = new Peer();
            this.peer = peer;

            const finish = (callback, value) => {
                if (settled) return;
                settled = true;
                clearTimeout(timeout);
                callback(value);
            };
            const fail = (error) => {
                if (settled) return;
                finish(reject, error);
                if (this.peer === peer) {
                    this.disconnect();
                }
            };

            peer.on('open', () => {
                try {
                    const conn = peer.connect(`${ROOM_PREFIX}${this.roomCode}`, {
                        reliable: false,
                        serialization: 'json'
                    });
                    this.setupConnection(conn, () => finish(resolve), fail);
                } catch (error) {
                    fail(error);
                }
            });

            peer.on('error', (err) => {
                this.emit({ type: 'net_error', message: err.message || 'Connection failed' });
                fail(err);
            });
        });
    }

    setupConnection(conn, onOpenResolve, onOpenReject) {
        this.conn = conn;
        let opened = false;

        conn.on('open', () => {
            opened = true;
            this.startPingLoop();
            this.emit({ type: 'connected', role: this.role });
            if (onOpenResolve) onOpenResolve();
        });

        conn.on('data', (data) => {
            if (!data || typeof data !== 'object') return;
            if (data.type === 'ping') {
                this.send({ type: 'pong', t: data.t });
                return;
            }
            if (data.type === 'pong') {
                this.pingMs = Math.max(1, Math.round(performance.now() - data.t));
                return;
            }
            this.emit(data);
        });

        conn.on('close', () => {
            if (!opened && onOpenReject) {
                onOpenReject(new Error('The peer closed the connection before it opened.'));
            }
            if (this.conn === conn) {
                this.conn = null;
                this.stopPingLoop();
                this.emit({ type: 'disconnected' });
            }
        });

        conn.on('error', (err) => {
            this.emit({ type: 'net_error', message: err.message || 'DataChannel error' });
            if (onOpenReject) onOpenReject(err);
        });
    }

    send(data) {
        if (this.conn && this.conn.open) {
            this.conn.send(data);
        }
    }

    startPingLoop() {
        this.stopPingLoop();
        this.pingTimer = setInterval(() => {
            this.send({ type: 'ping', t: performance.now() });
        }, 1000);
    }

    stopPingLoop() {
        if (this.pingTimer) {
            clearInterval(this.pingTimer);
            this.pingTimer = null;
        }
    }

    disconnect() {
        this.stopPingLoop();
        if (this.conn) {
            const conn = this.conn;
            this.conn = null;
            conn.close();
        }
        if (this.peer) {
            this.peer.destroy();
            this.peer = null;
        }
        this.role = null;
        this.roomCode = null;
        this.pingMs = 0;
    }
}

export const peerManager = new PeerManager();
