
import React, { useEffect, useState, useRef } from 'react';
import { Student } from '../types.ts';
import { Check, Edit2, UserX, UserCheck } from 'lucide-react';

interface StudentCardProps {
  student: Student;
  isSelected: boolean;
  isSelectionMode: boolean;
  isAttendanceMode: boolean;
  onClick: () => void;
  onEdit: (e: React.MouseEvent) => void;
  sizeLevel?: number; // 1 (Tiny) to 5 (Huge), default 3
}

export const StudentCard: React.FC<StudentCardProps> = ({ 
  student, 
  isSelected, 
  isSelectionMode, 
  isAttendanceMode,
  onClick, 
  onEdit,
  sizeLevel = 3
}) => {
  const [pointDelta, setPointDelta] = useState<number | null>(null);
  const prevScoreRef = useRef(student.score);
  const timeoutRef = useRef<number | null>(null);

  useEffect(() => {
    // Detect score change
    if (student.score !== prevScoreRef.current) {
      const diff = student.score - prevScoreRef.current;
      setPointDelta(diff);
      
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }

      timeoutRef.current = window.setTimeout(() => {
        setPointDelta(null);
      }, 1200); // Match CSS animation duration

      prevScoreRef.current = student.score;
    }
  }, [student.score]);

  // Dynamic Sizing Logic
  const getSizeClasses = (level: number) => {
    switch (level) {
      case 1: // Tiny
        return {
          minHeight: 'min-h-[70px]',
          avatar: 'w-8 h-8',
          name: 'text-xs',
          number: 'text-[8px]',
          badge: 'min-w-[1rem] h-4 text-[8px]',
          statusIcon: 'w-4 h-4',
          statusIconSize: 10,
          editIconSize: 10,
          checkSize: 8,
          checkContainer: 'w-3 h-3'
        };
      case 2: // Small
        return {
          minHeight: 'min-h-[80px]',
          avatar: 'w-9 h-9 sm:w-10 sm:h-10',
          name: 'text-xs sm:text-sm',
          number: 'text-[9px]',
          badge: 'min-w-[1.25rem] h-5 text-[9px]',
          statusIcon: 'w-4 h-4',
          statusIconSize: 10,
          editIconSize: 12,
          checkSize: 10,
          checkContainer: 'w-4 h-4'
        };
      case 3: // Medium (Current Default)
        return {
          minHeight: 'min-h-[90px]',
          avatar: 'w-10 h-10 sm:w-12 sm:h-12',
          name: 'text-sm',
          number: 'text-[9px]',
          badge: 'min-w-[1.25rem] h-5 text-[10px]',
          statusIcon: 'w-5 h-5',
          statusIconSize: 10,
          editIconSize: 12,
          checkSize: 10,
          checkContainer: 'w-4 h-4'
        };
      case 4: // Large
        return {
          minHeight: 'min-h-[110px]',
          avatar: 'w-14 h-14 sm:w-16 sm:h-16',
          name: 'text-base',
          number: 'text-[10px]',
          badge: 'min-w-[1.5rem] h-6 text-xs',
          statusIcon: 'w-6 h-6',
          statusIconSize: 12,
          editIconSize: 14,
          checkSize: 12,
          checkContainer: 'w-5 h-5'
        };
      case 5: // Huge
        return {
          minHeight: 'min-h-[140px]',
          avatar: 'w-20 h-20',
          name: 'text-lg',
          number: 'text-xs',
          badge: 'min-w-[1.75rem] h-7 text-sm',
          statusIcon: 'w-7 h-7',
          statusIconSize: 14,
          editIconSize: 16,
          checkSize: 14,
          checkContainer: 'w-6 h-6'
        };
      default:
        return {
          minHeight: 'min-h-[90px]',
          avatar: 'w-10 h-10 sm:w-12 sm:h-12',
          name: 'text-sm',
          number: 'text-[9px]',
          badge: 'min-w-[1.25rem] h-5 text-[10px]',
          statusIcon: 'w-5 h-5',
          statusIconSize: 10,
          editIconSize: 12,
          checkSize: 10,
          checkContainer: 'w-4 h-4'
        };
    }
  };

  const sizes = getSizeClasses(sizeLevel);

  return (
    <div 
      onClick={onClick}
      className={`
        relative group flex flex-col items-center justify-center p-1 rounded-xl cursor-pointer transition-all duration-200 select-none ${sizes.minHeight}
        ${student.isAbsent && !isAttendanceMode ? 'opacity-40 grayscale' : ''}
        ${isSelected 
          ? 'bg-indigo-50 ring-2 ring-indigo-500 transform scale-95' 
          : isAttendanceMode 
            ? (student.isAbsent ? 'bg-rose-50 ring-2 ring-rose-400' : 'bg-white ring-2 ring-emerald-400')
            : 'bg-white shadow-sm hover:shadow-md hover:-translate-y-0.5 border border-slate-100'
        }
      `}
    >
      {/* Edit Button (Top Right) */}
      {!isSelectionMode && !isAttendanceMode && (
        <button 
          onClick={onEdit}
          className="absolute top-1 right-1 p-0.5 text-slate-300 hover:text-indigo-600 hover:bg-indigo-50 rounded-full opacity-0 group-hover:opacity-100 transition-all duration-200 z-10"
          title="編輯"
        >
          <Edit2 size={sizes.editIconSize} />
        </button>
      )}

      {/* Floating Point Animation */}
      {pointDelta !== null && !isAttendanceMode && (
        <div className={`
          absolute z-30 top-0 left-1/2 -translate-x-1/2 font-black text-2xl float-up-fade pointer-events-none drop-shadow-md
          ${pointDelta > 0 ? 'text-emerald-500' : 'text-rose-500'}
        `}>
          {pointDelta > 0 ? `+${pointDelta}` : pointDelta}
        </div>
      )}

      {/* Avatar Container - Adjusted Size */}
      <div className="relative mb-1 mt-1">
        <div className={`${sizes.avatar} rounded-full overflow-hidden border-[2px] bg-slate-100 ${isAttendanceMode ? (student.isAbsent ? 'border-rose-200' : 'border-emerald-200') : 'border-white'} shadow-sm`}>
          <img src={student.avatar} alt={student.name} className="w-full h-full object-cover" />
        </div>
        
        {/* Score Badge - Adjusted Size */}
        {!isAttendanceMode && (
          <div className={`
            absolute -bottom-1 -right-1 ${sizes.badge} px-1 rounded-full flex items-center justify-center font-black text-white shadow-sm border-[1.5px] border-white
            ${student.score >= 0 ? 'bg-emerald-500' : 'bg-rose-500'}
          `}>
            {student.score}
          </div>
        )}

        {/* Attendance Status Icon Overlay */}
        {isAttendanceMode && (
          <div className={`absolute -bottom-1 -right-1 ${sizes.statusIcon} rounded-full flex items-center justify-center text-white shadow-sm border-[1.5px] border-white ${student.isAbsent ? 'bg-rose-500' : 'bg-emerald-500'}`}>
            {student.isAbsent ? <UserX size={sizes.statusIconSize} /> : <UserCheck size={sizes.statusIconSize} />}
          </div>
        )}
      </div>

      {/* Info: Combined Number and Name - Adjusted Size */}
      <div className="text-center w-full px-0.5 flex items-center justify-center gap-1 mt-1">
         <div className={`text-indigo-500 ${sizes.number} font-black bg-indigo-50 px-1 py-0.5 rounded leading-none shrink-0`}>{student.number}</div>
         <div className={`text-slate-700 font-bold ${sizes.name} leading-tight truncate`}>{student.name}</div>
      </div>

      {/* Selection Checkbox Overlay */}
      {isSelectionMode && (
        <div className="absolute top-1 left-1 animate-in fade-in zoom-in duration-200">
          <div className={`
            ${sizes.checkContainer} rounded border flex items-center justify-center transition-colors duration-200
            ${isSelected ? 'bg-indigo-500 border-indigo-500' : 'bg-white border-slate-300'}
          `}>
            {isSelected && <Check size={sizes.checkSize} className="text-white" strokeWidth={4} />}
          </div>
        </div>
      )}
    </div>
  );
};
