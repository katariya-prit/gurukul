export interface AttendanceChartPoint {
    dateLabel: string;
    present: number;
    absent: number;
    late: number;
}

export interface AttendancePdfRow {
    date: string;
    name: string;
    suid: number;
    role: string;
    section: string;
    status: string;
}

export interface AttendancePdfPayload {
    title: string;
    subtitle: string;
    summary: {
        totalRecords: number;
        presentCount: number;
        absentCount: number;
        lateCount: number;
        attendanceRate: number;
    };
    chartPoints: AttendanceChartPoint[];
    rows: AttendancePdfRow[];
}

const PAGE_W = 1240;
const PAGE_H = 1754;
const MARGIN = 64;

function dataUrlToBytes(dataUrl: string): Uint8Array {
    const base64 = dataUrl.split(",")[1] ?? "";
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
        bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
}

function buildPdfFromJpegPages(pages: Array<{ bytes: Uint8Array; width: number; height: number }>): Uint8Array {
    const encoder = new TextEncoder();
    const chunks: Uint8Array[] = [];
    const offsets: number[] = [0];
    let currentOffset = 0;

    const pushBytes = (bytes: Uint8Array) => {
        chunks.push(bytes);
        currentOffset += bytes.length;
    };

    const pushText = (text: string) => {
        pushBytes(encoder.encode(text));
    };

    pushText("%PDF-1.4\n%\xFF\xFF\xFF\xFF\n");

    const pageObjIds: number[] = [];
    const totalObjects = 2 + pages.length * 3;
    let nextObjId = 3;

    const pageEntries = pages.map((page) => {
        const imageId = nextObjId;
        const contentId = nextObjId + 1;
        const pageId = nextObjId + 2;
        nextObjId += 3;
        pageObjIds.push(pageId);
        return { page, imageId, contentId, pageId };
    });

    offsets[1] = currentOffset;
    pushText("1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n");

    offsets[2] = currentOffset;
    pushText(`2 0 obj\n<< /Type /Pages /Count ${pages.length} /Kids [${pageObjIds.map((id) => `${id} 0 R`).join(" ")}] >>\nendobj\n`);

    for (const entry of pageEntries) {
        const pdfW = 595.28;
        const pdfH = 841.89;

        offsets[entry.imageId] = currentOffset;
        pushText(
            `${entry.imageId} 0 obj\n<< /Type /XObject /Subtype /Image /Width ${entry.page.width} /Height ${entry.page.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${entry.page.bytes.length} >>\nstream\n`
        );
        pushBytes(entry.page.bytes);
        pushText("\nendstream\nendobj\n");

        const contentStream = `q\n${pdfW.toFixed(2)} 0 0 ${pdfH.toFixed(2)} 0 0 cm\n/Im0 Do\nQ\n`;
        offsets[entry.contentId] = currentOffset;
        pushText(
            `${entry.contentId} 0 obj\n<< /Length ${contentStream.length} >>\nstream\n${contentStream}endstream\nendobj\n`
        );

        offsets[entry.pageId] = currentOffset;
        pushText(
            `${entry.pageId} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pdfW.toFixed(2)} ${pdfH.toFixed(2)}] /Resources << /XObject << /Im0 ${entry.imageId} 0 R >> >> /Contents ${entry.contentId} 0 R >>\nendobj\n`
        );
    }

    const xrefOffset = currentOffset;
    pushText(`xref\n0 ${totalObjects + 1}\n`);
    pushText("0000000000 65535 f \n");
    for (let i = 1; i <= totalObjects; i += 1) {
        const off = offsets[i] ?? 0;
        pushText(`${String(off).padStart(10, "0")} 00000 n \n`);
    }
    pushText(`trailer\n<< /Size ${totalObjects + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`);

    const merged = new Uint8Array(currentOffset);
    let pos = 0;
    for (const chunk of chunks) {
        merged.set(chunk, pos);
        pos += chunk.length;
    }
    return merged;
}

function createPageCanvas(): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } {
    const canvas = document.createElement("canvas");
    canvas.width = PAGE_W;
    canvas.height = PAGE_H;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas context is unavailable.");
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, PAGE_W, PAGE_H);
    return { canvas, ctx };
}

function drawRoundedRect(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    r: number
) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
}

function drawAttendanceChart(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    points: AttendanceChartPoint[]
) {
    drawRoundedRect(ctx, x, y, w, h, 16);
    ctx.fillStyle = "#f8fafc";
    ctx.fill();
    ctx.strokeStyle = "#e2e8f0";
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = "#0f172a";
    ctx.font = "bold 22px system-ui, -apple-system, sans-serif";
    ctx.fillText("Attendance Trend Graph", x + 24, y + 38);

    const legendItems = [
        { label: "Present", color: "#16a34a" },
        { label: "Late", color: "#d97706" },
        { label: "Absent", color: "#dc2626" },
    ];
    let legendX = x + w - 310;
    legendItems.forEach((item) => {
        ctx.fillStyle = item.color;
        ctx.fillRect(legendX, y + 23, 14, 14);
        ctx.fillStyle = "#334155";
        ctx.font = "600 16px system-ui, -apple-system, sans-serif";
        ctx.fillText(item.label, legendX + 20, y + 36);
        legendX += 100;
    });

    const plotX = x + 64;
    const plotY = y + 72;
    const plotW = w - 96;
    const plotH = h - 134;

    const visiblePoints = points.slice(-12);
    const maxVal = Math.max(
        1,
        ...visiblePoints.map((p) => p.present + p.late + p.absent)
    );

    const steps = 4;
    for (let i = 0; i <= steps; i += 1) {
        const lineY = plotY + plotH - (plotH * i) / steps;
        ctx.strokeStyle = "#e2e8f0";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(plotX, lineY);
        ctx.lineTo(plotX + plotW, lineY);
        ctx.stroke();

        const tickVal = Math.round((maxVal * i) / steps);
        ctx.fillStyle = "#64748b";
        ctx.font = "500 14px system-ui, -apple-system, sans-serif";
        ctx.textAlign = "right";
        ctx.fillText(String(tickVal), plotX - 10, lineY + 5);
    }
    ctx.textAlign = "left";

    if (visiblePoints.length === 0) {
        ctx.fillStyle = "#64748b";
        ctx.font = "500 18px system-ui, -apple-system, sans-serif";
        ctx.fillText("No chart data available for the selected filters.", plotX + 24, plotY + plotH / 2);
        return;
    }

    const slotW = plotW / visiblePoints.length;
    const barW = Math.min(44, Math.max(16, slotW * 0.56));

    visiblePoints.forEach((pt, idx) => {
        const barX = plotX + idx * slotW + (slotW - barW) / 2;
        let currentBottom = plotY + plotH;

        const segments = [
            { value: pt.present, color: "#16a34a" },
            { value: pt.late, color: "#d97706" },
            { value: pt.absent, color: "#dc2626" },
        ];

        segments.forEach((seg) => {
            if (seg.value <= 0) return;
            const segH = (seg.value / maxVal) * plotH;
            ctx.fillStyle = seg.color;
            ctx.fillRect(barX, currentBottom - segH, barW, segH);
            currentBottom -= segH;
        });

        ctx.fillStyle = "#475569";
        ctx.font = "600 13px system-ui, -apple-system, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(pt.dateLabel, barX + barW / 2, plotY + plotH + 24);
    });
    ctx.textAlign = "left";
}

function drawTableHeader(ctx: CanvasRenderingContext2D, y: number): number {
    const colWidths = [150, 290, 120, 190, 190, 172];
    const headers = ["Date", "Name", "SUID", "Role", "Section", "Status"];
    const tableW = PAGE_W - MARGIN * 2;

    ctx.fillStyle = "#0f172a";
    ctx.fillRect(MARGIN, y, tableW, 44);

    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 16px system-ui, -apple-system, sans-serif";
    let cursorX = MARGIN + 16;
    headers.forEach((header, idx) => {
        ctx.fillText(header, cursorX, y + 28);
        cursorX += colWidths[idx];
    });
    return y + 44;
}

function drawTableRow(ctx: CanvasRenderingContext2D, y: number, row: AttendancePdfRow, striped: boolean): number {
    const colWidths = [150, 290, 120, 190, 190, 172];
    const tableW = PAGE_W - MARGIN * 2;
    const rowH = 40;

    ctx.fillStyle = striped ? "#f8fafc" : "#ffffff";
    ctx.fillRect(MARGIN, y, tableW, rowH);
    ctx.strokeStyle = "#e2e8f0";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(MARGIN, y + rowH);
    ctx.lineTo(MARGIN + tableW, y + rowH);
    ctx.stroke();

    const values = [
        row.date,
        row.name.slice(0, 26),
        `#${row.suid}`,
        row.role.slice(0, 18),
        row.section.slice(0, 18),
        row.status.toUpperCase(),
    ];

    let cursorX = MARGIN + 16;
    values.forEach((val, idx) => {
        if (idx === 5) {
            ctx.fillStyle = val === "PRESENT" ? "#15803d" : val === "LATE" ? "#b45309" : "#b91c1c";
            ctx.font = "bold 15px system-ui, -apple-system, sans-serif";
        } else {
            ctx.fillStyle = "#1e293b";
            ctx.font = "500 15px system-ui, -apple-system, sans-serif";
        }
        ctx.fillText(val, cursorX, y + 26);
        cursorX += colWidths[idx];
    });
    return y + rowH;
}

export function exportAttendancePdf(payload: AttendancePdfPayload): void {
    const pages: Array<{ canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D }> = [];
    const firstPage = createPageCanvas();
    pages.push(firstPage);

    const { ctx } = firstPage;
    const contentW = PAGE_W - MARGIN * 2;

    drawRoundedRect(ctx, MARGIN, MARGIN, contentW, 124, 18);
    ctx.fillStyle = "#9b001c";
    ctx.fill();

    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 32px system-ui, -apple-system, sans-serif";
    ctx.fillText(payload.title, MARGIN + 28, MARGIN + 52);
    ctx.font = "500 18px system-ui, -apple-system, sans-serif";
    ctx.fillStyle = "#ffe4e6";
    ctx.fillText(payload.subtitle, MARGIN + 28, MARGIN + 88);

    ctx.textAlign = "right";
    ctx.font = "600 15px system-ui, -apple-system, sans-serif";
    ctx.fillText(`Generated: ${new Date().toLocaleDateString()}`, MARGIN + contentW - 28, MARGIN + 52);
    ctx.textAlign = "left";

    const kpiY = MARGIN + 150;
    const kpiGap = 18;
    const kpiW = (contentW - kpiGap * 3) / 4;
    const kpis = [
        { label: "Attendance Rate", value: `${payload.summary.attendanceRate}%`, color: "#2563eb" },
        { label: "Present", value: String(payload.summary.presentCount), color: "#16a34a" },
        { label: "Late", value: String(payload.summary.lateCount), color: "#d97706" },
        { label: "Absent", value: String(payload.summary.absentCount), color: "#dc2626" },
    ];

    kpis.forEach((kpi, idx) => {
        const kx = MARGIN + idx * (kpiW + kpiGap);
        drawRoundedRect(ctx, kx, kpiY, kpiW, 104, 14);
        ctx.fillStyle = "#f8fafc";
        ctx.fill();
        ctx.strokeStyle = "#e2e8f0";
        ctx.lineWidth = 2;
        ctx.stroke();

        ctx.fillStyle = "#64748b";
        ctx.font = "600 16px system-ui, -apple-system, sans-serif";
        ctx.fillText(kpi.label, kx + 20, kpiY + 34);

        ctx.fillStyle = kpi.color;
        ctx.font = "bold 34px system-ui, -apple-system, sans-serif";
        ctx.fillText(kpi.value, kx + 20, kpiY + 80);
    });

    const chartY = kpiY + 130;
    drawAttendanceChart(ctx, MARGIN, chartY, contentW, 380, payload.chartPoints);

    let activeCtx = ctx;
    let cursorY = chartY + 412;

    activeCtx.fillStyle = "#0f172a";
    activeCtx.font = "bold 22px system-ui, -apple-system, sans-serif";
    activeCtx.fillText(`Detailed Attendance Records (${payload.rows.length})`, MARGIN, cursorY);
    cursorY += 20;
    cursorY = drawTableHeader(activeCtx, cursorY);

    payload.rows.forEach((row, index) => {
        if (cursorY + 44 > PAGE_H - 90) {
            const nextPage = createPageCanvas();
            pages.push(nextPage);
            activeCtx = nextPage.ctx;
            cursorY = MARGIN;
            activeCtx.fillStyle = "#0f172a";
            activeCtx.font = "bold 20px system-ui, -apple-system, sans-serif";
            activeCtx.fillText("Attendance Records (Continued)", MARGIN, cursorY + 12);
            cursorY += 30;
            cursorY = drawTableHeader(activeCtx, cursorY);
        }
        cursorY = drawTableRow(activeCtx, cursorY, row, index % 2 === 1);
    });

    pages.forEach((page, pageIndex) => {
        page.ctx.fillStyle = "#94a3b8";
        page.ctx.font = "500 14px system-ui, -apple-system, sans-serif";
        page.ctx.fillText("Gurukul Functionality Manager · Attendance Report", MARGIN, PAGE_H - 32);
        page.ctx.textAlign = "right";
        page.ctx.fillText(`Page ${pageIndex + 1} of ${pages.length}`, PAGE_W - MARGIN, PAGE_H - 32);
        page.ctx.textAlign = "left";
    });

    const jpegPages = pages.map(({ canvas }) => ({
        bytes: dataUrlToBytes(canvas.toDataURL("image/jpeg", 0.92)),
        width: PAGE_W,
        height: PAGE_H,
    }));

    const pdfBytes = buildPdfFromJpegPages(jpegPages);
    const pdfBuffer = pdfBytes.buffer.slice(
        pdfBytes.byteOffset,
        pdfBytes.byteOffset + pdfBytes.byteLength
    ) as ArrayBuffer;
    const blob = new Blob([pdfBuffer], { type: "application/pdf" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `attendance-report-${new Date().toISOString().slice(0, 10)}.pdf`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
}
