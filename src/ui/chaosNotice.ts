// v0.10.2 — Diễn giải sự kiện Đế Giang thành thông báo hậu quả rõ nghĩa.
// Module thuần trình diễn: engine vẫn là nguồn sự thật và ghi đủ dữ kiện vào
// ChaosEvent; ở đây chỉ biến dữ kiện đó thành câu tiếng Việt + ô cần tô sáng
// để CẢ HAI người chơi nhìn là hiểu ngay chuyện gì vừa xảy ra.

import type {
  ChaosEvent,
  ChaosLandingKind,
  ChaosPieceRef,
  Pos,
  Side,
} from '../engine';
import { pieceName } from './rules';

export type ChaosHighlightKind = 'source' | 'harm' | 'benefit' | 'protected' | 'neutral';

export interface ChaosHighlight extends Pos {
  kind: ChaosHighlightKind;
  label: string;
}

export interface ChaosResourceHighlight {
  side: Side;
  kind: 'spirit' | 'energy';
}

export interface ChaosNoticeContent {
  title: string;
  lines: string[];
  highlights: ChaosHighlight[];
  resources: ChaosResourceHighlight[];
}

/**
 * v0.10.5 — nội dung GIAI ĐOẠN 1 (chuẩn bị) của trình diễn Đế Giang.
 * Công bố mặt + hiệu ứng vừa rút và điều sắp xảy ra ở mức tổng quát;
 * nạn nhân/số liệu chính xác chỉ hiện ở giai đoạn thực hiện + hậu quả.
 */
export interface ChaosPreparationContent {
  title: string;
  faceLabel: string;
  effectLabel: string;
  line: string;
  detail: string;
}

const SIDE_LABEL: Record<Side, string> = { m: 'Xanh', o: 'Đỏ' };

export const CHAOS_EFFECT_LABEL: Record<string, string> = {
  'kho-troi': 'Kho trời',
  'nang-luong-dai-loan': 'Năng lượng đại loạn',
  'nuot-ke-manh': 'Nuốt kẻ mạnh',
  'sinh-tu': 'Sinh tử',
  'nem-ke-manh-nhat': 'Ném kẻ mạnh nhất',
  'hoi-sinh-dai-loan': 'Hồi sinh đại loạn',
};

function sideName(side: Side): string {
  return `phe ${SIDE_LABEL[side]}`;
}

function SideName(side: Side): string {
  return `Phe ${SIDE_LABEL[side]}`;
}

function joinNames(names: readonly string[]): string {
  if (names.length <= 1) return names[0] ?? '';
  if (names.length === 2) return `${names[0]} và ${names[1]}`;
  return `${names.slice(0, -1).join(', ')} và ${names[names.length - 1]}`;
}

function pieceList(refs: readonly ChaosPieceRef[]): string {
  return joinNames(refs.map((p) => pieceName(p.slug)));
}

function at(pos: Pos): string {
  return `(${pos.c},${pos.r})`;
}

function sourceHighlight(ev: ChaosEvent): ChaosHighlight[] {
  return ev.legendAt
    ? [{ ...ev.legendAt, kind: 'source', label: 'Đế Giang' }]
    : [];
}

export function chaosPreparationNotice(
  ev: ChaosEvent,
): ChaosPreparationContent | null {
  if (ev.kind !== 'flip') return null;
  const faceLabel = ev.face === 'heads' ? 'MẶT NGỬA' : 'MẶT ÚP';
  const effectLabel = CHAOS_EFFECT_LABEL[ev.effect] ?? ev.effect;
  const owner = ev.side;
  const foe: Side = owner === 'm' ? 'o' : 'm';
  const target = ev.detail.targetSide ?? (ev.face === 'heads' ? owner : foe);
  let line = '';
  let detail = 'Hãy nhìn các ô sắp được tô sáng trên bàn để thấy hiệu ứng chạm tới đâu.';

  switch (ev.effect) {
    case 'kho-troi':
      line = `Kho trời sắp mở cho ${sideName(target)} — linh khí của phe này sắp tăng.`;
      detail = 'Nếu thanh linh khí đã chạm trần, phần vượt trần sẽ tan vào hư vô.';
      break;
    case 'nang-luong-dai-loan':
      line =
        ev.face === 'heads'
          ? `Năng lượng của ${sideName(owner)} sắp được nạp đầy cho toàn quân.`
          : `Năng lượng của ${sideName(owner)} sắp bị rút sạch khỏi toàn quân.`;
      detail = 'Thanh ⚡ của phe chủ Đế Giang sẽ thay đổi ngay trong giai đoạn thực hiện.';
      break;
    case 'nuot-ke-manh':
      line = `Đế Giang sắp nuốt các quân thường cấp 5 trở lên của ${sideName(target)}.`;
      detail = 'Quân được bảo vệ tuyệt đối vẫn sống sót và sẽ được tô sáng màu vàng.';
      break;
    case 'sinh-tu':
      line =
        ev.face === 'heads'
          ? 'Đế Giang sắp nhận thêm lượt tồn tại.'
          : 'Đế Giang sắp tan biến vào hỗn mang.';
      detail =
        ev.face === 'heads'
          ? 'Số lượt còn lại của nó sẽ tăng ngay trên bàn.'
          : 'Chỉ bảo vệ tuyệt đối mới có thể giữ nó lại; nếu không, nó sẽ rời bàn ngay.';
      break;
    case 'nem-ke-manh-nhat':
      line = `Quân thường mạnh nhất của ${sideName(target)} sắp bị ném tới một ô trống ngẫu nhiên.`;
      detail = 'Quân bị ném có thể đáp xuống sông, ô cháy hoặc ngay cạnh Đế Giang — hãy theo dõi đường bay.';
      break;
    case 'hoi-sinh-dai-loan':
      line = `Hai quân thường đã mất mạnh nhất của ${sideName(target)} sắp hồi sinh cạnh hang nhà.`;
      detail = 'Nếu thiếu quân đã mất hoặc thiếu ô trống hợp lệ, số quân hồi sinh có thể ít hơn hai.';
      break;
  }

  return {
    title: `ĐẾ GIANG — ${faceLabel} · ${effectLabel.toUpperCase()}`,
    faceLabel,
    effectLabel,
    line,
    detail,
  };
}

function landingText(kind: ChaosLandingKind | undefined, owner?: Side): string {
  switch (kind) {
    case 'river':
      return 'ô sông';
    case 'flooded-land':
      return 'ô đất đang bị nước dâng phủ';
    case 'frozen-river':
      return 'ô sông đóng băng';
    case 'forest':
      return 'ô rừng';
    case 'trap':
      return owner ? `ô bẫy của ${sideName(owner)}` : 'ô bẫy';
    case 'altar':
      return owner ? `ô tế đàn của ${sideName(owner)}` : 'ô tế đàn';
    case 'burning':
      return 'ô đang cháy';
    case 'burrow':
      return 'ô miệng hang';
    case 'empty-land':
    default:
      return 'ô đất trống';
  }
}

export function chaosEventNotice(ev: ChaosEvent): ChaosNoticeContent {
  if (ev.kind === 'swallow') {
    const victim = `${pieceName(ev.victimSlug)} của ${sideName(ev.victimSide)}`;
    return {
      title: 'ĐẾ GIANG NUỐT CHỬNG QUÂN KỀ BÊN',
      lines: [
        `${victim} đứng tiếp giáp Đế Giang tại ${at(ev.at)} nên bị nuốt chửng ngay lập tức.`,
      ],
      highlights: [
        ...sourceHighlight(ev),
        { ...ev.at, kind: 'harm', label: `${victim} bị nuốt chửng` },
      ],
      resources: [],
    };
  }

  const face = ev.face === 'heads' ? 'MẶT NGỬA' : 'MẶT ÚP';
  const effect = CHAOS_EFFECT_LABEL[ev.effect] ?? ev.effect;
  const d = ev.detail;
  const lines: string[] = [];
  const highlights: ChaosHighlight[] = [...sourceHighlight(ev)];
  const resources: ChaosResourceHighlight[] = [];
  let titleSuffix = '';

  switch (ev.effect) {
    case 'kho-troi': {
      const target = d.targetSide ?? ev.side;
      const before = d.resourceBefore ?? 0;
      const after = d.resourceAfter ?? before;
      const amount = d.amount ?? after - before;
      const requested = d.requestedAmount ?? 12;
      resources.push({ side: target, kind: 'spirit' });
      if (amount <= 0) {
        titleSuffix = ' — TAN VÀO HƯ VÔ';
        lines.push(
          `Linh khí của ${sideName(target)} đã đầy trần (${before}🔮), nên không nhận thêm được nữa — hiệu ứng tan vào hư vô.`,
        );
      } else if (amount < requested) {
        lines.push(
          `${SideName(target)} nhận +${amount}🔮 thay vì +${requested}🔮 vì chạm trần linh khí (${before} → ${after}🔮).`,
        );
      } else {
        lines.push(`${SideName(target)} nhận +${amount}🔮 (${before} → ${after}🔮).`);
      }
      break;
    }
    case 'nang-luong-dai-loan': {
      const target = d.targetSide ?? ev.side;
      const before = d.resourceBefore ?? 0;
      const after = d.resourceAfter ?? before;
      resources.push({ side: target, kind: 'energy' });
      if (before === after) {
        titleSuffix = ' — TAN VÀO HƯ VÔ';
        lines.push(
          after > 0
            ? `Thanh năng lượng của ${sideName(target)} vốn đã đầy ${after}⚡, nên không có gì thay đổi — hiệu ứng tan vào hư vô.`
            : `Thanh năng lượng của ${sideName(target)} vốn đã ở 0⚡, nên không có gì thay đổi — hiệu ứng tan vào hư vô.`,
        );
      } else if (after > before) {
        lines.push(
          `Toàn quân ${sideName(target)} được nạp đầy năng lượng: thanh ⚡ tăng ${before} → ${after}⚡.`,
        );
      } else {
        lines.push(
          `Toàn quân ${sideName(target)} mất sạch năng lượng: thanh ⚡ giảm ${before} → ${after}⚡.`,
        );
      }
      break;
    }
    case 'nuot-ke-manh': {
      const target = d.targetSide ?? ev.side;
      const destroyed = d.destroyed ?? [];
      const protectedPieces = d.protectedPieces ?? [];
      if (destroyed.length > 0) {
        lines.push(
          `${pieceList(destroyed)} của ${sideName(target)} bị Đế Giang nuốt chửng và rời bàn.`,
        );
        for (const p of destroyed) {
          highlights.push({
            c: p.c,
            r: p.r,
            kind: 'harm',
            label: `${pieceName(p.slug)} của ${sideName(p.side)} bị nuốt chửng`,
          });
        }
      }
      if (protectedPieces.length > 0) {
        lines.push(
          `${pieceList(protectedPieces)} của ${sideName(target)} được bảo vệ tuyệt đối nên sống sót.`,
        );
        for (const p of protectedPieces) {
          highlights.push({
            c: p.c,
            r: p.r,
            kind: 'protected',
            label: `${pieceName(p.slug)} được bảo vệ tuyệt đối nên sống sót`,
          });
        }
      }
      if (destroyed.length === 0 && protectedPieces.length === 0) {
        titleSuffix = ' — TAN VÀO HƯ VÔ';
        lines.push(
          `${SideName(target)} không còn quân thường cấp 5 trở lên trên bàn, nên không quân nào bị nuốt — hiệu ứng tan vào hư vô.`,
        );
      } else if (destroyed.length === 0) {
        lines.push('Không quân nào bị diệt trong lần phân giải này.');
      }
      break;
    }
    case 'sinh-tu': {
      if (d.vanished) {
        lines.push('Đế Giang tan biến vào hỗn mang và rời bàn ngay lập tức.');
        if (ev.legendAt) {
          highlights.push({
            ...ev.legendAt,
            kind: 'harm',
            label: 'Đế Giang tan biến tại ô này',
          });
        }
      } else if (ev.fizzled) {
        lines.push(
          `Đế Giang đang được bảo vệ tuyệt đối nên không tan biến; nó vẫn còn ${d.lifetimeAfter ?? d.lifetimeBefore ?? 0} lượt tồn tại.`,
        );
        if (ev.legendAt) {
          highlights.push({
            ...ev.legendAt,
            kind: 'protected',
            label: 'Đế Giang được bảo vệ tuyệt đối nên sống sót',
          });
        }
      } else {
        lines.push(
          `Đế Giang được +${d.amount ?? 3} lượt tồn tại (${d.lifetimeBefore ?? 0} → còn ${d.lifetimeAfter ?? 0} lượt).`,
        );
        if (ev.legendAt) {
          highlights.push({
            ...ev.legendAt,
            kind: 'benefit',
            label: `Đế Giang còn ${d.lifetimeAfter ?? 0} lượt tồn tại`,
          });
        }
      }
      break;
    }
    case 'nem-ke-manh-nhat': {
      const target = d.targetSide ?? ev.side;
      if (!d.thrown) {
        titleSuffix = ' — TAN VÀO HƯ VÔ';
        lines.push(
          `${SideName(target)} không có quân thường nào có thể bị ném, nên hiệu ứng tan vào hư vô.`,
        );
        break;
      }
      const thrown = d.thrown;
      const victim = `${pieceName(thrown.slug)} của ${sideName(thrown.side)}`;
      const landing = landingText(thrown.landing, thrown.landingOwner);
      let outcome: string;
      if (thrown.died && thrown.cause === 'drown') {
        outcome = 'và chết đuối';
      } else if (thrown.died && thrown.cause === 'burn') {
        outcome = 'và bị thiêu chết trên ô cháy';
      } else if (thrown.died && thrown.cause === 'swallow') {
        outcome = 'ngay cạnh Đế Giang nên bị nuốt chửng';
      } else {
        outcome = 'và vẫn sống';
      }
      lines.push(
        `${victim} bị ném từ ${at(thrown.from)} tới ${landing} ${at(thrown.to)} ${outcome}.`,
      );
      highlights.push(
        {
          ...thrown.from,
          kind: 'neutral',
          label: `${victim} bị ném đi từ ô này`,
        },
        {
          ...thrown.to,
          kind: thrown.died ? 'harm' : 'benefit',
          label: `${victim} đáp xuống ${landing}${thrown.died ? ' và chết' : ' và vẫn sống'}`,
        },
      );
      break;
    }
    case 'hoi-sinh-dai-loan': {
      const target = d.targetSide ?? ev.side;
      const revived = d.revived ?? [];
      const requested = d.reviveRequested ?? 2;
      const lostAvailable = d.reviveLostAvailable;
      if (revived.length > 0) {
        lines.push(
          `${pieceList(revived)} của ${sideName(target)} hồi sinh cạnh hang nhà tại ${revived
            .map((p) => at(p))
            .join(', ')}.`,
        );
        for (const p of revived) {
          highlights.push({
            c: p.c,
            r: p.r,
            kind: 'benefit',
            label: `${pieceName(p.slug)} của ${sideName(p.side)} vừa hồi sinh`,
          });
        }
      }
      if (revived.length < requested) {
        if (lostAvailable !== undefined && lostAvailable < requested) {
          lines.push(
            revived.length === 0
              ? `${SideName(target)} chưa mất quân thường nào để hồi sinh — hiệu ứng tan vào hư vô.`
              : `Chỉ hồi sinh được ${revived.length}/${requested} quân vì ${sideName(target)} chỉ có ${lostAvailable} quân thường đã mất.`,
          );
        } else {
          lines.push(
            revived.length === 0
              ? `Không còn ô trống hợp lệ cạnh hang của ${sideName(target)} để đặt quân hồi sinh — hiệu ứng tan vào hư vô.`
              : `Chỉ hồi sinh được ${revived.length}/${requested} quân vì không đủ ô trống hợp lệ cạnh hang.`,
          );
        }
        if (revived.length === 0) titleSuffix = ' — TAN VÀO HƯ VÔ';
      }
      break;
    }
  }

  return {
    title: `ĐẾ GIANG — ${face} · ${effect.toUpperCase()}${titleSuffix}`,
    lines,
    highlights,
    resources,
  };
}

/**
 * Gộp mọi sự kiện của cùng một hành động thành MỘT thẻ thông báo. Nếu có
 * phân giải thì tiêu đề là mặt + hiệu ứng; các lần nuốt chửng phát sinh kèm
 * theo được liệt kê ngay dưới hậu quả chính, không bị nuốt mất thông tin.
 */
export function chaosEventsNotice(
  events: readonly ChaosEvent[],
): ChaosNoticeContent | null {
  if (events.length === 0) return null;
  const parts = events.map(chaosEventNotice);
  const flipIndex = events.findIndex((e) => e.kind === 'flip');
  const title =
    flipIndex >= 0
      ? parts[flipIndex]!.title
      : events.length === 1
        ? parts[0]!.title
        : 'ĐẾ GIANG NUỐT CHỬNG CÁC QUÂN KỀ BÊN';
  const ordered =
    flipIndex > 0
      ? [parts[flipIndex]!, ...parts.filter((_, i) => i !== flipIndex)]
      : parts;
  return {
    title,
    lines: ordered.flatMap((p) => p.lines),
    highlights: ordered.flatMap((p) => p.highlights),
    resources: ordered.flatMap((p) => p.resources),
  };
}

/** Một dòng nhật ký mang đúng tiêu đề + hậu quả như thẻ thông báo. */
export function chaosEventLogText(ev: ChaosEvent): string {
  const notice = chaosEventNotice(ev);
  return `${notice.title}: ${notice.lines.join(' ')}`;
}
