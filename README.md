# VOVINAM MANAGER v6 — GitHub + Vercel + PostgreSQL (Supabase)

Bản v6 không chứa tài khoản mặc định hoặc dữ liệu minh họa. Mọi thao tác nghiệp vụ dùng API máy chủ và PostgreSQL. Không cần đưa dữ liệu thật vào mã nguồn.

**Điều kiện vận hành:** phải thực hiện SQL, cấu hình biến môi trường và deploy vào Vercel. Bộ mã này đã được kiểm thử tích hợp với PostgreSQL tạm, chưa kết nối database hoặc Vercel riêng của bạn. Không nhập dữ liệu thật cho tới khi hoàn thành phần kiểm tra sau triển khai. Không đưa mật khẩu, hồ sơ học sinh, file backup hoặc kết nối database lên GitHub.

## Cấu trúc

- dist/: giao diện Vovinam, CSS, JavaScript và thư viện frontend cố định phiên bản.
- api/vovinam.mjs: API Vercel Functions kiểm tra phiên, quyền và ghi nhật ký.
- server/domain.mjs: xác thực dữ liệu, phân quyền theo vai trò và CLB, xử lý xung đột.
- server/security.mjs: scrypt, token ngẫu nhiên, cookie HttpOnly.
- server/db.mjs: kết nối PostgreSQL qua TLS và transaction.
- sql/001_init.sql: tạo schema riêng, bảng dữ liệu, tài khoản, phiên, nhật ký, giới hạn lần đăng nhập.
- vercel.json: cấu hình output dist và HTTP headers.
- tests/: kiểm thử tích hợp PostgreSQL tạm (PGlite) và kiểm thử JavaScript.
- .env.example: tên biến môi trường, không có bí mật.

## Bước 1 — Sao lưu phiên bản cũ

1. Nếu có dữ liệu trên trang V5, đăng nhập Admin rồi tải sao lưu JSON và các CSV cần giữ. Backup cũ có thể có mật khẩu dạng rõ; lưu riêng và không gửi/commit lên GitHub. Bản mới không nhập thông tin xác thực cũ.
2. Trên GitHub, tạo nhánh mới, ví dụ production-v6. Sao lưu mã cũ, không sửa trực tiếp nhánh production trước khi thử.
3. Giải nén ZIP, copy toàn bộ cấu trúc dự án (không chỉ dist/index.html) vào root repository hoặc root mới của dự án. Commit package.json, package-lock.json, api/, server/, dist/, tests/, sql/, vercel.json và .gitignore.

## Bước 2 — Tạo cơ sở dữ liệu Supabase

1. Đăng nhập https://supabase.com/dashboard và tạo project mới hoặc chọn cơ sở dữ liệu dành riêng cho hệ thống.
2. Mở SQL Editor → New query. Dán **toàn bộ** nội dung sql/001_init.sql và Run. Migration tạo dữ liệu rỗng, không tạo Admin mẫu. Schema vovinam là riêng, RLS bật, không cấp quyền cho anon/authenticated.
3. Tại Connect của dự án, chọn **Transaction pooler** (phù hợp Vercel Functions) và sao chép URI PostgreSQL. Thay placeholder mật khẩu database bằng mật khẩu thật (URL-encode ký tự đặc biệt).
4. Khuyến nghị dùng database riêng và tài khoản DB hạn chế quyền vào schema vovinam. Không dùng URI của database khác có dữ liệu nhạy cảm. Nếu kết nối TLS cần CA, lấy chứng chỉ PEM ở Database Settings. Không vô hiệu hóa xác minh TLS.

## Bước 3 — Cấu hình Vercel

1. Chọn đúng project đang chạy website (hoặc tạo preview project riêng). Root Directory là thư mục chứa package.json, api/ và vercel.json. Framework Preset: Other. Output Directory: dist. Install Command: mặc định npm install/npm ci. Không cần build frontend riêng.
2. Vào Settings → Environment Variables và tạo:

| Tên biến | Giá trị |
|---|---|
| DATABASE_URL | URI PostgreSQL từ Supabase Connect (transaction pooler), chỉ cấu hình server |
| ADMIN_SETUP_TOKEN | Chuỗi bí mật ngẫu nhiên tối thiểu 32 ký tự; tạo riêng và giữ kín |
| DATABASE_CA_CERT | Nếu cần: nội dung CA PEM chính thức tải từ database settings |
| APP_ORIGIN | URL chính xác của website production, ví dụ https://ten-web.vercel.app (không bắt buộc; bỏ trống để xác thực theo origin của request) |

Không dùng tiền tố NEXT_PUBLIC_/VITE_ cho các biến này. Không đưa biến vào app.js. Có thể tạo mã setup mạnh bằng lệnh trên máy cá nhân:

    node -e "console.log(require('node:crypto').randomBytes(32).toString('base64url'))"

3. Chọn đúng environment (Production hoặc Preview). Deploy/redeploy nhánh thử nghiệm đã kết nối dữ liệu rỗng. Nếu testing bản preview, nên dùng một database riêng để tránh ảnh hưởng dữ liệu production.

## Bước 4 — Đăng nhập thật lần đầu

1. Mở URL HTTPS Vercel.
2. Nếu DB đã kết nối và chưa có quản trị viên, trang login hiện phần **Thiết lập quản trị viên đầu tiên**.
3. Mở phần đó. Nhập mã ADMIN_SETUP_TOKEN, tên đăng nhập, họ tên, mật khẩu riêng tối thiểu 12 ký tự. Nhấn tạo tài khoản.
4. API dùng transaction khóa dòng trạng thái, chỉ cho khởi tạo **một lần**, lưu hash mật khẩu vào database. Không có mật khẩu mặc định.
5. Sau khi tạo xong Admin, xóa ADMIN_SETUP_TOKEN khỏi Vercel và redeploy.
6. Ghi nhớ mật khẩu thật của mình bằng công cụ quản lý mật khẩu. Không gửi mật khẩu hoặc URI database qua chat.

## Bước 5 — Nhập và xuất dữ liệu

- Admin tạo từng môn sinh hoặc tải template CSV, nhập dữ liệu thật rồi lưu CSV UTF-8 trong Excel. Mã HS dùng chữ Latin, số, dấu - _ . @ +; mã không trùng.
- Nhập JSON từ bản cũ qua Cấu hình nếu định dạng hợp lệ. Trước khi import, sao lưu dữ liệu đang có. Server chặn trường hợp sai mã, tham chiếu sai, số tiền lệch hoặc ngày không hợp lệ; cần sửa file trước khi thử lại. Dữ liệu xác thực cũ bị loại bỏ; Admin cấp mật khẩu mới cho từng người. Không thể xóa hồ sơ đã tồn tại bằng file restore; đổi trạng thái Nghỉ học để lưu lịch sử.
- Admin cấp tài khoản HLV theo CLB và tài khoản học sinh (mã học sinh là tên đăng nhập). Mật khẩu tạm tối thiểu 12 ký tự, buộc đổi trong lần đăng nhập đầu tiên. Admin có thể cấp lại mật khẩu tạm trong Cấu hình hoặc hồ sơ học sinh.
- Admin xuất danh sách môn sinh, điểm danh, học phí, sổ quỹ, nhật ký thao tác CSV; có thể mở bằng Excel. HLV chỉ xuất điểm danh trong CLB được phân công. Học sinh chỉ xem hồ sơ/học phí/điểm danh của mình. In phiếu thu thành PDF từ màn hình phiếu thu. Tải JSON sao lưu không chứa password/hash/token.
- Dữ liệu được lấy từ API sau khi đăng nhập hoặc bấm **Tải dữ liệu mới**, không lấy hồ sơ từ localStorage. Dữ liệu được giữ khi đóng trình duyệt, đổi điện thoại, hoặc redeploy website (nếu vẫn dùng đúng database). Không phải đồng bộ push thời gian thực; cần tải lại để thấy thay đổi của người khác.

## Bước 6 — Kiểm thử trên URL Vercel trước khi chính thức vận hành

- Admin tạo một hồ sơ kiểm thử không chứa thông tin người thật, xác nhận Đã đồng bộ, đăng xuất và đăng nhập ở thiết bị khác; hồ sơ phải xuất hiện.
- Tạo HLV kiểm thử chỉ được giao CLB A; xác nhận không thấy CLB B hay thông tin CCCD/số điện thoại/học phí. Tạo học sinh kiểm thử, xác nhận chỉ xem hồ sơ riêng.
- Thử xuất CSV, mở file UTF-8 bằng Excel, in PDF; kiểm tra nhập lại CSV đúng mẫu. Kiểm tra trên điện thoại.
- Thử mở 2 trình duyệt, cùng sửa dữ liệu. Một phiên nhận thông báo xung đột, không tự ghi đè. Tải mới và thực hiện lại sửa đổi.
- Kiểm tra đặt lại tài khoản, buộc đổi mật khẩu và thu hồi phiên.
- Xác minh database backup và thử khôi phục trên cơ sở dữ liệu riêng. Chưa tự động hóa sao lưu trong source này.
- Chỉ nhập dữ liệu thật sau khi kiểm tra toàn bộ quyền và xác nhận đơn vị có quyền thu thập các thông tin đó.

## Chạy tại máy cá nhân với database riêng

    npm ci
    npm test
    node --env-file=.env.local server/local.mjs

Mở http://localhost:8080. Dùng DATABASE_URL của database kiểm thử (đã chạy SQL). Local server chỉ bind loopback. Nếu sử dụng PostgreSQL local tại localhost không có TLS, có thể đặt DB_LOCAL_NO_TLS=1 chỉ trong phát triển không phải production. Kiểm thử npm test tự tạo PostgreSQL PGlite tạm; không đụng tới DB thật.

## Bảo mật và phạm vi

- Mật khẩu được lưu dưới dạng scrypt với salt, không lưu dạng văn bản và không trả hash tới browser. Giới hạn lần đăng nhập, cookie HttpOnly Secure SameSite=Strict trên HTTPS, token chỉ lưu hash trong DB, phiên hết hạn 8 giờ, CSRF kiểm tra origin. Có nhật ký cập nhật, cấp tài khoản, đổi mật khẩu và thu hồi quyền.
- Máy chủ không tin vai trò client cung cấp sau khi đăng nhập. Admin thấy hồ sơ đầy đủ, HLV chỉ nhận tên/mã/CLB/cấp đai/trạng thái và điểm danh, học sinh nhận dữ liệu riêng. Tất cả ghi dữ liệu kiểm tra quyền phía server. Không có đăng ký tự do.
- Cần quản lý quyền truy cập hosting, GitHub và database, kiểm tra an ninh thực tế, quy trình phục hồi tài khoản, MFA cho Admin trước khi triển khai rộng. Bản hiện tại chưa triển khai MFA hoặc tự động gửi email reset mật khẩu; đặt lại mật khẩu do Admin thực hiện.
- Đây là kiến trúc ứng dụng CLB quy mô nhỏ dùng JSONB aggregate có revision + giao dịch khóa hàng để bảo toàn dữ liệu đồng thời, không phải kho hồ sơ cấp trường lớn. Tối đa 2,7 MB dữ liệu một workspace (bao gồm ảnh, lưu lượng request Vercel), 450 KB mỗi ảnh logo/QR. Khi quy mô tăng, cần chuyển sang các bảng phân trang, storage ảnh và báo cáo theo truy vấn. Server từ chối ghi và báo lỗi nếu vượt giới hạn. Hệ thống lưu cả năm tháng nhưng phải theo dõi dung lượng.
- Cơ chế miễn học phí theo mã gốc: nghỉ học, phí thực tế 0 hoặc vắng từ 80% khi chưa thu. Cần xác nhận quy chế trước khi áp dụng. Sổ quỹ đồ võ tách khỏi học phí, không tự đối soát thanh toán ngân hàng. QR chỉ để hiển thị nội dung chuyển tiền; Admin xác nhận đã thu bằng chứng từ ngoài hệ thống.
- Chính sách dữ liệu: không lưu CCCD nếu không cần. Không công khai báo cáo hồ sơ. File CSV/JSON có thông tin cá nhân nên chỉ lưu ở khu vực được bảo vệ. Không commit dữ liệu/backup lên repository. Không có tính năng chia sẻ hồ sơ công khai.

## Tài liệu nền tảng

- Supabase – Connecting to Postgres: https://supabase.com/docs/guides/database/connecting-to-postgres
- Vercel – Node.js Functions: https://vercel.com/docs/functions/runtimes/node-js
- OWASP – Password Storage Cheat Sheet: https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html

## Kết quả kiểm thử

npm test kiểm tra API kết nối PostgreSQL tạm: bootstrap một lần, lưu dữ liệu, trùng revision, không xóa hồ sơ, vai trò HLV và học sinh, thay đổi mật khẩu, thu hồi phiên, nhật ký và chặn request cross-origin. Kiểm tra logic frontend bắt đầu trống, không dùng sessionStorage, CSV, học phí bằng 0.
Chưa chạy trên dự án Supabase/Vercel của bạn vì cần kết nối và thông tin project thật.
