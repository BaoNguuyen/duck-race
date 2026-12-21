# PROJECT: DUCK RACE 3D

## 1. Vai trò

Bạn là Senior 3D Game Developer, chuyên về Three.js, React Three Fiber, Blender animation và WebGL.

Hãy phát triển một trò chơi đua vịt 3D chạy trực tiếp trên trình duyệt, lấy cảm hứng từ:
https://www.online-stopwatch.com/duck-race

Tuy nhiên, đây là một sản phẩm riêng với phong cách hình ảnh, chuyển động và gameplay độc đáo.

Không chỉ tạo giao diện demo. Hãy xây dựng một trò chơi có thể hoạt động thực tế.

## 2. Công nghệ bắt buộc

- React
- TypeScript
- Vite
- Three.js
- React Three Fiber
- @react-three/drei
- CSS

Sử dụng WebGL để render môi trường 3D.

## 3. Model nhân vật

Tôi đã có sẵn model vịt 3D.

Model được lưu tại:

`public/models/ducks/duck.glb`

Không tự ý thay thế model này bằng hình cầu, capsule hoặc một con vịt tự dựng bằng primitive.

Hãy sử dụng model hiện có làm nhân vật chính.

Nếu model có sẵn skeleton và animation, hãy kiểm tra và tận dụng chúng.

Nếu chưa có animation đi bộ phù hợp, hãy xây dựng procedural animation hoặc hướng dẫn cách bổ sung animation trong Blender.

## 4. Yêu cầu quan trọng nhất: DUCK WADDLE ANIMATION

Đây là linh hồn của trò chơi.

Tôi muốn con vịt chạy bằng hai chân trên mặt đất, không bơi và không trượt trên mặt đất.

Chuyển động phải tạo cảm giác hài hước.

Các chuyển động cần đồng bộ:

### Chân
- Chân trái và chân phải bước luân phiên.
- Có chuyển động nâng chân khỏi mặt đất.
- Bàn chân tiếp xúc mặt đất tự nhiên.
- Không để chân xuyên qua mặt đất.
- Tăng tần số bước khi vịt chạy nhanh.

### Hông và mông
- Hông xoay trái phải theo nhịp chân.
- Phần thân dưới lắc ngang rõ rệt.
- Độ lắc có thể điều chỉnh.
- Đuôi rung nhẹ theo chuyển động hông.

### Thân
- Thân nhún lên xuống theo nhịp bước.
- Có độ nghiêng trái phải.
- Không để đầu rung quá mạnh.

### Cánh
- Hai cánh chuyển động nhẹ khi chạy.
- Có thể vung theo nhịp bước.

### Tính tự nhiên
- Animation phải liên tục và lặp mượt.
- Không giật khi chuyển từ Idle sang Walk hoặc Run.
- Không thay đổi kích thước nhân vật bất thường.

Tạo các animation state:
- Idle
- Walk
- Run
- Finish

## 5. Camera

Sử dụng camera perspective 3D.

Camera nhìn theo hướng chuyển động của vịt, đồng thời vẫn nhìn thấy được phần lưng, chân và chuyển động lắc hông.

Camera phải theo dõi nhân vật mượt mà.

Có thể điều chỉnh góc, khoảng cách và độ cao bằng cấu hình.

## 6. Môi trường đường đua

Tạo một đường đua trên mặt đất, không phải đường đua dưới nước.

Yêu cầu:
- Mặt đất phủ cỏ.
- Đường đua rộng, dễ quan sát.
- Vạch xuất phát.
- Vạch đích.
- Cảnh quan hoạt hình 3D.
- Ánh sáng đẹp.
- Bóng đổ.
- Màu sắc tươi sáng.

Đường đua cần đủ rộng để tối đa 50 con vịt chạy song song và có thể vượt nhau.

## 7. Hệ thống cuộc đua

Hỗ trợ tối đa 50 con vịt.

Mỗi con vịt cần có:
- ID riêng.
- **Tên người chơi** gắn trực tiếp (nhập từ textarea setup).
- Vị trí riêng.
- Tốc độ riêng (random seed theo ID).
- Gia tốc riêng.
- Animation phase riêng.
- Đường chạy riêng hoặc vị trí làn đường riêng.
- Màu jersey riêng để phân biệt nhau.

Các con vịt phải có tốc độ khác nhau.

Có thể vượt nhau và thay đổi thứ hạng trong quá trình đua.

Kết quả người thắng phải được xác định bằng vị trí thực tế khi qua vạch đích.

Nếu hết thời gian đua mà chưa tất cả vịt về đích, xếp hạng theo vị trí X hiện tại.

Không chỉ thay đổi thứ hạng bằng random trong giao diện.

## 8. Giao diện

Tạo giao diện hiện đại, vui nhộn và dễ sử dụng.

### Màn hình Setup (trước khi đua)

Thay vì slider chọn số lượng, người dùng **nhập tên người chơi** vào một textarea.
- Mỗi dòng = một người chơi (tên của người đó gắn với con vịt tương ứng).
- Số dòng có nội dung = số vịt tham gia đua (tối đa 50).
- Tên trắng hoặc dòng trắng bị bỏ qua.
- Ví dụ:
  ```
  Văn An
  Bình Ca
  Lưu Bị
  ```
  → 3 vịt, mỗi vịt mang tên người chơi đó.

**Chọn thời gian đua** trước khi bắt đầu:
- Người dùng chọn tổng thời gian tối đa của cuộc đua (ví dụ: 30s, 60s, 90s, 120s).
- Nếu hết thời gian mà chưa có vịt về đích, xếp hạng theo vị trí X hiện tại.
- Nếu tất cả vịt về đích trước khi hết giờ thì kết thúc bình thường.

### Trong khi đua

- Nút START RACE.
- Nút PAUSE / RESUME.
- Nút RESET (trở về màn hình setup).
- Countdown 3, 2, 1, GO!
- Đồng hồ đếm ngược thời gian đua hiển thị rõ.
- Bảng xếp hạng trực tiếp — hiển thị **tên người chơi** thay vì "Duck #N".
- Chọn góc camera (Chase / Side / Top / Finish / Dramatic).

### Sau khi đua

- Hiển thị người chiến thắng với tên người chơi nổi bật.
- Nút chạy lại cuộc đua (giữ nguyên danh sách tên và thời gian).

Giao diện phải dễ quan sát và không che mất khu vực đường đua.

## 9. Hiệu ứng hài hước

Bổ sung:
- Âm thanh bước chân.
- Tiếng vịt kêu.
- Âm thanh khi vượt đối thủ.
- Hiệu ứng chiến thắng.
- Chuyển động lắc mông rõ ràng nhưng không quá phi thực tế.
- Một số animation ngẫu nhiên nhỏ để các con vịt có cá tính riêng.

## 10. Hiệu suất

Mục tiêu là chạy mượt với tối đa 50 con vịt.

Yêu cầu:
- Tái sử dụng model và geometry.
- Không tải lại model 50 lần.
- Tối ưu draw calls.
- Tối ưu animation.
- Sử dụng instancing khi phù hợp.
- Không tạo quá nhiều object không cần thiết.
- Không để ứng dụng bị giật khi 50 con vịt cùng chạy.

## 11. Cấu trúc mã nguồn

Tổ chức code rõ ràng:

src/
  components/
    Duck/
    RaceTrack/
    Camera/
    UI/
  game/
    raceEngine.ts
    duckMovement.ts
    raceConfig.ts
  App.tsx
  main.tsx
  style.css

Có thể mở rộng cấu trúc nếu cần.

## 12. Quy trình triển khai

Không được xây dựng tất cả trong một file duy nhất.

Thực hiện lần lượt:

Phase 1:
- Khởi tạo dự án.
- Nạp model vịt.
- Hiển thị model trong cảnh 3D.
- Kiểm tra hướng và kích thước model.

Phase 2:
- Xây dựng animation đi bộ.
- Xây dựng chuyển động lắc mông.
- Kiểm tra từ góc camera phía sau.

Phase 3:
- Xây dựng đường đua.
- Thiết lập camera và ánh sáng.

Phase 4:
- Nhân bản vịt.
- Xây dựng race engine.
- Tối ưu 50 nhân vật.

Phase 5:
- Giao diện.
- Âm thanh.
- Hiệu ứng.
- Hoàn thiện trò chơi.

Sau mỗi phase:
- Kiểm tra ứng dụng.
- Sửa lỗi.
- Đảm bảo các chức năng cũ vẫn hoạt động.
- Không chuyển sang phase tiếp theo khi phase hiện tại chưa chạy được.

## 13. Tiêu chuẩn hoàn thành

Sản phẩm cuối cùng phải đáp ứng:

1. Mở được trên trình duyệt.
2. Hiển thị model vịt thực tế từ file GLB.
3. Vịt đi và chạy bằng hai chân.
4. Hông và mông lắc qua lại rõ ràng.
5. Chuyển động không bị trượt chân nghiêm trọng.
6. Camera nhìn thấy rõ chuyển động của vịt.
7. Có thể tổ chức cuộc đua với tối đa 50 con.
8. Có hệ thống xác định người thắng thực tế.
9. Giao diện đẹp, dễ sử dụng.
10. Không có lỗi console nghiêm trọng.

Hãy bắt đầu bằng Phase 1.

Trước tiên hãy kiểm tra cấu trúc dự án và file model hiện có. Không tự ý xóa hoặc ghi đè tài nguyên của tôi.

Nếu thiếu file, thiếu animation hoặc không thể thực hiện một yêu cầu do giới hạn của model, hãy thông báo rõ nguyên nhân và đề xuất phương án xử lý thay vì giả vờ rằng tính năng đã hoạt động.