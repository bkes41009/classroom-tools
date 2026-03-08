import React from 'react';
import { X, Trophy, Medal } from 'lucide-react';
import { Student } from '../types.ts';

interface LeaderboardModalProps {
  isOpen: boolean;
  onClose: () => void;
  students: Student[];
}

export const LeaderboardModal: React.FC<LeaderboardModalProps> = ({ isOpen, onClose, students }) => {
  if (!isOpen) return null;

  const sortedStudents = [...students].sort((a, b) => b.score - a.score);

  return (
    <div 
      className="fixed inset-0 bg-slate-900/60 flex items-center justify-center z-50 p-4 animate-in fade-in duration-200 backdrop-blur-sm"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-white rounded-[2.5rem] w-full max-w-md shadow-2xl relative flex flex-col max-h-[80vh] overflow-hidden">
        {/* Header */}
        <div className="bg-gradient-to-r from-yellow-400 to-orange-500 p-6 pb-8 text-white relative overflow-hidden">
            <div className="absolute top-0 right-0 p-4 opacity-20 transform rotate-12 pointer-events-none">
                <Trophy size={120} />
            </div>
            <button 
              type="button"
              onClick={onClose}
              className="absolute top-5 right-5 p-2 hover:bg-white/20 rounded-full text-white transition-colors z-20"
            >
              <X size={24} />
            </button>
            <h2 className="text-3xl font-black flex items-center gap-3 relative z-10">
              <Trophy size={32} className="text-yellow-200" />
              積分排行榜
            </h2>
            <p className="text-yellow-100 font-bold mt-2 relative z-10">
                誰是班級小英雄？
            </p>
        </div>

        {/* List */}
        <div className="overflow-y-auto p-4 flex-1 space-y-3 bg-slate-50">
            {sortedStudents.map((student, index) => {
                let rankIcon;
                let rankClass = "bg-white text-slate-500";
                let borderClass = "border-slate-200";
                
                if (index === 0) {
                    rankIcon = <Medal size={24} className="text-yellow-500" />;
                    rankClass = "bg-yellow-50 text-yellow-600";
                    borderClass = "border-yellow-200 ring-2 ring-yellow-100";
                } else if (index === 1) {
                    rankIcon = <Medal size={24} className="text-slate-400" />;
                    rankClass = "bg-slate-100 text-slate-600";
                    borderClass = "border-slate-300";
                } else if (index === 2) {
                    rankIcon = <Medal size={24} className="text-orange-600" />;
                    rankClass = "bg-orange-50 text-orange-700";
                    borderClass = "border-orange-200";
                }

                return (
                    <div key={student.id} className={`flex items-center gap-4 p-3 rounded-2xl border ${borderClass} shadow-sm transition-transform hover:scale-[1.02] ${index < 3 ? 'bg-white' : 'bg-white/80'}`}>
                        <div className={`w-10 h-10 flex items-center justify-center rounded-full font-black text-lg ${rankClass}`}>
                            {index < 3 ? rankIcon : index + 1}
                        </div>
                        
                        <div className="relative">
                            <img src={student.avatar} alt={student.name} className="w-12 h-12 rounded-full bg-slate-100 border-2 border-white shadow-sm" />
                            <div className="absolute -bottom-1 -right-1 bg-slate-800 text-white text-[10px] px-1.5 py-0.5 rounded-full font-bold">
                                {student.number}
                            </div>
                        </div>

                        <div className="flex-1">
                            <h3 className="font-bold text-slate-700">{student.name}</h3>
                        </div>

                        <div className="bg-indigo-50 text-indigo-600 px-3 py-1 rounded-lg font-black text-lg min-w-[3rem] text-center">
                            {student.score}
                        </div>
                    </div>
                );
            })}
        </div>
      </div>
    </div>
  );
};
