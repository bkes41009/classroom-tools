import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Settings,
  Play,
  Users,
  UserX,
  CheckCircle2,
  AlertCircle,
  ArrowLeft,
  Save,
  RotateCcw,
  ChevronDown,
  ChevronUp,
  Copy,
  Sparkles,
  Volume2,
  VolumeX,
  Info,
  Minus,
  Plus
} from 'lucide-react';

// --- Types ---
interface PickerConfig {
  minNum: number;
  maxNum: number;
  howMany: number;
  oddEven: 'all' | 'odd' | 'even';
  game: string;
  absentNumbers: number[];
  avoidRepeat: boolean;
  animationEnabled: boolean;
  soundEnabled: boolean;
}

interface PickerResult {
  raw: number[];
  timestamp: number;
  poolSizeBefore: number;
  poolSizeAfter: number;
}

interface PickerUI {
  currentPage: 'main' | 'absence';
  advancedOpen: boolean;
  errorMessage: string;
  successMessage: string;
}

interface FieldInputs {
  minNum: string;
  maxNum: string;
  howMany: string;
}

// --- Helper: LocalStorage ---
const useStickyState = <T,>(key: string, defaultValue: T): [T, React.Dispatch<React.SetStateAction<T>>] => {
  const [value, setValue] = useState<T>(() => {
    try {
      const stickyValue = window.localStorage.getItem(key);
      return stickyValue !== null ? JSON.parse(stickyValue) : defaultValue;
    } catch (err) {
      console.warn('Storage access failed', err);
      return defaultValue;
    }
  });

  useEffect(() => {
    try {
      window.localStorage.setItem(key, JSON.stringify(value));
    } catch (err) {
      console.warn('Storage write failed', err);
    }
  }, [key, value]);

  return [value, setValue];
};

// --- Module B: Core Logic ---
const PickerLogic = {
  buildCandidateList: (config: PickerConfig): number[] => {
    const { minNum, maxNum, absentNumbers, oddEven } = config;
    const candidates: number[] = [];

    for (let i = minNum; i <= maxNum; i++) {
      if (absentNumbers.includes(i)) continue;
      if (oddEven === 'odd' && i % 2 === 0) continue;
      if (oddEven === 'even' && i % 2 !== 0) continue;
      candidates.push(i);
    }
    return candidates;
  },

  drawNumbers: (candidates: number[], howMany: number): number[] => {
    // Fisher-Yates Shuffle
    const shuffled = [...candidates];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    return shuffled.slice(0, howMany);
  }
};

const DEFAULT_CONFIG: PickerConfig = {
  minNum: 1,
  maxNum: 27,
  howMany: 1,
  oddEven: 'all',
  game: 'wheel',
  absentNumbers: [],
  avoidRepeat: true,
  animationEnabled: true,
  soundEnabled: false
};

const parseStrictInt = (value: string): number | null => {
  if (!value.trim()) return null;
  if (!/^\d+$/.test(value.trim())) return null;
  return Number(value);
};

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

const sanitizeNumericInput = (value: string) => value.replace(/[^\d]/g, '');

export const NumberPicker: React.FC = () => {
  const [config, setConfig] = useStickyState<PickerConfig>('np_config', DEFAULT_CONFIG);
  const [lastResult, setLastResult] = useStickyState<PickerResult | null>('np_last_result', null);
  const [drawnHistory, setDrawnHistory] = useStickyState<number[]>('np_drawn_history', []);

  const [ui, setUi] = useState<PickerUI>({
    currentPage: 'main',
    advancedOpen: false,
    errorMessage: '',
    successMessage: ''
  });

  const [fieldInputs, setFieldInputs] = useState<FieldInputs>({
    minNum: String(config.minNum),
    maxNum: String(config.maxNum),
    howMany: String(config.howMany)
  });

  const [drawStatus, setDrawStatus] = useState<'idle' | 'drawing' | 'done'>('idle');
  const [animPreview, setAnimPreview] = useState<number[]>([]);
  const [showAvailableHint, setShowAvailableHint] = useState(false);

  const animationTimerRef = useRef<number | null>(null);

  // 使用輸入框即時值建立草稿設定，確保即時驗證精準
  const draftConfig = useMemo(() => {
    const minParsed = parseStrictInt(fieldInputs.minNum);
    const maxParsed = parseStrictInt(fieldInputs.maxNum);
    const howManyParsed = parseStrictInt(fieldInputs.howMany);

    return {
      ...config,
      minNum: minParsed ?? config.minNum,
      maxNum: maxParsed ?? config.maxNum,
      howMany: howManyParsed ?? config.howMany
    };
  }, [config, fieldInputs]);

  const baseCandidates = useMemo(() => PickerLogic.buildCandidateList(draftConfig), [draftConfig]);
  const availableCandidates = useMemo(
    () => (draftConfig.avoidRepeat ? baseCandidates.filter(n => !drawnHistory.includes(n)) : baseCandidates),
    [baseCandidates, draftConfig.avoidRepeat, drawnHistory]
  );

  const totalRangeCount = Math.max(0, draftConfig.maxNum - draftConfig.minNum + 1);
  const absentCount = draftConfig.absentNumbers.filter(n => n >= draftConfig.minNum && n <= draftConfig.maxNum).length;

  const fieldErrors = useMemo(() => {
    const errors: Partial<Record<keyof FieldInputs, string>> = {};
    const minParsed = parseStrictInt(fieldInputs.minNum);
    const maxParsed = parseStrictInt(fieldInputs.maxNum);
    const howManyParsed = parseStrictInt(fieldInputs.howMany);

    if (minParsed === null) errors.minNum = '請輸入整數';
    else if (minParsed < 1) errors.minNum = '起始號碼需大於等於 1';

    if (maxParsed === null) errors.maxNum = '請輸入整數';
    else if (minParsed !== null && maxParsed < minParsed) errors.maxNum = '結束號碼不可小於起始號碼';

    if (howManyParsed === null) errors.howMany = '請輸入整數';
    else if (howManyParsed < 1) errors.howMany = '一次抽幾人需至少 1 人';
    else if (howManyParsed > availableCandidates.length) {
      errors.howMany = `不可超過可抽人數（目前 ${availableCandidates.length}）`;
    }

    return errors;
  }, [fieldInputs, availableCandidates.length]);

  const isFormValid = Object.keys(fieldErrors).length === 0;

  const goUiState: 'idle' | 'invalid' | 'drawing' | 'done' = drawStatus === 'drawing'
    ? 'drawing'
    : !isFormValid
      ? 'invalid'
      : drawStatus === 'done'
        ? 'done'
        : 'idle';

  const advancedEnabledCount = [
    config.avoidRepeat,
    config.animationEnabled,
    config.soundEnabled,
    config.oddEven !== 'all'
  ].filter(Boolean).length;

  const playBeep = () => {
    if (!config.soundEnabled) return;
    try {
      const audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
      const oscillator = audioContext.createOscillator();
      const gainNode = audioContext.createGain();

      oscillator.type = 'triangle';
      oscillator.frequency.value = 720;
      gainNode.gain.value = 0.04;

      oscillator.connect(gainNode);
      gainNode.connect(audioContext.destination);
      oscillator.start();
      oscillator.stop(audioContext.currentTime + 0.09);
    } catch {
      // 音效失敗不影響主流程
    }
  };

  const clearUiMessage = () => {
    setUi(prev => ({ ...prev, errorMessage: '', successMessage: '' }));
  };

  const syncConfigNumber = (field: keyof FieldInputs, value: number) => {
    setConfig(prev => {
      const next = { ...prev };
      if (field === 'minNum') next.minNum = value;
      if (field === 'maxNum') next.maxNum = value;
      if (field === 'howMany') next.howMany = value;
      return next;
    });
  };

  const handleNumericChange = (field: keyof FieldInputs, rawValue: string) => {
    const cleaned = sanitizeNumericInput(rawValue);
    setFieldInputs(prev => ({ ...prev, [field]: cleaned }));
    const parsed = parseStrictInt(cleaned);
    if (parsed !== null) syncConfigNumber(field, parsed);
    clearUiMessage();
    if (drawStatus === 'done') setDrawStatus('idle');
  };

  // 輸入欄位失焦後執行自動修正，避免非法值留在畫面上
  const autoFixFieldOnBlur = (field: keyof FieldInputs) => {
    const minParsed = parseStrictInt(fieldInputs.minNum);
    const maxParsed = parseStrictInt(fieldInputs.maxNum);
    const howManyParsed = parseStrictInt(fieldInputs.howMany);

    let fixedMin = minParsed ?? config.minNum;
    let fixedMax = maxParsed ?? config.maxNum;
    let fixedHowMany = howManyParsed ?? config.howMany;

    fixedMin = Math.max(1, fixedMin);
    fixedMax = Math.max(fixedMin, fixedMax);

    const tempConfig = {
      ...config,
      minNum: fixedMin,
      maxNum: fixedMax
    };
    const tempBase = PickerLogic.buildCandidateList(tempConfig);
    const tempAvailable = tempConfig.avoidRepeat ? tempBase.filter(n => !drawnHistory.includes(n)) : tempBase;
    const maxHowMany = Math.max(1, tempAvailable.length || 1);

    fixedHowMany = clamp(Math.max(1, fixedHowMany), 1, maxHowMany);

    setConfig(prev => ({
      ...prev,
      minNum: fixedMin,
      maxNum: fixedMax,
      howMany: fixedHowMany
    }));

    setFieldInputs({
      minNum: String(fixedMin),
      maxNum: String(fixedMax),
      howMany: String(fixedHowMany)
    });

    if (field === 'howMany' && tempAvailable.length === 0) {
      setUi(prev => ({ ...prev, errorMessage: '目前沒有可抽人數，請檢查缺席設定或抽號條件' }));
    }
  };

  const updateHowManyQuick = (count: number) => {
    const maxCanDraw = Math.max(1, availableCandidates.length || 1);
    const next = clamp(count, 1, maxCanDraw);
    setFieldInputs(prev => ({ ...prev, howMany: String(next) }));
    setConfig(prev => ({ ...prev, howMany: next }));
    clearUiMessage();
  };

  const handleDraw = async () => {
    clearUiMessage();

    if (!isFormValid) {
      const firstError = fieldErrors.minNum || fieldErrors.maxNum || fieldErrors.howMany || '請先修正輸入欄位';
      setUi(prev => ({ ...prev, errorMessage: firstError }));
      return;
    }

    const poolBefore = availableCandidates.length;
    if (poolBefore === 0) {
      setUi(prev => ({ ...prev, errorMessage: '沒有可抽取的號碼，請檢查缺席設定或條件' }));
      return;
    }

    if (draftConfig.howMany > poolBefore) {
      setUi(prev => ({ ...prev, errorMessage: `一次抽幾人不可超過可抽人數（${poolBefore}）` }));
      return;
    }

    // 抽號開始
    setConfig(prev => ({
      ...prev,
      minNum: draftConfig.minNum,
      maxNum: draftConfig.maxNum,
      howMany: draftConfig.howMany
    }));
    setDrawStatus('drawing');

    if (config.animationEnabled) {
      animationTimerRef.current = window.setInterval(() => {
        const preview = PickerLogic.drawNumbers(availableCandidates, Math.min(draftConfig.howMany, availableCandidates.length));
        setAnimPreview(preview);
      }, 90);
      await new Promise(resolve => setTimeout(resolve, 850));
    }

    const raw = PickerLogic.drawNumbers(availableCandidates, draftConfig.howMany);
    if (config.avoidRepeat) {
      setDrawnHistory(prev => Array.from(new Set([...prev, ...raw])));
    }

    const remainingAfter = config.avoidRepeat ? Math.max(0, poolBefore - raw.length) : poolBefore;

    setLastResult({
      raw,
      timestamp: Date.now(),
      poolSizeBefore: poolBefore,
      poolSizeAfter: remainingAfter
    });

    setDrawStatus('done');
    setAnimPreview([]);
    setUi(prev => ({ ...prev, successMessage: '抽號完成！' }));
    playBeep();
  };

  const handleCopyResult = async () => {
    if (!lastResult) return;
    try {
      await navigator.clipboard.writeText(lastResult.raw.join(', '));
      setUi(prev => ({ ...prev, successMessage: '已複製抽號結果' }));
    } catch {
      setUi(prev => ({ ...prev, errorMessage: '複製失敗，請手動選取結果' }));
    }
  };

  const handleClearResult = () => {
    setLastResult(null);
    setAnimPreview([]);
    setDrawStatus('idle');
    clearUiMessage();
  };

  const handleResetAll = () => {
    setConfig(DEFAULT_CONFIG);
    setFieldInputs({ minNum: '1', maxNum: '27', howMany: '1' });
    setLastResult(null);
    setDrawnHistory([]);
    setAnimPreview([]);
    setDrawStatus('idle');
    setUi(prev => ({
      ...prev,
      errorMessage: '',
      successMessage: '已重設為預設值'
    }));
  };

  // --- Handlers: Module C (Absence) ---
  const toggleAbsence = (num: number) => {
    setConfig(prev => {
      const isAbsent = prev.absentNumbers.includes(num);
      return {
        ...prev,
        absentNumbers: isAbsent
          ? prev.absentNumbers.filter(n => n !== num)
          : [...prev.absentNumbers, num].sort((a, b) => a - b)
      };
    });
  };

  const clearAbsence = () => {
    setConfig(prev => ({ ...prev, absentNumbers: [] }));
  };

  const handleSaveAbsence = () => {
    setConfig(prev => ({
      ...prev,
      absentNumbers: prev.absentNumbers.filter(n => n >= prev.minNum && n <= prev.maxNum)
    }));
    setUi(prev => ({ ...prev, currentPage: 'main', successMessage: '缺席名單已更新' }));
  };

  useEffect(() => {
    return () => {
      if (animationTimerRef.current) window.clearInterval(animationTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (drawStatus !== 'drawing' && animationTimerRef.current) {
      window.clearInterval(animationTimerRef.current);
      animationTimerRef.current = null;
    }
  }, [drawStatus]);

  // 鍵盤操作：Enter 抽號、Esc 返回主頁
  useEffect(() => {
    const onKeydown = async (event: KeyboardEvent) => {
      if (event.key === 'Enter' && ui.currentPage === 'main') {
        event.preventDefault();
        if (drawStatus !== 'drawing' && isFormValid) await handleDraw();
      }

      if (event.key === 'Escape') {
        if (ui.currentPage === 'absence') {
          setUi(prev => ({ ...prev, currentPage: 'main' }));
          return;
        }
      }
    };

    window.addEventListener('keydown', onKeydown);
    return () => window.removeEventListener('keydown', onKeydown);
  }, [ui.currentPage, drawStatus, isFormValid, fieldErrors]);

  const onInputArrowAdjust = (
    event: React.KeyboardEvent<HTMLInputElement>,
    field: keyof FieldInputs,
    currentValue: string
  ) => {
    if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return;
    event.preventDefault();
    const parsed = parseStrictInt(currentValue) ?? 1;
    const delta = event.key === 'ArrowUp' ? 1 : -1;
    const next = Math.max(1, parsed + delta);
    handleNumericChange(field, String(next));
  };

  return (
    <div className="max-w-4xl mx-auto p-4 md:p-6 font-sans text-slate-700 bg-slate-50 min-h-screen">
      {/* Header Area */}
      <div className="mb-3 flex items-center justify-between gap-4">
        <div />
      </div>

      {/* Error / Success Messages */}
      {ui.errorMessage && (
        <div className="mb-4 p-3 bg-rose-50 border border-rose-100 text-rose-700 rounded-xl flex items-center gap-2 font-bold text-sm animate-in slide-in-from-top-2">
          <AlertCircle size={18} />
          {ui.errorMessage}
        </div>
      )}
      {ui.successMessage && (
        <div className="mb-4 p-3 bg-emerald-50 border border-emerald-100 text-emerald-700 rounded-xl flex items-center gap-2 font-bold text-sm animate-in slide-in-from-top-2">
          <CheckCircle2 size={18} />
          {ui.successMessage}
        </div>
      )}

      {/* --- PAGE: MAIN --- */}
      {ui.currentPage === 'main' && (
        <div className="space-y-5 animate-in fade-in slide-in-from-left-4 duration-300">
          {/* 1. Settings Panel */}
          <div className="bg-white rounded-[2rem] shadow-xl shadow-slate-200/50 border border-slate-100 p-6 md:p-8">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
              <div className="flex items-center gap-2 text-slate-500 font-bold text-sm uppercase tracking-wider">
                <Settings size={16} />
                基礎設定
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => setConfig(prev => ({ ...prev, avoidRepeat: !prev.avoidRepeat }))}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors ${config.avoidRepeat
                    ? 'bg-indigo-50 text-indigo-700 border-indigo-200'
                    : 'bg-white text-slate-500 border-slate-200 hover:bg-slate-50'}`}
                >
                  避免重複抽到：{config.avoidRepeat ? '開' : '關'}
                </button>
                <button
                  onClick={() => setConfig(prev => ({ ...prev, animationEnabled: !prev.animationEnabled }))}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors ${config.animationEnabled
                    ? 'bg-indigo-50 text-indigo-700 border-indigo-200'
                    : 'bg-white text-slate-500 border-slate-200 hover:bg-slate-50'}`}
                >
                  抽號動畫：{config.animationEnabled ? '開' : '關'}
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-5 mb-4">
              {/* 起始號碼 */}
              <div className="space-y-2">
                <label className="text-sm font-black text-slate-700">起始號碼</label>
                <input
                  type="text"
                  inputMode="numeric"
                  value={fieldInputs.minNum}
                  onChange={(e) => handleNumericChange('minNum', e.target.value)}
                  onBlur={() => autoFixFieldOnBlur('minNum')}
                  onKeyDown={(e) => onInputArrowAdjust(e, 'minNum', fieldInputs.minNum)}
                  className={`w-full text-2xl font-black text-center p-4 rounded-2xl bg-white border-2 transition-all outline-none caret-indigo-600 selection:bg-indigo-200 ${fieldErrors.minNum
                    ? 'border-rose-300 focus:border-rose-500 shadow-[0_0_0_4px_rgba(244,63,94,0.15)]'
                    : 'border-slate-300 hover:border-indigo-300 focus:border-indigo-500 shadow-[0_0_0_4px_rgba(99,102,241,0.15)]'}`}
                  aria-invalid={Boolean(fieldErrors.minNum)}
                />
                <p className={`text-xs min-h-[18px] font-bold ${fieldErrors.minNum ? 'text-rose-600' : 'text-slate-400'}`}>
                  {fieldErrors.minNum || '需為整數，且大於等於 1'}
                </p>
              </div>

              {/* 結束號碼 */}
              <div className="space-y-2">
                <label className="text-sm font-black text-slate-700">結束號碼</label>
                <input
                  type="text"
                  inputMode="numeric"
                  value={fieldInputs.maxNum}
                  onChange={(e) => handleNumericChange('maxNum', e.target.value)}
                  onBlur={() => autoFixFieldOnBlur('maxNum')}
                  onKeyDown={(e) => onInputArrowAdjust(e, 'maxNum', fieldInputs.maxNum)}
                  className={`w-full text-2xl font-black text-center p-4 rounded-2xl bg-white border-2 transition-all outline-none caret-indigo-600 selection:bg-indigo-200 ${fieldErrors.maxNum
                    ? 'border-rose-300 focus:border-rose-500 shadow-[0_0_0_4px_rgba(244,63,94,0.15)]'
                    : 'border-slate-300 hover:border-indigo-300 focus:border-indigo-500 shadow-[0_0_0_4px_rgba(99,102,241,0.15)]'}`}
                  aria-invalid={Boolean(fieldErrors.maxNum)}
                />
                <p className={`text-xs min-h-[18px] font-bold ${fieldErrors.maxNum ? 'text-rose-600' : 'text-slate-400'}`}>
                  {fieldErrors.maxNum || '需為整數，且不可小於起始號碼'}
                </p>
              </div>

              {/* 一次抽幾人 */}
              <div className="space-y-2">
                <label className="text-sm font-black text-slate-700">一次抽幾人</label>
                <div className="relative">
                  <input
                    type="text"
                    inputMode="numeric"
                    value={fieldInputs.howMany}
                    onChange={(e) => handleNumericChange('howMany', e.target.value)}
                    onBlur={() => autoFixFieldOnBlur('howMany')}
                    onKeyDown={(e) => onInputArrowAdjust(e, 'howMany', fieldInputs.howMany)}
                    className={`w-full text-2xl font-black text-center p-4 rounded-2xl bg-indigo-50 border-2 text-indigo-700 transition-all outline-none caret-indigo-700 selection:bg-indigo-200 ${fieldErrors.howMany
                      ? 'border-rose-300 focus:border-rose-500 shadow-[0_0_0_4px_rgba(244,63,94,0.15)]'
                      : 'border-indigo-300 hover:border-indigo-400 focus:border-indigo-500 shadow-[0_0_0_4px_rgba(99,102,241,0.18)]'}`}
                    aria-invalid={Boolean(fieldErrors.howMany)}
                  />
                  <div className="absolute right-4 top-1/2 -translate-y-1/2 text-indigo-300 font-bold text-sm pointer-events-none">人</div>

                  {/* 步進控制 */}
                  <div className="absolute left-2 top-1/2 -translate-y-1/2 flex items-center gap-1">
                    <button
                      onClick={() => updateHowManyQuick((parseStrictInt(fieldInputs.howMany) ?? 1) - 1)}
                      className="w-8 h-8 rounded-lg bg-white/80 border border-indigo-200 text-indigo-500 hover:text-indigo-700 hover:bg-white transition-colors flex items-center justify-center"
                      title="減少 1"
                    >
                      <Minus size={14} />
                    </button>
                    <button
                      onClick={() => updateHowManyQuick((parseStrictInt(fieldInputs.howMany) ?? 1) + 1)}
                      className="w-8 h-8 rounded-lg bg-white/80 border border-indigo-200 text-indigo-500 hover:text-indigo-700 hover:bg-white transition-colors flex items-center justify-center"
                      title="增加 1"
                    >
                      <Plus size={14} />
                    </button>
                  </div>
                </div>
                <p className={`text-xs min-h-[18px] font-bold ${fieldErrors.howMany ? 'text-rose-600' : 'text-slate-400'}`}>
                  {fieldErrors.howMany || `需為整數，且不可超過可抽人數（${availableCandidates.length}）`}
                </p>

                {/* 教室快捷操作 */}
                <div className="flex items-center gap-2 pt-1">
                  {[1, 2, 5].map(n => (
                    <button
                      key={n}
                      onClick={() => updateHowManyQuick(n)}
                      className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 hover:border-indigo-300 hover:bg-indigo-50 text-xs font-bold text-slate-600 hover:text-indigo-700 transition-colors"
                    >
                      抽{n}人
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Stats Bar */}
            <div className="flex flex-wrap gap-3 mb-5">
              <div className="px-3 py-1.5 bg-slate-100 rounded-lg text-xs font-bold text-slate-700 flex items-center gap-2 border border-slate-200">
                <Users size={14} />
                總人數：{totalRangeCount}
              </div>

              <button
                onClick={() => setUi(prev => ({ ...prev, currentPage: 'absence' }))}
                className="px-3 py-1.5 bg-rose-50 rounded-lg text-xs font-bold text-rose-700 flex items-center gap-2 border border-rose-200 hover:bg-rose-100 transition-colors"
                title="開啟缺席設定"
              >
                <UserX size={14} />
                缺席人數：{absentCount}
              </button>

              <button
                onClick={() => setShowAvailableHint(prev => !prev)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-2 border transition-colors ${parseStrictInt(fieldInputs.howMany) !== null && parseStrictInt(fieldInputs.howMany)! > availableCandidates.length
                  ? 'bg-amber-50 text-amber-700 border-amber-200'
                  : 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'}`}
                title="顯示可抽人數計算方式"
              >
                <CheckCircle2 size={14} />
                可抽人數：{availableCandidates.length}
                <Info size={12} />
              </button>
            </div>

            {showAvailableHint && (
              <div className="mb-5 p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-600 font-bold">
                可抽人數 = 範圍內人數 - 缺席人數 {config.oddEven !== 'all' ? '- 單雙號過濾' : ''} {config.avoidRepeat ? '- 已抽過人數' : ''}
              </div>
            )}

            {/* Advanced Settings */}
            <div className="border-t border-slate-100 pt-4">
              <button
                onClick={() => setUi(prev => ({ ...prev, advancedOpen: !prev.advancedOpen }))}
                className="w-full flex items-center justify-between text-sm font-bold text-slate-600 hover:text-indigo-600 transition-colors mb-3"
              >
                <span className="flex items-center gap-2">
                  {ui.advancedOpen ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                  進階設定（缺席 / 重複 / 動畫）
                </span>
                <span className="text-xs px-2 py-1 rounded bg-indigo-50 text-indigo-600 border border-indigo-100">
                  已啟用 {advancedEnabledCount} 項
                </span>
              </button>

              {ui.advancedOpen && (
                <div className="bg-slate-50 rounded-xl p-4 animate-in slide-in-from-top-2 space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <button
                      onClick={() => setUi(prev => ({ ...prev, currentPage: 'absence' }))}
                      className="bg-white border border-slate-200 hover:bg-rose-50 hover:text-rose-700 hover:border-rose-200 text-slate-700 px-4 py-2 rounded-lg text-sm font-bold transition-all shadow-sm flex items-center justify-between"
                    >
                      <span className="flex items-center gap-2"><UserX size={16} /> 缺席設定</span>
                      <span>{config.absentNumbers.length} 人</span>
                    </button>

                    <button
                      onClick={() => setConfig(prev => ({ ...prev, soundEnabled: !prev.soundEnabled }))}
                      className={`px-4 py-2 rounded-lg text-sm font-bold border transition-colors flex items-center justify-between ${config.soundEnabled
                        ? 'bg-indigo-50 text-indigo-700 border-indigo-200'
                        : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'}`}
                    >
                      <span className="flex items-center gap-2">{config.soundEnabled ? <Volume2 size={16} /> : <VolumeX size={16} />} 音效</span>
                      <span>{config.soundEnabled ? '開啟' : '關閉'}</span>
                    </button>
                  </div>

                  <div>
                    <p className="text-xs font-bold text-slate-500 mb-2">抽號條件</p>
                    <div className="flex gap-2 flex-wrap">
                      {[
                        { label: '全部', value: 'all' as const },
                        { label: '只抽單號', value: 'odd' as const },
                        { label: '只抽雙號', value: 'even' as const }
                      ].map(opt => (
                        <button
                          key={opt.value}
                          onClick={() => setConfig(prev => ({ ...prev, oddEven: opt.value }))}
                          className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors ${config.oddEven === opt.value
                            ? 'bg-indigo-50 text-indigo-700 border-indigo-200'
                            : 'bg-white text-slate-500 border-slate-200 hover:bg-slate-100'}`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="flex justify-end">
                    <button
                      onClick={handleResetAll}
                      className="px-4 py-2 rounded-lg text-sm font-bold border border-slate-300 bg-white hover:bg-slate-100 text-slate-600 flex items-center gap-2"
                    >
                      <RotateCcw size={15} />
                      重設
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* GO Button */}
            <button
              onClick={handleDraw}
              disabled={goUiState === 'invalid' || goUiState === 'drawing'}
              className={`w-full mt-5 text-white text-xl font-black py-2.5 rounded-xl shadow-lg transition-all flex items-center justify-center gap-2 ${goUiState === 'invalid'
                ? 'bg-indigo-300 cursor-not-allowed shadow-indigo-100'
                : goUiState === 'drawing'
                  ? 'bg-indigo-500 animate-pulse cursor-wait shadow-indigo-200'
                  : 'bg-indigo-600 hover:bg-indigo-700 hover:shadow-2xl hover:shadow-indigo-300 hover:-translate-y-0.5 active:translate-y-0 shadow-indigo-200'}`}
            >
              <Play size={16} fill="currentColor" />
              {goUiState === 'drawing' ? '抽取中…' : goUiState === 'done' ? '再抽一次' : 'GO'}
            </button>

            {goUiState === 'invalid' && (
              <p className="text-xs text-rose-600 font-bold mt-2 flex items-center gap-1">
                <AlertCircle size={13} />
                請先修正上方欄位錯誤，再執行抽號
              </p>
            )}
          </div>

          {/* Result Display (強化可視區) */}
          <div className="bg-white rounded-[2rem] shadow-xl shadow-slate-200/50 border border-slate-100 p-6 md:p-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-black text-slate-800 text-lg flex items-center gap-2">
                <Sparkles className="text-indigo-500" size={18} />
                抽號結果
              </h3>
              <span className="text-xs font-bold text-slate-500">
                {lastResult ? new Date(lastResult.timestamp).toLocaleTimeString() : '尚未抽號'}
              </span>
            </div>

            {/* 大字模式 */}
            <div className="mb-4 p-3 rounded-2xl border border-indigo-100 bg-indigo-50/70 min-h-[68px] flex items-center justify-center">
              {drawStatus === 'drawing' && animPreview.length > 0 ? (
                <div className="text-2xl md:text-3xl font-black text-indigo-500 tracking-wide animate-pulse">
                  {animPreview.join(' ・ ')}
                </div>
              ) : lastResult ? (
                <div className="text-2xl md:text-3xl font-black text-indigo-700 tracking-wide text-center">
                  {lastResult.raw.join(' ・ ')}
                </div>
              ) : (
                <p className="text-slate-400 font-bold">按下 GO 後，抽中號碼會顯示在這裡</p>
              )}
            </div>

            {/* 名單模式 */}
            <div className="mb-4">
              <p className="text-xs font-bold text-slate-500 mb-2 uppercase tracking-wider">名單模式</p>
              <div className="flex flex-wrap gap-1.5 min-h-[28px]">
                {lastResult ? (
                  lastResult.raw.map((num, index) => (
                    <span key={`raw-${num}-${index}`} className="px-2 py-1 rounded-lg bg-white border border-slate-200 text-slate-700 font-black text-sm">
                      {num}
                    </span>
                  ))
                ) : (
                  <span className="text-sm text-slate-400 font-bold">尚無結果</span>
                )}
              </div>
            </div>

            {config.avoidRepeat && (
              <div className="mb-4 text-xs font-bold text-slate-600 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2">
                已抽過人數：{drawnHistory.length} ／ 剩餘可抽：{availableCandidates.length}
              </div>
            )}

            <div className="flex flex-wrap gap-2">
              <button
                onClick={handleDraw}
                disabled={!isFormValid || goUiState === 'drawing'}
                className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:bg-indigo-300 text-white font-bold text-sm transition-colors"
              >
                再抽一次
              </button>
              <button
                onClick={handleClearResult}
                className="px-4 py-2 rounded-lg bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 font-bold text-sm transition-colors"
              >
                清空結果
              </button>
              <button
                onClick={handleCopyResult}
                disabled={!lastResult}
                className="px-4 py-2 rounded-lg bg-white border border-slate-200 hover:bg-indigo-50 disabled:opacity-50 text-slate-700 font-bold text-sm transition-colors flex items-center gap-1.5"
              >
                <Copy size={14} />
                複製結果
              </button>
            </div>
          </div>
        </div>
      )}

      {/* --- PAGE: ABSENCE --- */}
      {ui.currentPage === 'absence' && (
        <div className="space-y-6 animate-in fade-in slide-in-from-right-4 duration-300">
          <div className="flex items-center justify-between bg-white p-4 rounded-2xl shadow-sm border border-slate-100">
            <button
              onClick={() => setUi(prev => ({ ...prev, currentPage: 'main' }))}
              className="p-2 hover:bg-slate-100 rounded-full text-slate-400 hover:text-slate-600 transition-colors"
            >
              <ArrowLeft size={24} />
            </button>
            <h3 className="font-black text-slate-700 text-lg">缺席設定</h3>
            <div className="w-10" />
          </div>

          <div className="bg-white rounded-[2rem] shadow-xl shadow-slate-200/50 border border-slate-100 p-6">
            <div className="mb-4 flex justify-between items-center gap-2 flex-wrap">
              <p className="text-sm font-bold text-slate-600">
                點擊號碼切換出席狀態（範圍 {config.minNum} ~ {config.maxNum}）
              </p>
              <button
                onClick={clearAbsence}
                className="text-xs font-bold text-emerald-700 hover:bg-emerald-50 px-3 py-1.5 rounded-lg transition-colors border border-emerald-100"
              >
                全部出席
              </button>
            </div>

            <div className="grid grid-cols-5 sm:grid-cols-8 md:grid-cols-10 gap-3 max-h-[60vh] overflow-y-auto p-1">
              {Array.from({ length: Math.max(0, config.maxNum - config.minNum + 1) }, (_, i) => i + config.minNum).map(num => {
                const isAbsent = config.absentNumbers.includes(num);
                return (
                  <button
                    key={num}
                    onClick={() => toggleAbsence(num)}
                    className={`
                      aspect-square rounded-xl font-black text-lg transition-all shadow-sm border-2
                      ${isAbsent
                        ? 'bg-rose-50 border-rose-200 text-rose-500'
                        : 'bg-white border-slate-200 hover:border-indigo-300 text-slate-700 hover:text-indigo-700'}
                    `}
                  >
                    {num}
                  </button>
                );
              })}
            </div>

            <div className="mt-6 pt-6 border-t border-slate-100 flex justify-end">
              <button
                onClick={handleSaveAbsence}
                className="bg-slate-800 hover:bg-slate-900 text-white px-8 py-3 rounded-xl font-bold shadow-lg transition-all flex items-center gap-2"
              >
                <Save size={18} />
                儲存設定
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
