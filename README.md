# TOSS & POSE! — Tung báo, tạo dáng!

Bản xuất GitHub Pages của phiên bản 10, ngày 21/12/2026. Mã game và các thư viện được giữ nguyên, chỉ sắp xếp lại thư mục để triển khai tĩnh từ thư mục gốc.

## Đưa lên GitHub Pages (không cần cài đặt)
1. Giải nén file ZIP.
2. Tạo repository trên GitHub, ví dụ `toss-and-pose`. Chọn Public nếu dùng GitHub Free.
3. Upload **nội dung đã giải nén** vào thư mục gốc repository: `index.html`, `style.css`, các file JavaScript, thư mục `vendor`, và các file còn lại. Không upload nguyên ZIP, không tạo thêm thư mục bọc bên ngoài.
4. Mở **Settings → Pages → Build and deployment**. Chọn **Deploy from a branch**, branch **main**, thư mục **/ (root)**, sau đó nhấn **Save**.
5. Sau khi triển khai, mở đường dẫn GitHub Pages hiển thị tại Settings → Pages. Ví dụ: `https://username.github.io/toss-and-pose/`.

GitHub Pages thường công khai website. Xem hướng dẫn: https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site

Không cần chạy npm install hoặc npm build. Thư viện Three.js 0.180.0 và Cannon-es 0.20.0 đã nằm trong vendor, kèm giấy phép. File .nojekyll cho phép phục vụ tĩnh trực tiếp.

Mini game 3D nguyên bản lấy cảm hứng từ dáng báo hồng thanh mảnh trong hình tham chiếu, không dùng lại mô hình nhân vật thương mại.

## Chạy game
Chạy máy chủ HTTP tĩnh từ thư mục chứa `index.html`:
```bash
python -m http.server 8080
```
Mở http://localhost:8080 trong Chrome hoặc Edge. Không mở index.html bằng file:// vì ES Modules cần HTTP.
Các thư viện được lưu tại vendor, không cần CDN hoặc tải tài nguyên mạng khi chơi.

## Mô hình và vật lý
- Three.js: bề mặt mesh khép kín được tạo procedural, không lông, dùng màu đỉnh và chi tiết mắt, mũi, ria mép 3D.
- Cannon-es: 26 vật thể vật lý nối bằng 25 khớp. Vai có xương đòn độc lập, thân có 3 điểm uốn, cổ và đuôi linh hoạt; giới hạn swing/twist tính theo bind pose, khuỷu và gối được định hướng như khớp bản lề.
- Dual-quaternion skinning, nội suy trọng số theo bề mặt, chống biến dạng kéo giãn, thể tích và bán kính hỗ trợ.
- Bước mô phỏng cố định 1/180 s, va chạm capsule compound, tự va chạm, ma sát và giảm chấn; giới hạn sân khấu và thời gian mô phỏng 10 s.
- Trạng thái cuối giữ nguyên pose vật lý. Bộ đếm 15 s. Góc nhìn tự chọn và đổi góc để quan sát đầy đủ nhân vật.
- WebGL2 ưu tiên; có renderer raster 3D bằng CPU nếu không có WebGL2.

## Files
`index.html`, `style.css`, `main.js`, `physics.js`, `teddy.js`, `plush-skin.js`, `pose-camera.js`, `software-renderer.js`, `vendor`.
Ba thư viện/module render và physics đi kèm giấy phép tương ứng trong vendor.

## Kiểm tra
Node.js 20+:
```bash
node tests/physics.test.js
node tests/skin.test.js
node tests/pose-camera.test.js
node tests/render-smoke.mjs /tmp/rose-smoke
```
Mô phỏng là ragdoll có lớp da mềm biến dạng, không phải soft-body FEM/cloth solver hoàn chỉnh. Khi va chạm rất mạnh các giới hạn góc có thể bị vượt thoáng qua rồi được solver điều chỉnh; các bề mặt tiếp xúc gần có thể chồng lấn nhẹ. Tắt an toàn giữ tư thế đang mô phỏng nếu hết thời gian.

## Bản báo hồng thon gọn
- Tay chân và bàn tay giảm tiết diện, thân và khuôn mặt giữ nguyên.
- Khớp dùng lực cản rất nhỏ trong khoảng chuyển động tự do; lực giới hạn chỉ cản hướng vượt biên. Lực tung tạo vận tốc tương đối nhất quán tại từng điểm nối để tay chân có quán tính độc lập.
- Hiển thị nội suy giữa các bước vật lý, đóng băng đúng tư thế mô phỏng. Kiểm thử độ linh hoạt trên không: `node tests/flight.test.js`.

## Bản giới hạn tạo dáng tự nhiên
- Tiết diện đoạn tay trên/tay dưới bằng nhau (0,079); đùi/ống chân bằng nhau (0,084). Dùng hợp nhất không cộng bán kính ở khuỷu và gối, hiệu chỉnh đường bao liên tục sau biến dạng để hạn chế phình.
- Giới hạn xoay tương đối tại vai ~70°, hông ~41°, khuỷu gập ~99°, gối gập ~83°; khuỷu và gối chỉ cho phép lệch ngang rất nhỏ. Cổ, eo, cổ tay và cổ chân cũng có giới hạn riêng.
- Sau mỗi bước vật lý, hiệu chỉnh tối thiểu phần góc vượt biên, giữ điểm nối và các đoạn con đi cùng nhau; không gán tư thế cuối theo mẫu. Góc giới hạn là lựa chọn thiết kế game, không phải chỉ số y khoa hay yêu cầu người chơi phải đạt được. Không cần bắt chước đuôi.
- Kiểm tra mọi bước mô phỏng về góc vượt giới hạn, khoảng cách chân với đầu, khớp, mặt sàn và các tư thế kết thúc khác nhau.

## Bản tay chân giữ trục và camera nhìn từ trên
- Bề mặt tay chân được tái tạo theo hai đoạn trục vật lý thẳng, bảo toàn bán kính/chiều dài tại phần giữa mỗi đoạn. Chỉ vùng khuỷu/gối có đường cong ngắn, tiếp tuyến liên tục, và vùng sát cổ tay/cổ chân dùng trọng số chuyển tiếp cục bộ; bàn tay/bàn chân không còn bị kéo bởi xương xa.
- Mô phỏng giới hạn gập khuỷu khoảng 91°, giảm độ xoay cổ tay/cổ chân. Đầu, thân, đuôi và thiết kế giao diện không đổi.
- Khi kết thúc mô phỏng, camera đi theo quỹ đạo mượt tới hướng trên cao (gần 90°), chuyển sang phép chiếu trực giao, căn khung theo toàn bộ bề mặt 3D và hướng đầu lên trên. Nút "Nhìn từ trên" khôi phục góc mặc định; "Đổi góc" và kéo xoay vẫn hỗ trợ xem các phần bị khuất.
- Kiểm thử bổ sung các đỉnh ở giữa tay/chân về sai số tiết diện và chiều dọc đoạn xương, cũng như khung hình trực giao trên desktop/mobile. Khi chạm sàn, bề mặt vẫn có thể nén nhẹ.
