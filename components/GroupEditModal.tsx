import React, { useState, useMemo } from 'react';
import { X, Save, Search, Check } from 'lucide-react';
import { Student, Group } from '../types.ts';

interface GroupEditModalProps {
  group: Group;
  students: Student[];
  onSave: (updatedGroup: Group) => void;
  onClose: () => void;
}

export const GroupEditModal: React.FC<GroupEditModalProps> = ({ group, students, onSave, onClose }) => {
  const [name, setName] = useState(group.name);
  const [selectedIds, setSelectedIds] = useState<string[]>(group.studentIds);
  const [searchTerm, setSearchTerm] = useState('');

  const sortedStudents = useMemo(() => {
    return [...students].sort((a, b) => {
      const numA = parseInt(a.number) || 0;
      const numB = parseInt(b.number) || 0;
      return numA - numB;
    });
  }, [students]);

  const filteredStudents = useMemo(() => {
    if (!searchTerm) return sortedStudents;
    return sortedStudents.filter(s => 
      s.name.includes(searchTerm) || s.number.includes(searchTerm)
    );
  }, [sortedStudents, searchTerm]);

  const toggleStudent = (id: string) => {
    setSelectedIds(prev => 
      prev.includes(id) ? prev.filter(sid => sid !== id) : [...prev, id]
    );
  };

  const handleSave = () => {
    if (!name.trim()) {
      alert('請輸入小組名稱');
      return;
    }
    onSave({
      ...group,
      name,
      studentIds: selectedIds
    });
  };

  return (
    <div className="fixed inset-0 bg-slate-900/60 flex items-center justify-center z-50 p-4 animate-in fade-in duration-200 backdrop-blur-sm">
      <div className="bg-white rounded-[2rem] w-full max-w-2xl shadow-2xl relative flex flex-col max-h-[85vh] overflow-hidden">
        
        {/* Header */}
        <div className="bg-white p-6 border-b border-slate-100 flex justify-between items-center">
          <h2 className="text-2xl font-black text-slate-700">編輯小組</h2>
          <button 
            onClick={onClose}
            className="p-2 hover:bg-slate-100 rounded-full text-slate-400 transition-colors"
          >
            <X size={24} />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-6">
          
          {/* Group Name Input */}
          <div className="mb-6">
            <label className="block text-sm font-bold text-slate-500 mb-2">小組名稱</label>
            <input 
              type="text" 
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full text-lg font-bold p-3 rounded-xl border-2 border-slate-200 focus:border-indigo-500 focus:outline-none transition-colors"
              placeholder="輸入小組名稱..."
            />
          </div>

          {/* Student Selection */}
          <div className="mb-4 flex justify-between items-center">
            <label className="block text-sm font-bold text-slate-500">
              選擇成員 ({selectedIds.length} 人)
            </label>
            <div className="relative">
              <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input 
                type="text" 
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="搜尋學生..."
                className="pl-9 pr-4 py-1.5 rounded-lg bg-slate-100 text-sm font-bold focus:outline-none focus:ring-2 focus:ring-indigo-200"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
            {filteredStudents.map(student => {
              const isSelected = selectedIds.includes(student.id);
              return (
                <div 
                  key={student.id}
                  onClick={() => toggleStudent(student.id)}
                  className={`
                    cursor-pointer rounded-xl p-2 border-2 transition-all flex items-center gap-3 select-none relative overflow-hidden
                    ${isSelected 
                      ? 'bg-indigo-50 border-indigo-500 shadow-sm' 
                      : 'bg-white border-slate-100 hover:border-indigo-200 hover:bg-slate-50'
                    }
                  `}
                >
                  <div className="relative">
                    <img 
                      src={student.avatar} 
                      alt={student.name} 
                      className={`w-10 h-10 rounded-full object-cover bg-slate-200 ${student.isAbsent ? 'grayscale opacity-50' : ''}`}
                    />
                    {isSelected && (
                      <div className="absolute -bottom-1 -right-1 bg-indigo-500 text-white rounded-full p-0.5 border-2 border-white">
                        <Check size={10} strokeWidth={4} />
                      </div>
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className={`text-xs font-bold ${isSelected ? 'text-indigo-600' : 'text-slate-400'}`}>
                      {student.number}
                    </div>
                    <div className={`font-bold text-sm truncate ${isSelected ? 'text-indigo-900' : 'text-slate-700'}`}>
                      {student.name}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-slate-100 bg-slate-50 flex justify-end gap-3">
          <button 
            onClick={onClose}
            className="px-6 py-3 rounded-xl font-bold text-slate-500 hover:bg-slate-200 transition-colors"
          >
            取消
          </button>
          <button 
            onClick={handleSave}
            className="px-6 py-3 rounded-xl font-bold bg-indigo-500 text-white hover:bg-indigo-600 shadow-lg shadow-indigo-200 transition-all active:scale-95 flex items-center gap-2"
          >
            <Save size={18} />
            儲存變更
          </button>
        </div>
      </div>
    </div>
  );
};
