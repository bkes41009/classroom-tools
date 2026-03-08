/**
 * CleaningPanel：掃區安排功能面板
 * 表格欄位：工作項目、人數、負責學生、操作
 * 右側可點選學生名單填入
 */
import React, { useState, useMemo } from 'react';
import type { CleaningTask } from '../../types/management';

/** 預設掃區工作 */
export const DEFAULT_CLEANING: CleaningTask[] = [
  '教室內掃地', '教室內拖地', '擦窗戶', '整理黑板',
  '整理電視電腦櫃', '一般垃圾', '回收垃圾', '洗手台',
  '陽台', '整理掃具', '走廊', '外掃區',
].map(name => ({ name, count: 2, students: '' }));

interface CleaningPanelProps {
  tasks: CleaningTask[];
  setTasks: (t: CleaningTask[]) => void;
  studentMap: Record<string, string>;
  onBeforeChange: () => void;
  onAfterChange: () => void;
}

const CleaningPanel: React.FC<CleaningPanelProps> = ({ tasks, setTasks, studentMap, onBeforeChange, onAfterChange }) => {
  const [activeIdx, setActiveIdx] = useState<number | null>(null);

  /** 已被分配的學生名稱集合 */
  const usedNames = useMemo(() => {
    const set = new Set<string>();
    tasks.forEach(t => {
      if (t.students) t.students.split(',').map(s => s.trim()).forEach(n => { if (n) set.add(n); });
    });
    return set;
  }, [tasks]);

  const sortedKeys = useMemo(() => Object.keys(studentMap).sort((a, b) => parseInt(a) - parseInt(b)), [studentMap]);

  /** 修改某列 */
  const updateRow = (idx: number, field: keyof CleaningTask, value: string | number) => {
    onBeforeChange();
    const next = tasks.map((item, i) => i === idx ? { ...item, [field]: value } : item);
    setTasks(next);
    onAfterChange();
  };

  /** 新增工作 */
  const addTask = () => {
    onBeforeChange();
    setTasks([...tasks, { name: '', count: 1, students: '' }]);
    onAfterChange();
  };

  /** 刪除整列 */
  const deleteRow = (idx: number) => {
    onBeforeChange();
    setTasks(tasks.filter((_, i) => i !== idx));
    if (activeIdx === idx) setActiveIdx(null);
    onAfterChange();
  };

  /** 刪除最後一位 */
  const removeLastPerson = (idx: number) => {
    onBeforeChange();
    const arr = tasks[idx].students.split(',').map(s => s.trim()).filter(Boolean);
    arr.pop();
    updateRow(idx, 'students', arr.join(', '));
  };

  /** 點擊名單加入 */
  const pickStudent = (display: string) => {
    if (activeIdx === null) return;
    onBeforeChange();
    const current = tasks[activeIdx].students;
    const next = current ? `${current}, ${display}` : display;
    const updated = tasks.map((item, i) => i === activeIdx ? { ...item, students: next } : item);
    setTasks(updated);
    onAfterChange();
  };

  return (
    <div className="flex gap-4 h-full">
      {/* ── 左側表格 ── */}
      <div className="flex-1 overflow-auto">
        {/* 標題列 */}
        <div className="flex justify-between items-center mb-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl flex items-center justify-center text-lg"
                 style={{ background: 'rgba(129,178,154,0.1)', boxShadow: '0 0 16px rgba(129,178,154,0.08)' }}>
              🧹
            </div>
            <div>
              <h4 className="mgmt-heading text-base font-bold tracking-wide" style={{ color: 'var(--m-sage)' }}>
                掃地工作分配
              </h4>
              <p className="text-[10px] mt-0.5" style={{ color: 'var(--m-text-muted)' }}>共 {tasks.length} 項工作</p>
            </div>
          </div>
          <button className="mgmt-btn-sage text-xs px-4 py-2" onClick={addTask}>➕ 增加掃區</button>
        </div>

        {/* 提示 */}
        <div className="mgmt-hint mb-3 flex items-center gap-2"
             style={{ background: 'rgba(129,178,154,0.06)', borderColor: 'rgba(129,178,154,0.12)', color: 'var(--m-sage)' }}>
          <span className="text-sm">💡</span>
          <span>先點選左側欄位（發光邊框），再點右側名單。亦可直接打字。</span>
        </div>

        {/* 表格 */}
        <table className="mgmt-table w-full text-sm">
          <thead>
            <tr>
              <th>工作項目</th>
              <th className="w-[10%] text-center">人數</th>
              <th>負責學生</th>
              <th className="w-[16%] text-center">操作</th>
            </tr>
          </thead>
          <tbody>
            {tasks.map((task, idx) => (
              <tr key={idx}>
                <td>
                  <input className="mgmt-input w-full font-bold" value={task.name}
                    onChange={e => updateRow(idx, 'name', e.target.value)}
                    placeholder="輸入工作…" />
                </td>
                <td className="text-center">
                  <input type="number" className="mgmt-input w-14 text-center" value={task.count}
                    onChange={e => updateRow(idx, 'count', +e.target.value || 1)} />
                </td>
                <td>
                  <input
                    className={`mgmt-input w-full ${activeIdx === idx ? 'active-target' : ''}`}
                    value={task.students}
                    placeholder="← 點此選擇學生"
                    onClick={() => setActiveIdx(idx)}
                    onChange={e => updateRow(idx, 'students', e.target.value)}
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

      {/* ── 右側名單 ── */}
      <div className="mgmt-side-panel w-48 shrink-0 flex flex-col gap-2 p-3 overflow-hidden text-xs"
           style={{ height: 520, borderColor: 'rgba(129,178,154,0.2)' }}>
        <div className="text-center pb-2" style={{ borderBottom: '1px solid var(--m-border-light)' }}>
          <h6 className="mgmt-heading font-bold text-sm" style={{ color: 'var(--m-sage)' }}>📋 選擇學生</h6>
          <p className="text-[9px] mt-0.5" style={{ color: 'var(--m-text-muted)' }}>點擊名片即可填入</p>
        </div>

        {activeIdx !== null && (
          <div className="text-center">
            <span className="mgmt-badge mgmt-badge--sage">
              目標：{tasks[activeIdx]?.name || `第${activeIdx + 1}列`}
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
                    style={!isUsed ? { borderColor: 'rgba(129,178,154,0.3)' } : {}}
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

export default CleaningPanel;
