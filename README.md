# Update App Demo

App Windows tối giản hiển thị phiên bản hiện tại. Dùng Electron + SolidJS + TypeScript + electron-vite + Bun, cùng công nghệ desktop của `D:\Source\opencode`.

## Chạy và đóng gói

```powershell
bun install
bun run dev
```

```powershell
bun test
bun run smoke
bun run package:win
```

Bộ cài hiện tại nằm trong `release/Update-App-Demo-Setup-1.0.1.exe`. Để thử luồng cập nhật, giữ bản `1.0.0` đã cài trên máy client và đưa bản `1.0.1` lên server. Chế độ dev chỉ xem giao diện. `bun run smoke` mở app ẩn, xác nhận version từ giao diện khớp metadata app, lưu ảnh và kết quả vào `artifacts/`.

## Cấu hình server

Địa chỉ hiện tại trong `update-server.json` (được đưa vào bộ cài):

```json
{ "url": "http://172.16.10.110:4747/updates/" }
```

Để trống `url` thì app không gửi yêu cầu kiểm tra. Với bản đã cài, có thể sửa file `resources/update-server.json` trong thư mục cài app và khởi động lại. Khi phát hành bản mới, giữ cùng URL trong cấu hình đóng gói để nó tiếp tục dùng server đó sau cập nhật.

Trên IIS, dùng binding HTTP port `4747`, physical path `C:\Service\app-demo`, đặt file phát hành trong `C:\Service\app-demo\updates`. Mở firewall TCP inbound port `4747`. Từ máy chạy app, kiểm tra URL `http://172.16.10.110:4747/updates/latest.yml`.

## Service server cần phục vụ gì?

Đây là static update feed của `electron-updater` (generic provider), không phải API JSON tự thiết kế. Service chỉ cần phục vụ HTTP GET các file trong thư mục `release/`:

```text
GET /updates/latest.yml
GET /updates/Update-App-Demo-Setup-1.0.1.exe
GET /updates/Update-App-Demo-Setup-1.0.1.exe.blockmap
```

Các file được electron-builder tạo tự động. Giữ nguyên tên và nội dung; hỗ trợ HTTP Range để tải delta hiệu quả, đồng thời cho phép tải toàn bộ file. Không cache `latest.yml` lâu. Upload bộ cài và blockmap trước, rồi mới cập nhật `latest.yml` để tránh client thấy bản chưa upload đủ. Không cần CORS vì main process tải cập nhật.

Để phát hành tiếp: tăng `version` trong `package.json` (ví dụ từ `1.0.1` lên `1.0.2`), chạy `bun run package:win`, rồi upload bộ cài và blockmap đúng phiên bản lên server, cuối cùng mới thay `latest.yml`. Giữ nguyên appId và tên app. App kiểm tra khi mở và mỗi 15 phút, hiện nút Update khi có bản mới, chỉ tải khi người dùng bấm. Tải xong hiện nút cài đặt và khởi động lại. Bộ cài xử lý thay file; không tự ghi đè exe đang chạy. Không tự cài khi đóng app và không hạ phiên bản.

`https://updates.invalid/` trong cấu hình build chỉ là placeholder để tạo metadata đóng gói. URL thực tế luôn lấy từ `update-server.json`; app không dùng placeholder để kiểm tra.

HTTP phù hợp demo nội bộ. Khi triển khai thật, dùng HTTPS và ký bộ cài bằng chứng thư Windows; bản demo hiện chưa ký số. SHA-512 trong metadata kiểm tra toàn vẹn gói tải xuống, không thay thế xác thực server/chữ ký nhà phát hành.
