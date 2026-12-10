import type { IncomingMessage, ServerResponse } from 'node:http';
import type { Plugin } from 'vite';

interface RelayFriendProfile {
  id: string;
  username: string;
  display_name: string;
  email?: string;
  avatar_url?: string;
  status: 'online' | 'offline';
  last_active_at: number;
  bio: string;
  badges: string[];
  profile_theme?: {
    preset_id: string;
    primary_color: string;
    accent_color: string;
  };
  stats: Record<string, any>;
}

interface RelayFriendshipRecord {
  id: string;
  from_user_id: string;
  to_user_id: string;
  status: 'pending' | 'accepted';
  created_at: number;
  updated_at: number;
}

interface RelayPrivateMessage {
  id: string;
  sender_id: string;
  receiver_id: string;
  text: string;
  created_at: number;
  read: boolean;
}

const directory = new Map<string, RelayFriendProfile>();
const friendships = new Map<string, RelayFriendshipRecord>();
const messages = new Map<string, RelayPrivateMessage[]>();
const sseClients = new Map<string, Set<ServerResponse>>();

let goFriendsSupported: boolean | null = null;
let goProbeAt = 0;

async function isGoBackendFriendsAvailable(): Promise<boolean> {
  const now = Date.now();
  if (goFriendsSupported !== null && now - goProbeAt < 60_000) {
    return goFriendsSupported;
  }
  goProbeAt = now;
  try {
    const controller = new AbortController();
    const t = setTimeout(() => controller.abort(), 250);
    const res = await fetch('http://127.0.0.1:8080/api/friends/search?user_id=probe', {
      signal: controller.signal
    });
    clearTimeout(t);
    goFriendsSupported = res.status === 200;
  } catch {
    goFriendsSupported = false;
  }
  return goFriendsSupported;
}

function pairKey(a: string, b: string): string {
  return a < b ? `${a}::${b}` : `${b}::${a}`;
}

function computeLive(p: RelayFriendProfile, now = Date.now()): RelayFriendProfile {
  if (p.status === 'offline') return p;
  return {
    ...p,
    status: now - p.last_active_at <= 2 * 60_000 ? 'online' : 'offline'
  };
}

function pushSSE(userId: string, payload: Record<string, any>) {
  const clients = sseClients.get(userId);
  if (!clients || clients.size === 0) return;
  const line = `data: ${JSON.stringify(payload)}\n\n`;
  for (const res of clients) {
    try {
      res.write(line);
    } catch {
      clients.delete(res);
    }
  }
}

function sendJSON(res: ServerResponse, status: number, body: Record<string, any>) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json');
  res.end(JSON.stringify(body));
}

function readJsonBody(req: IncomingMessage): Promise<any> {
  return new Promise((resolve) => {
    const chunks: Buffer[] = [];
    req.on('data', (c: Buffer) => chunks.push(c));
    req.on('end', () => {
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}'));
      } catch {
        resolve(null);
      }
    });
    req.on('error', () => resolve(null));
  });
}

export function friendsDevRelayPlugin(): Plugin {
  return {
    name: 'excode-friends-dev-relay',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const rawUrl = req.url || '';
        if (!rawUrl.startsWith('/api/friends/')) {
          return next();
        }

        if (await isGoBackendFriendsAvailable()) {
          return next();
        }

        const parsedUrl = new URL(rawUrl, 'http://localhost');
        const pathname = parsedUrl.pathname;

        if (pathname === '/api/friends/stream' && req.method === 'GET') {
          const userId = (parsedUrl.searchParams.get('user_id') || '').trim();
          if (!userId) {
            return sendJSON(res, 400, { success: false, message: 'user_id wajib diisi' });
          }

          res.writeHead(200, {
            'Content-Type': 'text/event-stream',
            'Cache-Control': 'no-cache',
            Connection: 'keep-alive'
          });
          res.write(`data: ${JSON.stringify({ type: 'connected' })}\n\n`);

          let set = sseClients.get(userId);
          if (!set) {
            set = new Set();
            sseClients.set(userId, set);
          }
          set.add(res);

          const keepalive = setInterval(() => {
            try {
              res.write(': keepalive\n\n');
            } catch {
              clearInterval(keepalive);
            }
          }, 20_000);

          req.on('close', () => {
            clearInterval(keepalive);
            set?.delete(res);
            if (set && set.size === 0) {
              sseClients.delete(userId);
            }
          });
          return;
        }

        if (pathname === '/api/friends/heartbeat' && req.method === 'POST') {
          const body = await readJsonBody(req);
          const userId = String(body?.user_id || '').trim();
          if (!userId) {
            return sendJSON(res, 400, { success: false, message: 'user_id wajib diisi' });
          }
          const now = Date.now();
          const username = String(body?.username || userId).trim().toLowerCase();
          const profile: RelayFriendProfile = {
            id: userId,
            username,
            display_name: String(body?.display_name || username),
            email: String(body?.email || ''),
            avatar_url: String(body?.avatar_url || ''),
            status: body?.offline ? 'offline' : 'online',
            last_active_at: now,
            bio: String(body?.bio || 'Aktif belajar di ExCode.'),
            badges: ['Pembelajar ExCode'],
            profile_theme: body?.profile_theme,
            stats: body?.stats || {}
          };
          directory.set(userId, profile);
          return sendJSON(res, 200, {
            success: true,
            message: 'Status pengguna diperbarui',
            data: { status: profile.status, last_active_at: now }
          });
        }

        if (pathname === '/api/friends/search' && req.method === 'GET') {
          const userId = (parsedUrl.searchParams.get('user_id') || '').trim();
          const q = (parsedUrl.searchParams.get('q') || '').trim().replace(/^@+/, '').toLowerCase();
          const now = Date.now();
          const users = Array.from(directory.values())
            .filter((u) => u.id !== userId)
            .filter((u) => {
              if (!q) return true;
              return (
                u.username.toLowerCase().includes(q) ||
                u.display_name.toLowerCase().includes(q) ||
                (u.email && u.email.toLowerCase().includes(q))
              );
            })
            .map((u) => computeLive(u, now))
            .sort((a, b) => {
              if (a.status !== b.status) return a.status === 'online' ? -1 : 1;
              return a.display_name.localeCompare(b.display_name);
            })
            .slice(0, 30);

          return sendJSON(res, 200, {
            success: true,
            message: 'Hasil pencarian pengguna',
            data: { users }
          });
        }

        if (pathname === '/api/friends/list' && req.method === 'GET') {
          const userId = (parsedUrl.searchParams.get('user_id') || '').trim();
          if (!userId) {
            return sendJSON(res, 400, { success: false, message: 'user_id wajib diisi' });
          }
          const now = Date.now();
          const friends: RelayFriendProfile[] = [];
          const incoming: Array<{ pair_id: string; created_at: number; user: RelayFriendProfile }> = [];
          const outgoing: Array<{ pair_id: string; created_at: number; user: RelayFriendProfile }> = [];

          for (const rec of friendships.values()) {
            if (rec.from_user_id !== userId && rec.to_user_id !== userId) continue;
            const peerId = rec.from_user_id === userId ? rec.to_user_id : rec.from_user_id;
            const peer = directory.get(peerId);
            if (!peer) continue;
            const livePeer = computeLive(peer, now);
            if (rec.status === 'accepted') {
              friends.push(livePeer);
            } else if (rec.to_user_id === userId) {
              incoming.push({ pair_id: rec.id, created_at: rec.created_at, user: livePeer });
            } else {
              outgoing.push({ pair_id: rec.id, created_at: rec.created_at, user: livePeer });
            }
          }

          friends.sort((a, b) => {
            if (a.status !== b.status) return a.status === 'online' ? -1 : 1;
            return (b.stats?.xp || 0) - (a.stats?.xp || 0);
          });

          return sendJSON(res, 200, {
            success: true,
            message: 'Daftar teman berhasil dimuat',
            data: {
              friends,
              incoming_requests: incoming,
              outgoing_requests: outgoing
            }
          });
        }

        if (pathname === '/api/friends/add' && req.method === 'POST') {
          const body = await readJsonBody(req);
          const userId = String(body?.user_id || '').trim();
          const targetId = String(body?.target_user_id || '').trim();
          const targetUsername = String(body?.friend_username || '')
            .trim()
            .replace(/^@+/, '')
            .toLowerCase();

          if (!userId || (!targetId && !targetUsername)) {
            return sendJSON(res, 400, { success: false, message: 'user_id dan target wajib diisi' });
          }

          const now = Date.now();
          let matched = targetId ? directory.get(targetId) : undefined;
          if (!matched && targetUsername) {
            matched = Array.from(directory.values()).find(
              (u) =>
                u.id !== userId &&
                (u.username.toLowerCase() === targetUsername ||
                  (u.email && u.email.toLowerCase() === targetUsername))
            );
          }

          // Jika pengirim mengirim snapshot profil target (dari Firestore), pastikan tersimpan di directory
          if (body?.from_profile && body.from_profile.id) {
            directory.set(body.from_profile.id, body.from_profile as RelayFriendProfile);
          }
          const senderProfile = directory.get(userId);
          if (!matched && body?.target_profile && body.target_profile.id) {
            matched = body.target_profile as RelayFriendProfile;
            directory.set(matched.id, matched);
          }

          if (!matched) {
            return sendJSON(res, 404, { success: false, message: 'Pengguna tidak ditemukan' });
          }

          const pid = pairKey(userId, matched.id);
          const existing = friendships.get(pid);
          if (existing) {
            if (existing.status === 'pending' && existing.to_user_id === userId) {
              existing.status = 'accepted';
              existing.updated_at = now;
              friendships.set(pid, existing);
              pushSSE(matched.id, {
                type: 'friends_update',
                action: 'accept',
                pair_id: pid,
                peer_profile: senderProfile ? computeLive(senderProfile, now) : undefined
              });
              pushSSE(userId, {
                type: 'friends_update',
                action: 'accept',
                pair_id: pid,
                peer_profile: computeLive(matched, now)
              });
            }
            return sendJSON(res, 200, {
              success: true,
              message: 'Status pertemanan diperbarui',
              data: { friend: computeLive(matched, now), friendship: existing }
            });
          }

          const rec: RelayFriendshipRecord = {
            id: pid,
            from_user_id: userId,
            to_user_id: matched.id,
            status: 'pending',
            created_at: now,
            updated_at: now
          };
          friendships.set(pid, rec);

          pushSSE(matched.id, {
            type: 'friend_request',
            pair_id: pid,
            from_user_id: userId,
            created_at: now,
            from_profile: senderProfile ? computeLive(senderProfile, now) : undefined
          });
          pushSSE(userId, { type: 'friends_update', action: 'pending', pair_id: pid });

          return sendJSON(res, 200, {
            success: true,
            message: 'Permintaan pertemanan terkirim',
            data: { friend: computeLive(matched, now), friendship: rec }
          });
        }

        if (pathname === '/api/friends/respond' && req.method === 'POST') {
          const body = await readJsonBody(req);
          const userId = String(body?.user_id || '').trim();
          const rawPid = String(body?.pair_id || '').trim();
          const action = String(body?.action || '').trim().toLowerCase();
          let pid = rawPid;
          let rec = friendships.get(pid);

          if (!rec && rawPid.includes('__')) {
            const [a, b] = rawPid.split('__', 2);
            if (a && b) {
              const altPid = pairKey(a, b);
              const altRec = friendships.get(altPid);
              if (altRec) {
                pid = altPid;
                rec = altRec;
              } else if (action === 'accept' && (a === userId || b === userId)) {
                const otherId = a === userId ? b : a;
                const now = Date.now();
                pid = altPid;
                rec = {
                  id: altPid,
                  from_user_id: otherId,
                  to_user_id: userId,
                  status: 'pending',
                  created_at: now,
                  updated_at: now
                };
              }
            }
          }

          if (!rec || (rec.from_user_id !== userId && rec.to_user_id !== userId)) {
            if (action === 'reject' || action === 'remove') {
              return sendJSON(res, 200, { success: true, message: 'Dihapus' });
            }
            return sendJSON(res, 404, { success: false, message: 'Permintaan tidak ditemukan' });
          }

          if (action === 'accept') {
            if (rec.to_user_id !== userId) {
              return sendJSON(res, 403, { success: false, message: 'Tidak diizinkan' });
            }
            const now = Date.now();
            rec.status = 'accepted';
            rec.updated_at = now;
            friendships.set(pid, rec);
            const fromProf = directory.get(rec.from_user_id);
            const toProf = directory.get(rec.to_user_id);
            pushSSE(rec.from_user_id, {
              type: 'friends_update',
              action: 'accept',
              pair_id: pid,
              peer_profile: toProf ? computeLive(toProf, now) : undefined
            });
            pushSSE(rec.to_user_id, {
              type: 'friends_update',
              action: 'accept',
              pair_id: pid,
              peer_profile: fromProf ? computeLive(fromProf, now) : undefined
            });
            return sendJSON(res, 200, { success: true, message: 'Diterima', data: { friendship: rec } });
          }

          friendships.delete(pid);
          pushSSE(rec.from_user_id, { type: 'friends_update', action: action || 'remove', pair_id: pid });
          pushSSE(rec.to_user_id, { type: 'friends_update', action: action || 'remove', pair_id: pid });
          return sendJSON(res, 200, { success: true, message: 'Dihapus' });
        }

        if (pathname === '/api/friends/messages') {
          if (req.method === 'GET') {
            const userId = (parsedUrl.searchParams.get('user_id') || '').trim();
            const peerId = (parsedUrl.searchParams.get('peer_id') || '').trim();
            const list = messages.get(pairKey(userId, peerId)) || [];
            return sendJSON(res, 200, { success: true, message: 'OK', data: { messages: list } });
          }
          if (req.method === 'POST') {
            const body = await readJsonBody(req);
            const senderId = String(body?.sender_id || '').trim();
            const receiverId = String(body?.receiver_id || '').trim();
            const text = String(body?.text || '').trim().slice(0, 1000);
            if (!senderId || !receiverId || !text) {
              return sendJSON(res, 400, { success: false, message: 'Data pesan tidak lengkap' });
            }
            const rawId = String(body?.id || '').trim();
            const msg: RelayPrivateMessage = {
              id: rawId && rawId.length <= 120 ? rawId : `msg-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
              sender_id: senderId,
              receiver_id: receiverId,
              text,
              created_at: Date.now(),
              read: false
            };
            const k = pairKey(senderId, receiverId);
            const arr = [...(messages.get(k) || []), msg].slice(-200);
            messages.set(k, arr);

            pushSSE(receiverId, { type: 'private_message', sender_id: senderId, message: msg });
            pushSSE(senderId, { type: 'private_message', sender_id: senderId, message: msg });

            return sendJSON(res, 200, { success: true, message: 'Terkirim', data: { message: msg } });
          }
        }

        return next();
      });
    }
  };
}
