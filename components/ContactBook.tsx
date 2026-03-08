import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  Calendar as CalendarIcon,
  Download,
  Plus,
  Trash2,
  LayoutTemplate,
  X,
  Check,
  Type,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  PanelRightOpen,
  PanelRightClose
} from 'lucide-react';

// ============================================================
// Types
// ============================================================
interface HomeworkItem {
  id: string;
  text: string;
  size: number;
}

interface DailyData {
  items: HomeworkItem[];
}

const HORIZONTAL_CLASS = 'horizontal-in-vertical';
const ROTATE_CLASS = 'force-rotate';

// ============================================================
// Constants
// ============================================================
const DEFAULT_TEMPLATES: Record<string, string[]> = {
  "國語文": ["國習 L__", "國語習作 p.__-__", "甲本 p.__-__", "生字本 L__", "語詞本 L__", "國練 第__回", "圈詞 L__ 寫__遍", "背書 L__", "默書 L__", "日記", "閱讀心得"],
  "數學": ["數習 p.__-__", "數練 第__回", "數作 p.__-__", "計算練習本 p.__", "數卷訂簽", "應用題 x__"],
  "英語": ["英習 U__", "英聽", "單字 U__ 寫__遍", "背單字 U__", "句型練習 x__", "課文朗讀 U__"],
  "社會自然": ["社習 p.__-__", "自習 p.__-__", "社卷訂簽", "自卷訂簽", "學習單", "報告：__", "觀察紀錄：__"],
  "通用": ["考卷訂簽", "複習 L__-__", "預習 L__", "發回條", "帶__", "做家事", "運動30分鐘", "親子共讀"]
};

/** 文字顏色選項 */
const TEXT_COLOR_OPTIONS = [
  { value: "#f5f5dc", label: "米白", swatch: "#f5f5dc" },
  { value: "#ffffff", label: "純白", swatch: "#ffffff" },
  { value: "#ffd54f", label: "暖黃", swatch: "#ffd54f" },
  { value: "#90caf9", label: "淡藍", swatch: "#90caf9" },
  { value: "#ff8a80", label: "珊瑚紅", swatch: "#ff8a80" },
  { value: "#a5d6a7", label: "淡綠", swatch: "#a5d6a7" },
];

// ============================================================
// useStickyState — localStorage 持久化 Hook
// ============================================================
const useStickyState = <T,>(key: string, defaultValue: T): [T, React.Dispatch<React.SetStateAction<T>>] => {
  const [value, setValue] = useState<T>(() => {
    try {
      const v = window.localStorage.getItem(key);
      return v !== null ? JSON.parse(v) : defaultValue;
    } catch { return defaultValue; }
  });
  useEffect(() => {
    try { window.localStorage.setItem(key, JSON.stringify(value)); } catch {}
  }, [key, value]);
  return [value, setValue];
};

// Auto-wrap mixed ASCII/page tokens so vertical text keeps compact readable chunks.
// Keep range separators (like ~) outside horizontal chunks to avoid over-long single-line blocks.
const AUTO_HORIZONTAL_TOKEN_RE = /([A-Za-z0-9]+(?:[.:\-/][A-Za-z0-9]+)*)/g;

const shouldWrapHorizontalToken = (token: string) => {
  return /[A-Za-z]/.test(token) || /[.:~\-/]/.test(token) || /\d{2,}/.test(token);
};

const appendTextWithRotatedTilde = (frag: DocumentFragment, text: string) => {
  if (!/[~～]/.test(text)) {
    frag.appendChild(document.createTextNode(text));
    return;
  }

  for (const ch of text) {
    if (ch === '~' || ch === '～') {
      const span = document.createElement('span');
      span.className = ROTATE_CLASS;
      span.textContent = ch;
      frag.appendChild(span);
    } else {
      frag.appendChild(document.createTextNode(ch));
    }
  }
};

const autoFormatHomeworkHTML = (html: string): string => {
  const container = document.createElement('div');
  container.innerHTML = html;

  const walk = (node: Node) => {
    if (node.nodeType === Node.TEXT_NODE) {
      const text = node.textContent || '';
      AUTO_HORIZONTAL_TOKEN_RE.lastIndex = 0;
      if (!AUTO_HORIZONTAL_TOKEN_RE.test(text) && !/[~～]/.test(text)) return;

      AUTO_HORIZONTAL_TOKEN_RE.lastIndex = 0;
      const frag = document.createDocumentFragment();
      let last = 0;
      let match: RegExpExecArray | null;

      while ((match = AUTO_HORIZONTAL_TOKEN_RE.exec(text)) !== null) {
        const token = match[0];
        const start = match.index;
        if (start > last) {
          appendTextWithRotatedTilde(frag, text.slice(last, start));
        }
        if (shouldWrapHorizontalToken(token)) {
          const span = document.createElement('span');
          span.className = HORIZONTAL_CLASS;
          span.textContent = token;
          frag.appendChild(span);
        } else {
          frag.appendChild(document.createTextNode(token));
        }
        last = start + token.length;
      }
      if (last < text.length) {
        appendTextWithRotatedTilde(frag, text.slice(last));
      }
      node.parentNode?.replaceChild(frag, node);
      return;
    }

    if (node.nodeType !== Node.ELEMENT_NODE) return;
    const el = node as HTMLElement;
    if (el.classList.contains(HORIZONTAL_CLASS) || el.classList.contains(ROTATE_CLASS)) return;

    const children = Array.from(el.childNodes);
    children.forEach(walk);
  };

  Array.from(container.childNodes).forEach(walk);
  return container.innerHTML;
};

// ============================================================
// Toast — 操作回饋通知元件
// ============================================================
const Toast: React.FC<{ message: string; visible: boolean }> = ({ message, visible }) => (
  <div className={`fixed bottom-8 left-1/2 -translate-x-1/2 z-[200] pointer-events-none transition-all duration-400 ${visible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4'}`}>
    <div className="bg-emerald-600 text-white px-6 py-3 rounded-2xl shadow-2xl font-bold text-sm flex items-center gap-2">
      <Check size={16} />
      {message}
    </div>
  </div>
);

// ============================================================
// NumericStepper — 帶標籤的數值控制元件（即時顯示數值與單位）
// ============================================================
const NumericStepper: React.FC<{
  label: string;
  value: number;
  min: number;
  max?: number;
  step?: number;
  unit?: string;
  onChange: (v: number) => void;
}> = ({ label, value, min, max, step = 0.1, unit = 'em', onChange }) => (
  <div className="flex flex-col gap-1.5">
    <label className="text-xs font-bold text-slate-400 tracking-wide">{label}</label>
    <div className="flex items-center gap-1 bg-black/30 rounded-xl border border-white/10 p-1">
      <button
        onClick={() => onChange(Math.max(min, +(value - step).toFixed(2)))}
        className="w-8 h-8 flex items-center justify-center rounded-lg text-white/70 hover:bg-white/15 hover:text-white transition-colors text-lg cursor-pointer"
      >−</button>
      <span className="flex-1 text-center font-mono text-sm text-slate-300">
        {value.toFixed(1)}<span className="text-slate-500 text-xs ml-0.5">{unit}</span>
      </span>
      <button
        onClick={() => onChange(max === undefined ? +(value + step).toFixed(2) : Math.min(max, +(value + step).toFixed(2)))}
        className="w-8 h-8 flex items-center justify-center rounded-lg text-white/70 hover:bg-white/15 hover:text-white transition-colors text-lg cursor-pointer"
      >+</button>
    </div>
  </div>
);

// ============================================================
// PanelSection — 側面板分組區塊容器
// ============================================================
const PanelSection: React.FC<{
  title: string;
  icon?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  highlight?: boolean;
}> = ({ title, icon, children, className = '', highlight = false }) => (
  <div className={`rounded-2xl border p-4 transition-all duration-300 ${highlight ? 'bg-[#87CEEB]/10 border-[#87CEEB]/30 shadow-[0_0_12px_rgba(135,206,235,0.15)]' : 'bg-black/20 border-white/5'} ${className}`}>
    <h3 className="text-xs font-bold text-slate-400 uppercase tracking-[0.15em] mb-3 flex items-center gap-2">
      {icon}
      {title}
    </h3>
    {children}
  </div>
);

// ============================================================
// SelectionToolbar — 獨立元件，避免 selectionchange 觸發父元件重渲染
// ============================================================
const SelectionToolbar: React.FC<{ homeworkListRef: React.RefObject<HTMLDivElement | null> ; onSyncDOM: () => void }> = ({ homeworkListRef, onSyncDOM }) => {
  const [rect, setRect] = useState<{ x: number; y: number; width: number; height: number } | null>(null);
  const rectRef = useRef(rect);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    const handle = () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      rafRef.current = requestAnimationFrame(() => {
        const sel = window.getSelection();
        if (!sel || sel.rangeCount === 0 || sel.isCollapsed) {
          if (rectRef.current !== null) { rectRef.current = null; setRect(null); }
          return;
        }
        const range = sel.getRangeAt(0);
        const host = (range.commonAncestorContainer.nodeType === 1
          ? range.commonAncestorContainer
          : range.commonAncestorContainer.parentElement) as HTMLElement;
        if (!host?.closest?.('.homework-item-content')) {
          if (rectRef.current !== null) { rectRef.current = null; setRect(null); }
          return;
        }
        const r = range.getBoundingClientRect();
        if (r && r.width > 0 && r.height > 0) {
          const newRect = { x: r.left + r.width / 2, y: r.top, width: r.width, height: r.height };
          rectRef.current = newRect;
          setRect(newRect);
        } else {
          if (rectRef.current !== null) { rectRef.current = null; setRect(null); }
        }
      });
    };
    document.addEventListener('selectionchange', handle);
    return () => {
      document.removeEventListener('selectionchange', handle);
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, []);

  const syncItemsFromDOM = useCallback(() => {
    if (!homeworkListRef.current) return;
    const els = homeworkListRef.current.querySelectorAll('.homework-item');
    const updated = Array.from(els).map((el: Element) => ({
      id: el.getAttribute('data-id')!,
      text: el.querySelector('.homework-item-content')!.innerHTML,
      size: parseFloat(el.getAttribute('data-size') || '1')
    }));
    onSyncDOM();
  }, [homeworkListRef, onSyncDOM]);

  const wrapSelection = useCallback((className: string, styles: React.CSSProperties = {}) => {
    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0 || sel.isCollapsed) return;
    const range = sel.getRangeAt(0);
    const host = (range.commonAncestorContainer.nodeType === 1
      ? range.commonAncestorContainer
      : range.commonAncestorContainer.parentElement) as HTMLElement;
    if (!host.closest('.homework-item-content')) return;
    const span = document.createElement('span');
    span.className = className;
    Object.assign(span.style, styles);
    try { range.surroundContents(span); }
    catch { const c = range.cloneContents(); span.appendChild(c); range.deleteContents(); range.insertNode(span); }
    onSyncDOM();
    setRect(null);
    rectRef.current = null;
    sel.removeAllRanges();
  }, [onSyncDOM]);

  const unwrapSelection = useCallback((className: string) => {
    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0 || sel.isCollapsed) return;
    const range = sel.getRangeAt(0);
    const host = (range.commonAncestorContainer.nodeType === 1
      ? range.commonAncestorContainer
      : range.commonAncestorContainer.parentElement) as HTMLElement;
    const container = host.closest('.homework-item-content');
    if (!container) return;
    Array.from(container.querySelectorAll(`.${className}`)).forEach(el => {
      if (sel.containsNode(el, true)) {
        while (el.firstChild) el.parentNode?.insertBefore(el.firstChild, el);
        el.remove();
      }
    });
    onSyncDOM();
    setRect(null);
    rectRef.current = null;
    sel.removeAllRanges();
  }, [onSyncDOM]);

  if (!rect) return null;

  return (
    <div
      className="fixed z-[100] flex gap-1 p-1.5 bg-slate-900/95 backdrop-blur-md border border-white/20 rounded-xl shadow-2xl"
      style={{
        left: rect.x,
        top: rect.y < 100 ? rect.y + rect.height + 20 : rect.y - 60,
        transform: 'translateX(-50%)'
      }}
      onMouseDown={e => e.preventDefault()}
      onPointerDown={e => e.preventDefault()}
    >
      <button onClick={() => wrapSelection('horizontal-in-vertical', { writingMode: 'horizontal-tb', textOrientation: 'mixed', display: 'inline-block' })}
        className="px-3 py-1.5 text-xs font-bold hover:bg-[#87CEEB] hover:text-slate-900 rounded-lg transition-all cursor-pointer">橫排</button>
      <button onClick={() => unwrapSelection('horizontal-in-vertical')}
        className="px-3 py-1.5 text-xs font-bold hover:bg-[#87CEEB] hover:text-slate-900 rounded-lg transition-all cursor-pointer">直排</button>
      <div className="w-px bg-white/10 mx-0.5" />
      <button onClick={() => wrapSelection('force-rotate', { display: 'inline-block', writingMode: 'horizontal-tb', transform: 'rotate(90deg)', transformOrigin: 'center' })}
        className="px-3 py-1.5 text-xs font-bold hover:bg-[#87CEEB] hover:text-slate-900 rounded-lg transition-all cursor-pointer">旋90</button>
      <button onClick={() => unwrapSelection('force-rotate')}
        className="px-3 py-1.5 text-xs font-bold hover:bg-[#87CEEB] hover:text-slate-900 rounded-lg transition-all cursor-pointer">還原</button>
      <button onClick={() => { ['horizontal-in-vertical', 'force-rotate'].forEach(cls => unwrapSelection(cls)); }}
        className="px-3 py-1.5 text-xs font-bold hover:bg-rose-500 hover:text-white rounded-lg transition-all cursor-pointer" title="清除所有格式">清除</button>
    </div>
  );
};

// ============================================================
// Main ContactBook Component
// ============================================================
interface ContactBookProps {
  templatesOpen: boolean;
  setTemplatesOpen: (open: boolean) => void;
}

export const ContactBook: React.FC<ContactBookProps> = ({
  templatesOpen,
  setTemplatesOpen
}) => {
  // ── State ──
  const [currentDate, setCurrentDate] = useState(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  });

  const [allData, setAllData] = useStickyState<Record<string, DailyData>>('ch_contact_book_v24', {});
  const [fontSize, setFontSize] = useStickyState<number>('ch_cb_font_size_v24', 1.5);
  const [textColor, setTextColor] = useStickyState<string>('ch_cb_text_color_v24', '#f5f5dc');
  const [customTemplates, setCustomTemplates] = useStickyState<Record<string, string[]>>('ch_cb_custom_templates', DEFAULT_TEMPLATES);

  // UI State
  const [activeTemplateTab, setActiveTemplateTab] = useState<string>("國語文");
  const [templateEditMode, setTemplateEditMode] = useState(false);
  const [toast, setToast] = useState({ message: '', visible: false });
  const [panelCollapsed, setPanelCollapsed] = useState(false);
  const [highlightSection, setHighlightSection] = useState<string | null>(null);

  const homeworkListRef = useRef<HTMLDivElement>(null);

  // Derived
  const currentData = allData[currentDate] || { items: [] };
  const items = currentData.items || [];

  // ── Toast ──
  const showToast = useCallback((message: string) => {
    setToast({ message, visible: true });
    setTimeout(() => setToast(prev => ({ ...prev, visible: false })), 2000);
  }, []);

  // ── Date Helpers ──
  const getROCDate = (dateStr: string) => {
    const d = new Date(dateStr + 'T00:00:00');
    return `${d.getFullYear() - 1911}年${d.getMonth() + 1}月${d.getDate()}日`;
  };

  const getWeekday = (dateStr: string) => {
    return ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'][new Date(dateStr + 'T00:00:00').getDay()];
  };

  // ── Data Handlers ──
  const updateDailyData = useCallback((updates: Partial<DailyData>) => {
    setAllData(prev => ({ ...prev, [currentDate]: { ...prev[currentDate], ...updates } }));
  }, [currentDate, setAllData]);

  const addItem = useCallback((text: string) => {
    if (!text.trim()) return;
    const newItem: HomeworkItem = {
      id: Date.now().toString() + Math.random(),
      text: autoFormatHomeworkHTML(text.trim()),
      size: 1,
    };
    updateDailyData({ items: [...items, newItem] });
  }, [items, updateDailyData]);

  const deleteItem = useCallback((id: string) => {
    updateDailyData({ items: items.filter(i => i.id !== id) });
  }, [items, updateDailyData]);

  const updateItem = useCallback((id: string, updates: Partial<HomeworkItem>) => {
    updateDailyData({ items: items.map(i => i.id === id ? { ...i, ...updates } : i) });
  }, [items, updateDailyData]);

  const formatItemSmart = useCallback((id: string) => {
    const target = items.find(i => i.id === id);
    if (!target) return;
    updateItem(id, { text: autoFormatHomeworkHTML(target.text) });
    showToast('已智慧排版此項內容');
  }, [items, updateItem, showToast]);

  /** 匯出 TXT — 保留原格式邏輯 */
  const handleExport = useCallback(() => {
    const date = new Date(currentDate + 'T00:00:00');
    const mmdd = `${String(date.getMonth() + 1).padStart(2, '0')}${String(date.getDate()).padStart(2, '0')}`;
    const filename = `聯絡簿_${currentDate}.txt`;
    const lines = [mmdd];
    items.forEach((item, idx) => {
      const temp = document.createElement('div');
      temp.innerHTML = item.text;
      lines.push(`${idx + 1}.${temp.textContent || ''}`);
    });
    const blob = new Blob([lines.join('\r\n')], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showToast(`已匯出 ${filename}`);
  }, [currentDate, items, showToast]);

  /** 日期前後翻頁 */
  const shiftDate = useCallback((days: number) => {
    const d = new Date(currentDate + 'T00:00:00');
    d.setDate(d.getDate() + days);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    setCurrentDate(`${y}-${m}-${dd}`);
  }, [currentDate]);

  /** 同步 DOM 的 contentEditable 到 state */
  const syncItemsFromDOM = useCallback(() => {
    if (!homeworkListRef.current) return;
    const els = homeworkListRef.current.querySelectorAll('.homework-item');
    const updated = Array.from(els).map((el: Element) => ({
      id: el.getAttribute('data-id')!,
      text: el.querySelector('.homework-item-content')!.innerHTML,
      size: parseFloat(el.getAttribute('data-size') || '1')
    }));
    updateDailyData({ items: updated });
  }, [updateDailyData]);

  /** 預覽區高亮效果 — 當使用者操作對應設定時閃爍 */
  const flashHighlight = useCallback((section: string) => {
    setHighlightSection(section);
    setTimeout(() => setHighlightSection(null), 1200);
  }, []);

  // ============================================================
  // RENDER
  // ============================================================
  return (
    <div className="relative w-full h-[calc(100vh-140px)] min-h-[600px] bg-[#2a3640] rounded-3xl overflow-hidden flex font-serif text-[#f5f5dc] shadow-2xl border border-slate-600/60 contact-book-selection">
      {/* 底紋（降低 opacity 避免干擾閱讀） */}
      <div className="absolute inset-0 opacity-10 pointer-events-none" style={{ backgroundImage: `url('https://www.transparenttextures.com/patterns/green-dust-and-scratches.png')` }} />

      {/* Toast 操作回饋 */}
      <Toast message={toast.message} visible={toast.visible} />

      {/* 文字選取迷你工具列（獨立元件，避免觸發父元件重渲染） */}
      <SelectionToolbar homeworkListRef={homeworkListRef} onSyncDOM={syncItemsFromDOM} />

      {/* ============================================================
          範本 Modal
         ============================================================ */}
      {templatesOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-md">
          <div className="bg-[#2a3640] border border-white/20 rounded-3xl w-full max-w-3xl max-h-[80vh] flex flex-col shadow-2xl overflow-hidden">
            {/* Header */}
            <div className="p-5 border-b border-white/10 flex items-center justify-between">
              <h2 className="text-xl font-bold flex items-center gap-2">
                <LayoutTemplate className="text-[#87CEEB]" size={20} />
                作業範本
              </h2>
              <div className="flex items-center gap-2">
                <button onClick={() => setTemplateEditMode(!templateEditMode)}
                  className={`px-4 py-1.5 rounded-xl text-sm font-bold transition-all cursor-pointer ${templateEditMode ? 'bg-[#87CEEB] text-slate-900' : 'bg-white/10 text-slate-400 hover:text-white'}`}>
                  {templateEditMode ? '✓ 完成編輯' : '管理範本'}
                </button>
                <button onClick={() => setTemplatesOpen(false)} className="p-2 hover:bg-white/10 rounded-full transition-colors cursor-pointer"><X size={20} /></button>
              </div>
            </div>
            {/* Category Tabs */}
            <div className="flex-1 overflow-hidden flex flex-col">
              <div className="flex gap-2 p-4 overflow-x-auto border-b border-white/5 hide-scrollbar">
                {Object.keys(customTemplates).map(cat => (
                  <button key={cat} onClick={() => setActiveTemplateTab(cat)}
                    className={`px-4 py-2 rounded-xl text-sm font-bold whitespace-nowrap transition-all cursor-pointer ${activeTemplateTab === cat ? 'bg-[#87CEEB] text-slate-900 shadow-lg shadow-[#87CEEB]/20' : 'text-slate-400 hover:bg-white/10'}`}>
                    {cat}
                  </button>
                ))}
              </div>
              {/* Template Grid */}
              <div className="flex-1 overflow-y-auto p-5 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                {customTemplates[activeTemplateTab]?.map((tpl, idx) => (
                  <div key={idx} className="group relative">
                    <button
                      onClick={() => {
                        if (!templateEditMode) {
                          addItem(tpl);
                          showToast(`已套用範本：${tpl}`);
                          setTemplatesOpen(false);
                        }
                      }}
                      className={`w-full text-left p-3.5 rounded-xl border transition-all text-sm ${templateEditMode
                        ? 'bg-black/20 border-white/5 cursor-default'
                        : 'bg-white/5 border-white/10 hover:bg-[#87CEEB] hover:text-slate-900 hover:border-[#87CEEB] hover:-translate-y-0.5 cursor-pointer'
                      }`}
                    >
                      {templateEditMode ? (
                        <div className="outline-none" contentEditable suppressContentEditableWarning
                          onBlur={e => {
                            const u = { ...customTemplates };
                            u[activeTemplateTab][idx] = e.currentTarget.textContent || '';
                            setCustomTemplates(u);
                          }}>
                          {tpl}
                        </div>
                      ) : tpl}
                    </button>
                    {templateEditMode && (
                      <button onClick={() => {
                        const u = { ...customTemplates };
                        u[activeTemplateTab].splice(idx, 1);
                        setCustomTemplates(u);
                      }}
                        className="absolute -top-2 -right-2 bg-rose-500 text-white p-1 rounded-full shadow-lg hover:bg-rose-600 transition-colors cursor-pointer">
                        <X size={12} />
                      </button>
                    )}
                  </div>
                ))}
                {templateEditMode && (
                  <button onClick={() => {
                    const u = { ...customTemplates };
                    u[activeTemplateTab].push("新範本...");
                    setCustomTemplates(u);
                  }}
                    className="p-3.5 rounded-xl border border-dashed border-white/20 text-white/30 hover:text-[#87CEEB] hover:border-[#87CEEB] transition-all flex items-center justify-center gap-2 text-sm cursor-pointer">
                    <Plus size={16} /> 新增範本
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================
          主版面：預覽區（左） + 設定面板（右）
         ============================================================ */}
      <div className="relative w-full h-full flex z-10">

        {/* ── 左側：預覽區 ── */}
        <div className="flex-1 h-full flex items-start justify-center px-2 pt-2 pb-4 md:px-3 md:pt-3 md:pb-5 min-w-0">
          <div className="relative w-full h-full max-w-[1380px] bg-[#404a52] rounded-2xl border border-white/15 shadow-[0_12px_40px_rgba(0,0,0,0.35)] flex flex-col overflow-hidden transition-all duration-500">

            {/* 上方小日期標示 */}
            <div className="shrink-0 flex items-center px-4 pt-1 pb-0.5">
              <span className="text-xs text-white/40 font-mono">{currentDate.replace(/-/g, '/')}</span>
            </div>

            {/* 作業清單（直書） */}
            <div
              ref={homeworkListRef}
              className={`flex-1 overflow-x-auto overflow-y-hidden flex flex-row-reverse items-start gap-4 px-5 pb-5 pt-1.5 hide-scrollbar scroll-smooth select-text transition-all duration-500 ${highlightSection === 'content' ? 'bg-[#87CEEB]/5' : ''}`}
            >
              {items.length === 0 ? (
                <div className="self-start mx-auto mt-8 writing-vertical-rl text-orientation-upright text-white/15 text-2xl font-bold tracking-[0.4em]">
                  從右側加入作業
                </div>
              ) : (
                items.map((item, index) => (
                  <div
                    key={item.id}
                    data-id={item.id}
                    data-size={item.size}
                    className="homework-item flex flex-col justify-start items-stretch gap-2 w-[176px] min-w-[160px] h-[98%] min-h-[500px] shrink-0 pt-1 pb-5 px-2 group relative select-text cursor-text hover:bg-white/[0.04] focus-within:bg-white/[0.04] rounded-xl transition-colors"
                  >
                    <div className="relative flex flex-col items-center w-full overflow-hidden pt-9">
                      {/* 控制按鈕（固定在編號上方，避免字級變更時位移） */}
                      <div className="absolute top-0 left-1/2 -translate-x-1/2 flex flex-row items-center gap-1 opacity-0 group-hover:opacity-100 transition-all duration-300 z-20 bg-black/35 border border-white/10 rounded-full px-1.5 py-0.5 backdrop-blur-sm">
                        <button onClick={() => formatItemSmart(item.id)}
                          className="text-white/45 hover:text-[#87CEEB] hover:bg-white/10 px-1.5 py-0.5 rounded text-[10px] font-bold transition-all cursor-pointer"
                          title="智慧排版"
                        >排</button>
                        <button onClick={() => updateItem(item.id, { size: item.size + 0.1 })}
                          className="text-white/40 hover:text-white hover:bg-white/10 px-1.5 py-0.5 rounded text-xs transition-all cursor-pointer">+</button>
                        <button onClick={() => updateItem(item.id, { size: Math.max(0.5, item.size - 0.1) })}
                          className="text-white/40 hover:text-white hover:bg-white/10 px-1.5 py-0.5 rounded text-xs transition-all cursor-pointer">−</button>
                        <button onClick={() => deleteItem(item.id)}
                          className="text-white/40 hover:text-[#FF6347] p-0.5 text-xs transition-all ml-0.5 cursor-pointer">
                          <Trash2 size={14} />
                        </button>
                      </div>
                      {/* 編號 */}
                      <div className="text-[#f5f5dc]/50 text-[0.7rem] font-semibold pointer-events-none select-none leading-none mb-0.5">
                        {index + 1}.
                      </div>
                      {/* 內容 */}
                      <div
                        className="homework-item-content writing-vertical-rl text-orientation-upright outline-none text-right w-auto max-h-none overflow-y-auto select-text cursor-text z-10 hide-scrollbar"
                        style={{ fontSize: `${fontSize * item.size}em`, color: textColor }}
                        contentEditable
                        suppressContentEditableWarning
                        onBlur={e => updateItem(item.id, { text: autoFormatHomeworkHTML(e.currentTarget.innerHTML || '') })}
                        dangerouslySetInnerHTML={{ __html: item.text }}
                      />
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        {/* ── 側欄收合切換按鈕 ── */}
        <button
          onClick={() => setPanelCollapsed(!panelCollapsed)}
          className="absolute top-1/2 -translate-y-1/2 z-20 bg-black/40 hover:bg-black/60 text-white/60 hover:text-white p-1.5 rounded-l-lg border border-r-0 border-white/10 transition-all cursor-pointer"
          style={{ right: panelCollapsed ? 0 : 300 }}
          title={panelCollapsed ? '展開設定面板' : '收合設定面板'}
        >
          {panelCollapsed ? <PanelRightOpen size={16} /> : <PanelRightClose size={16} />}
        </button>

        {/* ── 右側：設定面板（3 區分組） ── */}
        <div className={`h-full shrink-0 overflow-y-auto overflow-x-hidden transition-all duration-400 ease-in-out hide-scrollbar ${panelCollapsed ? 'w-0 opacity-0 pointer-events-none' : 'w-[300px] opacity-100'}`}>
          <div className="w-[300px] h-full flex flex-col gap-4 p-4">

            {/* ┌────────────────────────────────────┐
              │  ① 內容設定（日期、範本） │
               └────────────────────────────────────┘ */}
            <PanelSection title="① 內容設定" icon={<CalendarIcon size={14} className="text-[#87CEEB]" />} highlight={highlightSection === 'date'}>
              <div className="space-y-3">
                {/* 日期選擇（左右箭頭 + date picker） */}
                <div className="flex flex-col gap-1">
                  <label className="text-xs font-bold text-slate-400">日期</label>
                  <div className="flex items-center gap-1">
                    <button onClick={() => shiftDate(-1)}
                      className="w-8 h-8 flex items-center justify-center rounded-lg bg-black/30 text-white/60 hover:text-white hover:bg-white/10 transition-colors cursor-pointer" title="前一天">
                      <ChevronLeft size={16} />
                    </button>
                    <div className="flex-1 relative" onMouseEnter={() => flashHighlight('date')}>
                      <input type="date" value={currentDate} onChange={e => setCurrentDate(e.target.value)}
                        className="w-full bg-black/30 p-2 rounded-lg border border-white/10 text-sm outline-none text-center font-mono focus:border-[#87CEEB] transition-colors cursor-pointer" />
                    </div>
                    <button onClick={() => shiftDate(1)}
                      className="w-8 h-8 flex items-center justify-center rounded-lg bg-black/30 text-white/60 hover:text-white hover:bg-white/10 transition-colors cursor-pointer" title="後一天">
                      <ChevronRight size={16} />
                    </button>
                  </div>
                  <div className="text-center text-xs text-slate-400 mt-0.5">
                    {getROCDate(currentDate)}　{getWeekday(currentDate)}
                  </div>
                </div>

                {/* 範本快速加入 */}
                <div className="flex items-center gap-2">
                  <button onClick={() => setTemplatesOpen(true)} onMouseEnter={() => flashHighlight('content')}
                    className="flex-1 flex items-center justify-center gap-2 bg-white/10 hover:bg-white/20 text-white/80 hover:text-white py-2.5 px-4 rounded-xl font-bold text-sm transition-all border border-white/5 hover:border-white/15 cursor-pointer">
                    <LayoutTemplate size={16} />
                    從範本加入
                  </button>
                  <button onClick={handleExport}
                    className="shrink-0 flex items-center justify-center gap-1.5 bg-[#87CEEB] hover:bg-[#6ab8d9] text-slate-900 py-2.5 px-3 rounded-xl font-bold text-xs transition-all hover:-translate-y-0.5 active:translate-y-0 cursor-pointer"
                    title="匯出 TXT"
                  >
                    <Download size={14} />
                    TXT
                  </button>
                </div>
              </div>
            </PanelSection>

            {/* ┌────────────────────────────────────┐
               │  ② 樣式設定（字級、字色）           │
               └────────────────────────────────────┘ */}
            <PanelSection title="② 樣式設定" icon={<Type size={14} className="text-[#87CEEB]" />}>
              <div className="space-y-3">
                <NumericStepper label="作業字體大小" value={fontSize} min={0.8}
                  onChange={v => { setFontSize(v); flashHighlight('content'); }} />

                <div className="flex items-center gap-1.5">
                  <span className="text-[10px] font-bold text-slate-500 tracking-wide">快速：</span>
                  {[2, 3, 4].map((size) => (
                    <button
                      key={size}
                      onClick={() => { setFontSize(size); flashHighlight('content'); }}
                      className={`px-2 py-1 rounded-lg text-[10px] font-bold border transition-all cursor-pointer ${Math.abs(fontSize - size) < 0.01
                        ? 'bg-[#87CEEB] text-slate-900 border-[#87CEEB]'
                        : 'bg-black/25 text-slate-300 border-white/10 hover:bg-white/10 hover:text-white'
                      }`}
                    >
                      {size}em
                    </button>
                  ))}
                </div>

                {/* 文字顏色 — 色票選擇，active 狀態明確 */}
                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-bold text-slate-400 tracking-wide">文字顏色</label>
                  <div className="flex flex-wrap gap-2">
                    {TEXT_COLOR_OPTIONS.map(opt => (
                      <button key={opt.value}
                        onClick={() => { setTextColor(opt.value); flashHighlight('content'); }}
                        className={`w-8 h-8 rounded-full border-2 transition-all hover:scale-110 cursor-pointer ${textColor === opt.value
                          ? 'border-[#87CEEB] ring-2 ring-[#87CEEB]/30 scale-110'
                          : 'border-white/20 hover:border-white/40'
                        }`}
                        style={{ backgroundColor: opt.swatch }}
                        title={opt.label}
                      />
                    ))}
                  </div>
                  <span className="text-[10px] text-slate-500">
                    目前：{TEXT_COLOR_OPTIONS.find(o => o.value === textColor)?.label || '自訂'}
                  </span>
                </div>
              </div>
            </PanelSection>

            {/* ┌────────────────────────────────────┐
               │  ③ 動作區（匯出、清空）   │
               └────────────────────────────────────┘ */}
            <PanelSection title="③ 動作" icon={<Download size={14} className="text-[#87CEEB]" />}>
              <div className="space-y-2">
                <button
                  onClick={() => {
                    if (items.length === 0) return;
                    if (confirm('確定要清空今日所有作業嗎？')) {
                      updateDailyData({ items: [] });
                      showToast('已清空今日作業');
                    }
                  }}
                  className="w-full flex items-center justify-center gap-2 bg-white/5 hover:bg-rose-500/20 text-white/40 hover:text-rose-400 py-2 px-4 rounded-xl font-bold text-xs transition-all border border-white/5 hover:border-rose-400/30 cursor-pointer"
                >
                  <RotateCcw size={14} />
                  清空今日作業
                </button>
              </div>
            </PanelSection>

            {/* 底部留白 */}
            <div className="h-4 shrink-0" />
          </div>
        </div>
      </div>
    </div>
  );
};
