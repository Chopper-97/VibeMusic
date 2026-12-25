# VibeMusic

Ứng dụng web nghe nhạc theo tâm trạng (**Mood & Discovery**) phong cách **Dark Glassmorphism**, xây dựng Full-stack với 2 chế độ chạy linh hoạt:

- **Chế độ Local (mặc định, chạy ngay không cần cấu hình):** SQLite (`node:sqlite`) + lưu file tại `server/uploads/`.
- **Chế độ Production Cloud (Mức 2B):** PostgreSQL (**Supabase / Neon / Render Postgres**) + Object Storage (**Cloudflare R2 / AWS S3 / Supabase S3**).

Tự động kích hoạt theo biến môi trường — chỉ cần điền `DATABASE_URL` và `S3_*` là chuyển sang cloud hoàn toàn!

---

## Tính năng chính
- **5 Mood chủ đạo** (*Tập trung*, *Đêm muộn*, *Vui vẻ*, *Năng lượng*, *Thư giãn*) — tự đổi bảng màu nền & ambient glow động.
- **10 bản nhạc mẫu có sẵn** (tạo trực tiếp dưới dạng `.wav` stereo + ảnh bìa SVG + lời `.lrc`).
- **Sóng nhạc thật (Audio Visualizer)** bằng `Web Audio API` + `<canvas>`.
- **Bộ trộn âm thanh nền** (*Tiếng mưa*, *Gió đêm*, *Đĩa than*) tạo live trên trình duyệt.
- **Đăng ký / Đăng nhập** (`crypto.scryptSync` + token HMAC-SHA256).
- **Tải nhạc lên server/cloud** (kéo-thả `.mp3`, `.wav`, `.ogg`, `.flac`, `.m4a`, kèm ảnh bìa & lời đồng bộ).
- **Playlist cá nhân, Thả tim & Lịch sử nghe gần đây**.
- **Phím tắt:** `Space` phát/dừng, `← / →` tua ±5s, `↑ / ↓` âm lượng, `1–5` đổi nhanh Mood.

---

## 1. Chạy ngay trên máy (Local Mode)
```bash
npm start
```
Mở **`http://localhost:3001`**. Endpoint `/api/health` sẽ báo `{"ok":true,"db":"sqlite","storage":"local"}`.

Chế độ phát triển (Hot Reload, 2 terminal):
```bash
npm run dev:server   # Backend API cổng 3001
npm run dev:client   # Frontend Vite cổng 5173
```

---

## 2. Đưa lên mạng chuẩn Production (Mức 2B: Supabase + Cloudflare R2 + Render)

### Bước 1: Tạo Database PostgreSQL (Supabase hoặc Neon)
1. Vào [Supabase](https://supabase.com/) (hoặc [Neon](https://neon.tech/)), tạo một project miễn phí.
2. Lấy **Connection String (URI)** của PostgreSQL (dạng `postgresql://...`).
   * *Lưu ý Supabase:* dùng **Session Pooler URI** (hỗ trợ IPv4 tốt nhất trên Render/Railway).
3. Không cần tự tạo bảng — khi server khởi động lần đầu sẽ **tự động tạo toàn bộ bảng & seed 10 bài mẫu**.

### Bước 2: Tạo nơi lưu nhạc & ảnh bìa (Cloudflare R2)
1. Vào [Cloudflare Dashboard](https://dash.cloudflare.com/) → **R2 Object Storage** → tạo bucket `vibemusic-media`.
2. Bật **Public Development URL** (hoặc gắn custom domain) để lấy `S3_PUBLIC_URL` (dạng `https://pub-xxxx.r2.dev`).
3. Vào **Settings → CORS Policy** của bucket, thêm rule để trình duyệt & sóng nhạc Web Audio API đọc được audio:
   ```json
   [
     {
       "AllowedOrigins": ["*"],
       "AllowedMethods": ["GET", "HEAD"],
       "AllowedHeaders": ["*"],
       "ExposeHeaders": ["Content-Length", "Content-Range", "Accept-Ranges"],
       "MaxAgeSeconds": 86400
     }
   ]
   ```
4. Tạo **R2 API Token** (quyền *Object Read & Write* trên bucket đó) để lấy `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY` và `S3_ENDPOINT` (`https://<ACCOUNT_ID>.r2.cloudflarestorage.com`).

### Bước 3: Deploy lên Render (hoặc Railway)
1. Đẩy toàn bộ thư mục `d:\Thư mục AI` lên một repo **GitHub**.
2. Vào [Render](https://render.com/) → **New → Blueprint** (hoặc *Web Service* chọn Docker) và chọn repo vừa tạo. File `render.yaml` & `Dockerfile` đã cấu hình sẵn!
3. Điền các biến môi trường theo mẫu [server/.env.example](server/.env.example):
   - `DATABASE_URL`
   - `S3_BUCKET`, `S3_ENDPOINT`, `S3_REGION=auto`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`, `S3_PUBLIC_URL`
   - `VIBEMUSIC_SECRET` (Render tự sinh nếu dùng Blueprint)
4. Deploy xong, mở `https://<ten-app>.onrender.com/api/health` thấy:
   ```json
   { "ok": true, "service": "VibeMusic API", "db": "postgres", "storage": "r2-s3" }
   ```
   là **VibeMusic đã chạy online chuẩn production!**

---

## Cấu trúc thư mục
- `client/` — React + Vite + Tailwind CSS
- `server/` — Express API, `env.js`, `db.js` (SQLite/Postgres), `storage.js` (Local/R2-S3), `auth.js`, `seedAudio.js`
- `Dockerfile`, `.dockerignore`, `render.yaml` — Cấu hình deploy container sẵn sàng
