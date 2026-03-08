/**
 * exportUtils：匯出 Word、Excel、JSON、下載範例 Excel 等功能
 */
import * as XLSX from 'xlsx';
import { Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell, WidthType, ImageRun } from 'docx';
import { saveAs } from 'file-saver';
import type { CadreEntry, CleaningTask, ManagementSaveData, SeatGridConfig } from '../types/management';

/** DataURL 轉 Uint8Array */
function dataURLToBuffer(dataUrl: string): Uint8Array {
  const parts = dataUrl.split(',');
  const bStr = atob(parts[1]);
  const len = bStr.length;
  const arr = new Uint8Array(len);
  for (let i = 0; i < len; i++) arr[i] = bStr.charCodeAt(i);
  return arr;
}

/** 下載範例 Excel（座號 + 姓名） */
export function downloadSampleExcel() {
  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.aoa_to_sheet([['座號', '姓名'], [1, '王小明'], [2, '陳大山']]);
  XLSX.utils.book_append_sheet(wb, ws, '名單');
  XLSX.writeFile(wb, '範例名單.xlsx');
}

/** 匯入 Excel 名單，回傳 studentMap */
export function importExcel(file: File): Promise<Record<string, string>> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const data = new Uint8Array(e.target!.result as ArrayBuffer);
        const wb = XLSX.read(data, { type: 'array' });
        const json = XLSX.utils.sheet_to_json<Record<string, any>>(wb.Sheets[wb.SheetNames[0]]);
        const map: Record<string, string> = {};
        json.forEach(row => {
          const num = row['座號'] || row['Number'];
          const name = row['姓名'] || row['Name'];
          if (num && name) map[num.toString()] = name;
        });
        resolve(map);
      } catch (err) {
        reject(err);
      }
    };
    reader.readAsArrayBuffer(file);
  });
}

/** 匯出 Word 文件（座位截圖 + 掃區表格） */
export async function exportToWord(
  mainCanvasDataURL: string,
  cadreData: CadreEntry[],
  cleaningTasks: CleaningTask[]
) {
  const imgBuffer = dataURLToBuffer(mainCanvasDataURL);

  const doc = new Document({
    sections: [{
      children: [
        new Paragraph({ children: [new TextRun({ text: '班級座位表（一般）', bold: true, size: 32 })] }),
        new Paragraph({ children: [new ImageRun({ data: imgBuffer, transformation: { width: 550, height: 400 }, type: 'jpg' })] }),

        new Paragraph({ children: [new TextRun({ text: '班級幹部名單', bold: true, size: 32, break: 1 })] }),
        new Table({
          rows: [
            new TableRow({ children: [
              new TableCell({ children: [new Paragraph('職稱')], width: { size: 30, type: WidthType.PERCENTAGE } }),
              new TableCell({ children: [new Paragraph('負責學生')], width: { size: 70, type: WidthType.PERCENTAGE } }),
            ] }),
            ...cadreData.map(c => new TableRow({ children: [
              new TableCell({ children: [new Paragraph(c.role)] }),
              new TableCell({ children: [new Paragraph(c.student)] }),
            ] })),
          ],
          width: { size: 100, type: WidthType.PERCENTAGE },
        }),

        new Paragraph({ children: [new TextRun({ text: '掃地工作分配', bold: true, size: 32, break: 1 })] }),
        new Table({
          rows: [
            new TableRow({ children: [
              new TableCell({ children: [new Paragraph('工作項目')] }),
              new TableCell({ children: [new Paragraph('人數')] }),
              new TableCell({ children: [new Paragraph('負責學生')] }),
            ] }),
            ...cleaningTasks.map(t => new TableRow({ children: [
              new TableCell({ children: [new Paragraph(t.name)] }),
              new TableCell({ children: [new Paragraph(t.count.toString())] }),
              new TableCell({ children: [new Paragraph(t.students)] }),
            ] })),
          ],
          width: { size: 100, type: WidthType.PERCENTAGE },
        }),
      ],
    }],
  });

  const blob = await Packer.toBlob(doc);
  saveAs(blob, '班級資料.docx');
}

/** 匯出 Excel（座位 + 掃區） */
export function exportToExcel(
  seatTexts: string[],
  cadreData: CadreEntry[],
  cleaningTasks: CleaningTask[]
) {
  const wb = XLSX.utils.book_new();

  // 座位工作表
  const seatRows = [['--- 一般座位 ---'], ...seatTexts.map(t => [t])];
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(seatRows), '座位表(一般)');

  // 幹部工作表
  const cadreSheet = XLSX.utils.json_to_sheet(cadreData.map(c => ({ '職稱': c.role, '負責學生': c.student })));
  XLSX.utils.book_append_sheet(wb, cadreSheet, '幹部名單');

  // 掃區工作表
  const cleanSheet = XLSX.utils.json_to_sheet(cleaningTasks.map(t => ({ '工作項目': t.name, '人數': t.count, '負責學生': t.students })));
  XLSX.utils.book_append_sheet(wb, cleanSheet, '掃區名單');

  XLSX.writeFile(wb, '班級經營資料.xlsx');
}

/** 下載 JSON 設定檔 */
export function downloadConfigJSON(data: ManagementSaveData) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json;charset=utf-8' });
  saveAs(blob, '班級設定.json');
}

/** 讀取 JSON 設定檔 */
export function loadConfigJSON(file: File): Promise<ManagementSaveData> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const data = JSON.parse(e.target!.result as string) as ManagementSaveData;
        resolve(data);
      } catch (err) {
        reject(err);
      }
    };
    reader.readAsText(file);
  });
}
