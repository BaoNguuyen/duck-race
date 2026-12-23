# Deploy Duck Race Server (Colyseus) lên Ubuntu

Server này chỉ lo phòng online (lobby/ready/seed). Race engine chạy trên từng client — server gần như không tốn CPU, 1 VPS nhỏ là đủ.

## Kiến trúc

```
Internet ──HTTPS/WSS──> nginx (443, TLS) ──> Node/Colyseus (localhost:2567)
Frontend tĩnh ──────────────────────────> Vercel (free)
```

Client kết nối `wss://api.domain-cua-ban.com` (env `VITE_GAME_SERVER`).

---

## Bước 1 — Chuẩn bị Ubuntu

```bash
# Node.js 20+ (dùng NodeSource)
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt install -y nodejs nginx certbot python3-certbot-nginx

# Kiểm tra
node -v   # v20.x
nginx -v
```

Mở firewall — **chỉ cần 80/443**, Colyseus chạy localhost không expose:

```bash
sudo ufw allow OpenSSH
sudo ufw allow 'Nginx Full'
sudo ufw enable
```

## Bước 2 — Trỏ domain về server

Ở DNS provider của domain, tạo record:

```
A    api.domain-cua-ban.com    <IP-server>
```

(hoặc dùng subdomain riêng cho API; frontend Vercel giữ domain riêng cũng được — WebSocket cross-origin không vấn đề vì Colyseus không check origin.)

## Bước 3 — Cài code

```bash
git clone https://github.com/BaoNguuyen/duck-race.git
cd duck-race/server
npm install          # cài cả devDeps — tsx cần để chạy TS trực tiếp
```

> Lưu ý: server import `../../src/game/net/protocol.ts` và `skins.ts` → **phải clone cả repo**, không copy riêng `server/` được.

Chạy thử:

```bash
PORT=2567 npm start
# kỳ vọng: 🎮 Duck Race server listening on ws://localhost:2567
```

Ctrl+C thoát. Giờ chạy nền bằng **pm2**:

```bash
sudo npm i -g pm2
pm2 start npm --name duck-server -- start
pm2 save
pm2 startup    # làm theo hướng dẫn nó in ra (sudo env ...)
```

Check: `pm2 logs duck-server` — thấy log listening là OK.

## Bước 4 — Nginx reverse proxy WebSocket

```bash
sudo nano /etc/nginx/sites-available/duck-api
```

Dán (đổi `api.domain-cua-ban.com`):

```nginx
server {
    listen 80;
    server_name api.domain-cua-ban.com;

    # Health check HTTP (test từ điện thoại)
    location /health {
        proxy_pass http://127.0.0.1:2568;
        proxy_set_header Host $host;
    }

    location / {
        proxy_pass http://127.0.0.1:2567;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_read_timeout 3600s;   # giữ WebSocket sống lâu
        proxy_send_timeout 3600s;
    }
}
```

```bash
sudo ln -s /etc/nginx/sites-available/duck-api /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx
```

## Bước 5 — HTTPS (bắt buộc cho wss://)

```bash
sudo certbot --nginx -d api.domain-cua-ban.com
# certbot tự sửa config thêm SSL — xong là có https://api.domain-cua-ban.com
```

Auto-renew đã được certbot cài sẵn timer — check bằng `sudo certbot renew --dry-run`.

## Bước 6 — Trỏ frontend về server

Vercel → Project → **Settings → Environment Variables**:

```
VITE_GAME_SERVER = wss://api.domain-cua-ban.com
```

Redeploy (Deployments → ⋯ → Redeploy). Xong — CHƠI ONLINE trên site thật sẽ kết nối server Ubuntu của bạn.

## Vận hành nhanh

```bash
pm2 status              # trạng thái
pm2 logs duck-server    # log realtime
pm2 restart duck-server # sau khi git pull code mới
cd duck-race && git pull && cd server && npm install && pm2 restart duck-server
```

## Troubleshooting

| Triệu chứng | Nguyên nhân thường gặp |
|---|---|
| Client báo `connect failed` / timeout | DNS chưa trỏ, nginx sai, hoặc `wss://` dùng cert lỗi — test `wscat -c wss://api.domain...` hoặc mở `https://api.domain...` xem có phản hồi không |
| Vào được phòng nhưng không thấy người khác | Nhiều instance pm2? `pm2 list` phải chỉ 1 process |
| Phòng "not found" sau restart | Bình thường — phòng lưu RAM, restart là mất; tạo phòng mới |
| `pm2 startup` báo lệnh sudo | Copy nguyên lệnh nó in ra chạy 1 lần duy nhất |
