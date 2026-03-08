/**
 * SeatCanvas：一般座位排列 / 分組座位的 Fabric.js 畫布元件
 * 功能：生成座位格、拖曳吸附、工具列、學生名單側邊欄
 */
import React, { useRef, useEffect, useCallback, useState, forwardRef, useImperativeHandle } from 'react';
import * as fabric from 'fabric';
import type { SeatGridConfig } from '../../types/management';

/* ====== 預設配置 ====== */
const DEFAULT_CONFIG: SeatGridConfig = {
  rows: 5, cols: 6,
  startX: 0, startY: 0,
  seatWidth: 90, seatHeight: 54,
  gapX: 110, gapY: 80,
};

/* 分組用顏色 */
const GROUP_COLORS = ['#FFF9C4', '#FFFFFF', '#BBDEFB', '#C8E6C9', '#F8BBD0', '#E1BEE7'];
const PALETTE_COLORS = [
  '#FFAB91', '#F48FB1', '#CE93D8', '#B39DDB', '#9FA8DA',
  '#90CAF9', '#81D4FA', '#80CBC4', '#A5D6A7', '#C5E1A5',
  '#E6EE9C', '#FFF59D', '#FFE082', '#FFCC80', '#BCAAA4', '#FFFFFF',
];

export interface SeatCanvasRef {
  getCanvasInstance: () => fabric.Canvas | null;
  getCanvasJSON: () => any;
  loadCanvasJSON: (json: any, callback?: () => void) => void;
  getConfig: () => SeatGridConfig;
  setConfig: (c: SeatGridConfig) => void;
  getPlacedSet: () => Set<string>;
  setPlacedSet: (s: Set<string>) => void;
  generateGrid: () => void;
  toDataURL: () => string;
}

interface SeatCanvasProps {
  mode: 'main' | 'group';
  studentMap: Record<string, string>;
  onStateChange: () => void; // 任何狀態改變時回呼（用於觸發 undo/autosave）
  onBeforeChange: () => void; // 改變前先存一份 undo 快照
}

/* ====== 工具函式 ====== */

/** 建立學生座位物件 */
function buildSeatGroup(
  id: string, x: number, y: number,
  w: number, h: number, fillColor: string, studentMap: Record<string, string>
): fabric.Group {
  const deskRect = new fabric.Rect({
    width: w, height: h, fill: fillColor,
    stroke: '#FFB74D', strokeWidth: 2, rx: 10, ry: 10,
    originX: 'center', originY: 'center',
  });
  const displayNum = parseInt(id) < 1000
    ? (parseInt(id) < 10 ? `0${id}` : id)
    : '';
  const nameStr = studentMap[id] || '';
  const label = nameStr && parseInt(id) < 1000 ? `${displayNum}\n${nameStr}` : (nameStr || displayNum);
  const textObj = new fabric.IText(label || displayNum, {
    fontSize: w * 0.2, fill: '#5D4037',
    fontFamily: 'Microsoft JhengHei, Noto Sans TC, sans-serif',
    fontWeight: 'bold', originX: 'center', originY: 'center', textAlign: 'center',
  });
  const grp = new fabric.Group([deskRect, textObj], {
    left: x, top: y, selectable: true, hasControls: false,
    originX: 'center', originY: 'center',
  });
  (grp as any).isStudent = true;
  (grp as any).studentId = id;
  return grp;
}

/** 找最近的格線位置 */
function findNearestSlot(x: number, y: number, canvas: fabric.Canvas): { x: number; y: number; angle: number } | null {
  let closest: { x: number; y: number; angle: number } | null = null;
  let minDist = Infinity;
  canvas.getObjects().forEach(obj => {
    if ((obj as any).isGridLine) {
      const d = (obj.left! - x) ** 2 + (obj.top! - y) ** 2;
      if (d < minDist) { minDist = d; closest = { x: obj.left!, y: obj.top!, angle: obj.angle || 0 }; }
    }
  });
  return minDist < 15000 ? closest : null;
}

/** 更新座位文字顯示 */
function refreshSeatLabel(grp: fabric.Group, id: string, studentMap: Record<string, string>) {
  const textObj = grp.getObjects()[1] as fabric.IText;
  const name = studentMap[id] || '';
  const isManual = parseInt(id) >= 1000;
  const numLabel = isManual ? '' : (parseInt(id) < 10 ? `0${id}` : id);
  const display = name && !isManual ? `${numLabel}\n${name}` : (name || numLabel);
  textObj.set('text', display);
  (grp as any).dirty = true;
}

/** 動畫移動 */
function animateObj(obj: fabric.FabricObject, left: number, top: number, canvas: fabric.Canvas) {
  obj.animate({ left, top }, {
    duration: 200,
    onChange: () => canvas.renderAll(),
    easing: fabric.util.ease.easeOutQuad as any,
  });
}

/* ====== Component ====== */
const SeatCanvas = forwardRef<SeatCanvasRef, SeatCanvasProps>(({ mode, studentMap, onStateChange, onBeforeChange }, ref) => {
  const canvasElRef = useRef<HTMLCanvasElement>(null);
  const fabricRef = useRef<fabric.Canvas | null>(null);
  const configRef = useRef<SeatGridConfig>({ ...DEFAULT_CONFIG });
  const placedRef = useRef<Set<string>>(new Set());
  const [refreshKey, setRefreshKey] = useState(0); // 強制重繪名單

  // UI 控制狀態
  const [rows, setRows] = useState(DEFAULT_CONFIG.rows);
  const [cols, setCols] = useState(DEFAULT_CONFIG.cols);
  const [seatSize, setSeatSize] = useState(90);
  const [gapXVal, setGapXVal] = useState(110);
  const [gapYVal, setGapYVal] = useState(80);
  const [showBatchPaste, setShowBatchPaste] = useState(false);
  const [batchText, setBatchText] = useState('');
  const [isConfigCollapsed, setIsConfigCollapsed] = useState(false);
  const [isStudentListCollapsed, setIsStudentListCollapsed] = useState(false);

  const forceRefresh = useCallback(() => setRefreshKey(k => k + 1), []);

  /* ====== 初始化 Fabric Canvas ====== */
  useEffect(() => {
    if (!canvasElRef.current) return;
    const fc = new fabric.Canvas(canvasElRef.current, {
      selection: true, backgroundColor: '#FFFFFF',
      width: 800, height: 600,
    });
    fabricRef.current = fc;

    /* 拖曳開始：記住起始位置 */
    fc.on('mouse:down', (opt) => {
      if (opt.target) {
        (opt.target as any)._startLeft = opt.target.left;
        (opt.target as any)._startTop = opt.target.top;
      }
    });

    /* 物件移動完畢：吸附 / 交換 */
    fc.on('object:modified', (opt) => {
      const target = opt.target;
      if (!target || !(target as any).isStudent) return;

      const isGrid = !(target as any).isFreeSeat;
      let slot: ReturnType<typeof findNearestSlot> = null;

      if (isGrid) {
        slot = findNearestSlot(target.left!, target.top!, fc);
        if (!slot) {
          animateObj(target, (target as any)._startLeft, (target as any)._startTop, fc);
          return;
        }
      }

      // 檢查目標位置是否已有人
      let occupied: fabric.FabricObject | null = null;
      fc.getObjects().forEach(obj => {
        if (obj === target || !(obj as any).isStudent) return;
        const refX = isGrid ? slot!.x : target.left!;
        const refY = isGrid ? slot!.y : target.top!;
        const dist = Math.sqrt((obj.left! - refX) ** 2 + (obj.top! - refY) ** 2);
        if (dist < (isGrid ? 30 : 40)) occupied = obj;
      });

      if (occupied) {
        // 交換：被佔用者移到拖曳者的起始位置
        animateObj(occupied, (target as any)._startLeft, (target as any)._startTop, fc);
        (occupied as any)._startLeft = (target as any)._startLeft;
        (occupied as any)._startTop = (target as any)._startTop;
      }

      if (isGrid && slot) {
        target.set({ left: slot.x, top: slot.y });
      }
      target.setCoords();
      fc.renderAll();
      onStateChange();
    });

    return () => { fc.dispose(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* ====== 畫格線 ====== */
  const drawGrid = useCallback((canvas: fabric.Canvas, cfg: SeatGridConfig) => {
    // 移除舊格線
    canvas.getObjects().filter(o => (o as any).isGridLine).forEach(o => canvas.remove(o));
    for (let r = 0; r < cfg.rows; r++) {
      for (let c = 0; c < cfg.cols; c++) {
        const x = cfg.startX + c * cfg.gapX;
        const y = cfg.startY + r * cfg.gapY;
        const rect = new fabric.Rect({
          left: x, top: y,
          width: cfg.seatWidth + 10, height: cfg.seatHeight + 10,
          fill: 'transparent', stroke: '#E0E0E0', strokeWidth: 1,
          strokeDashArray: [5, 5],
          originX: 'center', originY: 'center',
          selectable: false, evented: false,
        });
        (rect as any).isGridLine = true;
        canvas.add(rect);
        canvas.sendObjectToBack(rect);
      }
    }
  }, []);

  /* ====== 生成完整座位 ====== */
  const generateGrid = useCallback(() => {
    const fc = fabricRef.current;
    if (!fc) return;
    onBeforeChange();
    fc.clear();
    fc.backgroundColor = '#FFFFFF';
    placedRef.current.clear();

    const cfg = configRef.current;
    cfg.rows = rows;
    cfg.cols = cols;
    cfg.seatWidth = seatSize;
    cfg.seatHeight = seatSize * 0.6;
    cfg.gapX = gapXVal;
    cfg.gapY = gapYVal;

    const canvasW = fc.getWidth();
    const canvasH = fc.getHeight();
    const totalW = (cfg.cols - 1) * cfg.gapX + cfg.seatWidth;
    const totalH = (cfg.rows - 1) * cfg.gapY + cfg.seatHeight;
    cfg.startX = (canvasW - totalW) / 2 + cfg.seatWidth / 2;
    cfg.startY = (canvasH - totalH) / 2 + cfg.seatHeight / 2;

    drawGrid(fc, cfg);

    let idx = 1;
    for (let r = 0; r < cfg.rows; r++) {
      for (let c = 0; c < cfg.cols; c++) {
        const id = idx.toString();
        const x = cfg.startX + c * cfg.gapX;
        const y = cfg.startY + r * cfg.gapY;

        const color = mode === 'group'
          ? GROUP_COLORS[Math.floor((idx - 1) / cfg.cols) % GROUP_COLORS.length]
          : '#FFECB3';

        const desk = buildSeatGroup(id, x, y, cfg.seatWidth, cfg.seatHeight, color, studentMap);
        fc.add(desk);
        if (studentMap[id]) {
          refreshSeatLabel(desk, id, studentMap);
          placedRef.current.add(id);
        }
        idx++;
      }
    }

    // 預設加講桌、黑板
    addTeacherDesk(fc);
    addBlackboard(fc);

    fc.renderAll();
    forceRefresh();
    onStateChange();
  }, [rows, cols, seatSize, gapXVal, gapYVal, mode, studentMap, drawGrid, onStateChange, onBeforeChange, forceRefresh]);

  /* ====== 工具函式：加入特殊物件 ====== */
  const addTeacherDesk = useCallback((canvas: fabric.Canvas) => {
    canvas.getObjects().filter(o => (o as any).isTeacherDesk).forEach(o => canvas.remove(o));
    const centerX = canvas.getWidth() / 2;
    const bottomY = canvas.getHeight() - 80;
    const rect = new fabric.Rect({ width: 100, height: 50, fill: '#A1887F', stroke: '#5D4037', strokeWidth: 2, originX: 'center', originY: 'center' });
    const text = new fabric.FabricText('講桌', { fontSize: 16, fill: '#fff', originX: 'center', originY: 'center' });
    const grp = new fabric.Group([rect, text], { left: centerX, top: bottomY, selectable: true, originX: 'center', originY: 'center' });
    (grp as any).isTeacherDesk = true;
    canvas.add(grp);
  }, []);

  const addBlackboard = useCallback((canvas: fabric.Canvas) => {
    canvas.getObjects().filter(o => (o as any).isBlackboard).forEach(o => canvas.remove(o));
    const centerX = canvas.getWidth() / 2;
    const bottomY = canvas.getHeight() - 20;
    const rect = new fabric.Rect({ width: 500, height: 25, fill: '#2F4F2F', stroke: '#5D4037', strokeWidth: 3, rx: 5, ry: 5, originX: 'center', originY: 'center' });
    const text = new fabric.FabricText('黑板', { fontSize: 16, fill: '#fff', originX: 'center', originY: 'center' });
    const grp = new fabric.Group([rect, text], { left: centerX, top: bottomY, selectable: true, originX: 'center', originY: 'center' });
    (grp as any).isBlackboard = true;
    canvas.add(grp);
  }, []);

  const handleAddTeacherDesk = () => { if (fabricRef.current) { onBeforeChange(); addTeacherDesk(fabricRef.current); fabricRef.current.renderAll(); onStateChange(); } };
  const handleAddBlackboard = () => { if (fabricRef.current) { onBeforeChange(); addBlackboard(fabricRef.current); fabricRef.current.renderAll(); onStateChange(); } };

  const handleAddDoor = () => {
    const fc = fabricRef.current; if (!fc) return;
    onBeforeChange();
    const rect = new fabric.Rect({ width: 60, height: 10, fill: '#8D6E63', stroke: '#5D4037', strokeWidth: 1, originX: 'center', originY: 'center' });
    const leaf = new fabric.Rect({ width: 60, height: 40, fill: 'rgba(141,110,99,0.3)', stroke: '#8D6E63', strokeDashArray: [5, 5], strokeWidth: 1, top: 25, originX: 'center', originY: 'center' });
    const text = new fabric.FabricText('門', { fontSize: 14, fill: '#3E2723', top: -15, originX: 'center', originY: 'center' });
    const grp = new fabric.Group([rect, leaf, text], { left: 50, top: 50, selectable: true, originX: 'center', originY: 'center' });
    fc.add(grp); fc.renderAll(); onStateChange();
  };

  const handleAddFreeSeat = () => {
    const fc = fabricRef.current; if (!fc) return;
    const cfg = configRef.current;
    onBeforeChange();
    const deskR = new fabric.Rect({
      width: cfg.seatWidth, height: cfg.seatHeight,
      fill: 'rgba(255,236,179,0.5)', stroke: '#FF9800', strokeWidth: 2,
      strokeDashArray: [5, 5], rx: 10, ry: 10, originX: 'center', originY: 'center',
    });
    const text = new fabric.IText('自由座', {
      fontSize: 16, fill: '#E65100', fontWeight: 'bold',
      originX: 'center', originY: 'center', textAlign: 'center',
    });
    const grp = new fabric.Group([deskR, text], { left: 400, top: 300, selectable: true, hasControls: true, originX: 'center', originY: 'center' });
    (grp as any).isStudent = true;
    (grp as any).isFreeSeat = true;
    (grp as any).studentId = '';
    fc.add(grp); fc.renderAll(); onStateChange();
  };

  const handleAddCustom = () => {
    const fc = fabricRef.current; if (!fc) return;
    onBeforeChange();
    const rect = new fabric.Rect({ width: 80, height: 40, fill: '#E0E0E0', stroke: '#9E9E9E', rx: 5, ry: 5, originX: 'center', originY: 'center' });
    const text = new fabric.IText('物體', { fontSize: 14, fill: '#333', originX: 'center', originY: 'center' });
    const grp = new fabric.Group([rect, text], { left: 100, top: 100, selectable: true, originX: 'center', originY: 'center' });
    grp.on('mousedblclick', () => {
      const newName = prompt('請輸入新名稱:', text.text!);
      if (newName) { text.set('text', newName); fc.renderAll(); onStateChange(); }
    });
    fc.add(grp); fc.renderAll(); onStateChange();
  };

  const handleDeleteSelected = useCallback(() => {
    const fc = fabricRef.current; if (!fc) return;
    onBeforeChange();
    const active = fc.getActiveObject();
    if (active) {
      if ((active as any).type === 'activeSelection') {
        (active as fabric.ActiveSelection).forEachObject(obj => {
          if ((obj as any).studentId) placedRef.current.delete((obj as any).studentId);
        });
      } else if ((active as any).studentId) {
        placedRef.current.delete((active as any).studentId);
      }
      fc.remove(active);
      fc.discardActiveObject();
      fc.renderAll();
      forceRefresh();
      onStateChange();
    }
  }, [onBeforeChange, forceRefresh, onStateChange]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Delete') return;

      const target = event.target as HTMLElement | null;
      const tagName = target?.tagName;
      if (tagName === 'INPUT' || tagName === 'TEXTAREA' || target?.isContentEditable) return;

      const fc = fabricRef.current;
      if (!fc) return;
      const active = fc.getActiveObject();
      if (!active) return;

      const isSeat = (active as any).isStudent;
      const hasSeatInSelection = (active as any).type === 'activeSelection'
        && (active as fabric.ActiveSelection).getObjects().some(obj => (obj as any).isStudent);
      if (!isSeat && !hasSeatInSelection) return;

      event.preventDefault();
      handleDeleteSelected();
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleDeleteSelected]);

  const handleClearAll = () => {
    const fc = fabricRef.current; if (!fc) return;
    onBeforeChange();
    fc.getObjects().forEach(obj => {
      if ((obj as any).isStudent) {
        const textObj = (obj as fabric.Group).getObjects()[1] as fabric.IText;
        const seatId = (obj as any).studentId;
        if ((obj as any).isFreeSeat) {
          textObj.set('text', '自由座');
          (obj as any).studentId = '';
        } else {
          const num = parseInt(seatId);
          textObj.set('text', num < 1000 ? (num < 10 ? `0${seatId}` : seatId) : '');
        }
      }
    });
    placedRef.current.clear();
    fc.renderAll();
    forceRefresh();
    onStateChange();
  };

  const handleRotate90 = () => {
    const fc = fabricRef.current; if (!fc) return;
    onBeforeChange();
    const cx = 400, cy = 300;
    fc.getObjects().forEach(obj => {
      const dx = obj.left! - cx;
      const dy = obj.top! - cy;
      const newLeft = cx - dy;
      const newTop = cy + dx;
      const newAngle = (obj.angle || 0) + 90;
      obj.set({ left: newLeft, top: newTop, angle: newAngle });
      // 內部文字反旋轉保持正向
      if ((obj as any).getObjects) {
        (obj as fabric.Group).getObjects().forEach(inner => {
          if (inner.type === 'text' || inner.type === 'i-text') {
            inner.set('angle', -newAngle);
          }
        });
      }
      obj.setCoords();
    });
    fc.renderAll();
    onStateChange();
  };

  const handleShift = (dx: number, dy: number) => {
    const fc = fabricRef.current; if (!fc) return;
    onBeforeChange();
    const cfg = configRef.current;
    cfg.startX += dx; cfg.startY += dy;
    fc.getObjects().forEach(obj => {
      obj.set({ left: obj.left! + dx, top: obj.top! + dy });
      if ((obj as any)._startLeft !== undefined) {
        (obj as any)._startLeft += dx;
        (obj as any)._startTop += dy;
      }
      obj.setCoords();
    });
    fc.requestRenderAll();
    onStateChange();
  };

  /* ====== 學生座位操作 ====== */
  const handleAutoSeat = () => {
    const fc = fabricRef.current; if (!fc) return;
    onBeforeChange();
    const keys = Object.keys(studentMap).sort((a, b) => parseInt(a) - parseInt(b));
    const seats = fc.getObjects()
      .filter(o => (o as any).isStudent && !(o as any).isFreeSeat)
      .sort((a, b) => (a.top! - b.top!) || (a.left! - b.left!));

    let si = 0;
    seats.forEach(seat => {
      const curId = (seat as any).studentId;
      const isOccupied = placedRef.current.has(curId) && studentMap[curId];
      if (!isOccupied && si < keys.length) {
        while (si < keys.length && placedRef.current.has(keys[si])) si++;
        if (si < keys.length) {
          const sId = keys[si];
          refreshSeatLabel(seat as fabric.Group, sId, studentMap);
          (seat as any).studentId = sId;
          placedRef.current.add(sId);
          si++;
        }
      }
    });
    fc.renderAll();
    forceRefresh();
    onStateChange();
  };

  const handleRandomize = () => {
    const fc = fabricRef.current; if (!fc) return;
    onBeforeChange();
    const allIds = Object.keys(studentMap).sort(() => Math.random() - 0.5);
    if (allIds.length === 0) { alert('無學生名單'); return; }
    const seats = fc.getObjects().filter(o => (o as any).isStudent);
    placedRef.current.clear();

    seats.forEach((seat, i) => {
      if (i < allIds.length) {
        const sId = allIds[i];
        refreshSeatLabel(seat as fabric.Group, sId, studentMap);
        (seat as any).studentId = sId;
        placedRef.current.add(sId);
      } else {
        const textObj = (seat as fabric.Group).getObjects()[1] as fabric.IText;
        if ((seat as any).isFreeSeat) { textObj.set('text', '自由座'); (seat as any).studentId = ''; }
        else { textObj.set('text', ''); (seat as any).studentId = ''; }
      }
    });
    fc.renderAll();
    forceRefresh();
    onStateChange();
  };

  /* 名單拖放到畫布 */
  const handleCanvasDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    const fc = fabricRef.current; if (!fc) return;
    const studentId = e.dataTransfer.getData('studentId');
    if (!studentId) return;
    onBeforeChange();

    const canvasEl = canvasElRef.current!;
    const rect = canvasEl.getBoundingClientRect();
    const px = e.clientX - rect.left;
    const py = e.clientY - rect.top;

    // 找最近格線
    const slot = findNearestSlot(px, py, fc);
    if (slot) {
      // 找已在該格線上的座位
      let existing: fabric.FabricObject | null = null;
      fc.getObjects().forEach(o => {
        if ((o as any).isStudent && Math.sqrt((o.left! - slot.x) ** 2 + (o.top! - slot.y) ** 2) < 30) {
          existing = o;
        }
      });
      if (existing) {
        if ((existing as any).studentId) placedRef.current.delete((existing as any).studentId);
        (existing as any).studentId = studentId;
        refreshSeatLabel(existing as fabric.Group, studentId, studentMap);
        placedRef.current.add(studentId);
      } else {
        const cfg = configRef.current;
        const desk = buildSeatGroup(studentId, slot.x, slot.y, cfg.seatWidth, cfg.seatHeight, '#FFECB3', studentMap);
        refreshSeatLabel(desk, studentId, studentMap);
        placedRef.current.add(studentId);
        fc.add(desk);
      }
    }

    fc.renderAll();
    forceRefresh();
    onStateChange();
  }, [studentMap, onBeforeChange, onStateChange, forceRefresh]);

  /* 換色（僅分組模式） */
  const applyColor = useCallback((color: string) => {
    const fc = fabricRef.current; if (!fc) return;
    const active = fc.getActiveObject();
    if (!active) return;
    if ((active as any).type === 'activeSelection') {
      (active as fabric.ActiveSelection).forEachObject(obj => {
        if ((obj as any).isStudent) (obj as fabric.Group).getObjects()[0].set('fill', color);
      });
    } else if ((active as any).isStudent) {
      (active as fabric.Group).getObjects()[0].set('fill', color);
    }
    fc.renderAll();
    onStateChange();
  }, [onStateChange]);

  /* ====== Imperative API ====== */
  useImperativeHandle(ref, () => ({
    getCanvasInstance: () => fabricRef.current,
    getCanvasJSON: () => {
      const fc = fabricRef.current;
      if (!fc) return null;
      return fc.toJSON(['studentId', 'isStudent', 'isGridLine', 'isBlackboard', 'isTeacherDesk', 'isFreeSeat', '_startLeft', '_startTop'] as any);
    },
    loadCanvasJSON: (json: any, callback?: () => void) => {
      const fc = fabricRef.current; if (!fc) return;
      fc.loadFromJSON(json).then(() => { fc.renderAll(); callback?.(); });
    },
    getConfig: () => ({ ...configRef.current }),
    setConfig: (c: SeatGridConfig) => {
      configRef.current = { ...c };
      setRows(c.rows); setCols(c.cols);
      setSeatSize(c.seatWidth); setGapXVal(c.gapX); setGapYVal(c.gapY);
    },
    getPlacedSet: () => new Set(placedRef.current),
    setPlacedSet: (s: Set<string>) => { placedRef.current = new Set(s); forceRefresh(); },
    generateGrid,
    toDataURL: () => {
      const fc = fabricRef.current;
      if (!fc) return '';
      // 隱藏格線
      fc.getObjects().forEach(o => { if ((o as any).isGridLine) o.set('opacity', 0); });
      fc.renderAll();
      const url = fc.toDataURL({ format: 'jpeg', quality: 0.9 } as any);
      fc.getObjects().forEach(o => { if ((o as any).isGridLine) o.set('opacity', 1); });
      fc.renderAll();
      return url;
    },
  }), [generateGrid, forceRefresh]);

  /* ====== 計算未入座名單 ====== */
  const unplacedStudents = Object.keys(studentMap)
    .filter(id => !placedRef.current.has(id))
    .sort((a, b) => parseInt(a) - parseInt(b));

  /* ====== Helper: compute range slider percentage ====== */
  const rangePct = (val: number, min: number, max: number) => {
    return { '--range-pct': `${((val - min) / (max - min)) * 100}%` } as React.CSSProperties;
  };

  /* ====== Render ====== */
  // refreshKey 只用來觸發 re-render（讓 unplacedStudents 重算），
  // 不可放在 key 上，否則會導致 canvas DOM 被銷毀重建
  void refreshKey;
  return (
    <div className="flex gap-4 h-full">
      {/* ── 左側控制區 ── */}
      <div className={`mgmt-left-panel relative z-[60] shrink-0 flex flex-col gap-3 p-4 overflow-y-auto text-xs transition-all duration-300 ${isConfigCollapsed ? 'w-16' : 'w-52'}`}>

        {/* 配置區塊 */}
        <div className={`mgmt-section-label ${isConfigCollapsed ? 'justify-center' : 'justify-between'}`}>
          {!isConfigCollapsed && (
            <div className="flex items-center gap-2">
              <div className="mgmt-section-icon" style={{ background: 'linear-gradient(135deg, rgba(184,134,11,0.15), rgba(184,134,11,0.06))', color: 'var(--m-gold)' }}>📐</div>
              <span className="mgmt-heading font-bold text-xs" style={{ color: 'var(--m-gold)' }}>座位配置</span>
            </div>
          )}
          <button
            className="mgmt-btn-ghost w-7 h-7 p-0 text-sm leading-none flex items-center justify-center"
            onClick={() => setIsConfigCollapsed(prev => !prev)}
            title={isConfigCollapsed ? '向右展開座位配置' : '向左收合座位配置'}
            aria-label={isConfigCollapsed ? '展開座位配置與教室元件' : '收合座位配置與教室元件'}
          >
            {isConfigCollapsed ? '▶' : '◀'}
          </button>
        </div>
        {!isConfigCollapsed && (
          <>
            <div className="mgmt-control-card">
              <div className="grid grid-cols-2 gap-2 mb-2.5">
                <div>
                  <label className="block mb-1" style={{ color: 'var(--m-text-muted)', fontSize: '0.6rem', letterSpacing: '0.05em' }}>直排數</label>
                  <input type="number" className="mgmt-input w-full text-xs text-center" value={rows} onChange={e => setRows(+e.target.value || 5)} />
                </div>
                <div>
                  <label className="block mb-1" style={{ color: 'var(--m-text-muted)', fontSize: '0.6rem', letterSpacing: '0.05em' }}>橫列數</label>
                  <input type="number" className="mgmt-input w-full text-xs text-center" value={cols} onChange={e => setCols(+e.target.value || 6)} />
                </div>
              </div>
            </div>
            <button className="mgmt-btn-primary w-full py-2.5 text-xs tracking-wider" onClick={generateGrid}>🪄 生成座位</button>

            {/* 滑桿 */}
            <div className="mgmt-control-card space-y-3">
              {[
                { label: '座位大小', value: seatSize, min: 50, max: 150, set: setSeatSize },
                { label: '↔ 橫向間距', value: gapXVal, min: 60, max: 200, set: setGapXVal },
                { label: '↕ 縱向間距', value: gapYVal, min: 40, max: 200, set: setGapYVal },
              ].map(s => (
                <div key={s.label}>
                  <div className="flex justify-between mb-1" style={{ color: 'var(--m-text-secondary)', fontSize: '0.6rem' }}>
                    <span>{s.label}</span>
                    <span className="tabular-nums font-bold px-1.5 py-0.5 rounded-md" style={{ color: 'var(--m-coral)', background: 'rgba(212,101,76,0.06)', fontSize: '0.6rem' }}>{s.value}</span>
                  </div>
                  <input type="range" className="w-full" min={s.min} max={s.max} value={s.value}
                    style={rangePct(s.value, s.min, s.max)}
                    onChange={e => s.set(+e.target.value)} />
                </div>
              ))}
            </div>

            {/* D-pad */}
            <div className="text-center mb-1" style={{ color: 'var(--m-text-muted)', fontSize: '0.6rem', letterSpacing: '0.05em' }}>全體位移</div>
            <div className="mgmt-dpad-container">
              {[
                { pos: 1, icon: '▲', dx: 0, dy: -20 },
                { pos: 3, icon: '◀', dx: -20, dy: 0 },
                { pos: 4, icon: '▼', dx: 0, dy: 20 },
                { pos: 5, icon: '▶', dx: 20, dy: 0 },
              ].map(d => (
                <button key={d.pos} className="mgmt-dpad-btn mgmt-tooltip" data-tip={d.dx ? (d.dx > 0 ? '右移' : '左移') : (d.dy! > 0 ? '下移' : '上移')}
                  style={{ gridColumn: d.pos === 1 || d.pos === 4 ? '2' : undefined }}
                  onClick={() => handleShift(d.dx, d.dy)}>
                  {d.icon}
                </button>
              ))}
            </div>

            <div className="mgmt-glow-line" />
            <div className="mgmt-section-label">
              <div className="mgmt-section-icon" style={{ background: 'linear-gradient(135deg, rgba(212,101,76,0.15), rgba(212,101,76,0.06))', color: 'var(--m-coral)' }}>🛠️</div>
              <span className="mgmt-heading font-bold text-xs" style={{ color: 'var(--m-gold)' }}>教室元件</span>
            </div>

            <div className="grid grid-cols-2 gap-2">
              {[
                { icon: '👩‍🏫', label: '講桌', onClick: handleAddTeacherDesk, bg: 'rgba(161,136,127,0.08)', fg: '#8D6E63' },
                { icon: '📝', label: '黑板', onClick: handleAddBlackboard, bg: 'var(--m-elevated)', fg: 'var(--m-text-secondary)' },
                { icon: '🚪', label: '門', onClick: handleAddDoor, bg: 'rgba(184,134,11,0.06)', fg: 'var(--m-gold)' },
                { icon: '📦', label: '物體', onClick: handleAddCustom, bg: 'rgba(90,158,124,0.06)', fg: 'var(--m-sage)' },
              ].map(t => (
                <button key={t.label} className="mgmt-tool-tile"
                  style={{ background: t.bg, color: t.fg }}
                  onClick={t.onClick}>
                  <span className="tile-icon">{t.icon}</span>
                  <span>{t.label}</span>
                </button>
              ))}
            </div>
            <button className="mgmt-tool-tile w-full flex-row! justify-center! gap-2!"
              style={{ background: 'transparent', color: 'var(--m-coral)', border: '1.5px dashed rgba(212,101,76,0.2)', borderRadius: '14px', padding: '8px' }}
              onClick={handleAddFreeSeat}>
              <span className="tile-icon">✨</span>
              <span className="font-bold">自由座位</span>
            </button>

            <div className="mgmt-glow-line" />

            {/* 操作 */}
            <div className="flex flex-col gap-2">
              <button className="mgmt-btn-secondary py-2 text-xs rounded-xl flex items-center justify-center gap-1.5"
                onClick={handleRotate90}>🔄 旋轉 90°</button>
              <div className="grid grid-cols-2 gap-2">
                <button className="mgmt-btn-danger py-2 text-[11px] rounded-xl" onClick={handleDeleteSelected}>🗑️ 刪除</button>
                <button className="mgmt-btn-danger py-2 text-[11px] rounded-xl" onClick={handleClearAll}>♻️ 清空</button>
              </div>
            </div>

            {/* 分組模式色盤(保留但不常顯示) */}
            {mode === 'group' && (
              <>
                <hr className="mgmt-divider" />
                <span className="mgmt-heading font-bold text-xs" style={{ color: 'var(--m-gold)' }}>🎨 換色</span>
                <div className="flex flex-wrap gap-1 justify-center">
                  {PALETTE_COLORS.map(c => (
                    <button key={c} className="w-6 h-6 rounded hover:scale-125 transition" style={{ backgroundColor: c, border: '1px solid var(--m-border-light)' }} onClick={() => applyColor(c)} />
                  ))}
                </div>
              </>
            )}
          </>
        )}
      </div>

      {/* ── 中央畫布 ── */}
      <div className="flex-1 flex items-center justify-center overflow-auto">
        <div
          className="mgmt-canvas-wrap relative inline-block"
          onDrop={handleCanvasDrop}
          onDragOver={e => e.preventDefault()}
        >
          {/* 角落裝飾 */}
          <div className="mgmt-canvas-corner mgmt-canvas-corner--tl" />
          <div className="mgmt-canvas-corner mgmt-canvas-corner--tr" />
          <div className="mgmt-canvas-corner mgmt-canvas-corner--bl" />
          <div className="mgmt-canvas-corner mgmt-canvas-corner--br" />

          <canvas ref={canvasElRef} width={800} height={600} style={{ position: 'relative', zIndex: 2 }} />

          {/* 浮水印 */}
          <div className="absolute top-3 left-4 text-[9px] font-bold tracking-[0.25em] select-none pointer-events-none"
               style={{ color: 'rgba(62,39,35,0.08)', zIndex: 3, fontFamily: 'monospace' }}>
            CLASSROOM LAYOUT
          </div>

          {/* 空畫布引導 */}
          {Object.keys(studentMap).length === 0 && (
            <div className="mgmt-empty-canvas">
              <span className="empty-icon">🏫</span>
              <span className="empty-title">開始排座位</span>
              <span className="empty-sub">請先設定排列數並按「生成座位」</span>
            </div>
          )}
        </div>
      </div>

      {/* ── 右側學生名單 ── */}
      <div className={`mgmt-right-panel shrink-0 flex flex-col gap-2 p-3 overflow-hidden text-xs transition-all duration-300 ${isStudentListCollapsed ? 'w-16' : 'w-48'}`} style={{ height: 600 }}>
        <div className="mgmt-panel-header">
          <div className="flex items-center justify-center gap-1.5">
            <h6 className="mgmt-heading font-bold text-sm flex items-center justify-center gap-1.5" style={{ color: 'var(--m-gold)' }}>
              📋 學生名單
            </h6>
            <button
              className="mgmt-btn-ghost px-2 py-0.5 text-[11px]"
              onClick={() => setIsStudentListCollapsed(prev => !prev)}
              title={isStudentListCollapsed ? '向左展開學生名單' : '向右收合學生名單'}
            >
              {isStudentListCollapsed ? '◀ 展開' : '收合 ▶'}
            </button>
          </div>
          {!isStudentListCollapsed && (
            <p className="text-[9px] mt-1" style={{ color: 'var(--m-text-muted)' }}>拖曳到座位或使用自動入座</p>
          )}
        </div>

        {!isStudentListCollapsed && (
          <>
            <div className="space-y-1.5">
              <button className="mgmt-btn-primary w-full py-1.5 text-xs" onClick={handleAutoSeat}>⚡ 自動入座</button>
              <button className="mgmt-btn-sage w-full py-1.5 text-xs" onClick={handleRandomize}>🎲 隨機分配</button>
              <button className="mgmt-btn-ghost w-full py-1.5 text-xs" onClick={() => setShowBatchPaste(!showBatchPaste)}>
                {showBatchPaste ? '收起' : '📋 批次貼上'}
              </button>

              {showBatchPaste && (
                <div className="p-2.5 rounded-xl" style={{ border: '1px dashed var(--m-coral)', background: 'rgba(212,101,76,0.03)' }}>
                  <p className="text-[9px] mb-1.5" style={{ color: 'var(--m-text-muted)' }}>一行一位（座號+姓名 或 僅姓名）</p>
                  <textarea
                    className="mgmt-input w-full text-xs"
                    rows={4}
                    value={batchText}
                    onChange={e => setBatchText(e.target.value)}
                    placeholder={"01 王小明\n02 李大同\n陳小美"}
                  />
                  <button className="mgmt-btn-primary w-full py-1.5 mt-1.5 text-xs"
                    onClick={() => {
                      const event = new CustomEvent('batchImport', { detail: batchText });
                      window.dispatchEvent(event);
                      setBatchText('');
                      setShowBatchPaste(false);
                    }}>
                    確認匯入
                  </button>
                </div>
              )}
            </div>

            <div className="flex-1 overflow-y-auto space-y-1 mt-1">
              {unplacedStudents.length === 0 ? (
                <div className="mgmt-celebrate flex flex-col items-center justify-center h-full gap-3 py-8 rounded-xl">
                  <span className="text-3xl" style={{ animation: 'mgmtFloat 3s ease-in-out infinite' }}>🎉</span>
                  <span className="mgmt-heading font-bold text-sm" style={{ color: 'var(--m-sage)' }}>全員已就座</span>
                  <span className="text-[9px]" style={{ color: 'var(--m-text-muted)' }}>太棒了！</span>
                </div>
              ) : (
                <>
                  <div className="text-center mb-1.5">
                    <span className="mgmt-count-badge">
                      待入座 {unplacedStudents.length} 人
                    </span>
                  </div>
                  {unplacedStudents.map(id => {
                    const name = studentMap[id];
                    const display = parseInt(id) >= 1000 ? name : (parseInt(id) < 10 ? `0${id} ${name}` : `${id} ${name}`);
                    return (
                      <div
                        key={id}
                        draggable
                        onDragStart={e => { e.dataTransfer.setData('studentId', id); e.dataTransfer.setData('text/plain', display); }}
                        className="mgmt-student-card"
                      >
                        {display}
                      </div>
                    );
                  })}
                </>
              )}
            </div>
          </>
        )}

        {isStudentListCollapsed && (
          <div className="flex-1 flex items-center justify-center text-center">
            <span className="mgmt-count-badge">待入座 {unplacedStudents.length}</span>
          </div>
        )}
      </div>
    </div>
  );
});

SeatCanvas.displayName = 'SeatCanvas';
export default SeatCanvas;
