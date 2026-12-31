# Vovinam Manager — V9 PRO 9.0.1

Bộ mã nguồn đầy đủ, xây dựng trên V8, bổ sung mô-đun V9 PRO. Xem hướng dẫn tiếng Việt trong `HUONG_DAN_CAP_NHAT_V9_PRO.txt`.

## Nâng cấp website đang hoạt động

- Sao lưu dữ liệu và mã nguồn hiện tại; không reset hoặc chạy lại SQL khởi tạo.
- Kiểm tra V8 đã hoạt động, sau đó chạy `sql/006_v9_pro.sql` nếu chưa chạy trong cùng dự án Supabase.
- Thay `api/vovinam.mjs`, `dist/app.js`, các mô-đun `server/*.mjs` theo hướng dẫn; giữ các tùy chỉnh riêng đang có nếu cần.
- Sau khi triển khai bản mới thành công, có thể chạy `sql/007_remove_cccd.sql` để xóa CCCD đã lưu (không thể hoàn tác). Xóa ảnh cũ trong Storage theo hướng dẫn.
- Commit/push lên nhánh production đã kết nối Vercel, kiểm tra lại sau khi deploy.

## Phát triển hoặc cài mới

Yêu cầu Node.js 22+, npm và PostgreSQL/Supabase đã cấu hình. Thực hiện SQL 001–007 theo thứ tự chỉ trên cơ sở dữ liệu mới/trống. Tạo file `.env` hoặc cấp biến môi trường bên ngoài theo `.env.example`, không commit khóa bí mật.

```sh
npm ci
npm test
node --env-file=.env server/local.mjs
```

Mở `http://localhost:8080`. Nếu dùng môi trường local không TLS thì phải tự cấu hình PostgreSQL phù hợp; Supabase yêu cầu TLS. Máy chủ local chỉ bind localhost.

## Cấu trúc thư mục

- `dist/`: giao diện, CSS, JavaScript và các thư viện tĩnh.
- `api/`: API Vercel.
- `server/`: xử lý phiên, dữ liệu, quyền truy cập, V8 và V9.
- `sql/`: các migration theo thứ tự.
- `tests/`: bộ kiểm thử tự động.
- `package.json`, `package-lock.json`, `vercel.json`: cấu hình dự án.

Bản này đã bỏ CCCD và ảnh đại diện. Mã nguồn không chứa dữ liệu thật, mật khẩu hay cấu hình bí mật.
Tính năng V9 là các mô-đun quản lý bổ sung, chưa tự chuyển các hồ sơ duyệt thành
bút toán học phí, điểm danh, cấp đai và chuyển CLB của V8. Xem phạm vi cụ thể trong hướng dẫn.
