
import React, { useState, useEffect, useRef } from 'react';
import { Play, Pause, RotateCcw, X, Plus, Minus, Zap } from 'lucide-react';
import { playAlarm } from '../utils/sounds.ts';

interface TimerProps {
  onClose: () => void;
}

export const Timer: React.FC<TimerProps> = ({ onClose }) => {
  const [minutes, setMinutes] = useState(0);
  const [seconds, setSeconds] = useState(0);
  const [timeLeft, setTimeLeft] = useState(0);
  const [isActive, setIsActive] = useState(false);
  const [isEditing, setIsEditing] = useState(true);

  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    if (isActive && timeLeft > 0) {
      timerRef.current = window.setInterval(() => {
        setTimeLeft((prev) => prev - 1);
      }, 1000);
    } else if (timeLeft === 0 && isActive) {
      setIsActive(false);
      if (timerRef.current) clearInterval(timerRef.current);
      playAlarm(); // Play sound when timer hits 0
    }

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [isActive, timeLeft]);

  const handleStart = () => {
    if (isEditing) {
      if (minutes === 0 && seconds === 0) return;
      setTimeLeft(minutes * 60 + seconds);
      setIsEditing(false);
    }
    setIsActive(true);
  };

  const handlePause = () => {
    setIsActive(false);
  };

  const handleReset = () => {
    setIsActive(false);
    setIsEditing(true);
    // Don't reset minutes/seconds to 0 here to allow quick restart with same time
    // But update timeLeft to match input
    setTimeLeft(minutes * 60 + seconds);
  };

  const formatTime = (totalSeconds: number) => {
    const m = Math.floor(totalSeconds / 60);
    const s = totalSeconds % 60;
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  const adjustTime = (type: 'min' | 'sec', amount: number) => {
    if (type === 'min') {
      setMinutes(Math.max(0, minutes + amount));
    } else {
      let newSec = seconds + amount;
      if (newSec >= 60) {
        setMinutes(minutes + 1);
        newSec -= 60;
      } else if (newSec < 0) {
        if (minutes > 0) {
          setMinutes(minutes - 1);
          newSec += 60;
        } else {
          newSec = 0;
        }
      }
      setSeconds(newSec);
    }
  };

  const setPreset = (m: number, s: number) => {
    setMinutes(m);
    setSeconds(s);
    setTimeLeft(m * 60 + s);
    // Optional: Auto start? The prompt says "avoid wasting time", 
    // but maybe user still wants to click start. I'll just set it ready to go.
    setIsEditing(true); 
  };

  return (
    <div className="fixed inset-0 bg-slate-900/60 flex items-center justify-center z-50 backdrop-blur-sm p-4 animate-in fade-in duration-200">
      <div className="bg-white rounded-[2.5rem] p-8 w-full max-w-md shadow-2xl relative border-4 border-slate-100 overflow-hidden">
        
        {/* Decorative background element */}
        <div className="absolute top-0 left-0 w-full h-2 bg-gradient-to-r from-blue-400 via-purple-400 to-pink-400"></div>

        <button 
          onClick={onClose} 
          className="absolute top-5 right-5 text-slate-400 hover:text-slate-600 p-2 hover:bg-slate-100 rounded-full transition-colors"
        >
          <X size={28} />
        </button>

        <h2 className="text-3xl font-black text-center mb-6 text-slate-700 tracking-tight">倒數計時</h2>

        {/* Quick Presets */}
        {isEditing && (
          <div className="flex gap-2 justify-center mb-8 flex-wrap">
            <button onClick={() => setPreset(0, 15)} className="px-4 py-2 bg-indigo-50 hover:bg-indigo-100 text-indigo-600 font-bold rounded-xl text-sm transition-colors flex items-center gap-1">
              <Zap size={14} /> 15秒
            </button>
            <button onClick={() => setPreset(0, 30)} className="px-4 py-2 bg-indigo-50 hover:bg-indigo-100 text-indigo-600 font-bold rounded-xl text-sm transition-colors flex items-center gap-1">
              <Zap size={14} /> 30秒
            </button>
            <button onClick={() => setPreset(1, 0)} className="px-4 py-2 bg-indigo-50 hover:bg-indigo-100 text-indigo-600 font-bold rounded-xl text-sm transition-colors flex items-center gap-1">
              <Zap size={14} /> 1分
            </button>
            <button onClick={() => setPreset(5, 0)} className="px-4 py-2 bg-indigo-50 hover:bg-indigo-100 text-indigo-600 font-bold rounded-xl text-sm transition-colors flex items-center gap-1">
              <Zap size={14} /> 5分
            </button>
          </div>
        )}

        <div className="flex flex-col items-center justify-center">
          {isEditing ? (
            <div className="flex items-center gap-6 mb-10">
               {/* Minutes */}
               <div className="flex flex-col items-center gap-2">
                 <button onClick={() => adjustTime('min', 1)} className="p-3 text-indigo-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-full transition-colors"><Plus size={28}/></button>
                 <div className="text-7xl font-black text-slate-700 w-32 text-center bg-slate-50 rounded-3xl py-4 shadow-inner">{minutes.toString().padStart(2, '0')}</div>
                 <button onClick={() => adjustTime('min', -1)} className="p-3 text-indigo-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-full transition-colors"><Minus size={28}/></button>
                 <span className="text-sm font-bold text-slate-400 tracking-wider">分</span>
               </div>
               <div className="text-6xl font-black text-slate-300 pb-8">:</div>
               {/* Seconds */}
               <div className="flex flex-col items-center gap-2">
                 <button onClick={() => adjustTime('sec', 15)} className="p-3 text-indigo-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-full transition-colors"><Plus size={28}/></button>
                 <div className="text-7xl font-black text-slate-700 w-32 text-center bg-slate-50 rounded-3xl py-4 shadow-inner">{seconds.toString().padStart(2, '0')}</div>
                 <button onClick={() => adjustTime('sec', -15)} className="p-3 text-indigo-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-full transition-colors"><Minus size={28}/></button>
                 <span className="text-sm font-bold text-slate-400 tracking-wider">秒</span>
               </div>
            </div>
          ) : (
            <div className={`text-[7rem] leading-none font-black mb-10 tabular-nums tracking-tighter drop-shadow-sm ${timeLeft <= 10 ? 'text-rose-500 animate-pulse' : 'text-slate-700'}`}>
              {formatTime(timeLeft)}
            </div>
          )}

          <div className="flex gap-4 w-full justify-center">
            {!isActive ? (
              <button 
                onClick={handleStart}
                disabled={minutes === 0 && seconds === 0 && timeLeft === 0}
                className="flex items-center justify-center gap-2 bg-indigo-500 hover:bg-indigo-600 disabled:bg-slate-200 disabled:text-slate-400 text-white px-10 py-4 rounded-2xl font-black text-xl shadow-[0_4px_0_rgb(67,56,202)] hover:shadow-[0_2px_0_rgb(67,56,202)] hover:translate-y-[2px] active:shadow-none active:translate-y-[4px] transition-all min-w-[140px]"
              >
                <Play size={24} fill="currentColor" />
                開始
              </button>
            ) : (
              <button 
                onClick={handlePause}
                className="flex items-center justify-center gap-2 bg-amber-400 hover:bg-amber-500 text-white px-10 py-4 rounded-2xl font-black text-xl shadow-[0_4px_0_rgb(217,119,6)] hover:shadow-[0_2px_0_rgb(217,119,6)] hover:translate-y-[2px] active:shadow-none active:translate-y-[4px] transition-all min-w-[140px]"
              >
                <Pause size={24} fill="currentColor" />
                暫停
              </button>
            )}

            <button 
              onClick={handleReset}
              className="flex items-center justify-center gap-2 bg-slate-100 hover:bg-slate-200 text-slate-600 px-8 py-4 rounded-2xl font-bold text-xl transition-colors hover:text-slate-800"
            >
              <RotateCcw size={22} />
              重置
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
