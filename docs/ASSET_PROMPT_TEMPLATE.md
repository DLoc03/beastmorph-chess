# PROMPT MẪU SINH ASSET LINH THÚ — dùng kèm CLAUDE_DESIGN_SPEC.md

Mỗi loài sinh **4 ảnh** = 2 góc (back/front) × 2 phe (m/o), cùng một thiết kế.
Thay 3 biến: `{{LOÀI}}` (vd: hổ / tiger), `{{HOA_VĂN}}` (vd: vằn đen ngang lưng và sườn),
`{{GÓC + PHE}}` lấy từ bảng dưới. Các phần còn lại giữ nguyên từng chữ.

| Biến `{{GÓC + PHE}}` | File ra |
|---|---|
| `seen from BEHIND, rear three-quarter view, facing away from the viewer toward a distant opponent; glowing CYAN and ice-blue, white at the top fading to deep blue at the legs` | `<slug>_back_m.png` |
| `seen from the FRONT, facing directly toward the viewer; glowing CYAN and ice-blue, white at the top fading to deep blue at the legs` | `<slug>_front_m.png` |
| `seen from BEHIND, rear three-quarter view, facing away from the viewer toward a distant opponent; glowing RED and rose, white at the top fading to deep red at the legs` | `<slug>_back_o.png` |
| `seen from the FRONT, facing directly toward the viewer; glowing RED and rose, white at the top fading to deep red at the legs` | `<slug>_front_o.png` |

## Prompt (tiếng Anh — công cụ sinh ảnh hiểu tốt hơn)

```
A single {{LOÀI}} as a translucent spectral spirit made of glowing light,
{{GÓC + PHE}}. Semi-realistic adult animal anatomy, majestic standing pose
on all four legs, head held forward. The body is semi-transparent: its
characteristic markings ({{HOA_VĂN}}) remain clearly visible through the
glow, the outline of the body glows brightest, the top of the body is
almost white and the lower body is more transparent. Ethereal summoned
spirit above a game board, like a giant glowing animal spirit appearing
in a starry night sky. Isolated on a fully transparent background,
animal fills about 90% of the frame height, feet near the bottom edge
of the frame. No ground, no base, no pedestal, no board, no text,
no numbers, no watermark.

Negative: solid statue, wooden base, stone base, resin figurine,
real animal photo, natural fur colours, chibi, cute cartoon, big head,
children's toy style, sitting pose, lying down, jumping, attacking pose.
```

## Biến theo loài

| Loài | `{{LOÀI}}` | `{{HOA_VĂN}}` |
|---|---|---|
| Voi | elephant | large ears, long trunk, two white tusks |
| Sư tử | lion | thick mane around the head and neck |
| Hổ | tiger | bold dark stripes across the back, sides and tail |
| Báo | leopard | rosette spots across the whole body |
| Chó | dog | short coat, upright ears, curled tail |
| Sói | wolf | thick neck fur, pointed ears, bushy tail |
| Mèo | cat | slender body, long tail, small stripes on the legs |
| Chuột | rat / mouse | long bare tail, large round ears, pointed snout |
| Rồng | dragon | horns, whiskers, scales, flame crest — màu `L` vàng cam, xem spec mục 2 |

## Sau khi sinh

1. Đặt tên file đúng spec mục 6, bỏ vào `assets/animals/`.
2. Chạy checklist ở spec mục 7. Hai lỗi hay gặp nhất phải loại ngay:
   ảnh ra **tượng đặc** (sai chất liệu) và **số cấp sai** khi render thử (Hổ là 6).
3. Kiểm tra silhouette bản `_m` và `_o` chồng lên nhau phải khớp — khác dáng là sinh lại.
