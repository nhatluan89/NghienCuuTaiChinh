# Stock Demand Intelligence (Cloudflare Workers + D1)

Website nghiên cứu và xác minh nhu cầu tư vấn đầu tư chứng khoán tại Việt Nam theo mô hình **Spec-driven Development** (4 tệp kiểm soát trong thư mục `specs/`), chạy hoàn toàn trên **Cloudflare Workers + D1** (không dùng Supabase).

## Kiến trúc 2 mặt

1. **Mặt Public (`/`, `/goi-a`, `/goi-b`, `/goi-c`):**
   - Thử nghiệm thương mại Phase 4 với 3 đề xuất dịch vụ (A: Phân bổ tài sản, B: Hệ thống ra quyết định, C: Quản trị vốn & rủi ro).
   - Bảng chẩn đoán 6 câu hỏi hành vi quá khứ chuẩn `AGENTS.md` để đo nhu cầu thật & mức sẵn sàng chi trả (`E3–E5`).
2. **Mặt Quản trị (`/admin`):**
   - **Mật khẩu mặc định khi chạy thử:** `123456` (hãy đổi bằng secret `ADMIN_PASSCODE` trên Cloudflare khi chạy thật).
   - Quản lý Kho Bằng Chứng (`E0–E5`), chạy Loop 1 xác minh URL nguồn, Loop 3 phản biện 2 chiều giả thuyết `H1–H5`, Phân tích 15 đối thủ, theo dõi phễu E5, chấm điểm 7 tiêu chí Phase 5 và tải về `final_market_report.md` / `market_discussion.csv`.

## 1. Chạy thử trên máy (Local)

```bash
npm install
npm run db:migrate:local
npm run dev
```

## 2. Đẩy lên GitHub & Đồng bộ tự động sang Cloudflare

1. Tạo một repository mới trên GitHub và đẩy toàn bộ mã nguồn lên:
   ```bash
   git init
   git add .
   git commit -m "Initial commit: Stock Demand Intelligence"
   git branch -M main
   git remote add origin https://github.com/<ten-tai-khoan>/<ten-repo>.git
   git push -u origin main
   ```
2. Trong **Cloudflare Dashboard → Storage & Databases → D1 SQL Database**, tạo database tên `stock-demand-db`, copy `database_id` dán vào file `wrangler.jsonc`.
3. Chạy migration lên database thật 1 lần:
   ```bash
   npx wrangler d1 migrations apply stock-demand-db --remote
   ```
4. Trong **Cloudflare Dashboard → Workers & Pages → Create → Workers → Connect to Git**, chọn repo GitHub vừa tạo:
   - **Build command:** `npm run build`
   - **Deploy command:** `npx wrangler deploy`
5. Trong phần **Settings → Variables and Secrets** của Worker trên Cloudflare, thêm:
   - `ADMIN_PASSCODE`: mật khẩu riêng để khóa `/admin`
   - *(Tùy chọn)* `GEMINI_API_KEY` và `TAVILY_API_KEY` để bật AI tự động tìm kiếm công khai.
