# TOSS & POSE! — Tung báo, tạo dáng!

Mini game 3D nguyên bản lấy cảm hứng từ dáng báo hồng thanh mảnh trong hình tham chiếu, không dùng lại mô hình nhân vật thương mại.

## Chạy game
Chạy máy chủ HTTP tĩnh từ thư mục đã giải nén:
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

## Chọn nhân vật
Báo hồng dùng ragdoll gốc; Meme dùng 20 rigid bodies, 19 khớp giới hạn giải phẫu, bề mặt liên tục và váy hồng procedural bám khung xương. Không cần tải asset ngoài. Bộ đếm và góc nhìn từ trên giữ nguyên. Chỉ đổi nhân vật khi chờ tung hoặc hoàn thành.

Kiểm thử Meme: `node tests/meme-physics.test.js`, `node tests/meme-render.mjs /tmp/meme`.

## Meme – bản điêu khắc khuôn mặt
- Lưới da liên tục được chia nhỏ cục bộ tại mặt (khoảng 65 nghìn tam giác cho cả lưới da), tạo sống mũi, đầu mũi, gò má, cằm, môi và hốc mắt bằng hình học 3D thật. Mí mắt là một phần của bề mặt đầu; nhãn cầu lồi, mống mắt có màu hướng tâm và tai có bề mặt lõm.
- Bốn ngón và ngón cái bám cổ tay; váy có nếp gấp và gấu bèo mềm theo xương chậu và đùi. Không có tính năng thay đồ.
- Bổ sung vùng va chạm cho mũi và tai để phù hợp phần đầu mới. Giữ nguyên giới hạn khớp với các tư thế người có thể thử bắt chước.
- Hình học được tạo bằng code, không phải bản scan hay bản sao chính xác của mặt tham chiếu.

## Meme – lưới đầu giải phẫu riêng (bản 2)
- Thay đầu cũ bằng lưới 3D khép kín dựng từ các thiết diện giải phẫu và lấy mẫu không đều, tập trung tại phần mặt. Hốc mắt, mí mắt, má, sống mũi, cánh mũi, môi, cằm được điêu khắc liên tục. Nhãn cầu lồi nằm sau mí mắt và có màu mống mắt theo bán kính, không dùng ảnh mặt dán lên mô hình.
- Lưới đầu theo transform rigid của xương đầu, chỉ phần nối cổ và cơ thể cần biến dạng từng đỉnh; lưới da động giảm từ 65.130 xuống 22.920 tam giác. Tổng hình học của cả nhân vật (gồm áo váy và chi tiết) khoảng 96.240 tam giác. Giảm tessellation các chi tiết trang phục nhỏ. Chưa đo FPS trên điện thoại.
- Mở rộng collider đỉnh đầu, bổ sung bounds của đầu mới vào camera trên cao. Vẫn dùng 20 body/19 khớp, không có tính năng thay đồ.
- Kiểm thử: `node tests/meme-face.test.js`, `node tests/meme-physics.test.js`, `node tests/meme-render.mjs /tmp/meme`.

## Meme – bản theo ảnh mẫu (bản 3)
- Dựng lại tỉ lệ theo ảnh: đầu trọc tròn nhỏ, cổ thon, thân gọn, eo cao, chân dài. Va chạm, khớp và khung camera của Meme đổi theo tỉ lệ mới; Báo hồng giữ nguyên.
- Khuôn mặt: mắt to xếch có kẻ mi, tròng nâu nhìn vào giữa, mũi nhỏ, cười mỉm, má hồng, tai tròn.
- Trang phục: tay phồng có bèo, cổ sen và yếm kem viền vỏ sò, gấu thêu, nơ cổ, nơ eo, chân váy xếp ly, tất hồng, giày Mary Jane kem.
- Góc nhìn "Đổi góc" tính cả đầu và chân váy khi căn khung.

## GitHub Pages
1. Giải nén ZIP, tải toàn bộ nội dung bên trong lên thư mục gốc repository (bao gồm .nojekyll).
2. Vào Settings → Pages, chọn Deploy from a branch, branch main, thư mục / (root), rồi Save.
3. Mở địa chỉ Pages do GitHub cung cấp sau khi deploy.
Không cần npm install hay compile để chạy game. Các thư viện ES Modules đã được kèm trong vendor/.

Phiên bản nguồn: f3b2f0c9bef7b932cfa7eb8a220c1831eaf12f27
