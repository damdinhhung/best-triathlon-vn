# BestTriathlon.vn

Website thành tích và xếp hạng VĐV triathlon Việt Nam: https://besttriathlon.vn

Code và dữ liệu thuộc sở hữu của Hưng. Repo riêng tư, chỉ dùng cho việc vận hành BestTriathlon.vn.

## Cài đặt lần đầu

Cần Node.js 22 và khóa Supabase do Hưng gửi.

```bash
git clone https://github.com/damdinhhung/best-triathlon-vn.git
cd best-triathlon-vn
npm install
cp .env.example .env.local   # rồi điền SUPABASE_SERVICE_ROLE_KEY
npm run backup               # thử kết nối: chỉ đọc DB, in ra số dòng từng bảng
npm run dev                  # mở http://localhost:3000
```

Site chạy trên máy cũng dùng DB thật.

## Lệnh thường dùng

| Lệnh | Tác dụng |
|---|---|
| `npm run backup` | Sao lưu DB vào thư mục `backups/` |
| `npm run sync:scan` | Quét kết quả mới từ Ironman, chỉ tạo bản xem trước (khoảng 1 tiếng) |
| `npm run sync:review` | Đối chiếu dữ liệu đa nguồn với bản backup trên máy (không ghi DB) |
| `npm run sync:prepare` | Tạo kế hoạch nhập từ danh sách đa nguồn đã duyệt (không ghi DB) |
| `npm run sync:import` | So kế hoạch đó với DB thật và in danh sách (không ghi DB) |
| `npm run sync:import:apply` | Sao lưu rồi ghi kế hoạch đó vào DB |
| `npm run sync:apply` | Sao lưu rồi ghi bản xem trước đã duyệt vào DB |
| `npm run purge` | Xóa cache để site hiện dữ liệu mới |
| `npm run build` | Kiểm tra code trước khi gửi pull request |

## Tài liệu

- [AGENTS.md](AGENTS.md): quy tắc cho AI agent, đọc đầu tiên
- [docs/cap-nhat-du-lieu.md](docs/cap-nhat-du-lieu.md): cập nhật giải, kết quả, VĐV
- [docs/cach-lay-du-lieu-ironman.md](docs/cach-lay-du-lieu-ironman.md): nguồn dữ liệu Ironman và các cách đã thử
- [docs/kien-truc.md](docs/kien-truc.md): cấu trúc code, bảng dữ liệu, deploy
- [docs/su-co.md](docs/su-co.md): xử lý sự cố

- [docs/cap-nhat-da-nguon.md](docs/cap-nhat-da-nguon.md): đối chiếu đa nguồn (chỉ đọc)

- `npm run sync:prepare`: lập dự thảo nhập đa nguồn từ backup và danh sách đã duyệt; không ghi DB. Xem [docs/cap-nhat-da-nguon.md](docs/cap-nhat-da-nguon.md).
