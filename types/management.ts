/**
 * 管理頁面相關型別定義
 */

/** 學生名單項目（座號+姓名） */
export interface SeatStudent {
  id: string;       // 座號或唯一識別碼
  name: string;     // 姓名
}

/** 座位格配置參數 */
export interface SeatGridConfig {
  rows: number;        // 直排數
  cols: number;        // 橫列數
  startX: number;      // 起始 X 座標
  startY: number;      // 起始 Y 座標
  seatWidth: number;   // 座位寬度
  seatHeight: number;  // 座位高度
  gapX: number;        // 橫向間距
  gapY: number;        // 縱向間距
}

/** Canvas 上的座位物件額外屬性 */
export interface SeatObjectData {
  studentId?: string;
  isStudent?: boolean;
  isGridLine?: boolean;
  isBlackboard?: boolean;
  isTeacherDesk?: boolean;
  isFreeSeat?: boolean;
  _startLeft?: number;
  _startTop?: number;
}

/** 掃區工作項目 */
export interface CleaningTask {
  name: string;        // 工作項目名稱
  count: number;       // 預定人數
  students: string;    // 負責學生（逗號分隔）
}

/** 幹部職位 */
export interface CadreEntry {
  role: string;        // 職稱
  student: string;     // 負責學生
}

/** 管理頁面目前使用的分頁 */
export type ManagementTab = 'seats' | 'cadres' | 'cleaning';

/** Undo 歷史類型 */
export type UndoCategory = 'seats' | 'cadres' | 'cleaning';

/** 管理頁面完整可儲存資料結構 */
export interface ManagementSaveData {
  studentMap: Record<string, string>;   // id -> name
  mainCanvasJSON: any;
  groupCanvasJSON?: any; // legacy
  placedMain: string[];
  placedGroup?: string[]; // legacy
  cadreData: CadreEntry[];
  cleaningTasks: CleaningTask[];
  mainConfig: SeatGridConfig;
  groupConfig?: SeatGridConfig; // legacy
}
