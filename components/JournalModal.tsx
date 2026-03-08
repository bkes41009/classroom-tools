import React, { useState } from 'react';
import { X, Save, Trash2, Plus, Calendar } from 'lucide-react';
import { JournalEntry } from '../types.ts';

interface JournalModalProps {
  isOpen: boolean;
  onClose: () => void;
  entries: JournalEntry[];
  onSave: (entry: JournalEntry) => void;
  onDelete: (id: string) => void;
}

export const JournalModal: React.FC<JournalModalProps> = ({ isOpen, onClose, entries, onSave, onDelete }) => {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');

  if (!isOpen) return null;

  const handleEdit = (entry: JournalEntry) => {
    setEditingId(entry.id);
    setTitle(entry.title);
    setContent(entry.content);
  };

  const handleNew = () => {
    setEditingId('new');
    setTitle('');
    setContent('');
  };

  const handleSaveInternal = () => {
    if (!title.trim() && !content.trim()) return;
    
    const entry: JournalEntry = {
      id: editingId === 'new' ? `j-${Date.now()}` : editingId!,
      title,
      content,
      timestamp: editingId === 'new' ? Date.now() : (entries.find(e => e.id === editingId)?.timestamp || Date.now())
    };
    
    onSave(entry);
    setEditingId(null);
  };

  const handleDeleteInternal = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (window.confirm('確定要刪除這篇日誌嗎？')) {
      onDelete(id);
      if (editingId === id) setEditingId(null);
    }
  };

  return (
    <div className="fixed inset-0 bg-slate-900/60 flex items-center justify-center z-50 backdrop-blur-sm p-4 animate-in fade-in duration-200">
      <div className="bg-white rounded-[2rem] w-full max-w-4xl h-[85vh] shadow-2xl relative border-4 border-white/50 flex overflow-hidden">
        
        {/* Sidebar List */}
        <div className="w-1/3 bg-slate-50 border-r border-slate-100 flex flex-col">
           <div className="p-4 border-b border-slate-200 flex justify-between items-center bg-white">
             <h2 className="font-black text-slate-700 text-lg">班級日誌</h2>
             <button onClick={handleNew} className="p-2 bg-indigo-100 text-indigo-600 rounded-lg hover:bg-indigo-200 transition-colors">
               <Plus size={20} />
             </button>
           </div>
           
           <div className="flex-1 overflow-y-auto p-3 space-y-2">
             {entries.length === 0 && (
                <div className="text-center py-10 text-slate-400 text-sm">
                   尚無日誌
                </div>
             )}
             {entries.sort((a,b) => b.timestamp - a.timestamp).map(entry => (
               <div 
                 key={entry.id}
                 onClick={() => handleEdit(entry)}
                 className={`p-3 rounded-xl cursor-pointer transition-all border-2 group relative ${editingId === entry.id ? 'bg-white border-indigo-400 shadow-md' : 'bg-white border-transparent hover:border-slate-200 hover:bg-slate-100'}`}
               >
                 <div className="font-bold text-slate-700 truncate mb-1">{entry.title || '無標題'}</div>
                 <div className="text-xs text-slate-400 flex items-center gap-1">
                   <Calendar size={12} />
                   {new Date(entry.timestamp).toLocaleDateString()}
                 </div>
                 
                 <button 
                   onClick={(e) => handleDeleteInternal(entry.id, e)}
                   className="absolute right-2 top-1/2 -translate-y-1/2 p-2 text-slate-300 hover:text-rose-500 opacity-0 group-hover:opacity-100 transition-opacity"
                 >
                   <Trash2 size={16} />
                 </button>
               </div>
             ))}
           </div>
        </div>

        {/* Editor Area */}
        <div className="flex-1 flex flex-col bg-white relative">
           <button 
             onClick={onClose} 
             className="absolute top-4 right-4 z-10 p-2 hover:bg-slate-100 rounded-full text-slate-400 transition-colors"
           >
             <X size={24} />
           </button>

           {editingId ? (
             <div className="flex-1 flex flex-col p-8 pt-16 animate-in fade-in slide-in-from-right-4 duration-300">
               <input 
                 className="text-3xl font-black text-slate-800 placeholder:text-slate-300 border-none focus:outline-none focus:ring-0 bg-transparent mb-4 w-full"
                 placeholder="輸入標題..."
                 value={title}
                 onChange={e => setTitle(e.target.value)}
               />
               <textarea 
                 className="flex-1 w-full resize-none border-none focus:outline-none focus:ring-0 text-slate-600 text-lg leading-relaxed placeholder:text-slate-300"
                 placeholder="今天發生了什麼事..."
                 value={content}
                 onChange={e => setContent(e.target.value)}
               />
               <div className="flex justify-end pt-4">
                 <button 
                   onClick={handleSaveInternal}
                   className="bg-indigo-500 hover:bg-indigo-600 text-white px-6 py-2.5 rounded-xl font-bold shadow-lg shadow-indigo-200 transition-all flex items-center gap-2"
                 >
                   <Save size={18} />
                   儲存日誌
                 </button>
               </div>
             </div>
           ) : (
             <div className="flex-1 flex flex-col items-center justify-center text-slate-300">
               <div className="w-24 h-24 bg-slate-50 rounded-full flex items-center justify-center mb-4">
                  <Calendar size={48} />
               </div>
               <p className="font-bold text-lg">選擇一篇日誌或建立新日誌</p>
             </div>
           )}
        </div>
      </div>
    </div>
  );
};