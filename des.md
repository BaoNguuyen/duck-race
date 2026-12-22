# PROJECT: DUCK RACE 3D

## 1. Vai trò

Senior 3D Game Developer, chuyên về Three.js, React Three Fiber, Blender animation và WebGL.

Trò chơi đua vịt 3D chạy trực tiếp trên trình duyệt, lấy cảm hứng từ https://www.online-stopwatch.com/duck-race nhưng là sản phẩm riêng với phong cách và gameplay độc đáo.

## 2. Công nghệ bắt buộc

- React + TypeScript + Vite
- Three.js + React Three Fiber + @react-three/drei
- CSS

## 3. Model nhân vật

File: `public/models/ducks/vit_chuyen_dong.glb`

- Có skeleton + animation clip `di_bo`.
- Nodes: `goc`, `con_vit`, `than`, `co`, `dau`, `duoi`, `chan_trai`, `chan_phai`.
- Animation clip `di_bo` drive rotation + translation cho: `than`, `co`, `dau`, `duoi`, `chan_trai`, `chan_phai`.
- Không thay thế model bằng primitive. Không xóa file gốc.
- Nếu model cập nhật, kiểm tra lại node names bằng script parse GLB trước khi code.

## 4. Duck Waddle Animation

**Layer 1 — GLB clip `di_bo`:**
AnimationMixer phát clip, chỉ điều chỉnh `timeScale` để tăng/giảm tốc mượt giữa Idle → Walk → Run.

**Layer 2 — Procedural additive (sau mixer.update()):**
- Thân (`than`): lắc ngang (rotateY), lăn nhẹ (rotateZ), nhún lên xuống (position.y).
- Đuôi (`duoi`): vẫy theo nhịp hông, có phase lag.
- Cổ (`co`) + đầu (`dau`): counter-rotate để đầu không lắc quá mạnh.
- Idle breathing khi đứng yên.
- Finish celebration: hop vui sau khi về đích.

**GaitParams** (live-tunable từ UI):
- `sway`: độ lắc mông (0–3, default 1)
- `bob`: độ nhún thân (0–3, default 1)
- `wing`: vẫy cánh (0–3, default 1) — hiện model chưa có cánh riêng, bỏ qua nếu không có node
- `speed`: tốc độ bước (0.3–2.5, default 1)

Animation states: `idle`, `walk`, `run`, `finish`.

## 5. Camera

6 chế độ, chọn bằng button hoặc phím 1–6:

| Phím | Mode | Mô tả |
|------|------|-------|
| 1 | Chase | Phía sau leader, 3rd-person |
| 2 | Iso | Góc phải nhìn xuống, giữa Chase và Side |
| 3 | Side | Nhìn ngang, thấy toàn pack |
| 4 | Top | Góc cao bird's-eye |
| 5 | Finish | Cố định tại vạch đích nhìn ngược lại |
| 6 | Dramatic | Low angle phía trước, vịt chạy vào camera |

Camera smooth lerp theo leader. Mỗi mode có tau riêng. Offset tính từ `trackWidth` động.

## 6. Đường đua — Yêu cầu chi tiết

**Trục:** vịt chạy theo `+X`. Vạch xuất phát `x = 0`, vạch đích `x = trackLength` (mặc định 220).

**Chiều rộng động:** `trackWidth = duckCount × LANE_WIDTH` (LANE_WIDTH = 1.6 units). Hàm `setLaneCount(n)` dựng lại các phần phụ thuộc W.

### Mặt đường đua
- Đất nện vàng nâu (`#C79A62`), texture canvas có vệt bánh xe, vết rơm rụng, lốm đốm đất sậm.
- Hai mép đường lẫn rơm và cỏ khô.
- Bump nhẹ bằng texture (vẫn phẳng để vịt không chìm chân).

### Phân làn
- Vạch vôi trắng nét đứt chạy dọc giữa các làn.
- Cứ 10 đơn vị có một cọc tre thấp cắm ở rìa.
- Khi `n > 20`: bỏ vạch phân làn, chỉ giữ vạch rìa.

### Mốc tiến độ (25%, 50%, 75%)
- Dải rơm bện nằm ngang đường.
- Hai cột tre + cờ vải tam giác có số vẽ bằng canvas.

### Vạch xuất phát
- Dải vôi trắng nằm ngang, hai cột tre hai bên.
- Phía sau là sân đất rộng cho vịt xếp hàng.

### Dấu chân
- Vịt chạy để lại vết chân nhỏ mờ trên đất rồi tan dần.
- InstancedMesh, tối đa 300 vết.
- API: `world.addFootprint(x, z)`.

### Bụi rơm
- Mỗi bước chân bật lên vài hạt bụi vàng và sợi rơm nhỏ, nhiều hơn khi chạy nhanh.
- InstancedMesh, tối đa 400 hạt.
- API: `world.addDust(x, z, speed)`.
- Không có gợn sóng hay wake quanh vịt.

### Bóng vịt
- Blob shadow tròn mờ dưới chân.
- Không dùng shadow map cho vịt khi `n > 20`.

### Cổng và khu về đích
- Cổng mái lá, biển "ĐÍCH", băng rôn caro đen trắng.
- Vạch đích: dải vôi caro đen trắng trên đất.
- Phía sau cổng 25 đơn vị: **sân rơm mềm** (rải nhiều rơm, vài bó rơm thấp) để vịt chậm lại.

### Mương nước trang trí
- Chạy dọc song song bên ngoài hàng rào, cách mép đường ~8 units, rộng 3 units, mỗi bên.
- Màu `#2F9AA3`, sóng nhẹ (vertex displacement sin), lục bình + bông sen nổi, cây sậy ở mép, phao tre.
- 2 cầu tre nhỏ bắc qua mương: 1 gần xuất phát, 1 gần đích.
- Vịt không vào nước. Có thể tắt bằng `opts.showCanal = false`.

### Hàng rào
- Hàng rào tre, cách mép đường 1.0 unit.
- Bên ngoài hàng rào: thềm cỏ khô và rơm → mương trang trí.

### Cảnh quan xung quanh
- Cây, bụi cây bằng instanced geometry (cartoon style).
- Mây, đồi xa.
- Ánh sáng: hemisphereLight + directionalLight castShadow.
- Fog nhẹ.

## 7. Hệ thống đua

- Tối đa 50 vịt.
- Mỗi vịt: ID, tên người chơi, màu jersey, vị trí X, lane, speed (8–14 m/s seed theo ID), accel, animPhase riêng.
- Rank xác định bằng vị trí thực khi qua vạch đích.
- Nếu hết `raceDuration`: rank unfinished theo X hiện tại.
- `getLaneZ(lane)` tính từ `LANE_WIDTH` và số vịt thực tế.
- `trackWidth` = `duckCount × LANE_WIDTH`.

## 8. Giao diện

**Panel trái sticky** (280px, luôn hiện):

*Trạng thái Setup:*
- Logo DUCK RACE.
- Textarea nhập tên người chơi (mỗi dòng = 1 người, tối đa 50).
- Chọn thời gian đua: 30s / 1 min / 2 min / 3 min / ∞.
- Nút BẮT ĐẦU ĐUA (disabled khi < 2 người).
- Phần "Tinh chỉnh vịt" collapsible: sliders sway / bob / wing / speed.

*Trạng thái In-race:*
- Logo.
- Đồng hồ đếm ngược thời gian đua.
- Danh sách người chơi với chấm màu jersey.
- Nút TẠM DỪNG / TIẾP TỤC.
- Nút ĐẶT LẠI (về setup).
- Phần "Tinh chỉnh vịt" collapsible.

**Panel phải:**
- Leaderboard live (top 10, tên người chơi, % tiến độ, medal top 3).
- Camera selector (6 mode, phím 1–6).

**Countdown:** 3 → 2 → 1 → GO! hiện giữa màn hình.

**Winner overlay:** tên người thắng nổi bật, 2 nút — Đua lại / Đổi người chơi.

## 9. Hiệu ứng

- Bụi rơm + dấu chân (xem mục 6).
- Finish celebration: hop + cánh vẫy nhanh.
- Countdown animation.
- Winner overlay animation.
- (Phase 5) Âm thanh: bước chân, tiếng quạc, chiến thắng.

## 10. Hiệu suất

- `skeletonClone` cho mỗi vịt, không tải lại GLB.
- InstancedMesh cho cây, bụi, hàng rào, bụi rơm, dấu chân.
- Blob shadow thay shadow map khi `n > 20`.
- UI pump ~8fps (setInterval 120ms), không re-render React mỗi frame.

## 11. Cấu trúc hiện tại

```
src/
  components/
    Camera/   RaceCamera.tsx
    Race/     RaceScene.tsx
    RaceTrack/ RaceTrack.tsx
    UI/       LeftPanel.tsx, Leaderboard.tsx, CameraSelector.tsx,
              WinnerOverlay.tsx
  game/
    raceConfig.ts   — tất cả magic numbers
    raceEngine.ts   — RaceEngine class, LANE_WIDTH
    duckMovement.ts — DuckMovement, GaitParams
    duckRig.ts      — buildRig, DuckRig type
  App.tsx
  main.tsx
  style.css
```

## 12. Trạng thái hoàn thành theo phase

| Phase | Trạng thái | Nội dung |
|-------|-----------|---------|
| 1 | ✅ Done | Load model, hiển thị 3D |
| 2 | ✅ Done | Animation clip + procedural waddle |
| 3 | ✅ Done | Đường đua cơ bản, camera, ánh sáng |
| 4 | ✅ Done | Race engine, 50 vịt, leaderboard |
| 5 | 🔄 In progress | Đường đua nâng cao (mục 6), UI polish, âm thanh |

## 13. Tiêu chuẩn hoàn thành

1. Mở được trên trình duyệt, không lỗi console nghiêm trọng.
2. Hiển thị model `vit_chuyen_dong.glb` đúng hướng (+X).
3. Vịt chạy bằng hai chân (clip `di_bo` + procedural).
4. Hông lắc, đuôi vẫy, đầu ổn định.
5. Đường đua: đất nện, rơm, cọc tre, mương trang trí.
6. Camera 6 mode hoạt động.
7. 50 vịt chạy mượt, rank đúng theo vị trí thực.
8. Panel trái: setup + in-race + duck tuning.
9. Winner overlay đúng tên người thắng.
10. trackWidth = duckCount × 1.6, track resize đúng.
