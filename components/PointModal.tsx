
import React, { useState, useMemo } from 'react';
import { Behavior, Log, Student } from '../types.ts';
import { X, Gift, History, Maximize2, ChevronLeft, ChevronRight, Search, Calendar } from 'lucide-react';

interface PointModalProps {
  students: Student[]; // Selected students objects
  logs: Log[]; // Global logs
  positiveBehaviors: Behavior[];
  negativeBehaviors: Behavior[];
  isOpen: boolean;
  onClose: () => void;
  onGivePoint: (behavior: Behavior) => void;
  onRedeem: (amount: number) => void;
}

export const PointModal: React.FC<PointModalProps> = ({ 
  students, 
  logs,
  positiveBehaviors,
  negativeBehaviors,
  isOpen, 
  onClose, 
  onGivePoint,
  onRedeem
}) => {
  const [activeTab, setActiveTab] = useState<'positive' | 'negative' | 'redeem' | 'history'>('positive');
  const [redeemAmount, setRedeemAmount] = useState<string>('');
  const [zoomedAvatar, setZoomedAvatar] = useState<string | null>(null);

  // History State
  const [historyDate, setHistoryDate] = useState<Date>(new Date());
  const [searchQuery, setSearchQuery] = useState('');

  const studentCount = students.length;

  // Filter logs logic
  const filteredLogs = useMemo(() => {
    const selectedIds = students.map(s => s.id);
    
    // 1. Filter by Student
    let result = logs.filter(log => selectedIds.includes(log.studentId));

    // 2. Filter by Date (Only for history tab)
    if (activeTab === 'history') {
      const targetDateStr = historyDate.toDateString();
      result = result.filter(log => new Date(log.timestamp).toDateString() === targetDateStr);

      // 3. Filter by Search Query
      if (searchQuery.trim()) {
        const query = searchQuery.toLowerCase();
        result = result.filter(log => 
          log.studentName.toLowerCase().includes(query) || 
          log.behaviorName.toLowerCase().includes(query)
        );
      }
    }

    return result.sort((a, b) => b.timestamp - a.timestamp);
  }, [logs, students, activeTab, historyDate, searchQuery]);

  if (!isOpen) return null;

  const handleRedeemSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const val = parseInt(redeemAmount);
    if (!isNaN(val) && val > 0) {
      onRedeem(val);
      onClose();
    }
  };

  const getBehaviorIcon = (name: string) => {
    const p = positiveBehaviors.find(b => b.name === name);
    if (p) return p.icon;
    const n = negativeBehaviors.find(b => b.name === name);
    if (n) return n.icon;
    if (name === '獎勵兌換') return '🎁';
    if (name === '分數歸零') return '🔄';
    return '📝';
  };

  // Date Navigation
  const changeDate = (days: number) => {
    const newDate = new Date(historyDate);
    newDate.setDate(newDate.getDate() + days);
    setHistoryDate(newDate);
  };

  return (
    <>
      <div className="fixed inset-0 bg-slate-900/60 flex items-center justify-center z-50 backdrop-blur-sm p-4 animate-in fade-in duration-200">
        <div className="bg-white rounded-[2rem] w-full max-w-3xl overflow-hidden shadow-2xl flex flex-col max-h-[90vh] border-4 border-white/50">
          
          {/* Header Profile Area - Compact Version */}
          <div className="bg-white p-3 border-b border-slate-100 flex justify-between items-center relative shadow-sm z-10">
            <div className="flex items-center gap-3">
              {/* Avatar Display - Clickable to Zoom */}
              <div className="flex -space-x-3 overflow-hidden cursor-pointer" onClick={() => studentCount === 1 && setZoomedAvatar(students[0].avatar)}>
                {students.slice(0, 3).map((s, i) => (
                  <div key={s.id} className="relative transition-transform hover:scale-110 hover:z-10">
                     <img 
                      src={s.avatar} 
                      alt={s.name} 
                      className="w-12 h-12 rounded-full border-4 border-white bg-slate-100 object-cover shadow-sm"
                    />
                    {studentCount === 1 && (
                      <div className="absolute inset-0 flex items-center justify-center bg-black/0 hover:bg-black/10 rounded-full transition-colors">
                        <Maximize2 size={12} className="text-white opacity-0 hover:opacity-100 drop-shadow-md" />
                      </div>
                    )}
                  </div>
                ))}
                {studentCount > 3 && (
                  <div className="w-12 h-12 rounded-full border-4 border-white bg-slate-100 flex items-center justify-center font-bold text-slate-400 text-xs">
                    +{studentCount - 3}
                  </div>
                )}
              </div>

              <div>
                <h2 className="text-lg font-black text-slate-700 tracking-tight leading-none">
                  {studentCount === 1 ? students[0].name : `${studentCount} 位學生`}
                </h2>
                <p className="text-slate-400 font-bold text-xs mt-0.5">
                  {studentCount === 1 ? `${students[0].number} 號 • 目前 ${students[0].score} 分` : '批量操作'}
                </p>
              </div>
            </div>

            <button onClick={onClose} className="p-2 hover:bg-slate-100 rounded-full text-slate-400 transition-colors">
              <X size={24} />
            </button>
          </div>

          {/* Tabs */}
          <div className="flex p-2 gap-2 bg-slate-50 border-b border-slate-100 overflow-x-auto">
            <button 
              className={`flex-1 py-2.5 px-4 rounded-xl font-bold text-sm sm:text-base transition-all whitespace-nowrap ${activeTab === 'positive' ? 'bg-white shadow-sm text-emerald-500 ring-2 ring-emerald-100' : 'text-slate-400 hover:text-slate-600 hover:bg-slate-200/50'}`}
              onClick={() => setActiveTab('positive')}
            >
              表現優異
            </button>
            <button 
              className={`flex-1 py-2.5 px-4 rounded-xl font-bold text-sm sm:text-base transition-all whitespace-nowrap ${activeTab === 'negative' ? 'bg-white shadow-sm text-rose-500 ring-2 ring-rose-100' : 'text-slate-400 hover:text-slate-600 hover:bg-slate-200/50'}`}
              onClick={() => setActiveTab('negative')}
            >
              待加強
            </button>
            <button 
              className={`flex-1 py-2.5 px-4 rounded-xl font-bold text-sm sm:text-base transition-all whitespace-nowrap ${activeTab === 'redeem' ? 'bg-white shadow-sm text-purple-500 ring-2 ring-purple-100' : 'text-slate-400 hover:text-slate-600 hover:bg-slate-200/50'}`}
              onClick={() => setActiveTab('redeem')}
            >
              兌換
            </button>
            <div className="w-px bg-slate-200 mx-1"></div>
            <button 
              className={`flex-1 py-2.5 px-4 rounded-xl font-bold text-sm sm:text-base transition-all whitespace-nowrap flex items-center justify-center gap-2 ${activeTab === 'history' ? 'bg-white shadow-sm text-indigo-500 ring-2 ring-indigo-100' : 'text-slate-400 hover:text-slate-600 hover:bg-slate-200/50'}`}
              onClick={() => setActiveTab('history')}
            >
              <History size={16} />
              紀錄
            </button>
          </div>

          {/* Content */}
          <div className="p-6 overflow-y-auto bg-slate-50/50 flex-1 min-h-[300px] flex flex-col">
            {activeTab === 'positive' && (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4 animate-in slide-in-from-bottom-2 duration-300">
                {positiveBehaviors.map(behavior => (
                  <button 
                    key={behavior.id}
                    onClick={() => { onGivePoint(behavior); onClose(); }}
                    className="flex flex-col items-center justify-center p-4 bg-white border-2 border-slate-100 hover:border-emerald-300 rounded-2xl transition-all hover:-translate-y-1 hover:shadow-lg group active:scale-95"
                  >
                    <div className="text-5xl mb-3 group-hover:scale-110 transition-transform filter drop-shadow-sm">{behavior.icon}</div>
                    <span className="font-bold text-slate-700 text-base text-center">{behavior.name}</span>
                    <span className="inline-block mt-2 text-xs font-black text-emerald-600 bg-emerald-100 px-3 py-1 rounded-full">+{behavior.value}</span>
                  </button>
                ))}
              </div>
            )}

            {activeTab === 'negative' && (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4 animate-in slide-in-from-bottom-2 duration-300">
                {negativeBehaviors.map(behavior => (
                  <button 
                    key={behavior.id}
                    onClick={() => { onGivePoint(behavior); onClose(); }}
                    className="flex flex-col items-center justify-center p-4 bg-white border-2 border-slate-100 hover:border-rose-300 rounded-2xl transition-all hover:-translate-y-1 hover:shadow-lg group active:scale-95"
                  >
                    <div className="text-5xl mb-3 group-hover:scale-110 transition-transform filter drop-shadow-sm">{behavior.icon}</div>
                    <span className="font-bold text-slate-700 text-base text-center">{behavior.name}</span>
                    <span className="inline-block mt-2 text-xs font-black text-rose-600 bg-rose-100 px-3 py-1 rounded-full">{behavior.value}</span>
                  </button>
                ))}
              </div>
            )}

            {activeTab === 'redeem' && (
              <div className="flex flex-col items-center justify-center py-6 animate-in slide-in-from-bottom-2 duration-300 flex-1">
                <div className="bg-purple-100 p-6 rounded-[2rem] mb-6 shadow-inner">
                  <Gift className="text-purple-500 w-16 h-16" strokeWidth={1.5} />
                </div>
                <h3 className="text-xl font-black text-slate-700 mb-2">兌換獎品</h3>
                <p className="text-slate-500 mb-6 text-center max-w-sm font-medium">輸入要從選定學生身上扣除的點數。</p>
                
                <form onSubmit={handleRedeemSubmit} className="flex gap-3 w-full max-w-sm">
                  <input 
                    type="number" 
                    min="1"
                    placeholder="點數"
                    className="flex-1 border-2 border-slate-200 bg-white rounded-2xl px-6 py-4 text-xl font-bold focus:outline-none focus:border-purple-400 focus:ring-4 focus:ring-purple-100 transition-all placeholder:text-slate-300"
                    value={redeemAmount}
                    onChange={(e) => setRedeemAmount(e.target.value)}
                    autoFocus
                  />
                  <button 
                    type="submit"
                    disabled={!redeemAmount}
                    className="bg-purple-500 hover:bg-purple-600 disabled:bg-slate-200 disabled:text-slate-400 text-white font-bold rounded-2xl px-8 py-4 text-lg shadow-[0_4px_0_rgb(147,51,234)] hover:shadow-[0_2px_0_rgb(147,51,234)] hover:translate-y-[2px] active:shadow-none active:translate-y-[4px] transition-all"
                  >
                    扣除
                  </button>
                </form>
              </div>
            )}

            {activeTab === 'history' && (
              <div className="flex flex-col gap-4 h-full">
                
                {/* Date Navigation & Search */}
                <div className="flex flex-col sm:flex-row gap-3">
                   {/* Date Nav */}
                   <div className="flex items-center justify-between bg-white rounded-xl p-1 shadow-sm border border-slate-200 flex-1">
                      <button onClick={() => changeDate(-1)} className="p-2 hover:bg-slate-100 rounded-lg text-slate-400 hover:text-indigo-600 transition-colors">
                        <ChevronLeft size={20} />
                      </button>
                      <div className="flex items-center gap-2 font-black text-slate-600">
                        <Calendar size={16} className="text-indigo-400" />
                        {historyDate.toLocaleDateString()}
                      </div>
                      <button onClick={() => changeDate(1)} className="p-2 hover:bg-slate-100 rounded-lg text-slate-400 hover:text-indigo-600 transition-colors">
                         <ChevronRight size={20} />
                      </button>
                   </div>
                   
                   {/* Search */}
                   <div className="flex items-center bg-white rounded-xl px-3 py-2 shadow-sm border border-slate-200 flex-[1.5]">
                      <Search size={18} className="text-slate-300 mr-2" />
                      <input 
                        className="w-full bg-transparent border-none focus:outline-none text-sm font-bold text-slate-600 placeholder:text-slate-300"
                        placeholder="搜尋學生或行為..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                      />
                      {searchQuery && (
                        <button onClick={() => setSearchQuery('')} className="bg-slate-200 rounded-full p-0.5 text-slate-500 hover:text-slate-700">
                          <X size={12} />
                        </button>
                      )}
                   </div>
                </div>

                {/* Log List */}
                <div className="animate-in slide-in-from-bottom-2 duration-300 space-y-3 overflow-y-auto flex-1 pr-1">
                  {filteredLogs.length === 0 ? (
                     <div className="flex flex-col items-center justify-center py-12 text-slate-400 gap-3">
                       <History size={48} className="opacity-20" />
                       <p className="font-bold">此日期沒有相關紀錄</p>
                     </div>
                  ) : (
                    filteredLogs.map(log => (
                      <div key={log.id} className="bg-white p-4 rounded-2xl border border-slate-100 shadow-sm flex items-start gap-4 hover:shadow-md transition-shadow">
                         <div className="text-3xl bg-slate-50 w-14 h-14 flex items-center justify-center rounded-2xl shrink-0">
                           {getBehaviorIcon(log.behaviorName)}
                         </div>
                         <div className="flex-1">
                           <div className="flex justify-between items-start">
                              <div>
                                 <div className="font-black text-slate-700 text-lg flex items-center gap-2">
                                    <span className={`${log.pointChange > 0 ? 'text-emerald-500' : log.pointChange < 0 ? 'text-rose-500' : 'text-slate-500'}`}>
                                      {log.pointChange > 0 ? `+${log.pointChange}` : log.pointChange}
                                    </span>
                                    <span className="text-slate-400 font-medium text-sm">給</span>
                                    <span className="text-slate-600">{log.studentName}</span>
                                 </div>
                                 <div className="text-slate-500 font-bold mt-1">
                                   {log.behaviorName}
                                 </div>
                              </div>
                           </div>
                           <div className="mt-2 text-xs font-bold text-slate-300">
                              {new Date(log.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                           </div>
                         </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Full Size Avatar Modal */}
      {zoomedAvatar && (
         <div 
           className="fixed inset-0 bg-slate-900/90 z-[60] flex items-center justify-center p-4 cursor-zoom-out animate-in fade-in duration-300 backdrop-blur-md"
           onClick={() => setZoomedAvatar(null)}
         >
           <div className="relative animate-in zoom-in-50 duration-300">
             <img 
               src={zoomedAvatar} 
               alt="Full size" 
               className="max-w-full max-h-[80vh] rounded-3xl shadow-2xl border-8 border-white" 
             />
             <div className="absolute -bottom-12 left-0 right-0 text-center text-white/80 font-bold tracking-wide">
               點擊任意處關閉
             </div>
           </div>
           <button className="absolute top-6 right-6 text-white/50 hover:text-white transition-colors bg-white/10 hover:bg-white/20 p-2 rounded-full backdrop-blur-sm">
             <X size={32} />
           </button>
         </div>
      )}
    </>
  );
};
