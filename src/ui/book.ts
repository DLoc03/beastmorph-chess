// ============================================================
// CẨM NANG QUÂN CỜ — modal mở từ màn hình mở đầu và nút sách (Lucide
// book-open) ở thanh trên trong ván. v0.10.5 đại tu: tab đầu Tổng quan cơ
// chế, các tab sau theo loại thông tin. Nội dung đọc từ config/rules.json
// (số liệu) + pieceInfo.ts (phần chữ) nên luôn khớp luật engine hiện tại.
// Style ở board.css (khối .book-*).
// ============================================================

import { createIcons, icons } from 'lucide';
import { disabledLegendSlugs, elementName, rules } from './rules';
import {
  DESCRIPTIONS,
  LEGEND_NOTES,
  LEGEND_SKILLS,
  TRANSFORM_GLYPHS,
  TRANSFORM_MOVES,
  TRANSFORM_NOTES,
  TRANSFORM_SHORT_NAMES,
  captureNotes,
  pieceImage,
} from './pieceInfo';

export type BookTab =
  | 'overview'
  | 'normal'
  | 'transform'
  | 'legend'
  | 'resources'
  | 'than-thoai';

export interface BookModal {
  element: HTMLElement;
  open: (tab?: BookTab) => void;
  close: () => void;
  readonly isOpen: boolean;
}

/**
 * v0.5 — Dải CHUỖI CẤP ĐỘ ở đầu tab Quân thường: thứ hạng ăn quân 8 → 1
 * ("Voi > Sư tử > … > Chuột", kèm số cấp), dựng từ rules.pieces xếp theo
 * rank giảm dần nên luôn khớp số liệu engine. (Ngoại lệ Chuột ăn Voi có ghi
 * chú riêng ở thẻ Chuột bên dưới.)
 */
function rankChain(): string {
  const items = Object.values(rules.pieces)
    .sort((a, b) => b.rank - a.rank)
    .map(
      (d) =>
        `<span class="bk-rc-item">${d.name}<span class="bk-rc-rank">${d.rank}</span></span>`,
    )
    .join('<span class="bk-rc-sep">&gt;</span>');
  return `<div class="bk-rankchain"><div class="bk-rc-label">CHUỖI CẤP ĐỘ — CẤP CAO ĂN CẤP THẤP</div><div class="bk-rc-row">${items}</div></div>`;
}

function overviewPane(): string {
  const e = rules.energy;
  const sp = rules.spirit;
  const turnLimit = rules.winConditions.turnLimit_CONFIRM.turnsPerSide;
  const mythicLimit = rules.modes?.['than-thoai']?.turnLimitPerSide ?? 150;
  const passLimit = rules.winConditions.passDrawLimit;
  const tiers = Object.values(rules.transform.tiers);
  const minTf = Math.min(...tiers.map((t) => t.cost));
  const maxTf = Math.max(...tiers.map((t) => t.cost));
  return `<div class="bk-sec">
    <div class="bk-sec-t">MỤC TIÊU — THẮNG, THUA, HÒA</div>
    <p class="bk-note">Beastmorph là Cờ Thú mở rộng: hai phe <b>Xanh</b> và <b>Đỏ</b> đưa quân qua bàn,
    ăn quân địch và tìm đường vào <b>hang đối phương</b>. Quân thường vào được hang địch là thắng ngay.
    Một phe hết sạch quân thường cũng thua ngay, kể cả đang còn thần thoại trên bàn; nếu cả hai cùng hết quân thường thì hòa.</p>
    <p class="bk-note">Giới hạn ${turnLimit} lượt mỗi phe ở Cổ điển/Beastmorph và ${mythicLimit} lượt mỗi phe ở Thần Thoại.
    Hết giới hạn, phe còn tổng cấp quân thường cao hơn thắng, bằng nhau thì hòa.
    Nếu phe tới lượt không còn hành động hợp lệ, game tự bỏ qua lượt; ${passLimit} lượt bỏ qua liên tiếp thì ván hòa.</p>
  </div>
  <div class="bk-sec">
    <div class="bk-sec-t">MỘT LƯỢT ĐI DIỄN RA THẾ NÀO?</div>
    <p class="bk-note">Xanh đi trước. Trong lượt của mình, bạn thực hiện <b>một hành động tốn lượt</b>:
    đi/ăn quân, biến hình, triệu hồi thần thoại, dùng kỹ năng thần thoại hoặc hiến tế quân trên tế đàn.
    Riêng đổi ${sp.gain.convertEnergyToSpirit.energy}⚡ → ${sp.gain.convertEnergyToSpirit.spirit}🔮 là thao tác miễn phí, không tốn lượt.
    Bấm một quân của mình để xem các ô sáng là nước hợp lệ; kỹ năng nhiều bước luôn có chỉ dẫn “Bước x/y” ngay trên màn hình.</p>
  </div>
  <div class="bk-sec">
    <div class="bk-sec-t">BÀN CỜ &amp; ĐỊA HÌNH</div>
    <p class="bk-note">Bàn Cổ điển/Beastmorph có ${rules.board.cols}×${rules.board.rows} ô, hai nhánh sông ở giữa,
    hang và bẫy ở đáy mỗi phe, tế đàn ở hai góc nhà. <b>Sông</b> chặn hầu hết quân; Chuột bơi được,
    Sư tử/Hổ nhảy qua sông. <b>Bẫy địch</b> làm quân thường đứng trên đó bị tính cấp 0 và trói thần thoại địch 1 lượt.
    <b>Tế đàn</b> là nơi triệu hồi/hiến tế. Thần Thoại dùng bàn lớn hơn và có <b>rừng tự nhiên</b> cộng cấp cho quân thường.</p>
  </div>
  ${rankChain()}
  <div class="bk-sec">
    <div class="bk-sec-t">CẤP BẬC &amp; LUẬT ĂN QUÂN</div>
    <p class="bk-note">Quân thường đi 1 ô ngang/dọc, trừ Sư tử/Hổ nhảy sông. Cấp cao ăn được cấp thấp hoặc bằng cấp.
    Ngoại lệ nổi tiếng: <b>Chuột cấp 1 ăn được Voi cấp 8</b>, nhưng Voi không ăn được Chuột.
    Quân địch đứng trên bẫy của phe bạn bị tính cấp 0 nên quân nào của bạn cũng ăn được.
    Chuột dưới nước không ăn quân trên bờ và quân trên bờ không ăn được Chuột dưới nước.</p>
  </div>
  <div class="bk-sec">
    <div class="bk-sec-t">HAI THANH ⚡🔮 — TÓM TẮT</div>
    <p class="bk-note"><b>⚡ Năng lượng</b> (trần ${e.max}) kiếm bằng đi/ăn quân và dùng để biến hình.
    <b>🔮 Linh khí</b> (trần ${sp.max}) kiếm bằng thu nhập đầu lượt, ăn quân cấp cao, hiến tế, phản ứng khi đối thủ triệu hồi
    hoặc đổi ⚡; dùng để triệu hồi thần thoại. Chi tiết từng nguồn nằm ở tab Hai thanh ⚡🔮. Chế độ Cổ điển không có hai thanh này.</p>
  </div>
  <div class="bk-sec">
    <div class="bk-sec-t">BIẾN HÌNH LÀ GÌ?</div>
    <p class="bk-note">Khi đủ ⚡, một quân thường có thể đi <b>một nước theo cách đi của quân cờ khác</b>
    (Tốt, Mã, Xe, Pháo…; giá ${minTf}–${maxTf}⚡). Nước biến hình bỏ qua cấp khi ăn quân thường,
    nhưng không ăn thần thoại (trừ Hồ Ly Chín Đuôi — biến hình đáp xuống ô nó thì ăn được, đuôi thế mạng vẫn kích hoạt), không vào hang địch và thường không qua sông. Dùng xong thanh ⚡ về 0
    và quân đó kiệt sức ở lượt kế tiếp của chủ.</p>
  </div>
  <div class="bk-sec">
    <div class="bk-sec-t">THẦN THOẠI LÀ GÌ?</div>
    <p class="bk-note">Thần thoại là sinh vật đặc biệt triệu hồi bằng 🔮, mỗi loài chỉ gọi một lần cho mỗi người trong một ván
    và chỉ sống một số lượt nhất định. Chúng không phân cấp như quân thường; sức mạnh nằm ở di chuyển/kỹ năng riêng,
    có thể giúp hoặc vô tình hại cả phe mình. Thường mỗi phe chỉ có tối đa ${rules.summon.maxLegendsOnBoardPerSide} thần thoại trên bàn.
    Mỗi khi thần thoại thực thi khả năng, game hiện thông báo hậu quả và ghi nhật ký cho cả hai người chơi.</p>
  </div>
  <div class="bk-sec">
    <div class="bk-sec-t">CÁC CHẾ ĐỘ CHƠI</div>
    <p class="bk-note"><b>Cổ điển:</b> Cờ Thú gốc, không biến hình/thần thoại. <b>Beastmorph:</b> thêm hai thanh ⚡🔮,
    biến hình và thần thoại. <b>Thần Thoại:</b> bàn 13×13, 12 quân/phe, rừng tự nhiên và ĐIỂM CHUYỂN khi thần thoại đầu tiên rời bàn.
    Có thể chơi 2 người cùng máy, đấu máy hoặc tạo phòng online bằng mã/link mời.</p>
  </div>`;
}

function normalPane(): string {
  const cards = Object.entries(rules.pieces)
    .map(([slug, def]) => {
      const notes = captureNotes(slug)
        .slice(1) // bỏ ghi chú bẫy chung (đã có ở luật chung cuối tab)
        .map((n) => `<p class="bk-note">${n}</p>`)
        .join('');
      return `<div class="bk-card">
        <div class="bk-top"><img alt="${def.name}" src="${pieceImage(slug, 'm', false)}">
        <div><h4>${def.name}</h4><div class="bk-meta"><span class="bk-chip gold">Cấp ${def.rank}</span></div></div></div>
        <p>${DESCRIPTIONS[slug] ?? ''}</p>${notes}
      </div>`;
    })
    .join('');
  return `${rankChain()}
    <div class="bk-sec">
      <div class="bk-sec-t">ĐỊA HÌNH TRÊN BÀN</div>
      <p class="bk-note"><b>Hang:</b> ô đáy giữa mỗi phe. Quân thường không vào hang nhà; vào hang địch là thắng.
      Thần thoại không vào hang.</p>
      <p class="bk-note"><b>Bẫy:</b> ba ô quanh hang. Quân thường địch đứng trên bẫy của bạn bị tính cấp 0;
      bẫy của chính mình không làm yếu quân mình. Thần thoại địch bước vào bẫy bị trói 1 lượt.</p>
      <p class="bk-note"><b>Sông:</b> hai nhánh nước ở giữa bàn. Hầu hết quân thường không xuống sông;
      Chuột bơi và đi trong nước, Sư tử/Hổ nhảy qua sông nhưng bị Chuột trên đường nhảy chặn.
      Chuột dưới nước và quân trên bờ không ăn được nhau. Ma Mút Băng xuất hiện đóng băng cả hai nhánh thành cầu băng đi qua được.</p>
      <p class="bk-note"><b>Tế đàn:</b> ô triệu hồi mặc định của mỗi phe và nơi quân thường đứng lên để hiến tế lấy 🔮.
      Một số thần thoại có ô xuất hiện riêng, ghi ở tab Thần thoại.</p>
      <p class="bk-note"><b>Rừng:</b> rừng tự nhiên ở Thần Thoại cộng +1 cấp hiệu dụng cho quân thường đứng trong đó.
      Rừng do Ngưu Lộc tạo cũng cộng +1 cho đồng minh của chủ rừng. Quân biến hình không vào rừng và không ăn quân trong rừng;
      bẫy địch thắng rừng nên quân trên ô vừa bẫy địch vừa rừng không nhận +1. Khi Ma Mút Băng sống, mọi ô rừng đóng băng mất +1 (bonus đứng kề Ngưu Lộc vẫn còn).</p>
    </div>
    <div class="bk-grid species">${cards}</div>
    <div class="bk-common"><b>Luật chung:</b> mỗi lượt đi 1 ô ngang/dọc (trừ Sư tử/Hổ nhảy sông).
    Cấp cao ăn cấp thấp hoặc bằng cấp; Chuột ăn Voi, Voi không ăn Chuột.
    Không quân nào được vào Hang của chính mình — đưa quân vào <b>Hang đối phương</b> là thắng.</div>`;
}

function transformPane(): string {
  const cards = Object.entries(rules.transform.tiers)
    .map(
      ([key, tier]) => `<div class="bk-card">
        <div class="bk-top"><div class="bk-glyph">${TRANSFORM_GLYPHS[key] ?? '?'}</div>
        <div><h4>${TRANSFORM_SHORT_NAMES[key] ?? tier.name}</h4>
        <div class="bk-meta"><span class="bk-chip gold">⚡ ${tier.cost}</span></div></div></div>
        <p>${TRANSFORM_MOVES[key] ?? ''}</p>
      </div>`,
    )
    .join('');
  const notes = TRANSFORM_NOTES.map((n) => `<p class="bk-note">${n}</p>`).join('');
  return `<div class="bk-sec">
      <div class="bk-sec-t">CÁCH BIẾN HÌNH — 3 BƯỚC</div>
      <p class="bk-note"><b>Bước 1:</b> chọn một quân thường của mình rồi bấm Biến hình.
      <b>Bước 2:</b> chọn hình có giá ⚡ không vượt thanh hiện tại.
      <b>Bước 3:</b> chọn ô đích sáng vàng kim. Quân đi đúng một nước theo hình đó rồi trở lại loài gốc.
      Dùng xong toàn bộ ⚡ về 0 và quân kiệt sức ở lượt kế tiếp của chủ.</p>
    </div>
    <div class="bk-grid">${cards}
      <div class="bk-card bk-tfdemo">
        <div class="bk-tfbanner">Mèo của Xanh biến hình thành XE (cờ vua)!<small>THÔNG BÁO BIẾN HÌNH — HIỆN TRÊN MÀN HÌNH MỖI KHI CÓ NGƯỜI BIẾN HÌNH</small></div>
        <p>Quân sau biến hình mang <b>huy hiệu + nhãn quân đích</b> ngay trên token (vd ♜ XE) để ai cũng nhận ra nó vừa hóa thành quân gì.</p>
      </div>
    </div>${notes}`;
}

function legendPane(): string {
  // v0.11.4: loài tạm ngưng (Thương Long) không hiện trong cẩm nang.
  const disabledLegends = new Set(disabledLegendSlugs());
  const cards = Object.entries(rules.legends)
    .filter(([slug]) => !disabledLegends.has(slug))
    .map(([slug, def]) => {
      if (slug === 'de-giang') {
        return `<div class="bk-card" data-legend="de-giang">
        <div class="bk-top"><img alt="${def.name}" src="${pieceImage(slug, 'm', true)}">
        <div><h4>ĐẾ GIANG (HỖN ĐỘN)</h4></div></div>
        <p>?</p>
        <p>Bạn có dám triệu hồi một sinh vật mà đến bạn cũng không thể thao túng chứ?</p>
      </div>`;
      }
      const skills = (LEGEND_SKILLS[slug] ?? []).map((s) => `<p>${s}</p>`).join('');
      return `<div class="bk-card">
        <div class="bk-top"><img alt="${def.name}" src="${pieceImage(slug, 'm', true)}">
        <div><h4>${def.name}</h4><div class="bk-meta">
          <span class="bk-chip sp">🔮 ${def.cost}</span>
          <span class="bk-chip">Hệ ${elementName(def.element)}</span>
          <span class="bk-chip gold">Tồn tại: ${def.lifetime} lượt</span>
        </div></div></div>
        ${skills}
      </div>`;
    })
    .join('');
  const notes = LEGEND_NOTES.map((n) => `<p class="bk-note">${n}</p>`).join('');
  return `<div class="bk-sec">
      <div class="bk-sec-t">LUẬT CHUNG THẦN THOẠI</div>
      <p class="bk-note">Triệu hồi tốn 🔮 và trọn một lượt. Mỗi loài chỉ gọi <b>một lần cho mỗi người</b> trong một ván;
      thường mỗi phe tối đa ${rules.summon.maxLegendsOnBoardPerSide} thần thoại trên bàn, Thần Thoại sau điểm chuyển tối đa 2.
      Thần thoại sống số lượt ghi trên thẻ, đếm ngược cuối mỗi lượt của chủ rồi tự rời bàn khi hết hạn.</p>
      <p class="bk-note">Thần thoại <b>không phân cấp</b>; trong phạm vi tấn công, chúng ăn được quân thường và ăn lẫn nhau,
      trừ các ngoại lệ ghi riêng từng loài. Năng lực diện rộng có thể hại cả quân mình.
      <b>Bảo vệ tuyệt đối</b> từ hào quang Huyền Vũ hoặc bảo hộ Phượng chặn mọi cách tiêu diệt, kể cả hiệu ứng diện rộng và ô cháy/nước dâng;
      bảo vệ mất ngay khi nguồn bảo vệ rời bàn hoặc quân rời phạm vi.</p>
      <p class="bk-note">Khi một thần thoại thực thi khả năng, game hiện thẻ hậu quả, highlight quân/ô liên quan và ghi nhật ký
      để cả hai người chơi đều biết chuyện gì vừa xảy ra.</p>
    </div>
    <div class="bk-grid">${cards}</div>${notes}`;
}

/** Tạo modal Cẩm nang (mặc định đang đóng, gắn vào body khi tạo). */

/**
 * v0.10.0 — Pane HAI THANH NĂNG LƯỢNG: hướng dẫn đầy đủ ⚡ biến hình và
 * 🔮 triệu hồi cho người mới. Mọi con số đọc từ rules.json.
 */
function resourcesPane(): string {
  const e = rules.energy;
  const sp = rules.spirit;
  const tiers = Object.values(rules.transform.tiers);
  const minCost = Math.min(...tiers.map((t) => t.cost));
  const maxCost = Math.max(...tiers.map((t) => t.cost));
  const mythic = rules.modes?.['than-thoai'];
  const multiplier = mythic?.escalation.spiritPassiveMultiplier ?? 2;
  const maxAfter = mythic?.summon.maxLegendsOnBoardPerSideAfterEscalation ?? 2;
  return `<div class="bk-sec">
    <div class="bk-sec-t">⚡ NĂNG LƯỢNG — DÙNG ĐỂ BIẾN HÌNH (TRẦN ${e.max}⚡)</div>
    <p class="bk-note"><b>Kiếm ⚡ bằng cách nào?</b> Mỗi nước đi thường không ăn quân: +${e.gain.normalMove}⚡.
    Ăn quân thường: cộng ⚡ bằng cấp quân bị ăn chia đôi, làm tròn lên (ăn Voi cấp 8 được +4⚡, ăn Chuột cấp 1 được +1⚡).
    Mất một quân thường của mình: được đền +${e.gain.ownNormalPieceLost}⚡. Trong một lượt của mình, tổng ⚡ kiếm từ đi/ăn
    tối đa +${e.maxGainPerOwnTurn}⚡; thanh không vượt trần ${e.max}⚡. Chế độ Cổ điển không có thanh này.</p>
    <p class="bk-note"><b>Biến hình ra sao?</b> Khi đủ ⚡, bấm chọn một quân thường của mình, bấm nút
    <b>Biến hình</b> ở thanh tác vụ, chọn một hình trong danh sách (giá từ ${minCost}⚡ tới ${maxCost}⚡ — xem tab Biến hình),
    rồi bấm một ô đích sáng vàng kim trên bàn. Quân sẽ đi đúng một nước theo cách đi của hình đó:
    bỏ qua cấp khi ăn quân thường, nhưng không ăn được thần thoại (trừ Hồ Ly Chín Đuôi khi đáp xuống ô nó) và không vào hang địch.
    Sông là rào cản biến hình — ô đích phải cùng môi trường đất/nước, trừ Pháo bay qua được sông.</p>
    <p class="bk-note"><b>Giá phải trả:</b> dùng biến hình xong, toàn bộ thanh ⚡ của phe bạn về 0
    (không chỉ trừ đúng giá hình đã chọn) và quân vừa biến hình bị <b>kiệt sức</b>:
    ở lượt kế tiếp của bạn, quân đó phải nghỉ, không đi thường hay biến hình tiếp được.
    Hãy dành biến hình cho nước ăn quân giá trị, mở đường vào hang hoặc thoát thế bí —
    đừng đốt cả thanh ⚡ cho một nước đi không đổi cục diện.</p>
  </div>
  <div class="bk-sec">
    <div class="bk-sec-t">🔮 LINH KHÍ — DÙNG ĐỂ TRIỆU HỒI THẦN THOẠI (TRẦN ${sp.max}🔮)</div>
    <p class="bk-note"><b>Kiếm 🔮 bằng cách nào?</b> Đầu mỗi lượt của mình: +${sp.gain.passivePerOwnTurn_CONFIRM}🔮 thụ động.
    Ăn quân thường cấp ≥${sp.gain.captureRankAtLeast}: +${sp.gain.captureBonus}🔮.
    Đối thủ vừa triệu hồi thần thoại: bạn được +${sp.gain.opponentSummonReaction}🔮 phản ứng.
    Đưa quân thường của mình lên <b>Tế Đàn</b> của mình rồi bấm <b>Hiến tế</b>: nhận 🔮 bằng cấp của quân bị hiến
    (hiến Voi cấp 8 nhận 8🔮) — tốn trọn lượt và mất quân đó. Ngoài ra, nút
    <b>Đổi ${sp.gain.convertEnergyToSpirit.energy}⚡ → ${sp.gain.convertEnergyToSpirit.spirit}🔮</b> là thao tác miễn phí,
    không tốn lượt, bấm nhiều lần được miễn là còn ⚡ và thanh 🔮 chưa đầy ${sp.max}.</p>
    <p class="bk-note"><b>Triệu hồi ra sao?</b> Bấm thẻ thần thoại ở thanh thần thoại phía trên bàn khi đủ 🔮,
    rồi bấm ô sáng vàng để chọn nơi nó xuất hiện — thường là Tế Đàn trống của mình
    (một số loài có ô xuất hiện riêng, xem tab Thần thoại). Triệu hồi trừ đúng giá ghi trên thẻ
    và tốn trọn lượt. Mỗi loài chỉ triệu hồi được một lần cho mỗi người trong một ván;
    thường mỗi phe chỉ có tối đa ${rules.summon.maxLegendsOnBoardPerSide} thần thoại trên bàn cùng lúc.
    Thần thoại sống số lượt ghi trên thẻ/cẩm nang, đếm ngược ở cuối mỗi lượt của chủ rồi tự rời bàn khi hết hạn.</p>
    <p class="bk-note"><b>Ở Thần Thoại:</b> trước ĐIỂM CHUYỂN, tầng Cổ Thần bị khóa.
    Khi thần thoại đầu tiên của ván rời bàn, điểm chuyển kích hoạt cho cả hai phe:
    thu nhập 🔮 thụ động đầu lượt nhân ×${multiplier}, mở khóa Cổ Thần và mỗi phe được tối đa
    ${maxAfter} thần thoại trên bàn cùng lúc. Các nguồn 🔮 chủ động (ăn quân, hiến tế, đổi ⚡, phản ứng)
    không nhân đôi.</p>
  </div>`;
}

/**
 * v0.7.0 — Pane CHẾ ĐỘ THẦN THOẠI: khung bàn lớn, rừng tự nhiên, hai đường
 * thắng và sự kiện ĐIỂM CHUYỂN (PLAN-v070 mục B/E/F/G). Số liệu (giới hạn
 * lượt, hệ số linh khí) đọc từ rules.json để không lệch config.
 */
function modesPane(): string {
  const m = rules.modes?.['than-thoai'];
  const turnLimit = m?.turnLimitPerSide ?? 150;
  const ancients = (m?.escalation.ancientLegends ?? [])
    .map((slug) => rules.legends[slug]?.name ?? slug)
    .join(', ');
  return `<div class="bk-sec">
    <div class="bk-sec-t">CỔ ĐIỂN</div>
    <p class="bk-note">Cờ Thú gốc trên bàn ${rules.board.cols}×${rules.board.rows}, 8 quân mỗi phe.
    Không có ⚡, 🔮, biến hình hay thần thoại; thắng bằng vào hang địch hoặc diệt sạch quân thường của đối phương.</p>
  </div>
  <div class="bk-sec">
    <div class="bk-sec-t">BEASTMORPH</div>
    <p class="bk-note">Cùng bàn và đội hình Cổ điển, nhưng thêm hai thanh ⚡🔮, biến hình, hiến tế/đổi năng lượng
    và triệu hồi thần thoại. Đây là chế độ chính để học toàn bộ cơ chế trong cẩm nang.</p>
  </div>
  <div class="bk-sec">
    <div class="bk-sec-t">THẦN THOẠI — BÀN CỜ LỚN 13×13, 12 QUÂN MỖI PHE</div>
    <p class="bk-note">Đội hình nhân đôi nhóm yếu: Chuột ×2, Mèo ×2, Sói ×2, Chó ×2; nhóm mạnh
    (Báo, Hổ, Sư tử, Voi) mỗi loài 1 quân. Chuỗi cấp độ 1–8 giữ nguyên như Cờ Thú gốc.
    Xanh vẫn đi trước; giới hạn ${turnLimit} lượt mỗi phe, hết giới hạn thì so tổng cấp như thường lệ.</p>
  </div>
  <div class="bk-sec">
    <div class="bk-sec-t">RỪNG TỰ NHIÊN</div>
    <p class="bk-note">Hai cụm rừng 2×2 nằm đối xứng ở vùng trung lập. Quân thường đứng trong rừng được
    <b>+1 cấp hiệu dụng</b> khi ăn và khi bị ăn (Chuột trong rừng vẫn ăn được Voi theo luật riêng).
    Quân BIẾN HÌNH không di chuyển vào ô rừng và không ăn được quân đang đứng trong rừng —
    rừng là nơi trú ẩn trước các hình dạng biến hình. Thần thoại không bị rừng ảnh hưởng.
    Rừng tự nhiên là địa hình: lửa Rồng không đốt được. Khác với rừng do <b>Ngưu Lộc</b> tạo
    (có ở cả Beastmorph lẫn Thần Thoại) — rừng tạo chỉ cộng +1 cho đồng minh của chủ rừng,
    tồn tại theo mạng của Ngưu Lộc và bị lửa Rồng đốt mất từng ô.</p>
  </div>
  <div class="bk-sec">
    <div class="bk-sec-t">HAI ĐƯỜNG THẮNG</div>
    <p class="bk-note">1) Vào hang địch như thường lệ. 2) <b>DIỆT SẠCH QUÂN THƯỜNG</b>: phe nào mất
    toàn bộ quân thường là thua NGAY, kể cả đang có thần thoại trên bàn — hãy luôn giữ lại
    ít nhất một quân thường!</p>
  </div>
  <div class="bk-sec">
    <div class="bk-sec-t">ĐIỂM CHUYỂN — KHI THẦN THOẠI ĐẦU TIÊN RỜI BÀN</div>
    <p class="bk-note">Trước điểm chuyển: mỗi phe tối đa 1 thần thoại trên bàn và tầng CỔ THẦN
    (${ancients}) bị khóa. Ngay khi thần thoại đầu tiên của ván rời bàn — bị hạ, hết hạn hay
    bất kỳ cách nào — bước ngoặt kích hoạt cho CẢ HAI PHE: linh khí thụ động mỗi lượt ×2,
    mở khóa Cổ Thần, và mỗi phe được có 2 thần thoại trên bàn cùng lúc. Phe triệu hồi thần thoại
    đầu tiên là phe mở cổng cho cả hai — hãy cân nhắc thời điểm mở ván!</p>
  </div>
  <div class="bk-sec">
    <div class="bk-sec-t">CHƠI ONLINE</div>
    <p class="bk-note">Chủ phòng chọn chế độ (Cổ điển, Beastmorph hoặc Thần Thoại) rồi tạo phòng để nhận mã/link mời;
    chủ phòng cầm Xanh, khách cầm Đỏ và thấy rõ chế độ của phòng. Bàn luôn hiển thị từ phía của bạn, quân nhà ở dưới —
    phòng Thần Thoại dùng bàn 13×13, điểm chuyển và Cổ Thần hoạt động như chơi cùng máy.
    Nếu mất kết nối, mở lại cùng phòng trên cùng trình duyệt để trở về đúng ghế;
    thông báo kỹ năng cũ không phát lại khi kết nối lại.
    Trong phòng có nút đầu hàng và mời đánh lại sau khi ván kết thúc (đánh lại giữ nguyên chế độ phòng).</p>
  </div>`;
}

export function createBook(): BookModal {
  const el = document.createElement('div');
  el.className = 'book-overlay';
  el.hidden = true;
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-label', 'Cẩm nang quân cờ');
  el.innerHTML = `
    <div class="book-box">
      <div class="book-head">
        <i data-lucide="book-open" class="bk-ic"></i>
        <h3>CẨM NANG QUÂN CỜ</h3>
        <span class="book-sub">Luật &amp; năng lực đầy đủ — bản v${rules.version}</span>
        <button class="icon-btn book-close" type="button" aria-label="Đóng cẩm nang"><i data-lucide="x"></i></button>
      </div>
      <div class="book-tabs" role="tablist">
        <button type="button" class="book-tab on" data-tab="overview">Tổng quan cơ chế</button>
        <button type="button" class="book-tab" data-tab="normal">Quân thường &amp; địa hình</button>
        <button type="button" class="book-tab" data-tab="transform">Biến hình</button>
        <button type="button" class="book-tab" data-tab="legend">Thần thoại</button>
        <button type="button" class="book-tab" data-tab="resources">Hai thanh ⚡🔮</button>
        <button type="button" class="book-tab" data-tab="than-thoai">Chế độ chơi</button>
      </div>
      <div class="book-body">
        <div class="book-pane on" data-pane="overview">${overviewPane()}</div>
        <div class="book-pane" data-pane="normal">${normalPane()}</div>
        <div class="book-pane" data-pane="transform">${transformPane()}</div>
        <div class="book-pane" data-pane="legend">${legendPane()}</div>
        <div class="book-pane" data-pane="resources">${resourcesPane()}</div>
        <div class="book-pane" data-pane="than-thoai">${modesPane()}</div>
      </div>
    </div>`;
  document.body.appendChild(el);
  try {
    createIcons({ icons, attrs: {}, nameAttr: 'data-lucide' });
  } catch {
    /* môi trường không dựng được icon — modal vẫn dùng được */
  }

  const tabs = [...el.querySelectorAll<HTMLButtonElement>('.book-tab')];
  const panes = [...el.querySelectorAll<HTMLElement>('.book-pane')];
  function show(tab: BookTab): void {
    tabs.forEach((t) => t.classList.toggle('on', t.dataset.tab === tab));
    panes.forEach((p) => p.classList.toggle('on', p.dataset.pane === tab));
  }
  tabs.forEach((t) =>
    t.addEventListener('click', () => show((t.dataset.tab as BookTab) ?? 'overview')),
  );

  const book: BookModal = {
    element: el,
    open(tab: BookTab = 'overview') {
      show(tab);
      el.hidden = false;
    },
    close() {
      el.hidden = true;
    },
    get isOpen() {
      return !el.hidden;
    },
  };
  el.querySelector('.book-close')?.addEventListener('click', () => book.close());
  el.addEventListener('click', (e) => {
    if (e.target === el) book.close();
  });
  return book;
}
