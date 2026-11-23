"use client";

import { useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { Montserrat } from 'next/font/google';
import { toCanvas } from 'html-to-image';
import { Download, Loader2, CalendarDays, MapPin } from 'lucide-react';

const montserrat = Montserrat({ subsets: ['latin', 'vietnamese'], style: ['normal', 'italic'] });

// Hệ tọa độ đặt chữ: khung 864×1536 (mẫu thiết kế ban đầu) — các ô bên dưới tính theo hệ này.
// Ảnh mẫu thực tế public/certificate/template.png (1120×1996) cùng bố cục, chỉ lớn hơn.
const W = 864;
const H = 1536;
const TEMPLATE_W = 1120;
const TEMPLATE_H = 1996;
// File tải về có chiều ngang gấp đôi ảnh mẫu
const EXPORT_WIDTH = TEMPLATE_W * 2;

const MAX_RENDERS = 5;

// Ảnh nền đã được vẽ chưa? Vùng logo + tiêu đề (12–90% ngang, 6–19% dọc) không có chữ chồng lên;
// nếu thiếu nền thì vùng này chỉ còn màu nền #050505 (độ sáng ~5).
function hasBackground(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return true;
  const x = Math.round(canvas.width * 0.12), y = Math.round(canvas.height * 0.06);
  const w = Math.round(canvas.width * 0.78), h = Math.round(canvas.height * 0.13);
  const data = ctx.getImageData(x, y, w, h).data;
  let sum = 0, n = 0;
  for (let i = 0; i < data.length; i += 4 * 97) { sum += data[i] + data[i + 1] + data[i + 2]; n += 3; }
  return n > 0 && sum / n > 20;
}

// Đặt một ô theo tọa độ pixel trên ảnh mẫu; co giãn theo khung hiển thị
function box(x0: number, y0: number, x1: number, y1: number): CSSProperties {
  return {
    position: 'absolute',
    left: `${(x0 / W) * 100}%`,
    top: `${(y0 / H) * 100}%`,
    width: `${((x1 - x0) / W) * 100}%`,
    height: `${((y1 - y0) / H) * 100}%`,
    display: 'flex',
    alignItems: 'center',
  };
}

// Cỡ chữ theo pixel của ảnh mẫu → đơn vị cqw của khung (khung có container-type: inline-size)
const px = (size: number) => `${(size / W) * 100}cqw`;

// Thu nhỏ chữ khi chuỗi dài hơn mức vừa khung
const fit = (size: number, text: string, maxChars: number, min = 0.55) =>
  px(size * Math.max(min, Math.min(1, maxChars / Math.max(text.length, 1))));

function formatTime(time?: string | null) {
  if (!time || time === '00:00:00') return '—';
  const parts = time.split(':');
  return parts.length === 3 ? parts.map(p => p.padStart(2, '0')).join(':') : time;
}

const formatRank = (rank?: number | null) => (rank && rank > 0 && rank < 99999 ? `#${rank}` : '—');

function formatDate(eventDate?: string | null) {
  if (!eventDate) return null;
  const [y, m, d] = eventDate.slice(0, 10).split('-');
  return `${d}/${m}/${y}`;
}

// "M45-49" → "M45–49"
const formatAgeGroup = (ageGroup?: string | null) => (ageGroup ? ageGroup.replace(/-/g, '–') : '');

function Value({ style, size, children, color = '#fff', italic = false }: {
  style: CSSProperties; size: string; children: ReactNode; color?: string; italic?: boolean;
}) {
  return (
    <div style={{ ...style, justifyContent: 'center' }}>
      <span style={{ fontSize: size, fontWeight: 800, color, fontStyle: italic ? 'italic' : 'normal', lineHeight: 1, whiteSpace: 'nowrap' }}>
        {children}
      </span>
    </div>
  );
}

export default function CertificateDownloader({ athlete, race, result }: { athlete: any, race: any, result: any }) {
  const certificateRef = useRef<HTMLDivElement>(null);
  const [isDownloading, setIsDownloading] = useState(false);

  const name = (athlete.full_name || '').toUpperCase();
  const raceName = (race.race_name || '').toUpperCase();
  const gender = athlete.gender === 'F' ? 'NỮ' : 'NAM';
  const ageGroup = formatAgeGroup(result.age_group);
  const isIronman = /IRONMAN/i.test(race.race_name || '');
  const distanceLabel = race.distance_type === '70.3' || race.distance_type === '140.6' ? race.distance_type : null;
  const eventDate = formatDate(race.event_date);

  const handleDownload = async () => {
    const node = certificateRef.current;
    if (!node) return;
    try {
      setIsDownloading(true);
      // Chờ ảnh nền và font tải xong để ảnh xuất ra không bị thiếu
      await Promise.all([...node.querySelectorAll('img')].map(img => img.decode().catch(() => undefined)));
      await document.fonts.ready;

      // Không dùng cacheBust: giữ nguyên URL ảnh nền để các lần xuất lại dùng được bản đã nạp.
      const render = () => toCanvas(node, {
        backgroundColor: '#050505',
        pixelRatio: EXPORT_WIDTH / node.offsetWidth,
      });

      // Safari/iPhone (WebKit) nạp font và ảnh nền bên trong SVG bất đồng bộ: mỗi lần xuất chỉ
      // nạp thêm được một phần (lần 1 thiếu cả font lẫn nền, lần 2 vẫn thiếu nền...).
      // Xuất lại đến khi vùng logo/tiêu đề phía trên (không có chữ chồng) thực sự có hình nền.
      let canvas = await render();
      for (let attempt = 1; attempt < MAX_RENDERS && !hasBackground(canvas); attempt++) {
        canvas = await render();
      }
      if (!hasBackground(canvas)) throw new Error('Không tải được hình nền chứng nhận, vui lòng thử lại.');

      // JPEG thay vì PNG: nền mẫu nhiều chi tiết nên PNG 2240px nặng ~10MB, JPEG nhẹ hơn nhiều mà vẫn nét.
      // Dùng blob: URL (không dùng data: URI dài) để tải được trên mọi trình duyệt, kể cả Safari.
      const blob = await new Promise<Blob>((resolve, reject) =>
        canvas.toBlob(b => (b ? resolve(b) : reject(new Error('Không tạo được ảnh'))), 'image/jpeg', 0.92));
      const blobUrl = URL.createObjectURL(blob);

      const link = document.createElement('a');
      const safeName = athlete.full_name.replace(/[^a-z0-9]/gi, '_').toLowerCase();
      link.download = `BestTriathlon_${safeName}_${race.race_year}.jpg`;
      link.href = blobUrl;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      // Thu hồi URL ngay sau click làm trình duyệt đọc blob đã bị xóa → file tải về rỗng; chờ tải xong mới thu hồi
      setTimeout(() => URL.revokeObjectURL(blobUrl), 10000);
    } catch (err: any) {
      console.error('Failed to download image', err);
      alert('Có lỗi xảy ra khi tải ảnh: ' + (err.message || err.toString()));
    } finally {
      setIsDownloading(false);
    }
  };

  return (
    <>
      <div className="relative z-10 w-full max-w-[480px] shadow-2xl">
        <div
          ref={certificateRef}
          className={montserrat.className}
          style={{ position: 'relative', width: '100%', aspectRatio: `${TEMPLATE_W} / ${TEMPLATE_H}`, containerType: 'inline-size', overflow: 'hidden', backgroundColor: '#050505' }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/certificate/template.png" alt="" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }} />

          {/* Tên VĐV */}
          <Value style={box(113, 336, 750, 405)} size={fit(38, name, 22)}>{name}</Value>

          {/* BIB | Giới tính (nhóm tuổi) */}
          <Value style={box(257, 417, 412, 460)} size={px(18)}>BIB: {result.bib || '—'}</Value>
          <Value style={box(452, 417, 607, 460)} size={fit(18, `${gender} (${ageGroup})`, 13)}>
            {ageGroup ? `${gender} (${ageGroup})` : gender}
          </Value>

          {/* Nhãn chữ đặt trên ô vàng của mẫu (không dùng logo IRONMAN vì bản quyền) */}
          <div style={{ ...box(70, 510, 217, 579), flexDirection: 'column', justifyContent: 'center', lineHeight: 1 }}>
            <span style={{ fontSize: px(isIronman ? 22 : 20), fontWeight: 900, color: '#1a1a1a' }}>
              {isIronman ? 'IRONMAN' : 'FINISHER'}
            </span>
            {distanceLabel && (
              <span style={{ fontSize: px(24), fontWeight: 900, color: '#C8102E', marginTop: px(3) }}>{distanceLabel}</span>
            )}
          </div>

          {/* Tên giải + ngày + địa điểm */}
          <div style={{ ...box(279, 504, 800, 550) }}>
            {/* Tên quá dài (vd: "2016 IRONMAN 70.3 ASIA-PACIFIC CHAMPIONSHIP PHILIPPINES") xuống 2 dòng thay vì thu nhỏ mãi */}
            <span style={{
              fontSize: raceName.length > 36 ? px(18) : fit(28, raceName, 25, 0.6),
              fontWeight: 800, color: '#F2C86B', lineHeight: 1.1,
              whiteSpace: raceName.length > 36 ? 'normal' : 'nowrap',
            }}>
              {raceName}
            </span>
          </div>
          <div style={{ ...box(279, 553, 810, 588), gap: px(10), fontSize: px(17), fontWeight: 500, color: '#e5e5e5', whiteSpace: 'nowrap' }}>
            {eventDate && (
              <span style={{ display: 'flex', alignItems: 'center', gap: px(6) }}>
                <CalendarDays color="#F2C86B" style={{ width: px(19), height: px(19) }} /> {eventDate}
              </span>
            )}
            {eventDate && race.location && <span style={{ color: '#8a7444' }}>|</span>}
            {race.location && (
              <span style={{ display: 'flex', alignItems: 'center', gap: px(6) }}>
                <MapPin color="#F2C86B" style={{ width: px(19), height: px(19) }} /> {race.location}
              </span>
            )}
          </div>

          {/* Thành tích tổng */}
          <Value style={box(177, 697, 687, 805)} size={px(74)} color="#F5C451" italic>
            <span style={{ textShadow: '0 2px 10px rgba(0,0,0,0.6)' }}>{formatTime(result.time_converted)}</span>
          </Value>

          {/* Hạng nhóm tuổi | Hạng giới tính | Nhóm tuổi | Hạng Việt Nam */}
          <Value style={box(183, 942, 402, 985)} size={px(30)}>{formatRank(result.age_group_rank)}</Value>
          <Value style={box(584, 942, 797, 985)} size={px(30)}>{formatRank(result.gender_rank)}</Value>
          <Value style={box(186, 1071, 404, 1114)} size={px(28)}>{ageGroup.replace('–', ' – ') || '—'}</Value>
          <Value style={box(587, 1071, 797, 1114)} size={px(30)}>{formatRank(result.vietnam_rank)}</Value>

          {/* Bơi | Đạp | Chạy */}
          <Value style={box(61, 1247, 271, 1299)} size={px(34)}>{formatTime(result.swim_time)}</Value>
          <Value style={box(328, 1247, 538, 1299)} size={px(34)}>{formatTime(result.bike_time)}</Value>
          <Value style={box(594, 1247, 804, 1299)} size={px(34)}>{formatTime(result.run_time)}</Value>
        </div>
      </div>

      {/* Download Button */}
      <div className="mt-8 flex justify-center gap-4 z-10">
        <button
          onClick={handleDownload}
          disabled={isDownloading}
          className="flex items-center gap-2 bg-[#ED1B2D] text-white px-6 py-3 font-bold uppercase tracking-wider hover:bg-red-700 transition-colors rounded-sm text-sm shadow-xl disabled:opacity-70 disabled:cursor-not-allowed"
        >
          {isDownloading ? <Loader2 size={16} className="animate-spin" /> : <Download size={16} />}
          {isDownloading ? 'Đang xử lý ảnh...' : 'Tải chứng nhận'}
        </button>
      </div>
    </>
  );
}
