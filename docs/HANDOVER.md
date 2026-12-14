# Bàn giao phát triển Beastmorph — v0.3.0 (2026-12-04)

> Tài liệu này dành cho bên tiếp quản phần **chế độ online 2 người**.
> Game offline đã hoàn chỉnh ở v0.3.0. Chủ dự án (Product Owner): **Nguyễn Đức Đại Lộc (DLoc03)** — mọi quyết định luật/cân bằng/giao diện do anh chốt.

- Repo: https://github.com/DLoc03/beastmorph-chess (branch `main`)
- Chơi ngay: https://dloc03.github.io/beastmorph-chess/
- Phiên bản hiện tại: **v0.3.0** (commit `68900bc`, test **235/235 PASS**, build PASS)
- Release: https://github.com/DLoc03/beastmorph-chess/releases/tag/v0.3.0

## 1. Game là gì

**Beastmorph — Cờ Thú Biến Hình**: Cờ Thú (Dou Shou Qi) mở rộng — bàn 9×11, tích ⚡ để biến hình thành quân cờ bộ khác, tích 🔮 để triệu hồi 6 thần thú tại Tế Đàn. Chế độ hiện có: Người vs Máy (Dễ/Vừa/Khó) và 2 người cùng máy. **Chưa có online, chưa có backend, chưa có đăng nhập.**

Tài liệu chuẩn (đọc trước khi code): `docs/GDD.md` (luật đầy đủ), `docs/UI_SPEC.md` (giao diện), `docs/ASSETS.md` (ảnh/âm thanh), `config/rules.json` (mọi con số cân bằng), `CLAUDE.md` (hướng dẫn cho agent làm việc trong repo), `README.md` (luật tóm tắt), `TASK.md` + `CHANGELOG.md` (lịch sử quyết định từng phiên bản).

## 2. Chạy, kiểm tra, deploy

```bash
npm install
npm test            # Vitest — 235 test, phải xanh trước khi báo cáo
npm run build       # tsc --noEmit && vite build
npm run dev         # dev server, base '/'
npm run preview     # bản build, base '/beastmorph-chess/'
npm run selfplay    # bot tự đấu, thống kê cân bằng (SELFPLAY_GAMES=40)
```

- Deploy: push lên `main` → GitHub Actions chạy CI + Deploy GitHub Pages (`.github/workflows/ci.yml`, `deploy.yml`). Nguồn Pages đang là **GitHub Actions**.
- **GitHub không nhận mật khẩu cho git push** — dùng Personal Access Token (paste làm mật khẩu) hoặc SSH key.
- **File nhị phân (ảnh, MP3) KHÔNG đẩy được qua API** — phải tải lên qua giao diện web của GitHub (repo → thư mục → Add file → Upload files). Tương tự, file `.github/workflows/*` cũng không tạo/sửa được qua API (thiếu quyền workflow).
- Máy nhà của PO là Windows, máy công ty là Ubuntu — xem `HUONG_DAN.md` nếu cần hướng dẫn chạy local.

## 3. Kiến trúc (đọc `CLAUDE.md` để có sơ đồ đầy đủ)

```
src/engine/   Engine luật thuần TypeScript, KHÔNG DOM, state immutable.
              Action là union: move | transform | summon | sacrifice | skill | convert | pass.
              Mọi nước đi sinh ra từ legalActions(); applyAction() kiểm tra hợp lệ rồi
              xử lý trên draft + transition() theo thứ tự lượt (GDD §7).
src/ui/       Render bàn hologram (port từ reference/), HUD, drawer, hiệu ứng.
              game.ts là controller nối engine ↔ bàn.
src/bot/      Bot alpha-beta chạy trong Web Worker, 3 mức Dễ/Vừa/Khó.
config/rules.json   MỌI con số cân bằng (giá, thời gian sống, tầm, trần ⚡/🔮...).
              Engine và UI đều ĐỌC từ file này — không code cứng số.
```

Các file **không được sửa**: `spectral-piece.css` / `spectral-piece.js`, thư mục `reference/` (bản giao diện đã duyệt), `docs/GDD.md` (luật đã chốt chỉ PO được đổi).

## 4. Luật hiện hành — tóm tắt v0.3.0 (chi tiết xem README + GDD)

- Cấp: Voi 8, Sư tử 7, Hổ 6, Báo 5, **Chó 4, Sói 3** (Chó > Sói là quyết định của PO, không "sửa"), Mèo 2, Chuột 1. Chuột ăn Voi; Chuột bơi; Sư tử/Hổ nhảy sông.
- **Biến hình** (8 hình, giá ⚡): Tốt vua 5 · Tốt tướng 5 · Kim Tướng 6 · Đam 6 · Mã 8 · Tượng 12 · Xe 12 · Pháo 12. Trần ⚡ = **12** (nâng từ 9 ở v0.3 vì có hình giá 12). Sông là rào cản tuyệt đối cho biến hình cả hai chiều — **chỉ Pháo bay qua được**. Biến hình xong ⚡ về 0, quân kiệt sức ở lượt kế tiếp.
- **Thần thú** (không phân cấp/Uy lực, không khắc chế hệ): Rồng 5, Phượng 5, T-Rex 5, Ma Mút 6, Thương Long 6, Rùa 8 lượt tồn tại. Rồng phun lửa 2 chế độ (vây quanh 8 ô / đường thẳng 4 ô, 1 lần) và **ô đất trúng lửa cháy tiếp 2 lượt** (bước vào bị diệt ngay, trừ quân được bảo vệ tuyệt đối; Thương Long dâng nước dập được lửa). Phượng hồi sinh 1 quân đã mất — quân đó mang **bảo vệ tuyệt đối chừng nào Phượng còn trên bàn**. Rùa: đẩy khi triệu hồi **chỉ đẩy quân địch**; hào quang 1 ô = **bảo vệ tuyệt đối** cho đồng minh (miễn mọi tiêu diệt kể cả thần thú/kỹ năng + miễn aura giữ chân Ma Mút). Thương Long bất động, vùng diệt cả nhánh sông. Ma Mút đóng băng sông diệt quân trên sông + aura băng giữ chân.
- **Bí nước → tự bỏ qua lượt** (vẫn chạy xử lý cuối lượt); **6 lượt bỏ qua liên tiếp = hòa**.
- Thắng: đưa quân thường vào hang đối phương, hoặc đối phương hết quân thường; hết 100 lượt mỗi bên thì so tổng cấp quân thường còn lại.
- Giao diện: bàn hologram nghiêng 34°, font Montserrat, icon Lucide; mobile đầy đủ (bấm quân = thao tác chơi, xem thông tin bằng nhấn giữ hoặc nút ⓘ Thông tin).

## 5. Quy ước làm việc với PO (bắt buộc)

- **Nguyễn Đức Đại Lộc là quyền cao nhất**, người duy nhất được phá lệ / chốt luật / chốt cân bằng. Không tự đổi luật di chuyển của bất kỳ quân nào — cân bằng chỉ chỉnh qua các đòn bẩy ngoài di chuyển, và chỉnh số thì sửa `config/rules.json`.
- Báo cáo bằng tiếng Việt, theo mẫu: (1) Đã làm gì; (2) Cách kiểm tra; (3) Kết quả test; (4) Ảnh chụp; (5) Điểm chưa rõ/sai lệch; (6) Commit/push link. Checklist nghiệm thu soạn thành **tài liệu**, không gửi dạng tin nhắn chat.
- Mọi thay đổi phải kèm test và **test phải xanh**; kiểm chứng trang live bằng trình duyệt thật trước khi báo cáo.
- Thiết kế giao diện theo đúng bản `reference/` đã duyệt; màu demo/sample phải dùng đúng mã hex của code production.
- PO rất thẳng thắn: bug không tái hiện được thì báo trung thực là không tái hiện được + giả thuyết được hỗ trợ tốt nhất, kèm test khóa hồi quy — không "sửa cho có".

## 6. Chế độ online — điểm xuất phát

- **Chưa có gì**: chưa server, chưa phòng/lobby, chưa netcode, chưa chọn phương án (WebSocket server hay P2P WebRTC đều chưa chốt — hỏi PO).
- **Thuận lợi**: engine thuần TS, state immutable, mọi nước đi là một `Action` duy nhất — hướng làm tự nhiên nhất là **truyền `Action` qua mạng, hai máy cùng `applyAction()`**; server chỉ chuyển tiếp + kiểm tra hợp lệ. Chế độ 2 người cùng máy hiện tại đã tách hai phe thành hai "người chơi", có thể tái dùng controller đó với một "người chơi từ xa" (xem cách `BotClient` được nối vào `game.ts`).
- **Cần giữ**: hai máy phải chạy cùng phiên bản `rules.json` (ghi version vào handshake/phòng); đồng bộ lại bằng snapshot toàn bộ state khi mất kết nối; không được đổi luật di chuyển khi làm online.
- **Chưa quyết**: PO sẽ chơi thử v0.3.0 để chốt cân bằng trước; online chỉ bắt đầu sau khi cân bằng được duyệt.

## 7. Điểm đang dở / cần lưu ý

- 2 bug người chơi báo mà **không tái hiện được**, đã có test khóa hồi quy trong `tests/v021-capture-matrix.test.ts` và test T-Rex ở `tests/legends.test.ts`: (a) "T-Rex ăn Hổ rồi Hổ sống lại" — giả thuyết khớp nhất là nước Lao (đã xóa ở v0.2) đẩy Hổ sang ô kề và bị hình T-Rex che khuất; (b) "Voi ăn Ma Mút" — test tổng lực 8 loài × 6 thần thú × 4 thế cờ chứng minh không có đường ăn nào (cổng kiểm tra loại quân chạy trước tính cấp/bẫy). Nếu gặp lại, cần ảnh chụp thế cờ trước/sau để truy tiếp.
- Nhạc nền `public/assets/audio/background.mp3` đã có (2:43, phát lặp). Các file âm thanh khác trong `public/assets/audio/README.md` (transformation/move/capture/summon/victory/defeat/invalid.mp3) **chưa có file thật** — code chịu được file thiếu (bỏ qua im lặng); PO sẽ tự thả file vào khi có.
- Selfplay 40 ván gần nhất (v0.3.0): biến hình 5,58/ván; nhóm ⚡12 gần như không dùng (Xe 0,25 · Tượng 0,15); Rùa là thần thú được triệu hồi nhiều nhất (76 lần) — PO đang theo dõi xem Rùa có quá mạnh không.
- Tên "ANCIENT REALMS" còn sót trong tài liệu bàn giao cũ (`docs/`, `reference/`, `PROMPT_MUSE.md`) — đó là tên tạm, tên chính thức là **Beastmorph**.
