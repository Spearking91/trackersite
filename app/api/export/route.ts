// app/api/export/route.ts
import ExcelJS from "exceljs";
import { NextResponse } from "next/server";
import { createClient } from "@/utils/supabase/server";

const COLUMNS = [
  { key: "created_at", header: "Time", width: 14 },
  { key: "outcome", header: "Outcome", width: 20 },
  { key: "amount", header: "Amount", width: 14 },
  { key: "note", header: "Note", width: 32 },
  { key: "frequency", header: "Frequency", width: 16 },
  { key: "ape", header: "APE", width: 14 },
] as const;

function formatReportDate(dateValue: string | Date): string {
  const date = new Date(dateValue);
  const weekday = date.toLocaleDateString("en-GB", { weekday: "long" });
  const day = date.getDate();
  const month = date.toLocaleDateString("en-GB", { month: "long" });
  const year = date.getFullYear();

  // Matches: 'Friday, 25 December ,2026 report'
  return `${weekday}, ${day} ${month} ,${year} report`;
}

export async function GET() {
  try {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("calls")
      .select("created_at, outcome, amount, note, frequency, ape")
      .order("created_at", { ascending: true });

    if (error || !data) {
      return NextResponse.json(
        { error: error?.message ?? "Failed to load calls data" },
        { status: 500 },
      );
    }

    const workbook = new ExcelJS.Workbook();
    workbook.creator = "Your App";
    workbook.created = new Date();

    const sheet = workbook.addWorksheet("Calls Report", {
      // Hide gridlines and center on the page when printed/viewed
      views: [{ showGridLines: false }],
      pageSetup: {
        horizontalCentered: true,
        verticalCentered: true,
        orientation: "landscape",
      },
    });

    // Offset the table to start at column B, row 4 so it sits centered visually
    const START_COL = 2; // Column B
    const END_COL = START_COL + COLUMNS.length - 1; // Column G
    const TITLE_ROW = 2;
    const HEADER_ROW = 4;
    const FIRST_DATA_ROW = HEADER_ROW + 1;

    // Padding column A & column widths for B–G
    sheet.getColumn(1).width = 8;
    COLUMNS.forEach((col, i) => {
      sheet.getColumn(START_COL + i).width = col.width;
    });

    // 1. Report Date Title (above the table, enlarged & bold)
    const reportDateSource = data[0]?.created_at ?? new Date();
    sheet.mergeCells(TITLE_ROW, START_COL, TITLE_ROW, END_COL);
    const titleCell = sheet.getCell(TITLE_ROW, START_COL);
    titleCell.value = formatReportDate(reportDateSource);
    titleCell.font = { size: 18, bold: true, color: { argb: "FF000000" } };
    titleCell.alignment = { horizontal: "center", vertical: "middle" };
    sheet.getRow(TITLE_ROW).height = 34;

    // 2. Header Row (Silver background, black bold text)
    const headerRow = sheet.getRow(HEADER_ROW);
    headerRow.height = 26;
    COLUMNS.forEach((col, i) => {
      const cell = headerRow.getCell(START_COL + i);
      cell.value = col.header;
      cell.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FFC0C0C0" }, // Silver
      };
      cell.font = { bold: true, color: { argb: "FF000000" }, size: 11 };
      cell.alignment = { horizontal: "center", vertical: "middle" };
    });

    // 3. Data Rows (Light blue background, white text, time-only created_at)
    data.forEach((row, rowIndex) => {
      const excelRow = sheet.getRow(FIRST_DATA_ROW + rowIndex);
      excelRow.height = 22;

      COLUMNS.forEach((col, colIndex) => {
        const cell = excelRow.getCell(START_COL + colIndex);

        if (col.key === "created_at") {
          cell.value = row.created_at ? new Date(row.created_at) : null;
          cell.numFmt = "h:mm:ss";
        } else if (col.key === "amount" || col.key === "ape") {
          cell.value = row[col.key] ?? 0;
          cell.numFmt = "#,##0.00";
        } else {
          cell.value = row[col.key] ?? "";
        }

        cell.fill = {
          type: "pattern",
          pattern: "solid",
          fgColor: { argb: "FF5B9BD5" }, // Light blue with good contrast for white text
        };
        cell.font = { color: { argb: "FFFFFFFF" }, size: 11 };
        cell.alignment = {
          horizontal: "center",
          vertical: "middle",
          wrapText: true,
        };
      });
    });

    // 4. Borders: thin on every cell, thick on outer edges of the entire table
    const lastRow =
      data.length > 0 ? FIRST_DATA_ROW + data.length - 1 : HEADER_ROW;

    for (let r = HEADER_ROW; r <= lastRow; r++) {
      for (let c = START_COL; c <= END_COL; c++) {
        const cell = sheet.getCell(r, c);
        cell.border = {
          top: {
            style: r === HEADER_ROW ? "thick" : "thin",
            color: { argb: "FF000000" },
          },
          bottom: {
            style: r === lastRow ? "thick" : "thin",
            color: { argb: "FF000000" },
          },
          left: {
            style: c === START_COL ? "thick" : "thin",
            color: { argb: "FF000000" },
          },
          right: {
            style: c === END_COL ? "thick" : "thin",
            color: { argb: "FF000000" },
          },
        };
      }
    }

    const buffer = await workbook.xlsx.writeBuffer();

    return new NextResponse(buffer, {
      headers: {
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": 'attachment; filename="calls-report.xlsx"',
      },
    });
  } catch (err) {
    console.error("Export route error:", err);
    return NextResponse.json({ error: "Export failed" }, { status: 500 });
  }
}
