# Cập nhật đa nguồn

Công cụ mới ưu tiên các kết quả quan sát công khai từ UNPACE, xem thêm [báo cáo rà soát 22/11–26/12/2026](ra-soat-ironman-2026-12.md). Bản đầu chưa có feed UNPACE được xác minh có thể sử dụng tự động. Không gọi lại API Ironman bị 403 và không vượt lớp chặn.

## Quy trình hiện hành (từ 28/12/2026)

Coach Nghĩa duyệt danh sách, agent tự ghi bằng khóa trong `.env.local`. Không cần Hưng chạy SQL. PR #1 đã gộp và DB đã có đủ 4 cột nguồn (`external_*`).

1. `npm run backup`
2. `npm run sync:prepare`, tạo `plan.json` từ danh sách đã duyệt. Đợt mới thì thêm `--input` và `--approvals`, xem [Các đợt tiếp theo](#các-đợt-tiếp-theo).
3. `npm run sync:import`, so kế hoạch với DB thật và in danh sách, **chưa ghi gì**.
4. Cho coach Nghĩa xem danh sách và chờ đồng ý.
5. `npm run sync:import:apply`, tự sao lưu rồi ghi. Chỉ thêm dòng mới, không sửa hay xóa dòng cũ. Có mục không khớp thì dừng trước khi ghi. Chạy lại không bị trùng.
6. `npm run purge`, rồi kiểm tra trang giải và hồ sơ VĐV trên site.

Lệnh nhập dùng `plan.json` mới nhất trong `backups/`. Muốn chọn file khác: `npm run sync:import -- --plan đường_dẫn`.

**Đang chờ ghi:** 9 kết quả đã duyệt ngày 26/12/2026. Trước khi ghi, xác minh lại hồ sơ của Anh Van, Minh Truong Tran và Thinh Phan Quang, vì báo cáo ghi ba người này chưa xác minh được hồ sơ công khai.

**VĐV chưa có hồ sơ:** quy trình này không tự tạo. Trình coach Nghĩa duyệt, sao lưu, thêm một dòng vào `athletes` (xem quy tắc ở [cập nhật dữ liệu](cap-nhat-du-lieu.md)), rồi làm lại từ bước 1.

Các phần dưới là ghi chép lúc xây dựng. Chỗ nào nói phải chờ Hưng chạy SQL thì theo quy trình ở trên.

## Chạy đối chiếu

Tại thư mục repo:

```bash
npm run sync:review:test
npm run sync:review
```

Công cụ đọc bản backup mới nhất trên máy, đối chiếu 13 kết quả quan sát, kiểm tra giải Malaysia đối chứng (7 VĐV, 4 FINISHER, 3 DNF), phát hiện khả năng trùng ID hoặc VĐV–giải. Không đọc khóa, không ghi DB, không cài thêm thư viện. Kết quả là review.md và review.json trong thư mục báo cáo bên trong backup, có thể chọn vị trí riêng bằng `npm run sync:review -- --output đường_dẫn_mới`. Chỉ chia sẻ báo cáo với người có quyền; không gửi cả backup hoặc .env.local.

## Thêm dữ liệu từ nguồn mới

- Đầu vào JSON chuẩn hóa: tham khảo `src/workers/multisource/data/audit-2026-11-22--12-26.json` (version 1). Chạy `npm run sync:review -- --input file.json`. Có thể lặp --input.
- Adapter GET JSON cho feed đã được phép sử dụng, mặc định tắt. Mẫu cấu hình `src/workers/multisource/feeds.example.json`. Chỉ sử dụng URL và cơ chế truy cập đã xác minh, không giả trình duyệt, không scrape nguồn bị chặn. Dừng khi nguồn lỗi, không retry. Chạy `npm run sync:review -- --feed-config đường_dẫn`.
- Có thể dùng `--backup đường_dẫn` để chọn một backup, hoặc `--demo` để xem dữ liệu quan sát mà không có backup. Không dùng demo để duyệt nhập.

## Điều kiện trước khi nhập (bản 1, lịch sử; xem bản 2 bên dưới)

Đối chiếu này không phải sync-delta-plan.json. Tất cả 13 quan sát hiện thiếu mã kết quả chính thức source_rank_id và mã giải chính thức ironman_event_id. Không lấy UUID của hồ sơ VĐV thay cho mã giải/kết quả, không tạo UUID giả. Các giá trị thiếu cần được xác minh từ nguồn đáng tin cậy. Kết quả DNF/DNS/DQ giữ nguyên. Không tự ghép VĐV chỉ theo tên. Không khẳng định danh sách đầy đủ nếu nguồn có thiếu/không rõ quốc tịch.

Đã đọc buildResultRow() và sync-delta.js: bước apply cũ dùng upsert theo source_rank_id và có xóa bản ghi cũ thiếu source_rank_id của cặp VĐV–giải. Vì vậy **không dùng apply cho báo cáo này**. Khi có mã chính thức đầy đủ, cần lập kế hoạch theo đúng schema của repo, kiểm tra lại backup mới và các mục có thể bị ảnh hưởng, Hưng duyệt pull request, người phụ trách duyệt thay đổi DB cụ thể và sao lưu, sau đó mới nhập. Bản 1 không sửa sync-delta.js, không đổi schema, không thay đổi website đang chạy.

## Kiểm thử

Bộ test dùng dữ liệu giả lập, không liên hệ Supabase hoặc nguồn kết quả. Khi đưa lên GitHub, tạo nhánh riêng, chạy test và npm run build trên repo đầy đủ, gửi pull request cho Hưng duyệt.

## Bản 2 — quy trình nhập có kiểm soát (Hưng đã duyệt 28/12/2026)

Coach Nghĩa đã duyệt 9 kết quả ngày 26/12/2026. Tám FINISHER Western Australia 140.6 và một DNF Bahrain 70.3; 0 VĐV mới. Bốn mục còn lại chưa duyệt: Nam Nguyen, Minh Khang Le, Tien Dinh, Ryan Tran. Danh sách trong `data/approved-2026-12-26.json` khóa tên, giải, mã VĐV, kết quả và dấu kiểm toàn bộ dữ liệu nguồn. Công cụ phải khớp lại lịch sử thi đấu trong backup thực tế; sai một mục thì dừng toàn bộ.

```bash
npm run sync:review:test
npm run sync:prepare
```

Tệp `plan.json` và `import-reviewed.sql` nằm bên trong thư mục backup (Git bỏ qua). Không có lệnh tự thực thi SQL, không đọc khóa và không ghi Supabase. Các mã IRONMAN chưa biết vẫn NULL; khóa ngoại nguồn là khóa nội bộ riêng, không phải mã chính thức. T1/T2, điểm, hạng thiếu để NULL. Quy tắc bảo vệ: kiểm tra trùng theo VĐV + giải, mã nội bộ, ngày + cự ly và tên + năm; lần chạy lại chỉ chấp nhận dòng đúng y như đã nhập. Nếu không chắc chắn, dừng; không xóa hoặc ghi đè kết quả.

**Trình Hưng duyệt PR** gồm các file code và `schema-proposal.sql`. Kiểm tra schema thực tế, các ràng buộc, RLS và ứng dụng hiển thị giải thiếu mã IRONMAN; chạy `npm run build` ở repo đầy đủ. SQL chưa thử trên PostgreSQL thật; thử với cơ sở dữ liệu tách biệt trước. Không gửi backup hoặc khóa vào PR. Không chạy SQL trước khi Hưng duyệt.

**Sau duyệt code và schema:** sao lưu mới (`npm run backup`), chạy lại `npm run sync:prepare`, kiểm tra kế hoạch giống 9 mục đã duyệt. Hưng thực hiện schema proposal và toàn bộ transaction nhập SQL, kiểm tra thông báo chèn/giữ nguyên. Nếu có lỗi, transaction rollback; không chạy riêng từng câu. Kiểm tra các bảng và 2 trang giải; kỳ vọng cộng 2 giải, 9 kết quả, không thêm VĐV (nếu chưa có thay đổi khác). Chỉ khi xác nhận ghi thành công, chạy `npm run purge` và xem lại https://besttriathlon.vn/races. Không chạy `sync:apply` cho đợt này. Bản 2 chặn luồng apply chính thức nếu có giải đa nguồn trong năm được quét và không còn xóa kết quả thiếu mã. Hưng cần đối chiếu mã sự kiện/kết quả chính thức khi có lại nguồn Ironman trước khi bật lại luồng đó.

### Các đợt tiếp theo

1. Thu thập/chuẩn hóa dữ liệu từ các nguồn có thể đọc hợp lệ theo manifest version 1. Chỉ bật feed JSON khi đã xác minh quyền truy cập và định dạng; UNPACE, SportStats, SportSplits chưa có feed tự động được xác minh, vẫn là nguồn đối chiếu công khai. Không gọi API ẩn hoặc vượt 403.
2. Chạy `npm run sync:prepare -- --input /duong/dan/manifest-moi.json` (lặp `--input` để đối chiếu nhiều nguồn). Xem `review.json` và `approval-candidates.json`. Chỉ giữ các mục đã đối chiếu và người vận hành thực sự duyệt trong bản sao riêng của file candidates; không tự động duyệt tất cả.
3. Chạy lại với các file input y như cũ và `--approvals /duong/dan/da-duyet.json`. Những người chưa có hồ sơ, nguồn mâu thuẫn hay giải có dấu hiệu trùng cần xử lý thủ công. Không tự tạo VĐV.
4. Tiếp tục từ bước 3 của [quy trình hiện hành](#quy-trình-hiện-hành-từ-28122026). Không đặt lịch tự ghi DB.
