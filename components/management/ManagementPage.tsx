/**
 * ManagementPage：班級經營助手「管理」分頁主元件
 * 包含：設定工具列、三個分頁（排座位、排幹部、安排掃區）
 * 支援：Undo、localStorage 自動儲存、匯出匯入
 */
import React, { useState, useRef, useCallback, useEffect } from 'react';
import {
  Settings, ChevronDown, Undo2, Download, Upload,
  FileSpreadsheet, FileText, FileDown, RotateCcw,
} from 'lucide-react';
import SeatCanvas, { type SeatCanvasRef } from './SeatCanvas';
import CadresPanel, { DEFAULT_CADRES } from './CadresPanel';
import CleaningPanel, { DEFAULT_CLEANING } from './CleaningPanel';
import { useUndoHistory } from '../../hooks/useUndoHistory';
import { useAutoSave } from '../../hooks/useAutoSave';
import type { ManagementTab, CadreEntry, CleaningTask, ManagementSaveData, SeatGridConfig } from '../../types/management';
import {
  downloadSampleExcel, importExcel, exportToWord, exportToExcel,
  downloadConfigJSON, loadConfigJSON,
} from '../../utils/exportUtils';

/* ====== 學生名單初始值（從主系統帶入或空） ====== */
interface ManagementPageProps {
  /** 從主系統傳入現有的學生名單（座號→姓名），可選 */
  initialStudentMap?: Record<string, string>;
}

const ManagementPage: React.FC<ManagementPageProps> = ({ initialStudentMap }) => {
  /* ====== State ====== */
  const [activeTab, setActiveTab] = useState<ManagementTab>('seats');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [studentMap, setStudentMap] = useState<Record<string, string>>(initialStudentMap || {});
  const [cadreData, setCadreData] = useState<CadreEntry[]>([...DEFAULT_CADRES]);
  const [cleaningTasks, setCleaningTasks] = useState<CleaningTask[]>([...DEFAULT_CLEANING]);
  const [manualCounter, setManualCounter] = useState(1000);

  const settingsBtnRef = useRef<HTMLDivElement>(null);
  const excelInputRef = useRef<HTMLInputElement>(null);
  const jsonInputRef = useRef<HTMLInputElement>(null);

  /* Canvas refs */
  const mainCanvasRef = useRef<SeatCanvasRef>(null);

  /* ====== Undo Histories ====== */
  const seatUndo = useUndoHistory<any>();
  const cadreUndo = useUndoHistory<CadreEntry[]>();
  const cleanUndo = useUndoHistory<CleaningTask[]>();

  /* ====== AutoSave ====== */
  const { triggerSave, saveNow, loadSaved, clearSaved, showSaved } = useAutoSave();

  /** 收集完整狀態用於儲存 */
  const collectSaveData = useCallback((): ManagementSaveData => ({
    studentMap,
    mainCanvasJSON: mainCanvasRef.current?.getCanvasJSON() || null,
    placedMain: Array.from(mainCanvasRef.current?.getPlacedSet() || []),
    cadreData,
    cleaningTasks,
    mainConfig: mainCanvasRef.current?.getConfig() || { rows: 5, cols: 6, startX: 0, startY: 0, seatWidth: 90, seatHeight: 54, gapX: 110, gapY: 80 },
  }), [studentMap, cadreData, cleaningTasks]);

  /** 觸發自動儲存 */
  const triggerAutoSave = useCallback(() => {
    triggerSave(collectSaveData);
  }, [triggerSave, collectSaveData]);

  /* ====== 從 localStorage 還原 ====== */
  useEffect(() => {
    let isAlive = true;

    const hydrateSavedData = async () => {
      const saved = await loadSaved() as ManagementSaveData | null;
      if (!saved || !isAlive) return;

      if (saved.studentMap) setStudentMap(saved.studentMap);
      if (saved.cadreData) setCadreData(saved.cadreData);
      if (saved.cleaningTasks) setCleaningTasks(saved.cleaningTasks);

      // 延遲載入 canvas（等待 ref mount）
      setTimeout(() => {
        if (!isAlive) return;
        if (saved.mainCanvasJSON && mainCanvasRef.current) {
          if (saved.mainConfig) mainCanvasRef.current.setConfig(saved.mainConfig);
          mainCanvasRef.current.loadCanvasJSON(saved.mainCanvasJSON, () => {
            if (saved.placedMain) mainCanvasRef.current?.setPlacedSet(new Set(saved.placedMain));
          });
        }
      }, 300);
    };

    hydrateSavedData();

    return () => {
      isAlive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* ====== 監聽批次匯入事件 ====== */
  useEffect(() => {
    const handler = (e: Event) => {
      const text = (e as CustomEvent).detail as string;
      if (!text) return;
      const lines = text.split('\n').filter(l => l.trim());
      let cnt = manualCounter;
      const newMap = { ...studentMap };
      lines.forEach(line => {
        const m = line.trim().match(/^(\d+)[\s\t.,、]+(.+)$/);
        if (m) {
          newMap[m[1]] = m[2].trim();
        } else if (!/^\d+$/.test(line.trim())) {
          newMap[(cnt++).toString()] = line.trim();
        }
      });
      setManualCounter(cnt);
      setStudentMap(newMap);
      triggerAutoSave();
      alert(`已匯入 ${lines.length} 筆資料`);
    };
    window.addEventListener('batchImport', handler);
    return () => window.removeEventListener('batchImport', handler);
  }, [studentMap, manualCounter, triggerAutoSave]);

  /* ====== 點擊外部關閉設定選單 ====== */
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (settingsBtnRef.current && !settingsBtnRef.current.contains(e.target as Node)) setSettingsOpen(false);
    };
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, []);

  /* ====== Undo 處理 ====== */
  const handleSeatBeforeChange = useCallback(() => {
    seatUndo.pushState({
      canvas: mainCanvasRef.current?.getCanvasJSON(),
      placed: Array.from(mainCanvasRef.current?.getPlacedSet() || []),
      config: mainCanvasRef.current?.getConfig(),
    });
  }, [seatUndo]);

  const handleUndo = useCallback(() => {
    if (activeTab === 'seats') {
      const state = seatUndo.popState();
      if (!state) { alert('無更早紀錄'); return; }
      if (state.config) mainCanvasRef.current?.setConfig(state.config);
      mainCanvasRef.current?.loadCanvasJSON(state.canvas, () => {
        mainCanvasRef.current?.setPlacedSet(new Set(state.placed));
        triggerAutoSave();
      });
    } else if (activeTab === 'cadres') {
      const state = cadreUndo.popState();
      if (!state) { alert('無更早紀錄'); return; }
      setCadreData(state);
      triggerAutoSave();
    } else if (activeTab === 'cleaning') {
      const state = cleanUndo.popState();
      if (!state) { alert('無更早紀錄'); return; }
      setCleaningTasks(state);
      triggerAutoSave();
    }
  }, [activeTab, seatUndo, cadreUndo, cleanUndo, triggerAutoSave]);

  /* ====== 設定選單動作 ====== */
  const handleResetSystem = () => {
    if (confirm('⚠️ 確定要清除所有資料並恢復預設狀態嗎？')) {
      clearSaved();
      location.reload();
    }
  };

  const handleDownloadConfig = () => {
    const data = collectSaveData();
    downloadConfigJSON(data);
    setSettingsOpen(false);
  };

  const handleLoadConfig = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const data = await loadConfigJSON(file);
      setStudentMap(data.studentMap || {});
      setCadreData(data.cadreData || DEFAULT_CADRES);
      setCleaningTasks(data.cleaningTasks || DEFAULT_CLEANING);

      setTimeout(() => {
        if (data.mainCanvasJSON && mainCanvasRef.current) {
          if (data.mainConfig) mainCanvasRef.current.setConfig(data.mainConfig);
          mainCanvasRef.current.loadCanvasJSON(data.mainCanvasJSON, () => {
            mainCanvasRef.current?.setPlacedSet(new Set(data.placedMain || []));
          });
        }
      }, 300);

      saveNow(data);
      alert('讀取成功！');
    } catch {
      alert('讀取失敗，請確認檔案格式');
    }
    e.target.value = '';
    setSettingsOpen(false);
  };

  const handleImportExcel = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const map = await importExcel(file);
      setStudentMap(map);
      setTimeout(() => {
        mainCanvasRef.current?.generateGrid();
      }, 100);
      triggerAutoSave();
      alert('匯入完成！');
    } catch {
      alert('匯入失敗');
    }
    e.target.value = '';
    setSettingsOpen(false);
  };

  const handleExportWord = async () => {
    const imgURL = mainCanvasRef.current?.toDataURL() || '';
    await exportToWord(imgURL, cadreData, cleaningTasks);
    setSettingsOpen(false);
  };

  const handleExportExcel = () => {
    const fc = mainCanvasRef.current?.getCanvasInstance();
    const texts = fc
      ? fc.getObjects().filter((o: any) => o.isStudent).sort((a: any, b: any) => (a.top - b.top) || (a.left - b.left))
          .map((o: any) => {
            const items = o.getObjects?.();
            return items?.[1]?.text?.replace('\n', ' ') || '';
          })
      : [];
    exportToExcel(texts, cadreData, cleaningTasks);
    setSettingsOpen(false);
  };

  /* ====== Tab 定義 ====== */
  const tabs: { key: ManagementTab; label: string; icon: string }[] = [
    { key: 'seats', label: '排座位', icon: '🪑' },
    { key: 'cadres', label: '排幹部', icon: '🎖️' },
    { key: 'cleaning', label: '安排掃區', icon: '🧹' },
  ];

  /* ====== Render ====== */
  return (
    <div className="mgmt-theme flex flex-col h-full rounded-2xl p-5">
      <div className="mgmt-stagger flex flex-col h-full">
        {/* ── 頂部工具列 ── */}
        <div className="relative z-[120] flex items-center justify-between mb-5">
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl flex items-center justify-center text-lg"
                   style={{ background: 'linear-gradient(135deg, var(--m-coral), #C4553E)', boxShadow: '0 4px 20px rgba(212,101,76,0.25)' }}>
                🏫
              </div>
              <div>
                <h3 className="mgmt-heading text-xl font-bold tracking-wide leading-tight" style={{ color: 'var(--m-text)' }}>
                  班級管理
                </h3>
                <p className="text-[10px] leading-tight tracking-wider" style={{ color: 'var(--m-text-muted)' }}>座位 · 幹部 · 掃區</p>
              </div>
            </div>
            {showSaved && (
              <span className="text-xs font-bold px-3 py-1 rounded-full animate-pulse"
                    style={{ color: 'var(--m-sage)', background: 'rgba(90,158,124,0.08)', border: '1px solid rgba(90,158,124,0.15)' }}>
                ✓ 已儲存
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button className="mgmt-btn-ghost flex items-center gap-1.5 text-sm" onClick={handleUndo}>
              <Undo2 size={14} /> 上一步
            </button>

            <div className="relative z-[130]" ref={settingsBtnRef}>
              <button
                onClick={() => setSettingsOpen(!settingsOpen)}
                className={`mgmt-btn-ghost flex items-center gap-2 text-sm ${settingsOpen ? 'mgmt-btn-ghost--active' : ''}`}
              >
                <Settings size={15} className={`transition-transform duration-500 ${settingsOpen ? 'rotate-90' : ''}`} />
                設定
                <ChevronDown size={12} className={`transition-transform duration-300 ${settingsOpen ? 'rotate-180' : ''}`} />
              </button>

              {settingsOpen && (
                <div className="mgmt-dropdown absolute right-0 mt-2 w-60 rounded-2xl p-2 z-[140] flex flex-col gap-0.5">
                  <DropItem icon={<RotateCcw size={15} />} accent="vermillion" label="重置系統" onClick={handleResetSystem} />
                  <DropItem icon={<Download size={15} />} accent="gold" label="下載設定（JSON）" onClick={handleDownloadConfig} />
                  <DropItem icon={<Upload size={15} />} accent="gold" label="讀取設定（JSON）" onClick={() => jsonInputRef.current?.click()} />
                  <hr className="mgmt-divider my-1" />
                  <DropItem icon={<FileDown size={15} />} accent="sage" label="下載範例 Excel" onClick={() => { downloadSampleExcel(); setSettingsOpen(false); }} />
                  <DropItem icon={<FileSpreadsheet size={15} />} accent="sage" label="匯入名單（Excel）" onClick={() => excelInputRef.current?.click()} />
                  <hr className="mgmt-divider my-1" />
                  <DropItem icon={<FileText size={15} />} accent="coral" label="匯出 Word" onClick={handleExportWord} />
                  <DropItem icon={<FileSpreadsheet size={15} />} accent="coral" label="匯出 Excel" onClick={handleExportExcel} />
                </div>
              )}
            </div>
          </div>

          <input ref={excelInputRef} type="file" accept=".xlsx,.xls" className="hidden" onChange={handleImportExcel} />
          <input ref={jsonInputRef} type="file" accept=".json" className="hidden" onChange={handleLoadConfig} />
        </div>

        {/* ── 分頁 Tab ── */}
        <div className="flex gap-1.5 mb-5 p-1.5 rounded-2xl" style={{ background: 'var(--m-surface)', border: '1px solid var(--m-border)', boxShadow: 'inset 0 1px 4px rgba(0,0,0,0.05)' }}>
          {tabs.map(tab => {
            const isActive = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                onClick={() => setActiveTab(tab.key)}
                className="mgmt-tab-pill flex-1 py-2.5 text-sm font-bold rounded-xl transition-all duration-300"
                style={{
                  color: isActive ? '#fff' : 'var(--m-text-muted)',
                  background: isActive ? 'linear-gradient(135deg, var(--m-coral), #C4553E)' : 'transparent',
                  boxShadow: isActive ? '0 4px 20px rgba(212,101,76,0.25)' : 'none',
                  transform: isActive ? 'scale(1)' : 'scale(0.97)',
                  letterSpacing: isActive ? '0.08em' : '0.04em',
                }}
              >
                <span className="mr-1.5" style={{ filter: isActive ? 'drop-shadow(0 1px 2px rgba(0,0,0,0.2))' : 'none' }}>{tab.icon}</span>{tab.label}
              </button>
            );
          })}
        </div>

        {/* ── 分頁內容 ── */}
        <div className="relative z-0 flex-1 overflow-auto">
          {activeTab === 'seats' && (
            <SeatCanvas ref={mainCanvasRef} mode="main" studentMap={studentMap}
              onBeforeChange={handleSeatBeforeChange} onStateChange={triggerAutoSave} />
          )}
          {activeTab === 'cadres' && (
            <CadresPanel cadreData={cadreData} setCadreData={setCadreData} studentMap={studentMap}
              onBeforeChange={() => cadreUndo.pushState([...cadreData])} onAfterChange={triggerAutoSave} />
          )}
          {activeTab === 'cleaning' && (
            <CleaningPanel tasks={cleaningTasks} setTasks={setCleaningTasks} studentMap={studentMap}
              onBeforeChange={() => cleanUndo.pushState([...cleaningTasks])} onAfterChange={triggerAutoSave} />
          )}
        </div>
      </div>
    </div>
  );
};

/* ====== 小工具：下拉選單項目 ====== */
const DropItem: React.FC<{ icon: React.ReactNode; accent: string; label: string; onClick: () => void }> = ({ icon, accent, label, onClick }) => (
  <button onClick={onClick} className="mgmt-menu-item flex items-center gap-3 px-3 py-2 rounded-xl text-left transition-all">
    <div className={`p-1.5 rounded-lg mgmt-icon-${accent}`}>{icon}</div>
    <span className="font-bold text-sm" style={{ color: 'var(--m-text)' }}>{label}</span>
  </button>
);

export default ManagementPage;
