
import React, { useState, useEffect } from 'react';
import { Student } from '../types.ts';
import { X, Shuffle, Sparkles } from 'lucide-react';
import { playFanfare } from '../utils/sounds.ts';

interface RandomPickerProps {
  students: Student[]; // Only pass present students
  onClose: () => void;
}

export const RandomPicker: React.FC<RandomPickerProps> = ({ students, onClose }) => {
  const [currentStudent, setCurrentStudent] = useState<Student | null>(null);
  const [isSpinning, setIsSpinning] = useState(true);
  const [winner, setWinner] = useState<Student | null>(null);

  useEffect(() => {
    let interval: number;
    let timeout: number;

    if (students.length > 0) {
      // Fast shuffle effect
      interval = window.setInterval(() => {
        const randomIndex = Math.floor(Math.random() * students.length);
        setCurrentStudent(students[randomIndex]);
      }, 50); // Slightly faster shuffle for 1s duration

      // Stop after 1 second
      timeout = window.setTimeout(() => {
        clearInterval(interval);
        const finalWinnerIndex = Math.floor(Math.random() * students.length);
        const finalWinner = students[finalWinnerIndex];
        setCurrentStudent(finalWinner);
        setWinner(finalWinner);
        setIsSpinning(false);
        playFanfare(); // Play sound when winner is found
      }, 1000);
    }

    return () => {
      clearInterval(interval);
      clearTimeout(timeout);
    };
  }, [students]);

  return (
    <div className="fixed inset-0 bg-slate-900/70 flex items-center justify-center z-50 backdrop-blur-sm p-4 animate-in fade-in duration-300">
      <div className="bg-white rounded-[2.5rem] p-8 w-full max-w-md shadow-2xl relative border-4 border-white/50 flex flex-col items-center">
        
        <button 
          onClick={onClose} 
          className="absolute top-4 right-4 text-slate-300 hover:text-slate-500 p-2 hover:bg-slate-100 rounded-full transition-colors"
        >
          <X size={24} />
        </button>

        <h2 className="text-2xl font-black text-slate-600 mb-8 flex items-center gap-2">
          <Shuffle size={24} className="text-indigo-500" />
          隨機抽籤
        </h2>

        <div className="relative mb-8">
          {/* Animated Background Blob */}
          <div className={`absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-48 h-48 bg-gradient-to-tr from-indigo-300 to-purple-300 rounded-full blur-xl opacity-50 transition-all duration-500 ${isSpinning ? 'scale-110 animate-pulse' : 'scale-100'}`}></div>
          
          <div className="relative w-40 h-40 rounded-full bg-white border-4 border-white shadow-xl overflow-hidden ring-4 ring-indigo-50">
            {currentStudent ? (
              <img src={currentStudent.avatar} alt="Winner" className="w-full h-full object-cover" />
            ) : (
              <div className="w-full h-full flex items-center justify-center bg-slate-100 text-slate-300">
                ?
              </div>
            )}
          </div>

          {!isSpinning && winner && (
             <div className="absolute -top-2 -right-2 text-amber-400 animate-in zoom-in spin-in-12 duration-500">
               <Sparkles size={48} fill="currentColor" />
             </div>
          )}
        </div>

        <div className="text-center h-20">
            {currentStudent ? (
                <>
                    <div className="text-3xl font-black text-slate-800 mb-1">{currentStudent.name}</div>
                    <div className="inline-block bg-indigo-100 text-indigo-600 px-3 py-1 rounded-full text-sm font-bold">
                        {currentStudent.number} 號
                    </div>
                </>
            ) : (
                <div className="text-xl font-bold text-slate-400 animate-pulse">準備中...</div>
            )}
        </div>

        {!isSpinning && (
          <button 
            onClick={onClose}
            className="mt-6 bg-indigo-500 hover:bg-indigo-600 text-white px-8 py-3 rounded-xl font-bold shadow-lg shadow-indigo-200 transition-all active:scale-95"
          >
            確定
          </button>
        )}
      </div>
    </div>
  );
};
