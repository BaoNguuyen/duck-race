# PROJECT: DUCK RACE 3D

## 1. Vai trò

Senior 3D Game Developer, chuyên về Three.js, React Three Fiber, Blender animation và WebGL.

Trò chơi đua vịt 3D chạy trực tiếp trên trình duyệt, lấy cảm hứng từ https://www.online-stopwatch.com/duck-race nhưng là sản phẩm riêng với phong cách và gameplay độc đáo.

**Chủ đề hiện tại: Giáng sinh + neon** — đường đua đêm lễ hội với đèn neon, ông già Noel, tuyết rơi.

## 2. Công nghệ bắt buộc

- React 18 + TypeScript + Vite 5
- Three.js + React Three Fiber + @react-three/drei
- CSS
- Không backend, không state lib ngoài — static site, deploy Vercel được.

## 3. Model nhân vật

File: `public/models/ducks/vit_chuyen_dong.glb`

- Có skeleton + animation clip `di_bo`.
- Nodes: `goc`, `con_vit`, `than`, `co`, `dau`, `duoi`, `chan_trai`, `chan_phai`.
- Animation clip `di_bo` drive rotation + translation cho: `than`, `co`, `dau`, `duoi`, `chan_trai`, `chan_phai`.
- GLB facing **+Z**; `yawCorrectionDeg = 90` trong `raceConfig` map +Z → +X (hướng đua). `RaceScene` đọc từ config, không hardcode.
- Không thay thế model bằng primitive. Không xóa file gốc.
- Nếu model cập nhật, kiểm tra lại node names bằng `npm run inspect:glb` trước khi code.

### Ngoại hình vịt (RaceScene.tsx)

- **Body trắng tinh** (`#ffffff`), không còn tint màu áo đấu.
- **Lông đuôi màu riêng** mỗi người: quạt 3 lá cone dẹt gắn vào bone `duoi`, màu = `racer.color`.
- **Mắt**: 2 sphere đen nhỏ gắn vào bone `dau`.
- **Mũ ông già Noel** gắn vào bone `dau`: vành trắng xòe, thân đỏ dài rủ nghiêng một bên, dải trắng viền gốc, quả bông trắng.
- Tất cả phụ kiện là con của bone → bám theo animation đầu/đuôi.

## 4. Duck Waddle Animation

**Layer 1 — GLB clip `di_bo`:**
AnimationMixer phát clip, `timeScale` điều chỉnh theo tốc độ thật của vịt.

**Layer 2 — Procedural additive (sau mixer.update()):**
- Thân (`than`): lắc ngang (rotateY), lăn nhẹ (rotateZ), nhún lên xuống (position.y).
- Đuôi (`duoi`): vẫy theo nhịp hông, có phase lag.
- Cổ (`co`) + đầu (`dau`): counter-rotate để đầu không lắc quá mạnh.
- Idle breathing khi đứng yên.
- Finish celebration: **hop thật** — cả group nhảy (gồm chân), biên độ 0.45, ease-in 0.25s, `hopHz` trong config.

**GaitParams** (live-tunable từ UI):
- `sway`: độ lắc mông (0–3, default 1)
- `bob`: độ nhún thân (0–3, default 1)
- `wing`: vẫy cánh (0–3, default 1) — model chưa có node cánh, bỏ qua
- `speed`: tốc độ bước (0.3–2.5, default 1)

Animation states: `idle`, `run`, `finish`. `animPhase` bám theo tốc độ thật → chạy nhanh chân nhanh.

## 5. Camera

7 chế độ, chọn bằng button hoặc phím 1–7:

| Phím | Mode | Mô tả |
|------|------|-------|
| 1 | Chase | Phía sau leader, 3rd-person |
| 2 | Iso | Góc phải nhìn xuống, giữa Chase và Side |
| 3 | Side | Nhìn ngang, thấy toàn pack |
| 4 | Iso ↺ (`isoback`) | Góc iso nhưng camera đặt phía trước leader nhìn ngược — vịt chạy **tới** camera |
| 5 | Top (`overview`) | Góc cao bird's-eye |
| 6 | Finish | Cố định tại vạch đích nhìn ngược lại |
| 7 | Dramatic | Low angle phía trước, vịt chạy vào camera |

Camera smooth lerp theo leader. Mỗi mode có tau riêng. Offset tính từ `trackWidth` động.

## 6. Đường đua — Yêu cầu chi tiết

**Trục:** vịt chạy theo `+X`. Vạch xuất phát `x = 0`, vạch đích `x = trackLength` = **320** (`RACE_CONFIG.track.length`).

**Chiều rộng động:** `trackWidth = duckCount × LANE_WIDTH` (LANE_WIDTH = 1.6, export từ `raceEngine.ts`, `RaceTrack` import lại — không hardcode). `setLaneCount(n)` dựng lại các phần phụ thuộc W.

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
- Đã implement: `RaceEffects` + `effectsBus` (`src/game/effectsBus.ts`).
- Mỗi bước chân (`animPhase` đổi nửa chu kỳ) để lại vết ellipse mờ, tối đa 300 vết, tan dần ~3s bằng lerp màu về màu đất.
- Gọi từ `RaceScene` qua `effects.addFootprint(x, z)`.

### Bụi rơm
- Đã implement cùng hệ trên: mỗi bước bật 3–9 hạt bụi vàng (scale theo tốc độ), tối đa 400 hạt, bay lên rồi rơi xuống co lại.
- `effects.addDust(x, z, speed)`. Không có gợn sóng hay wake quanh vịt.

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
- Lục bình/sậy là InstancedMesh chứa **cả 2 bên** mương (đã fix bug chỉ render 1 bên).
- 2 cầu tre nhỏ bắc qua mương: 1 gần xuất phát, 1 gần đích.
- Vịt không vào nước.

### Hàng rào
- Hàng rào tre **bình thường**: cọc cao 1.15, 2 thanh ngang ở 0.45/0.85, màu `#b89040`/`#c8a052`, cách mép đường 1.0 unit — đủ thấp để camera Side/Iso nhìn xuyên thấy vịt.
- Không dây đèn neon chạy sát rào (đã gỡ vì rối).
- Bên ngoài hàng rào: thềm cỏ khô và rơm → mương trang trí.

### Trang trí Giáng sinh + neon (RaceTrack.tsx)
- `NeonCurbs`: 2 dải neon viền 2 mép đường, **đổi màu cầu vồng liên tục** (2 bên lệch pha 180°).
- `NeonArchGates`: 6–7 cổng neon vắt ngang đường mỗi ~55 units — 2 trụ + xà ngang phát sáng + 9 bóng đèn nhỏ dọc xà. Vịt chạy xuyên qua vòng đèn.
- `NeonBillboards`: biển neon chữ phát sáng (font Baloo): "MERRY CHRISTMAS", "HO HO HO! JINGLE BELLS", "FELIZ NAVIDAD", "FINISH! ĐÍCH!".
- `Bunting`: cờ tam giác Giáng sinh giăng ngang đường mỗi ~40 units.
- `BuntingLights`: bóng đèn neon nhỏ dọc đường cong dây cờ.
- `CandyCanes`: gậy kẹo sọc đỏ-trắng cắm thưa hai bên đường.
- `XmasTrees`: 16 cây thông Noel 3 tầng + thân + sao vàng + đèn trang trí nhiều màu.
- `Presents`: hộp quà màu ở khu xuất phát và sân rơm sau đích.
- `CanalLights`: đèn neon hai màu dọc bờ mương nước.
- `FestiveGateDressing`: vòng cung bóng đèn neon + **ngôi sao vàng phát sáng** trên nóc cổng xuất phát & đích + PointLight neon (cyan/hồng).
- `Snowfall`: 900 bông tuyết rơi trôi nhẹ khắp bản đồ.
- `SantaClaus` (`SantaClaus.tsx`): 2 ông già Noel dựng bằng primitives — áo đỏ viền trắng, thắt lưng đen khóa vàng, râu bạc, mũ đỏ chóp cong quả bông, ủng đen; **tay phải vẫy liên tục**, thân nảy thở. Đặt ở cổng xuất phát + sân rơm sau đích.

### Cảnh quan xung quanh
- Cây, bụi cây bằng instanced geometry (cartoon style).
- Mây, đồi xa.
- Ánh sáng: hemisphereLight + directionalLight castShadow.
- Fog nhẹ.

## 7. Hệ thống đua

- Tối đa 50 vịt.
- Mỗi vịt: ID, tên, màu (dùng cho đuôi + leaderboard), vị trí X, lane, speed thật, animPhase riêng.

### Pace plan ngẫu nhiên (raceEngine.ts)

- **Không còn narrative script** — thứ hạng nổi lên tự nhiên từ vật lý.
- Mỗi vịt roll **tốc độ cơ bản** (base ~9.5–12.5) + **hệ số riêng cho 5 đoạn × 20% track** (0.65–1.55) → tốc độ đoạn thực tế ~5.5–22 m/s.
- **Archetype "tính cách đua"** (random mỗi race):
  - `sprinter` 22%: nhanh 2 đoạn đầu (×1.28), tắt ga 2 đoạn cuối (×0.5) → dẫn đầu có thể về chót.
  - `stalker` 22%: chậm vừa đầu, bùng ×1.45–1.55 2 đoạn cuối → từ giữa đàn cắt đuôi.
  - `closer` 14%: bình thường đến 60%, đoạn cuối ×1.7.
  - `random` 42%: thuần ngẫu nhiên.
- Tốc độ thật **đuổi target bằng gia tốc giới hạn 7 m/s²** → tăng/giảm êm, không phanh gấp, không lùi.
- Wobble ±4% trên tốc độ.
- Xuất phát từ 0, tăng tốc dần.
- Kết quả **hoàn toàn ngẫu nhiên** — đã mô phỏng 3000 race: lead@80% không vô địch ~12%, nửa sau bảng về nhất ~9.6%.
- Hết `raceDuration`: rank unfinished theo X thực tế.
- `getLaneZ(lane)` từ `LANE_WIDTH`; `trackWidth` = `duckCount × LANE_WIDTH`.

## 8. Giao diện

**Panel trái sticky** (280px, luôn hiện):

*Trạng thái Setup:*
- Logo DUCK RACE.
- Textarea nhập tên người chơi (mỗi dòng = 1 người, tối đa 50).
- Chọn thời gian đua: 30s / 1 min / 2 min / 3 min / ∞.
- Nút BẮT ĐẦU ĐUA (disabled khi < 2 người).
- **MusicDock**: chọn nhạc nền 🎄 Anh / 🪔 Ấn / 🧧 Việt + nút mute (đổi bài có hiệu lực ngay đang đua).
- Phần "Tinh chỉnh vịt" collapsible: sliders sway / bob / wing / speed.

*Trạng thái In-race:*
- Logo, đồng hồ đếm ngược.
- Danh sách người chơi với chấm màu.
- Nút TẠM DỪNG / TIẾP TỤC, ĐẶT LẠI.
- MusicDock + "Tinh chỉnh vịt".

**Panel phải:**
- Leaderboard live (top 10, tên, % tiến độ dùng `RACE_CONFIG.track.length`, medal top 3).
- Camera selector (7 mode, phím 1–7).

**Countdown:** 3 → 2 → 1 → GO! giữa màn hình.

**Winner overlay:** tên người thắng, 2 nút — Đua lại / Đổi người chơi.

## 9. Âm thanh (audioManager.ts)

- **Tiếng vịt**: `public/sound/quack.mp3`.
  - Quack khi vịt về đích + 3 tiếng quack chiến thắng.
  - **Ambient quack**: cứ ~2.2–5.4s ngẫu nhiên 1 vịt kêu (pitch hơi khác nhau, ưu tiên vịt chưa về đích) — gọi từ `App.tsx`.
- **Nhạc nền 3 bài**: `en` (🎄 Nhạc Anh), `in` (🪔 Nhạc Ấn), `vi` (🧧 Nhạc Việt).
  - Ưu tiên file `/sound/bgm/en.mp3`, `in.mp3`, `vi.mp3` (~3:30–2:44 mỗi bài, 128kbps, tổng ~10.6MB).
  - File thiếu → fallback **nhạc procedural** 3 phong cách (Web Audio): EN = jingle vui 138bpm, IN = raga + tabla 116bpm, VI = dân gian sine 96bpm.
  - `src.loop = true` → hết bài tự lặp. Buffer cache per-track. Đổi bài có race-guard (`bgmGen`).
  - Mute chỉ tắt nhạc nền, quack vẫn kêu.
- File nhạc gốc nặng nằm ở `music-originals/` (root, đã gitignore) — không deploy.

## 10. Hiệu ứng

- Dấu chân + bụi rơm (xem mục 6) — `RaceEffects.tsx` + `effectsBus.ts`.
- Finish celebration: hop cả group.
- Neon đổi màu cầu vồng, đèn nhấp nháy.
- Countdown + Winner overlay animation.

## 11. Hiệu suất

- `skeletonClone` cho mỗi vịt, không tải lại GLB.
- InstancedMesh cho cây, bụi, hàng rào, mương (lily/reed), neon, bụi rơm, dấu chân, tuyết.
- Blob shadow thay shadow map khi `n > 20`.
- UI pump ~8fps (setInterval 120ms), không re-render React mỗi frame.
- ~100 FPS verified với đầy đủ decor + 50 vịt.

## 12. Cấu trúc hiện tại

```
src/
  components/
    Camera/   RaceCamera.tsx        — 7 camera modes
    Race/     RaceScene.tsx         — ducks + hat/eyes/tail + effects hooks
    RaceTrack/
      RaceTrack.tsx                 — track + toàn bộ decor Noel/neon
      RaceEffects.tsx               — footprints + dust (instanced)
      SantaClaus.tsx                — ông già Noel primitives
    UI/       LeftPanel.tsx (+ MusicDock), Leaderboard.tsx,
              CameraSelector.tsx, WinnerOverlay.tsx
  game/
    raceConfig.ts   — tất cả magic numbers (track.length=320, yaw=90, hopHz…)
    raceEngine.ts   — RaceEngine, pace plan + archetype, LANE_WIDTH=1.6
    duckMovement.ts — DuckMovement, GaitParams
    duckRig.ts      — buildRig, DuckRig type
    effectsBus.ts   — bus sự kiện footprint/dust
    audioManager.ts — quack + ambient + BGM 3 tracks + procedural fallback
  App.tsx           — race flow, ambient quack timer, BGM state
  main.tsx
  style.css
public/
  models/ducks/vit_chuyen_dong.glb
  sound/quack.mp3
  sound/bgm/{en,in,vi}.mp3
music-originals/    — file nhạc gốc nặng, gitignored, không deploy
```

## 13. Trạng thái hoàn thành theo phase

| Phase | Trạng thái | Nội dung |
|-------|-----------|---------|
| 1 | ✅ Done | Load model, hiển thị 3D |
| 2 | ✅ Done | Animation clip + procedural waddle |
| 3 | ✅ Done | Đường đua cơ bản, camera, ánh sáng |
| 4 | ✅ Done | Race engine, 50 vịt, leaderboard |
| 5 | ✅ Done | Đường đua nâng cao (mục 6), UI polish |
| 6 | ✅ Done | Logic đua pace-plan + comeback (mô phỏng 3000 race) |
| 7 | ✅ Done | Theme Giáng sinh + neon, track 320, camera thứ 7, ông già Noel |
| 8 | ✅ Done | Âm thanh: quack ambient, BGM 3 bài EN/IN/VI + mute + procedural fallback |

## 14. Tiêu chuẩn hoàn thành

1. Mở được trên trình duyệt, không lỗi console nghiêm trọng.
2. Hiển thị model `vit_chuyen_dong.glb` đúng hướng (+X, qua `yawCorrectionDeg`).
3. Vịt trắng, đuôi màu riêng, mũ Noel + mắt bám animation.
4. Vịt chạy bằng hai chân (clip `di_bo` + procedural), hop khi về đích.
5. Đường đua: đất nện, rơm, cọc tre, mương, hàng rào thấp, neon + decor Noel.
6. Camera 7 mode hoạt động (phím 1–7).
7. 50 vịt chạy mượt ~100 FPS, rank theo vị trí thực, kết quả đua ngẫu nhiên có comeback.
8. Panel trái: setup + in-race + nhạc nền + duck tuning.
9. Winner overlay đúng tên người thắng.
10. trackWidth = duckCount × 1.6, track resize đúng.
11. Dấu chân + bụi rơm theo bước chân; quack ambient + nhạc nền loop.
