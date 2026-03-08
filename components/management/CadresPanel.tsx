/**
 * CadresPanel：排幹部功能面板
 * 介面：左邊表格（職稱 + 負責學生 + 操作），右邊學生點選名單
 */
import React, { useState, useMemo } from 'react';
import type { CadreEntry } from '../../types/management';

/** 預設幹部清單 */
export const DEFAULT_CADRES: CadreEntry[] = [
  '班長', '副班長', '學藝股長', '風紀股長', '衛生股長',
  '總務股長', '康樂股長', '牛奶長', '榮譽長',
  '國語小老師', '英語小老師', '數學小老師', '自然小老師', '社會小老師',
].map(role => ({ role, student: '' }));

interface CadresPanelProps {
  cadreData: CadreEntry[];
  setCadreData: (d: CadreEntry[]) => void;
  studentMap: Record<string, string>;
  onBeforeChange: () => void;
  onAfterChange: () => void;
}

const CadresPanel: React.FC<CadresPanelProps> = ({ cadreData, setCadreData, studentMap, onBeforeChange, onAfterChange }) => {
  /** 目前選定的輸入目標索引，null 代表未選定 */
  const [activeIdx, setActiveIdx] = useState<number | null>(null);

  /** 已被分配的學生名稱集合（用於灰色標記） */
  const usedNames = useMemo(() => {
    const set = new Set<string>();
    cadreData.forEach(c => {
      if (c.student) c.student.split(',').map(s => s.trim()).forEach(n => { if (n) set.add(n); });
    });
    return set;
  }, [cadreData]);

  /** 排序過的學生名單 */
  const sortedKeys = useMemo(() => Object.keys(studentMap).sort((a, b) => parseInt(a) - parseInt(b)), [studentMap]);

  /** 修改某列的值 */
  const updateRow = (idx: number, field: keyof CadreEntry, value: string) => {
    onBeforeChange();
    const next = cadreData.map((item, i) => i === idx ? { ...item, [field]: value } : item);
    setCadreData(next);
    onAfterChange();
  };

  /** 新增列 */
  const addRow = () => {
    onBeforeChange();
    setCadreData([...cadreData, { role: '', student: '' }]);
    onAfterChange();
  };

  /** 刪除整列 */
  const deleteRow = (idx: number) => {
    onBeforeChange();
    setCadreData(cadreData.filter((_, i) => i !== idx));
    if (activeIdx === idx) setActiveIdx(null);
    onAfterChange();
  };

  /** 刪除最後一位學生 */
  const removeLastPerson = (idx: number) => {
    onBeforeChange();
    const arr = cadreData[idx].student.split(',').map(s => s.trim()).filter(Boolean);
    arr.pop();
    updateRow(idx, 'student', arr.join(', '));
  };

  /** 點擊右側名單，將學生加入目前選定欄位 */
  const pickStudent = (display: string) => {
    if (activeIdx === null) return;
    onBeforeChange();
    const current = cadreData[activeIdx].student;
    const next = current ? `${current}, ${display}` : display;
    const updated = cadreData.map((item, i) => i === activeIdx ? { ...item, student: next } : item);
    setCadreData(updated);
    onAfterChange();
  };

  return (
    <div className="flex gap-4 h-full">
      {/* ── 左側：表格區 ── */}
      <div className="flex-1 overflow-auto">
        {/* 標題列 */}
        <div className="flex justify-between items-center mb-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl flex items-center justify-center text-lg"
                 style={{ background: 'rgba(242,204,143,0.1)', boxShadow: '0 0 16px rgba(242,204,143,0.08)' }}>
              🎖️
            </div>
            <div>
              <h4 className="mgmt-heading text-base font-bold tracking-wide" style={{ color: 'var(--m-gold)' }}>
                班級幹部名單
              </h4>
              <p className="text-[10px] mt-0.5" style={{ color: 'var(--m-text-muted)' }}>共 {cadreData.length} 個職位</p>
            </div>
          </div>
          <button className="mgmt-btn-sage text-xs px-4 py-2" onClick={addRow}>➕ 增加職位</button>
        </div>

        {/* 提示 */}
        <div className="mgmt-hint mb-3 flex items-center gap-2">
          <span className="text-sm">💡</span>
          <span>先點選左側欄位（發光邊框），再點右側名單。亦可直接打字。</span>
        </div>

        {/* 表格 */}
        <table className="mgmt-table w-full text-sm">
          <thead>
            <tr>
              <th className="w-[26%]">職稱</th>
              <th>負責學生</th>
              <th className="w-[22%] text-center">操作</th>
            </tr>
          </thead>
          <tbody>
            {cadreData.map((item, idx) => (
              <tr key={idx}>
                <td>
                  <input
                    className="mgmt-input w-full font-bold"
                    value={item.role}
                    onChange={e => updateRow(idx, 'role', e.target.value)}
                    placeholder="輸入職稱…"
                  />
                </td>
                <td>
                  <input
                    className={`mgmt-input w-full ${activeIdx === idx ? 'active-target' : ''}`}
                    value={item.student}
                    placeholder="← 點此選擇學生"
                    onClick={() => setActiveIdx(idx)}
                    onChange={e => updateRow(idx, 'student', e.target.value)}
                  />
                </td>
                <td>
                  <div className="flex items-center justify-center gap-1.5">
                    <button className="mgmt-btn-danger text-[11px] px-2.5 py-1" onClick={() => removeLastPerson(idx)}
                      title="移除最後一位學生">👤−</button>
                    <button className="mgmt-btn-danger text-[11px] px-2.5 py-1" style={{ background: 'rgba(196,69,54,0.1)' }}
                      onClick={() => deleteRow(idx)} title="刪除整列">🗑️</button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* ── 右側：學生點選名單 ── */}
      <div className="mgmt-side-panel w-48 shrink-0 flex flex-col gap-2 p-3 overflow-hidden text-xs" style={{ height: 520 }}>
        <div className="text-center pb-2" style={{ borderBottom: '1px solid var(--m-border-light)' }}>
          <h6 className="mgmt-heading font-bold text-sm" style={{ color: 'var(--m-gold)' }}>📋 選擇學生</h6>
          <p className="text-[9px] mt-0.5" style={{ color: 'var(--m-text-muted)' }}>點擊名片即可填入</p>
        </div>

        {activeIdx !== null && (
          <div className="text-center">
            <span className="mgmt-badge mgmt-badge--coral">
              目標：{cadreData[activeIdx]?.role || `第${activeIdx + 1}列`}
            </span>
          </div>
        )}

        {activeIdx === null && (
          <div className="flex-1 flex flex-col items-center justify-center gap-3 py-8">
            <div className="w-12 h-12 rounded-xl flex items-center justify-center text-xl"
                 style={{ background: 'var(--m-elevated)', border: '1px dashed var(--m-border-light)' }}>
              🔒
            </div>
            <div className="text-center font-bold" style={{ color: 'var(--m-text-muted)', lineHeight: '1.6' }}>
              請先點選<br />左側目標欄位
            </div>
          </div>
        )}

        {activeIdx !== null && (
          <div className="flex-1 overflow-y-auto space-y-1 mt-1">
            {sortedKeys.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-full gap-2 py-8">
                <span className="text-2xl">📭</span>
                <span className="font-bold text-xs" style={{ color: 'var(--m-text-muted)' }}>無名單</span>
              </div>
            ) : (
              sortedKeys.map(key => {
                const name = studentMap[key];
                const display = parseInt(key) >= 1000 ? name : (parseInt(key) < 10 ? `0${key} ${name}` : `${key} ${name}`);
                const isUsed = usedNames.has(display);
                return (
                  <div
                    key={key}
                    onClick={() => pickStudent(display)}
                    className={`mgmt-pick-card ${isUsed ? 'used' : ''}`}
                  >
                    {display}
                  </div>
                );
              })
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default CadresPanel;
