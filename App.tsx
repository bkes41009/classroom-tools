
import React, { useState, useMemo, useEffect, useRef, useCallback } from 'react';
import { 
  Users, History, 
  UserPlus, Upload, Clock, CheckSquare, XSquare,
  Award, X,
  Grid,
  Settings,
  Shuffle,
  CalendarCheck,
  Dice5,
  UserCheck,
  UserX,
  FileText,
  Image as ImageIcon,
  Trash2,
  RefreshCcw,
  Save,
  Coffee,
  Maximize,
  Plus,
  Edit3,
  BookOpen,
  Wrench,
  Trophy,
  UploadCloud,
  Minus,
  RefreshCw,
  ChevronDown,
  LayoutTemplate
} from 'lucide-react';
import { Student, Group, Behavior, ViewMode, Log, JournalEntry } from './types.ts';
import { INITIAL_STUDENTS, INITIAL_GROUPS, INITIAL_POSITIVE_BEHAVIORS, INITIAL_NEGATIVE_BEHAVIORS } from './constants.ts';
import { StudentCard } from './components/StudentCard.tsx';
import { PointModal } from './components/PointModal.tsx';
import { Timer } from './components/Timer.tsx';
import { RandomPicker } from './components/RandomPicker.tsx';
import { JournalModal } from './components/JournalModal.tsx';
import { LeaderboardModal } from './components/LeaderboardModal.tsx';
import { GroupEditModal } from './components/GroupEditModal.tsx';
import { NumberPicker } from './components/NumberPicker.tsx';
import { ContactBook } from './components/ContactBook.tsx';
import ManagementPage from './components/management/ManagementPage.tsx';
import { playPositiveSound, playNegativeSound } from './utils/sounds.ts';
import { useSyncedStickyState } from './hooks/useSyncedStickyState';

const DEFAULT_LOGIN_ACCOUNT = 'bkes';
const DEFAULT_LOGIN_PASSWORD = '2646';

export const App: React.FC = () => {
  const [authState, setAuthState] = useSyncedStickyState<{ isAuthenticated: boolean }>('ch_auth_state', {
    isAuthenticated: false
  });
  const [loginAccount, setLoginAccount] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [loginError, setLoginError] = useState('');

  // --- State with Persistence ---
  const [students, setStudents] = useSyncedStickyState<Student[]>('ch_students', INITIAL_STUDENTS);
  const [groups, setGroups] = useSyncedStickyState<Group[]>('ch_groups', INITIAL_GROUPS);
  const [logs, setLogs] = useSyncedStickyState<Log[]>('ch_logs', []);
  const [journals, setJournals] = useSyncedStickyState<JournalEntry[]>('ch_journals', []);
  const [positiveBehaviors, setPositiveBehaviors] = useSyncedStickyState<Behavior[]>('ch_pos_behaviors', INITIAL_POSITIVE_BEHAVIORS);
  const [negativeBehaviors, setNegativeBehaviors] = useSyncedStickyState<Behavior[]>('ch_neg_behaviors', INITIAL_NEGATIVE_BEHAVIORS);
  const [slideshowSpeed, setSlideshowSpeed] = useSyncedStickyState<number>('ch_slideshow_speed', 3); // Seconds
  const [recessMarqueeText, setRecessMarqueeText] = useSyncedStickyState<string>('ch_recess_marquee', '🔔 下課時間提醒： 趕快去上廁所 🚽 • 記得補充水分 💧 • 走廊上慢慢走 🚶 • 準備下堂課的課本 📚 • 讓眼睛休息一下 👀 • 和同學輕聲細語 🤫 • 保持座位整潔 ✨ • 玩得開心但要注意安全 🛝');
  const [cardSizeLevel, setCardSizeLevel] = useSyncedStickyState<number>('ch_card_size_level', 3); // 1-5
  
  const [systemMode, setSystemMode] = useState<'classroom' | 'picker' | 'contact' | 'management'>('classroom');
  const [viewMode, setViewMode] = useState<ViewMode>('students');
  const [selectionMode, setSelectionMode] = useState(false);
  const [attendanceMode, setAttendanceMode] = useState(false);
  const [avatarMode, setAvatarMode] = useState(false);
  const [isRecessMode, setIsRecessMode] = useState(false);
  
  const [selectedStudentIds, setSelectedStudentIds] = useState<string[]>([]);
  const [groupCount, setGroupCount] = useState(5);
  
  // Modals
  const [isPointModalOpen, setIsPointModalOpen] = useState(false);
  const [isTimerOpen, setIsTimerOpen] = useState(false);
  const [isHistoryOpen, setIsHistoryOpen] = useState(false);
  const [isRandomPickerOpen, setIsRandomPickerOpen] = useState(false);
  const [isBatchEditModalOpen, setIsBatchEditModalOpen] = useState(false);
  const [isJournalOpen, setIsJournalOpen] = useState(false);
  const [isLeaderboardOpen, setIsLeaderboardOpen] = useState(false);
  const [isSettingsMenuOpen, setIsSettingsMenuOpen] = useState(false);

  const [studentToEdit, setStudentToEdit] = useState<Student | null>(null);
  const [groupToEdit, setGroupToEdit] = useState<Group | null>(null);
  const [avatarToView, setAvatarToView] = useState<string | null>(null);

  const settingsMenuRef = useRef<HTMLDivElement>(null);

  // Contact Book State (Lifted)
  const [cbTemplatesOpen, setCbTemplatesOpen] = useState(false);

  // --- Computed ---
  const [newBehaviorName, setNewBehaviorName] = useState('');
  const [newBehaviorIcon, setNewBehaviorIcon] = useState('🌟');
  const [newBehaviorValue, setNewBehaviorValue] = useState(1);
  const [behaviorTypeTab, setBehaviorTypeTab] = useState<'positive' | 'negative'>('positive');

  // Recess Mode State
  const [currentTime, setCurrentTime] = useState(new Date());
  const [currentSlideIndex, setCurrentSlideIndex] = useState(0);

  // --- Computed ---
  const totalPoints = useMemo(() => students.reduce((acc, s) => acc + s.score, 0), [students]);

  // Sort students by number automatically
  const sortedStudents = useMemo(() => {
    return [...students].sort((a, b) => {
      const numA = parseInt(a.number) || 0;
      const numB = parseInt(b.number) || 0;
      return numA - numB;
    });
  }, [students]);

  const presentStudents = useMemo(() => {
    return sortedStudents.filter(s => !s.isAbsent);
  }, [sortedStudents]);

  const selectedStudentsObjects = useMemo(() => {
    return students.filter(s => selectedStudentIds.includes(s.id));
  }, [students, selectedStudentIds]);

  // --- Effects ---
  
  // Close settings menu when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (settingsMenuRef.current && !settingsMenuRef.current.contains(event.target as Node)) {
        setIsSettingsMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  // Recess Mode Clock & Slide
  useEffect(() => {
    let clockInterval: number;
    let slideInterval: number;

    if (isRecessMode) {
      // Clock
      clockInterval = window.setInterval(() => {
        setCurrentTime(new Date());
      }, 1000);

      // Slideshow
      if (presentStudents.length > 0) {
        slideInterval = window.setInterval(() => {
          setCurrentSlideIndex(prev => (prev + 1) % presentStudents.length);
        }, slideshowSpeed * 1000);
      }
    }

    return () => {
      clearInterval(clockInterval);
      clearInterval(slideInterval);
    };
  }, [isRecessMode, presentStudents.length, slideshowSpeed]);

  // --- Handlers: Modes ---
  const resetModes = () => {
    setSelectionMode(false);
    setAttendanceMode(false);
    setAvatarMode(false);
    setSelectedStudentIds([]);
  };

  const handleLogin = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const account = loginAccount.trim();
    const password = loginPassword.trim();

    if (account === DEFAULT_LOGIN_ACCOUNT && password === DEFAULT_LOGIN_PASSWORD) {
      setAuthState({
        isAuthenticated: true
      });
      setLoginError('');
      return;
    }

    setLoginError('帳號或密碼錯誤');
  };

  const toggleSelectionMode = () => {
    const newVal = !selectionMode;
    resetModes();
    if (newVal) {
        setSelectionMode(true);
        setViewMode('students');
    }
  };

  const toggleAttendanceMode = () => {
    const newVal = !attendanceMode;
    resetModes();
    if (newVal) {
        setAttendanceMode(true);
        setViewMode('students');
    }
  };

  const toggleAvatarMode = () => {
      const newVal = !avatarMode;
      resetModes();
      if (newVal) {
          setAvatarMode(true);
          setViewMode('students');
      }
  };

  // --- Handlers: Selection & Interaction ---
  const toggleSelection = (id: string) => {
    setSelectedStudentIds(prev => 
      prev.includes(id) ? prev.filter(sid => sid !== id) : [...prev, id]
    );
  };

  const toggleAttendance = (id: string) => {
    setStudents(prev => prev.map(s => 
      s.id === id ? { ...s, isAbsent: !s.isAbsent } : s
    ));
  };

  const handleCardClick = (studentId: string) => {
    if (attendanceMode) {
      toggleAttendance(studentId);
    } else if (selectionMode) {
      toggleSelection(studentId);
    } else if (avatarMode) {
      const student = students.find(s => s.id === studentId);
      if (student) setAvatarToView(student.avatar);
    } else {
      // Normal mode: only select if present
      const student = students.find(s => s.id === studentId);
      if (student && !student.isAbsent) {
        setSelectedStudentIds([studentId]);
        setIsPointModalOpen(true);
      }
    }
  };

  const handleSelectAll = () => {
    // Only select present students
    const presentIds = presentStudents.map(s => s.id);
    if (selectedStudentIds.length === presentIds.length) {
      setSelectedStudentIds([]);
    } else {
      setSelectedStudentIds(presentIds);
    }
  };

  const markAllAttendance = (status: 'present' | 'absent') => {
    setStudents(prev => prev.map(s => ({ ...s, isAbsent: status === 'absent' })));
  };

  // --- Handlers: Points ---
  const applyPointChange = (behavior: Behavior) => {
    const timestamp = Date.now();
    const targets = selectedStudentIds;
    const newLogs: Log[] = [];

    // Sound Effect
    if (behavior.value > 0) {
      playPositiveSound();
    } else if (behavior.value < 0) {
      playNegativeSound();
    }

    const updatedStudents = students.map(s => {
      if (targets.includes(s.id)) {
        newLogs.push({
          id: Math.random().toString(36).substr(2, 9),
          studentId: s.id,
          studentName: s.name,
          behaviorName: behavior.name,
          pointChange: behavior.value,
          timestamp
        });
        return { ...s, score: s.score + behavior.value };
      }
      return s;
    });

    setStudents(updatedStudents);
    setLogs(prev => [...newLogs, ...prev]);
    setIsPointModalOpen(false);
    if (!selectionMode) setSelectedStudentIds([]);
  };

  const applyRedemption = (amount: number) => {
    const timestamp = Date.now();
    const targets = selectedStudentIds;
    const newLogs: Log[] = [];

    playNegativeSound(); 

    const updatedStudents = students.map(s => {
      if (targets.includes(s.id)) {
        newLogs.push({
          id: Math.random().toString(36).substr(2, 9),
          studentId: s.id,
          studentName: s.name,
          behaviorName: '獎勵兌換',
          pointChange: -amount,
          timestamp
        });
        return { ...s, score: s.score - amount };
      }
      return s;
    });

    setStudents(updatedStudents);
    setLogs(prev => [...newLogs, ...prev]);
    setIsPointModalOpen(false);
    if (!selectionMode) setSelectedStudentIds([]);
  };

  // --- Handlers: Behavior Management ---
  const handleAddBehavior = () => {
    if (!newBehaviorName) return;
    const newBehavior: Behavior = {
      id: `custom-${Date.now()}`,
      name: newBehaviorName,
      value: behaviorTypeTab === 'positive' ? Math.abs(newBehaviorValue) : -Math.abs(newBehaviorValue),
      icon: newBehaviorIcon,
      type: behaviorTypeTab
    };

    if (behaviorTypeTab === 'positive') {
      setPositiveBehaviors([...positiveBehaviors, newBehavior]);
    } else {
      setNegativeBehaviors([...negativeBehaviors, newBehavior]);
    }

    setNewBehaviorName('');
    setNewBehaviorValue(1);
    setNewBehaviorIcon('🌟');
  };

  const handleDeleteBehavior = (id: string, type: 'positive' | 'negative') => {
    if (type === 'positive') {
      setPositiveBehaviors(positiveBehaviors.filter(b => b.id !== id));
    } else {
      setNegativeBehaviors(negativeBehaviors.filter(b => b.id !== id));
    }
  };

  // --- Handlers: Journal ---
  const handleSaveJournal = (entry: JournalEntry) => {
    setJournals(prev => {
      const exists = prev.find(p => p.id === entry.id);
      if (exists) {
        return prev.map(p => p.id === entry.id ? entry : p);
      }
      return [entry, ...prev];
    });
  };

  const handleDeleteJournal = (id: string) => {
    setJournals(prev => prev.filter(j => j.id !== id));
  };

  // --- Handlers: Group & Batch ---
  const handleGroupAction = (group: Group) => {
    // Only select present members of the group
    const presentMemberIds = group.studentIds.filter(id => {
        const s = students.find(st => st.id === id);
        return s && !s.isAbsent;
    });
    
    if (presentMemberIds.length > 0) {
        setSelectedStudentIds(presentMemberIds);
        setIsPointModalOpen(true);
    }
  };

  const handleRandomGrouping = () => {
    if (groupCount < 1) return;
    
    // Only group present students
    const shuffled = [...presentStudents].sort(() => Math.random() - 0.5);
    
    const newGroups: Group[] = Array.from({ length: groupCount }, (_, i) => ({
      id: `g-rand-${Date.now()}-${i}`,
      name: `第 ${i + 1} 組`,
      studentIds: []
    }));

    shuffled.forEach((student, index) => {
      newGroups[index % groupCount].studentIds.push(student.id);
    });

    setGroups(newGroups);
  };

  // --- Handlers: Editing Students ---
  const handleEditSave = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!studentToEdit) return;

    const formData = new FormData(e.currentTarget);
    const name = formData.get('name') as string;
    const number = formData.get('number') as string;
    const scoreVal = formData.get('score');
    const score = scoreVal ? parseInt(scoreVal as string) : studentToEdit.score;

    setStudents(prev => prev.map(s => s.id === studentToEdit.id ? { ...s, name, number, score, avatar: studentToEdit.avatar } : s));
    setStudentToEdit(null);
  };

  // --- Handlers: Batch Edit & Settings ---
  const openBatchEdit = (tab: typeof activeSettingsTab = 'behavior') => {
    // Convert current students to text format
    const text = sortedStudents.map(s => `${s.number} ${s.name}`).join('\n');
    setBatchEditText(text);
    setActiveSettingsTab(tab); 
    setIsBatchEditModalOpen(true);
    setIsSettingsMenuOpen(false); // Close dropdown
  };

  const handleBatchSave = () => {
    const lines = batchEditText.split('\n').filter(line => line.trim() !== '');
    
    const newStudentList: Student[] = [];
    
    // We try to preserve existing data (id, score, avatar) if number matches
    const currentMap = new Map<string, Student>();
    students.forEach(s => currentMap.set(s.number, s));

    lines.forEach(line => {
      const parts = line.trim().split(/\s+/);
      if (parts.length >= 1) {
        const number = parts[0];
        const name = parts.slice(1).join(' ') || ''; 

        const existing = currentMap.get(number);
        
        if (existing) {
          // Update name, keep other data
          newStudentList.push({
            ...existing,
            name: name || existing.name 
          });
        } else {
          // New student
          newStudentList.push({
            id: Math.random().toString(36).substr(2, 9),
            number,
            name,
            score: 0,
            avatar: `https://api.dicebear.com/7.x/avataaars/svg?seed=${Math.random()}`,
            isAbsent: false
          });
        }
      }
    });

    setStudents(newStudentList);
    alert('名單已更新！');
  };

  // Batch Score Management
  const handleScoreBatchChange = (delta: number) => {
    const timestamp = Date.now();
    const newLogs: Log[] = [];
    
    const updatedStudents = students.map(s => {
      // Create log for history (grouped under "Batch Edit" visually, but stored individually for data integrity)
      newLogs.push({
        id: Math.random().toString(36).substr(2, 9),
        studentId: s.id,
        studentName: s.name,
        behaviorName: '批量調整',
        pointChange: delta,
        timestamp
      });
      return { ...s, score: s.score + delta };
    });

    setStudents(updatedStudents);
    setLogs(prev => [...newLogs, ...prev]);
    if(delta > 0) playPositiveSound();
    else playNegativeSound();
  };

  const handleIndividualScoreChange = (id: string, newScore: number) => {
    setStudents(prev => prev.map(s => s.id === id ? { ...s, score: newScore } : s));
  };

  // Avatar Management
  const avatarApiBase = (import.meta.env.VITE_AVATAR_API_BASE || '').replace(/\/$/, '');
  const avatarUploadEndpoints = [`${avatarApiBase}/api/avatars`, `${avatarApiBase}/upload-avatar.php`];
  const avatarHealthEndpoints = [`${avatarApiBase}/api/health`, `${avatarApiBase}/avatar-health.php`];

  const resolveAvatarUrl = (url: string) => {
    const raw = (url || '').trim();
    if (!raw) return raw;

    // Keep absolute and in-memory URLs untouched.
    if (/^(https?:|data:|blob:|\/\/)/.test(raw)) return raw;

    // Normalize legacy values like "uploads/a.png" to root path.
    const normalizedPath = raw.startsWith('/') ? raw : `/${raw}`;
    return avatarApiBase ? `${avatarApiBase}${normalizedPath}` : normalizedPath;
  };

  useEffect(() => {
    // Migrate older avatar paths to a stable URL format once at runtime.
    setStudents(prev => {
      let changed = false;
      const next = prev.map(student => {
        const normalizedAvatar = resolveAvatarUrl(student.avatar);
        if (normalizedAvatar !== student.avatar) {
          changed = true;
          return { ...student, avatar: normalizedAvatar };
        }
        return student;
      });
      return changed ? next : prev;
    });
  }, [setStudents, avatarApiBase]);

  const uploadAvatarToServer = async (file: File): Promise<string> => {
    const formData = new FormData();
    formData.append('avatar', file);

    let lastError = new Error('上傳失敗');
    for (const endpoint of avatarUploadEndpoints) {
      try {
        const response = await fetch(endpoint, {
          method: 'POST',
          body: formData
        });

        const data = await response.json().catch(() => null);
        if (!response.ok || !data?.url) {
          lastError = new Error(data?.error || '上傳失敗');
          continue;
        }

        setAvatarServerStatus('online');
        return resolveAvatarUrl(data.url);
      } catch (error: any) {
        lastError = error instanceof Error ? error : new Error('上傳失敗');
      }
    }

    setAvatarServerStatus('offline');
    throw lastError;
  };

  const handleAvatarUpload = async (studentId: string, file: File) => {
    if (file.size > 1024 * 1024 * 2) {
      alert("圖片大小請限制在 2MB 以內");
      return;
    }

    try {
      const url = await uploadAvatarToServer(file);
      setStudents(prev => prev.map(s => s.id === studentId ? { ...s, avatar: url } : s));
    } catch (err: any) {
      alert(err?.message || '上傳失敗，請稍後重試');
    }
  };

  const handleAvatarRegenerate = (studentId: string) => {
    const newAvatar = `https://api.dicebear.com/7.x/avataaars/svg?seed=${Math.random()}`;
    setStudents(prev => prev.map(s => s.id === studentId ? { ...s, avatar: newAvatar } : s));
  };

  const handleBatchRandomizeAvatars = () => {
    if (window.confirm('確定要重新產生所有學生的隨機頭像嗎？現有的頭像將被覆蓋。')) {
      setStudents(prev => prev.map(s => ({
        ...s,
        avatar: `https://api.dicebear.com/7.x/avataaars/svg?seed=${Math.random()}`
      })));
    }
  };

  const handleBatchUploadAvatars = async (files: FileList) => {
    if (!files || files.length === 0) return;

    const sortedFiles = Array.from(files).sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' }));

    try {
      const images = await Promise.all(sortedFiles.map(file => uploadAvatarToServer(file)));
      setStudents(prev => {
        const sorted = [...prev].sort((a, b) => {
          const numA = parseInt(a.number) || 0;
          const numB = parseInt(b.number) || 0;
          return numA - numB;
        });

        const updates = new Map<string, string>();
        sorted.forEach((s, index) => {
          if (index < images.length) {
            updates.set(s.id, images[index]);
          }
        });

        return prev.map(s => updates.has(s.id) ? { ...s, avatar: updates.get(s.id)! } : s);
      });
      alert(`已成功更新 ${Math.min(students.length, images.length)} 位學生的頭像！`);
    } catch (err: any) {
      console.error("Batch upload failed", err);
      alert(err?.message || "批量上傳失敗，請重試。");
    }
  };

  const handleResetScores = () => {
    if (window.confirm('確定要將所有學生的分數歸零嗎？學生名單將會保留。')) {
      const newLog: Log = {
        id: `reset-${Date.now()}`,
        studentId: 'ALL',
        studentName: '全班',
        behaviorName: '分數歸零',
        pointChange: 0,
        timestamp: Date.now()
      };
      
      setStudents(prev => prev.map(s => ({ ...s, score: 0 })));
      setLogs(prev => [newLog, ...prev]);
      alert('所有分數已歸零。');
    }
  };

  const handleExportStudents = () => {
    // CSV Header
    const headers = ['座號', '姓名', '分數', '頭像URL'];
    
    // CSV Rows
    const rows = sortedStudents.map(s => [
      s.number,
      s.name,
      s.score.toString(),
      s.avatar
    ]);

    // Combine and escape special characters
    const csvContent = [
      headers.join(','),
      ...rows.map(row => row.map(cell => `"${cell.replace(/"/g, '""')}"`).join(','))
    ].join('\n');

    // Create Blob and Download
    const blob = new Blob(['\uFEFF' + csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `班級學生名單_${new Date().toISOString().split('T')[0]}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const [deletingGroupId, setDeletingGroupId] = useState<string | null>(null);
  const [batchEditText, setBatchEditText] = useState('');
  const [activeSettingsTab, setActiveSettingsTab] = useState<'behavior' | 'scores' | 'avatars' | 'recess' | 'students' | 'system'>('behavior');
  const [avatarServerStatus, setAvatarServerStatus] = useState<'checking' | 'online' | 'offline'>('checking');

  const checkAvatarServerHealth = useCallback(async () => {
    setAvatarServerStatus('checking');
    for (const endpoint of avatarHealthEndpoints) {
      try {
        const response = await fetch(endpoint, { method: 'GET' });
        if (!response.ok) {
          continue;
        }

        const data = await response.json().catch(() => ({}));
        if (data?.ok) {
          setAvatarServerStatus('online');
          return;
        }
      } catch {
        // 嘗試下一個端點
      }
    }

    setAvatarServerStatus('offline');
  }, [avatarHealthEndpoints]);

  useEffect(() => {
    if (!isBatchEditModalOpen || activeSettingsTab !== 'avatars') return;
    checkAvatarServerHealth();
    const healthTimer = window.setInterval(checkAvatarServerHealth, 20000);
    return () => window.clearInterval(healthTimer);
  }, [isBatchEditModalOpen, activeSettingsTab, checkAvatarServerHealth]);

  const handleDeleteGroup = (groupId: string) => {
    if (deletingGroupId === groupId) {
      // Confirmed delete
      setGroups(prev => prev.filter(g => g.id !== groupId));
      setDeletingGroupId(null);
    } else {
      // First click - enter confirm mode
      setDeletingGroupId(groupId);
      // Auto-reset after 3 seconds
      setTimeout(() => setDeletingGroupId(null), 3000);
    }
  };

  const handleDeleteAllGroups = () => {
    if (deletingGroupId === 'ALL') {
      setGroups([]);
      setDeletingGroupId(null);
    } else {
      setDeletingGroupId('ALL');
      setTimeout(() => setDeletingGroupId(null), 3000);
    }
  };

  const handleSaveGroup = (updatedGroup: Group) => {
    setGroups(prev => prev.map(g => g.id === updatedGroup.id ? updatedGroup : g));
    setGroupToEdit(null);
  };

  // --- Render Helpers ---

  // Recess Mode Overlay
  if (!authState.isAuthenticated) {
    return (
      <div className="min-h-screen w-full bg-slate-100 flex items-center justify-center p-6">
        <form
          onSubmit={handleLogin}
          className="w-full max-w-md bg-white rounded-3xl border border-slate-200 shadow-2xl p-8"
        >
          <h1 className="text-2xl font-black text-slate-800 mb-2">系統登入</h1>
          <p className="text-sm text-slate-500 font-bold mb-6">請先登入後再開始使用系統</p>

          <div className="space-y-4">
            <div>
              <label className="text-xs font-black text-slate-500 block mb-1.5">帳號</label>
              <input
                type="text"
                value={loginAccount}
                onChange={(e) => setLoginAccount(e.target.value)}
                className="w-full bg-slate-50 border-2 border-slate-200 rounded-xl px-4 py-3 font-bold text-slate-700 focus:outline-none focus:border-indigo-400"
                autoFocus
              />
            </div>
            <div>
              <label className="text-xs font-black text-slate-500 block mb-1.5">密碼</label>
              <input
                type="password"
                value={loginPassword}
                onChange={(e) => setLoginPassword(e.target.value)}
                className="w-full bg-slate-50 border-2 border-slate-200 rounded-xl px-4 py-3 font-bold text-slate-700 focus:outline-none focus:border-indigo-400"
              />
            </div>
          </div>

          {loginError && (
            <p className="mt-4 text-sm font-bold text-rose-600">{loginError}</p>
          )}

          <button
            type="submit"
            className="w-full mt-6 bg-indigo-600 hover:bg-indigo-700 text-white font-black py-3 rounded-xl transition-colors"
          >
            登入系統
          </button>
        </form>
      </div>
    );
  }

  if (isRecessMode) {
    const currentStudent = presentStudents.length > 0 ? presentStudents[currentSlideIndex] : null;

    return (
      <div className="fixed inset-0 z-50 bg-slate-900 text-white flex flex-row font-sans">
        
        {/* Left Half: Avatar Slideshow (30%) */}
        <div className="w-[30%] bg-white relative flex flex-col items-center justify-center p-8 bg-[radial-gradient(#e5e7eb_1px,transparent_1px)] [background-size:24px_24px] border-r-4 border-slate-200 shadow-2xl z-10">
          {currentStudent ? (
             <div className="flex flex-col items-center animate-in fade-in zoom-in duration-700 key={currentStudent.id} w-full">
                <div className="relative mb-8 w-full max-w-[280px] aspect-square">
                   <div className="absolute inset-0 bg-indigo-200 rounded-full blur-2xl transform scale-110 opacity-50"></div>
                   <img 
                    src={currentStudent.avatar} 
                    alt={currentStudent.name} 
                    className="w-full h-full object-cover rounded-full border-[12px] border-white shadow-2xl relative z-10 bg-slate-100"
                   />
                </div>
                <div className="text-center w-full">
                  <div className="inline-block bg-indigo-100 text-indigo-600 font-black text-2xl px-6 py-2 rounded-full mb-4 shadow-sm">
                    {currentStudent.number} 號
                  </div>
                  <h2 className="text-5xl lg:text-6xl font-black text-slate-800 tracking-tight leading-tight truncate px-2">
                    {currentStudent.name}
                  </h2>
                </div>
             </div>
          ) : (
            <div className="text-slate-400 text-2xl font-bold">沒有學生資料</div>
          )}
        </div>

        {/* Right Half: Time & Marquee (70%) */}
        <div className="w-[70%] bg-slate-800 flex flex-col relative overflow-hidden">
          {/* Top Bar with Exit Button */}
          <div className="absolute top-6 right-6 z-20">
            <button 
              onClick={() => setIsRecessMode(false)}
              className="group p-4 bg-white/10 hover:bg-white/20 rounded-full text-white/70 hover:text-white transition-all backdrop-blur-md"
              title="退出下課模式"
            >
              <X size={40} className="group-active:scale-90 transition-transform" />
            </button>
          </div>

          {/* Clock Container */}
          <div className="flex-1 flex flex-col items-center justify-center p-12">
            <div className="text-[18vw] leading-none font-black tracking-tighter tabular-nums drop-shadow-2xl text-transparent bg-clip-text bg-gradient-to-br from-indigo-300 to-white select-none">
              {currentTime.toLocaleTimeString([], { hour12: false, hour: '2-digit', minute: '2-digit' })}
            </div>
            <div className="text-4xl lg:text-5xl font-bold text-slate-400 mt-6 tracking-widest uppercase opacity-80">
              {currentTime.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })}
            </div>
          </div>

          {/* Marquee Container */}
          <div className="bg-indigo-600 py-6 overflow-hidden shadow-[0_-10px_40px_rgba(0,0,0,0.3)] relative z-10 border-t-4 border-indigo-400">
            <div className="animate-marquee inline-block font-bold text-3xl lg:text-4xl text-white tracking-wider px-4">
              {recessMarqueeText}
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={`min-h-screen flex flex-col font-sans transition-colors duration-500 ${
      systemMode === 'contact' 
        ? 'bg-[#2F3B45] text-[#f5f5dc] selection:bg-sky-500/30 selection:text-white' 
        : 'bg-slate-50 text-slate-700 selection:bg-indigo-100 selection:text-indigo-700'
    }`}>
      {/* Navbar */}
      <nav className={`backdrop-blur-md border-b sticky top-0 z-30 px-4 md:px-8 py-3 flex items-center justify-between shadow-sm transition-colors duration-500 ${
        systemMode === 'contact'
          ? 'bg-[#2F3B45]/90 border-white/10'
          : 'bg-white/80 border-white'
      }`}>
        <div className="flex items-center gap-4">
          {/* Mode Switcher */}
          <div className={`flex p-1 rounded-xl border transition-colors ${
            systemMode === 'contact' 
              ? 'bg-black/20 border-white/10' 
              : 'bg-slate-100 border-slate-200'
          }`}>
            <button 
              onClick={() => setSystemMode('classroom')}
              className={`text-xs font-bold px-3 py-1.5 rounded-lg transition-all ${
                systemMode === 'classroom' 
                  ? 'bg-white text-indigo-600 shadow-sm' 
                  : systemMode === 'contact'
                    ? 'text-slate-400 hover:text-white hover:bg-white/10'
                    : 'text-slate-400 hover:text-slate-600 hover:bg-slate-200/50'
              }`}
            >
              班級
            </button>
            <button 
              onClick={() => setSystemMode('picker')}
              className={`text-xs font-bold px-3 py-1.5 rounded-lg transition-all ${
                systemMode === 'picker' 
                  ? 'bg-white text-indigo-600 shadow-sm' 
                  : systemMode === 'contact'
                    ? 'text-slate-400 hover:text-white hover:bg-white/10'
                    : 'text-slate-400 hover:text-slate-600 hover:bg-slate-200/50'
              }`}
            >
              選號器
            </button>
            <button 
              onClick={() => setSystemMode('contact')}
              className={`text-xs font-bold px-3 py-1.5 rounded-lg transition-all ${
                systemMode === 'contact' 
                  ? 'bg-[#87CEEB] text-slate-900 shadow-sm' 
                  : 'text-slate-400 hover:text-slate-600 hover:bg-slate-200/50'
              }`}
            >
              聯絡簿
            </button>
            <button 
              onClick={() => setSystemMode('management')}
              className={`text-xs font-bold px-3 py-1.5 rounded-lg transition-all ${
                systemMode === 'management' 
                  ? 'bg-orange-400 text-white shadow-sm' 
                  : 'text-slate-400 hover:text-slate-600 hover:bg-slate-200/50'
              }`}
            >
              管理
            </button>
          </div>

          {/* Contact Book Controls (Navbar) */}
          {systemMode === 'contact' && (
            <div className="flex items-center gap-2 animate-in fade-in slide-in-from-left-2">
              <div className="h-6 w-px bg-white/10 mx-2"></div>
              <button 
                onClick={() => setCbTemplatesOpen(!cbTemplatesOpen)}
                className={`flex items-center gap-2 px-3 py-1.5 rounded-lg font-bold text-xs transition-all ${cbTemplatesOpen ? 'bg-[#87CEEB] text-slate-900' : 'text-slate-400 hover:text-white hover:bg-white/10'}`}
              >
                <LayoutTemplate size={16} />
                範本
              </button>
            </div>
          )}
        </div>

        {systemMode === 'classroom' && (
          <div className="flex bg-slate-100 p-1 rounded-xl shadow-inner border border-slate-200">
            <button 
              onClick={() => { resetModes(); setViewMode('students'); }}
              className={`flex items-center gap-2 px-4 py-1.5 rounded-lg font-bold text-sm transition-all ${viewMode === 'students' ? 'bg-white text-indigo-600 shadow-sm' : 'text-slate-400 hover:text-slate-600 hover:bg-slate-200/50'}`}
            >
              <Users size={16} />
              學生
            </button>
            <button 
              onClick={() => { resetModes(); setViewMode('groups'); }}
              className={`flex items-center gap-2 px-4 py-1.5 rounded-lg font-bold text-sm transition-all ${viewMode === 'groups' ? 'bg-white text-indigo-600 shadow-sm' : 'text-slate-400 hover:text-slate-600 hover:bg-slate-200/50'}`}
            >
              <Grid size={16} />
              小組
            </button>
          </div>
        )}

        <div className="flex items-center gap-2 sm:gap-4">
           {systemMode === 'classroom' && (
             <>
               {/* Leaderboard Button */}
               <button 
                type="button"
                onClick={() => setIsLeaderboardOpen(true)}
                className="p-2.5 bg-yellow-50 text-yellow-600 hover:bg-yellow-100 hover:scale-105 rounded-full transition-all relative group shadow-sm border border-yellow-100 hidden sm:flex" 
                title="積分排行榜"
              >
                <Trophy size={24} strokeWidth={2.5} />
                <span className="absolute top-full right-0 mt-2 bg-slate-800 text-white text-xs px-2 py-1 rounded opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap z-50">排行榜</span>
              </button>
    
               {/* Recess Button */}
               <button 
                onClick={() => setIsRecessMode(true)}
                className="p-2.5 bg-indigo-50 text-indigo-600 hover:bg-indigo-100 hover:scale-105 rounded-full transition-all relative group shadow-sm border border-indigo-100 hidden sm:flex" 
                title="下課模式"
              >
                <Coffee size={24} strokeWidth={2.5} />
                <span className="absolute top-full right-0 mt-2 bg-slate-800 text-white text-xs px-2 py-1 rounded opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap z-50">下課</span>
              </button>
    
               {/* Settings Dropdown Button */}
               <div className="relative" ref={settingsMenuRef}>
                  <button 
                    onClick={() => setIsSettingsMenuOpen(!isSettingsMenuOpen)}
                    className={`flex items-center gap-2 px-4 py-2 rounded-full transition-all border font-bold relative group ${isSettingsMenuOpen ? 'bg-slate-800 text-white border-slate-800' : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50 hover:border-slate-300 shadow-sm'}`}
                    title="班級設定"
                  >
                    <Settings size={20} strokeWidth={2.5} />
                    <span className="text-sm">設定</span>
                    <ChevronDown size={16} className={`transition-transform duration-200 ${isSettingsMenuOpen ? 'rotate-180' : ''}`} />
                  </button>
                  
                  {/* Dropdown Menu */}
                  {isSettingsMenuOpen && (
                    <div className="absolute top-full right-0 mt-2 w-56 bg-white rounded-2xl shadow-xl border border-slate-100 p-2 z-50 flex flex-col gap-1 animate-in fade-in slide-in-from-top-2 duration-200 max-h-[60vh] overflow-y-auto">
                        <button 
                          onClick={() => { setIsLeaderboardOpen(true); setIsSettingsMenuOpen(false); }}
                          className="flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-slate-50 text-left transition-colors group sm:hidden"
                        >
                           <div className="bg-yellow-100 text-yellow-600 p-2 rounded-lg group-hover:bg-yellow-200 transition-colors">
                              <Trophy size={18} />
                           </div>
                           <div className="font-bold text-slate-700 text-sm">積分排行榜</div>
                        </button>
    
                        <button 
                          onClick={() => openBatchEdit('students')}
                          className="flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-slate-50 text-left transition-colors group"
                        >
                           <div className="bg-emerald-100 text-emerald-600 p-2 rounded-lg group-hover:bg-emerald-200 transition-colors">
                              <FileText size={18} />
                           </div>
                           <div className="font-bold text-slate-700 text-sm">編輯班級名單</div>
                        </button>
                        
                        <button 
                          onClick={() => openBatchEdit('behavior')}
                          className="flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-slate-50 text-left transition-colors group"
                        >
                           <div className="bg-amber-100 text-amber-600 p-2 rounded-lg group-hover:bg-amber-200 transition-colors">
                              <Award size={18} />
                           </div>
                           <div className="font-bold text-slate-700 text-sm">加扣分項目</div>
                        </button>
    
                        <button 
                          onClick={() => openBatchEdit('scores')}
                          className="flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-slate-50 text-left transition-colors group"
                        >
                           <div className="bg-blue-100 text-blue-600 p-2 rounded-lg group-hover:bg-blue-200 transition-colors">
                              <Trophy size={18} />
                           </div>
                           <div className="font-bold text-slate-700 text-sm">批量分數調整</div>
                        </button>
    
                        <button 
                          onClick={() => openBatchEdit('avatars')}
                          className="flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-slate-50 text-left transition-colors group"
                        >
                           <div className="bg-pink-100 text-pink-600 p-2 rounded-lg group-hover:bg-pink-200 transition-colors">
                              <ImageIcon size={18} />
                           </div>
                           <div className="font-bold text-slate-700 text-sm">大頭貼設定</div>
                        </button>
    
                        <div className="h-px bg-slate-100 mx-2 my-1"></div>
    
                        <button 
                          onClick={() => openBatchEdit('recess')}
                          className="flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-slate-50 text-left transition-colors group"
                        >
                           <div className="bg-indigo-100 text-indigo-600 p-2 rounded-lg group-hover:bg-indigo-200 transition-colors">
                              <Coffee size={18} />
                           </div>
                           <div className="font-bold text-slate-700 text-sm">下課模式設定</div>
                        </button>
    
                        <button 
                          onClick={() => openBatchEdit('system')}
                          className="flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-rose-50 text-left transition-colors group"
                        >
                           <div className="bg-rose-100 text-rose-600 p-2 rounded-lg group-hover:bg-rose-200 transition-colors">
                              <RefreshCcw size={18} />
                           </div>
                           <div className="font-bold text-slate-700 text-sm">系統維護</div>
                        </button>
                    </div>
                  )}
               </div>
             </>
           )}
        </div>
      </nav>

      {/* Main Content Area */}
      <main className={`flex-1 flex flex-col w-full mx-auto py-4 pb-28 ${systemMode === 'contact' ? 'max-w-none px-2 md:px-4 lg:px-5' : systemMode === 'management' ? 'max-w-none px-4 md:px-6' : 'max-w-7xl px-4 md:px-8'}`}>
        
        {systemMode === 'picker' ? (
          <NumberPicker />
        ) : systemMode === 'contact' ? (
          <ContactBook 
            templatesOpen={cbTemplatesOpen}
            setTemplatesOpen={setCbTemplatesOpen}
          />
        ) : systemMode === 'management' ? (
          <ManagementPage 
            initialStudentMap={Object.fromEntries(
              students.map(s => [s.number, s.name])
            )}
          />
        ) : (
          <>
        {/* Sub-Toolbar (Contextual Actions) */}
        <div className="flex flex-col gap-4 mb-3">
          <div className="flex flex-wrap items-center justify-between gap-4">
            
            <div className="flex-1"></div>

            {/* Selection Mode Toolbar - REMOVED (Now embedded in grid) */}
            {selectionMode && null}

             {/* Attendance Mode Toolbar */}
             {attendanceMode && (
              <div className="flex items-center gap-2 bg-white p-1.5 rounded-xl shadow-lg border border-rose-100 animate-in fade-in slide-in-from-bottom-4 fixed bottom-24 left-1/2 -translate-x-1/2 z-40">
                <div className="px-3 font-black text-slate-700 text-sm flex items-center gap-1">
                  <CalendarCheck size={16} className="text-slate-400"/>
                  點名模式
                </div>
                <div className="h-6 w-px bg-slate-200 mx-1"></div>
                <button 
                  onClick={() => markAllAttendance('present')}
                  className="flex items-center gap-1 text-emerald-600 font-bold px-3 py-2 hover:bg-emerald-50 rounded-lg transition-colors text-sm"
                >
                  <UserCheck size={16} /> 全到
                </button>
                <button 
                  onClick={() => markAllAttendance('absent')}
                  className="flex items-center gap-1 text-rose-600 font-bold px-3 py-2 hover:bg-rose-50 rounded-lg transition-colors text-sm"
                >
                  <UserX size={16} /> 全缺
                </button>
                <div className="h-6 w-px bg-slate-200 mx-1"></div>
                <button 
                  onClick={resetModes}
                  className="bg-indigo-500 hover:bg-indigo-600 text-white px-4 py-2 rounded-lg font-bold shadow-md shadow-indigo-200 transition-all text-sm"
                >
                  完成
                </button>
              </div>
            )}
            
            {/* Avatar Mode Indicator */}
            {avatarMode && (
               <div className="fixed bottom-24 left-1/2 -translate-x-1/2 z-40 bg-indigo-600 text-white px-6 py-2 rounded-full shadow-lg font-bold animate-in fade-in slide-in-from-bottom-4 flex items-center gap-2">
                 <ImageIcon size={18} />
                 大頭貼欣賞模式 (點擊學生)
                 <button onClick={resetModes} className="ml-2 hover:bg-indigo-500 rounded-full p-1"><X size={14}/></button>
               </div>
            )}
          </div>

          {/* Group Management Tools - Only visible in Group Mode - MOVED TO BOTTOM */}
          {viewMode === 'groups' && null}
        </div>

        {/* Grid View */}
        {viewMode === 'students' ? (
          <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8 xl:grid-cols-10 gap-3">
            {/* Whole Class Button */}
            <div 
              onClick={() => { 
                if (attendanceMode || avatarMode) return;
                // Only select present students
                const presentIds = presentStudents.map(s => s.id);
                setSelectedStudentIds(presentIds); 
                setIsPointModalOpen(true); 
              }}
              className={`flex flex-col items-center justify-center p-1 rounded-xl bg-white hover:bg-indigo-50 border-2 border-slate-100 hover:border-indigo-300 cursor-pointer transition-all group min-h-[110px] ${(attendanceMode || avatarMode) ? 'opacity-50 cursor-not-allowed grayscale' : ''}`}
            >
              <div className="w-16 h-16 rounded-full bg-slate-100 flex items-center justify-center mb-1 group-hover:bg-indigo-100 group-hover:scale-110 transition-all duration-300 shadow-sm border-[3px] border-white">
                <Users size={28} className="text-slate-400 group-hover:text-indigo-500" />
              </div>
              <h3 className="font-black text-slate-700 text-base group-hover:text-indigo-600 text-center leading-tight mb-1">全班</h3>
              <div className="flex gap-1 mt-0.5">
                 <span className="text-[10px] font-bold bg-slate-50 text-slate-400 px-2 py-0.5 rounded-full group-hover:bg-indigo-100 group-hover:text-indigo-500">{presentStudents.length} 人</span>
                 <span className="text-[10px] font-bold bg-amber-100 text-amber-600 px-2 py-0.5 rounded-full group-hover:bg-amber-200">{totalPoints} 分</span>
              </div>
            </div>

            {/* Students */}
            {sortedStudents.map(student => (
              <StudentCard 
                key={student.id} 
                student={student} 
                isSelected={selectedStudentIds.includes(student.id)}
                isSelectionMode={selectionMode}
                isAttendanceMode={attendanceMode}
                onClick={() => handleCardClick(student.id)}
                onEdit={(e) => { e.stopPropagation(); setStudentToEdit(student); }}
                sizeLevel={cardSizeLevel}
              />
            ))}

            {/* Add Student Button */}
             {!attendanceMode && !selectionMode && !avatarMode && (
              <button 
                onClick={() => openBatchEdit('students')}
                className="flex flex-col items-center justify-center p-2 rounded-xl border-2 border-dashed border-slate-300 hover:border-indigo-400 hover:bg-indigo-50/50 cursor-pointer transition-all opacity-60 hover:opacity-100 min-h-[90px]"
              >
                 <div className="w-10 h-10 rounded-full bg-slate-100 flex items-center justify-center mb-1">
                   <UserPlus size={20} className="text-slate-400" />
                 </div>
                 <span className="font-bold text-slate-500 text-xs">管理學生</span>
              </button>
             )}

             {/* Selection Mode Embedded Toolbar */}
             {selectionMode && (
               <div className="flex flex-col gap-1 p-1 rounded-xl border-2 border-indigo-100 bg-indigo-50/30 min-h-[90px] animate-in fade-in zoom-in duration-300">
                  <button 
                    onClick={handleSelectAll}
                    className="flex-1 bg-white hover:bg-indigo-50 text-indigo-600 font-bold text-xs rounded-lg border border-indigo-100 shadow-sm transition-all"
                  >
                    {selectedStudentIds.length === presentStudents.length ? '取消全選' : '全選'}
                  </button>
                  <button 
                    onClick={() => {
                      if (selectedStudentIds.length > 0) setIsPointModalOpen(true);
                    }}
                    disabled={selectedStudentIds.length === 0}
                    className="flex-1 bg-indigo-500 hover:bg-indigo-600 disabled:bg-slate-300 text-white font-bold text-xs rounded-lg shadow-sm transition-all flex items-center justify-center gap-1"
                  >
                    評分 ({selectedStudentIds.length})
                  </button>
                  <button 
                    onClick={resetModes}
                    className="h-6 bg-white hover:bg-rose-50 text-slate-400 hover:text-rose-500 font-bold text-[10px] rounded-lg border border-slate-100 transition-all"
                  >
                    取消
                  </button>
               </div>
             )}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 animate-in fade-in slide-in-from-bottom-4">
            {groups.length === 0 ? (
                <div className="col-span-full flex flex-col items-center justify-center py-20 text-slate-400">
                    <Grid size={64} strokeWidth={1} className="mb-4 opacity-30" />
                    <p className="text-xl font-bold">目前沒有小組</p>
                    <p className="text-sm mt-2">請使用下方的「快速分組」工具或建立新小組</p>
                </div>
            ) : (
                groups.map(group => (
                <div 
                    key={group.id}
                    onClick={() => handleGroupAction(group)}
                    className="glass-card p-6 rounded-[2rem] cursor-pointer transition-all hover:-translate-y-2 hover:shadow-[8px_8px_0px_0px_rgba(99,102,241,0.2)] group relative"
                >
                    <div className="absolute top-4 right-4 flex gap-2 z-20">
                      <button 
                        onClick={(e) => {
                          e.stopPropagation();
                          setGroupToEdit(group);
                        }}
                        className="p-2 rounded-full bg-white/50 hover:bg-white text-slate-400 hover:text-indigo-600 transition-all shadow-sm backdrop-blur-sm"
                        title="編輯小組"
                      >
                        <Edit3 size={18} />
                      </button>
                      <button 
                        onClick={(e) => { 
                          e.stopPropagation(); 
                          handleDeleteGroup(group.id); 
                        }}
                        className={`p-2 rounded-full transition-all font-bold text-xs flex items-center gap-1 ${
                          deletingGroupId === group.id 
                            ? 'bg-rose-500 text-white hover:bg-rose-600 px-3 py-1.5 shadow-md animate-in zoom-in duration-200' 
                            : 'text-slate-300 hover:text-rose-500 hover:bg-rose-50'
                        }`}
                        title={deletingGroupId === group.id ? "點擊確認刪除" : "刪除小組"}
                      >
                        {deletingGroupId === group.id ? (
                          <>確認刪除?</>
                        ) : (
                          <Trash2 size={18} />
                        )}
                      </button>
                    </div>

                    <div className="flex justify-between items-start mb-6">
                    <h3 className="text-2xl font-black text-slate-700 group-hover:text-indigo-600 transition-colors pr-8">{group.name}</h3>
                    <div className="bg-indigo-50 text-indigo-500 font-black px-3 py-1 rounded-lg text-xs tracking-wide">
                        {group.studentIds.filter(id => {
                            const s = students.find(st => st.id === id);
                            return s && !s.isAbsent;
                        }).length} / {group.studentIds.length} 人
                    </div>
                    </div>
                    <div className="flex -space-x-3 overflow-hidden py-2 pl-1 min-h-[3rem]">
                    {group.studentIds.map(sid => {
                        const st = students.find(s => s.id === sid);
                        if (!st) return null;
                        return (
                        <div key={sid} className={`relative transition-transform hover:-translate-y-1 hover:z-10 ${st.isAbsent ? 'opacity-30 grayscale' : ''}`}>
                            <img 
                            src={st.avatar} 
                            alt={st.name} 
                            className="inline-block h-12 w-12 rounded-full ring-4 ring-white bg-slate-100 object-cover" 
                            />
                        </div>
                        );
                    })}
                    </div>
                    <div className="mt-6 flex justify-end">
                    <button className="text-indigo-500 text-sm font-black hover:bg-indigo-50 px-4 py-2 rounded-xl transition-colors flex items-center gap-1">
                        <Award size={16} />
                        小組加分
                    </button>
                    </div>
                </div>
                ))
            )}
             <button 
               onClick={() => {
                 // Logic for creating a new custom group
                 const newGroup: Group = {
                   id: `g-custom-${Date.now()}`,
                   name: `新小組 ${groups.length + 1}`,
                   studentIds: []
                 };
                 setGroups([...groups, newGroup]);
               }}
               className="flex flex-col items-center justify-center gap-3 p-6 rounded-[2rem] border-2 border-dashed border-slate-300 hover:border-indigo-400 hover:bg-indigo-50/50 cursor-pointer transition-all text-slate-400 hover:text-indigo-600 font-bold min-h-[200px]"
             >
               <div className="bg-slate-100 p-4 rounded-full">
                  <Plus size={28} />
               </div>
               建立新小組 (自訂)
            </button>
          </div>
        )}

        {/* Group Management Tools - Moved to Bottom */}
        {viewMode === 'groups' && null}
        </>
      )}
      </main>

      {/* --- Fixed Bottom Toolbar --- */}
      {systemMode === 'classroom' && (
      <div className="fixed bottom-0 left-0 right-0 bg-white/90 backdrop-blur-xl border-t border-slate-200 py-2 px-4 shadow-[0_-4px_20px_rgba(0,0,0,0.05)] z-30">
          <div className="max-w-4xl mx-auto flex justify-between items-center overflow-x-auto gap-2 sm:gap-4 hide-scrollbar">
             
             {viewMode === 'groups' ? (
                // Grouping Toolbar
                <div className="flex items-center gap-4 w-full justify-center animate-in slide-in-from-bottom-4">
                    <button 
                        onClick={handleDeleteAllGroups}
                        className={`flex items-center justify-center rounded-xl font-bold shadow-sm transition-all active:scale-95 ${
                            deletingGroupId === 'ALL' 
                            ? 'bg-rose-500 text-white hover:bg-rose-600 w-auto px-4 gap-2 h-12' 
                            : 'bg-rose-50 hover:bg-rose-100 text-rose-500 hover:text-rose-600 w-12 h-12'
                        }`}
                        title={deletingGroupId === 'ALL' ? "再次點擊確認刪除" : "刪除所有小組"}
                    >
                        <Trash2 size={20} />
                        {deletingGroupId === 'ALL' && <span className="text-xs whitespace-nowrap">確認?</span>}
                    </button>

                    <div className="flex items-center gap-2 bg-slate-100 rounded-xl p-1">
                        <button onClick={() => setGroupCount(Math.max(2, groupCount - 1))} className="w-10 h-10 flex items-center justify-center bg-white rounded-lg shadow-sm text-slate-600 active:scale-95 transition-all"><Minus size={18} /></button>
                        <div className="flex flex-col items-center w-16">
                            <span className="text-xs font-bold text-slate-400">分成</span>
                            <span className="text-lg font-black text-slate-700 leading-none">{groupCount} 組</span>
                        </div>
                        <button onClick={() => setGroupCount(Math.min(20, groupCount + 1))} className="w-10 h-10 flex items-center justify-center bg-white rounded-lg shadow-sm text-slate-600 active:scale-95 transition-all"><Plus size={18} /></button>
                    </div>

                    <button 
                        onClick={handleRandomGrouping}
                        className="flex-1 sm:flex-none bg-indigo-500 hover:bg-indigo-600 text-white px-6 h-12 rounded-xl font-bold shadow-lg shadow-indigo-200 transition-all active:scale-95 flex items-center justify-center gap-2"
                    >
                        <Shuffle size={20} />
                        <span className="hidden sm:inline">立即</span>重新分組
                    </button>
                </div>
             ) : (
                <>
             {/* Mobile Recess Button - Amber */}
             <button 
                onClick={() => setIsRecessMode(true)}
                className="flex-1 flex items-center justify-center h-10 rounded-xl text-amber-600 bg-amber-50 hover:bg-amber-100 transition-all sm:hidden font-black text-sm"
             >
                下課
             </button>

             {/* Attendance - Blue */}
             <button 
                onClick={toggleAttendanceMode}
                className={`flex-1 flex items-center justify-center h-10 rounded-xl transition-all font-black text-sm ${attendanceMode ? 'text-blue-700 bg-blue-200 ring-2 ring-blue-300' : 'text-blue-600 bg-blue-50 hover:bg-blue-100'}`}
             >
                點名
             </button>

             {/* Selection - Emerald */}
             <button 
                onClick={toggleSelectionMode}
                className={`flex-1 flex items-center justify-center h-10 rounded-xl transition-all font-black text-sm ${selectionMode ? 'text-emerald-700 bg-emerald-200 ring-2 ring-emerald-300' : 'text-emerald-600 bg-emerald-50 hover:bg-emerald-100'}`}
             >
                多選
             </button>

             {/* Random - Purple */}
             <button 
                onClick={() => setIsRandomPickerOpen(true)}
                className="flex-1 flex items-center justify-center h-10 rounded-xl text-purple-600 bg-purple-50 hover:bg-purple-100 transition-all font-black text-sm"
             >
                抽籤
             </button>

             {/* Timer - Orange */}
             <button 
                onClick={() => setIsTimerOpen(true)}
                className="flex-1 flex items-center justify-center h-10 rounded-xl text-orange-600 bg-orange-50 hover:bg-orange-100 transition-all font-black text-sm"
             >
                計時
             </button>

             {/* Journal - Cyan/Sky (New) */}
             <button 
                onClick={() => setIsJournalOpen(true)}
                className="flex-1 flex items-center justify-center h-10 rounded-xl text-cyan-600 bg-cyan-50 hover:bg-cyan-100 transition-all font-black text-sm"
             >
                日誌
             </button>

             {/* Avatar - Rose */}
             <button 
                onClick={toggleAvatarMode}
                className={`flex-1 flex items-center justify-center h-10 rounded-xl transition-all font-black text-sm ${avatarMode ? 'text-rose-700 bg-rose-200 ring-2 ring-rose-300' : 'text-rose-600 bg-rose-50 hover:bg-rose-100'}`}
             >
                頭貼
             </button>
             </>
             )}
          </div>
      </div>
      )}

      {/* --- MODALS --- */}

      {/* Point/Feedback Modal */}
      <PointModal 
        isOpen={isPointModalOpen}
        onClose={() => setIsPointModalOpen(false)}
        students={selectedStudentsObjects}
        logs={logs}
        onGivePoint={applyPointChange}
        onRedeem={applyRedemption}
        positiveBehaviors={positiveBehaviors}
        negativeBehaviors={negativeBehaviors}
      />

      {/* Timer Modal */}
      {isTimerOpen && <Timer onClose={() => setIsTimerOpen(false)} />}

      {/* Random Picker Modal */}
      {isRandomPickerOpen && (
        <RandomPicker 
          students={presentStudents} 
          onClose={() => setIsRandomPickerOpen(false)} 
        />
      )}

      {/* Journal Modal */}
      <JournalModal 
        isOpen={isJournalOpen}
        onClose={() => setIsJournalOpen(false)}
        entries={journals}
        onSave={handleSaveJournal}
        onDelete={handleDeleteJournal}
      />

      {/* Leaderboard Modal */}
      <LeaderboardModal 
        isOpen={isLeaderboardOpen}
        onClose={() => setIsLeaderboardOpen(false)}
        students={students}
      />

      {/* Batch Edit Modal / Settings (Paginated) */}
      {isBatchEditModalOpen && (
        <div className="fixed inset-0 bg-slate-900/60 flex items-center justify-center z-50 p-4 animate-in fade-in duration-200 backdrop-blur-sm">
          <div className="bg-white rounded-[2.5rem] w-full max-w-lg shadow-2xl relative flex flex-col max-h-[90vh] overflow-hidden">
            
            {/* Header */}
            <div className="bg-white p-6 pb-2">
              <div className="flex justify-between items-center mb-4">
                <h2 className="text-2xl font-black text-slate-700 flex items-center gap-2">
                  <Settings className="text-indigo-500" />
                  設定
                </h2>
                <button 
                  onClick={() => setIsBatchEditModalOpen(false)}
                  className="p-2 hover:bg-slate-100 rounded-full text-slate-400 transition-colors"
                >
                  <X size={24} />
                </button>
              </div>

              {/* Tabs */}
              <div className="flex p-1 bg-slate-50 rounded-xl overflow-x-auto hide-scrollbar gap-1">
                 <button 
                   onClick={() => setActiveSettingsTab('behavior')}
                   className={`whitespace-nowrap px-3 py-2 rounded-lg font-bold text-sm transition-all flex items-center justify-center gap-1.5 ${activeSettingsTab === 'behavior' ? 'bg-white shadow-sm text-amber-500 ring-1 ring-black/5' : 'text-slate-400 hover:text-slate-600'}`}
                 >
                   <Award size={14} /> 加扣分
                 </button>
                 <button 
                   onClick={() => setActiveSettingsTab('scores')}
                   className={`whitespace-nowrap px-3 py-2 rounded-lg font-bold text-sm transition-all flex items-center justify-center gap-1.5 ${activeSettingsTab === 'scores' ? 'bg-white shadow-sm text-blue-500 ring-1 ring-black/5' : 'text-slate-400 hover:text-slate-600'}`}
                 >
                   <Trophy size={14} /> 分數
                 </button>
                 <button 
                   onClick={() => setActiveSettingsTab('avatars')}
                   className={`whitespace-nowrap px-3 py-2 rounded-lg font-bold text-sm transition-all flex items-center justify-center gap-1.5 ${activeSettingsTab === 'avatars' ? 'bg-white shadow-sm text-pink-500 ring-1 ring-black/5' : 'text-slate-400 hover:text-slate-600'}`}
                 >
                   <ImageIcon size={14} /> 大頭貼
                 </button>
                 <button 
                   onClick={() => setActiveSettingsTab('recess')}
                   className={`whitespace-nowrap px-3 py-2 rounded-lg font-bold text-sm transition-all flex items-center justify-center gap-1.5 ${activeSettingsTab === 'recess' ? 'bg-white shadow-sm text-indigo-500 ring-1 ring-black/5' : 'text-slate-400 hover:text-slate-600'}`}
                 >
                   <Coffee size={14} /> 下課
                 </button>
                 <button 
                   onClick={() => setActiveSettingsTab('students')}
                   className={`whitespace-nowrap px-3 py-2 rounded-lg font-bold text-sm transition-all flex items-center justify-center gap-1.5 ${activeSettingsTab === 'students' ? 'bg-white shadow-sm text-emerald-500 ring-1 ring-black/5' : 'text-slate-400 hover:text-slate-600'}`}
                 >
                   <FileText size={14} /> 名單
                 </button>
                 <button 
                   onClick={() => setActiveSettingsTab('system')}
                   className={`whitespace-nowrap px-3 py-2 rounded-lg font-bold text-sm transition-all flex items-center justify-center gap-1.5 ${activeSettingsTab === 'system' ? 'bg-white shadow-sm text-rose-500 ring-1 ring-black/5' : 'text-slate-400 hover:text-slate-600'}`}
                 >
                   <Wrench size={14} /> 系統
                 </button>
              </div>
            </div>

            {/* Content Area */}
            <div className="overflow-y-auto p-6 pt-2 flex-1 space-y-6">
                
                {/* 1. Behavior Tab */}
                {activeSettingsTab === 'behavior' && (
                  <div className="bg-slate-50 border-2 border-slate-100 p-4 rounded-xl animate-in slide-in-from-right-4 duration-300">
                    <h3 className="font-bold text-slate-700 text-sm mb-3 flex items-center gap-2">
                      <Award size={16} className="text-amber-500" />
                      自訂加扣分項目
                    </h3>
                    
                    {/* Tabs */}
                    <div className="flex bg-white rounded-lg p-1 mb-3 border border-slate-200">
                      <button 
                        onClick={() => setBehaviorTypeTab('positive')}
                        className={`flex-1 text-xs font-bold py-1.5 rounded-md transition-all ${behaviorTypeTab === 'positive' ? 'bg-emerald-100 text-emerald-600' : 'text-slate-400 hover:bg-slate-50'}`}
                      >
                        正面行為
                      </button>
                      <button 
                        onClick={() => setBehaviorTypeTab('negative')}
                        className={`flex-1 text-xs font-bold py-1.5 rounded-md transition-all ${behaviorTypeTab === 'negative' ? 'bg-rose-100 text-rose-600' : 'text-slate-400 hover:bg-slate-50'}`}
                      >
                        負面行為
                      </button>
                    </div>

                    {/* List */}
                    <div className="space-y-2 mb-4 max-h-64 overflow-y-auto pr-1">
                      {(behaviorTypeTab === 'positive' ? positiveBehaviors : negativeBehaviors).map(b => (
                        <div key={b.id} className="flex items-center justify-between bg-white p-2 rounded-lg border border-slate-200 shadow-sm">
                          <div className="flex items-center gap-2">
                            <span className="text-lg">{b.icon}</span>
                            <span className="text-sm font-bold text-slate-700">{b.name}</span>
                            <span className={`text-xs font-bold px-1.5 py-0.5 rounded ${b.value > 0 ? 'bg-emerald-100 text-emerald-600' : 'bg-rose-100 text-rose-600'}`}>
                              {b.value > 0 ? '+' : ''}{b.value}
                            </span>
                          </div>
                          <button 
                            onClick={() => handleDeleteBehavior(b.id, behaviorTypeTab)}
                            className="text-slate-300 hover:text-rose-500 p-1"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      ))}
                    </div>

                    {/* Add New */}
                    <div className="flex items-center gap-2 bg-white p-2 rounded-lg border-2 border-indigo-100">
                      <input 
                        className="w-10 text-center text-lg border-none focus:outline-none bg-transparent" 
                        value={newBehaviorIcon} 
                        onChange={e => setNewBehaviorIcon(e.target.value)} 
                        placeholder="🌟"
                      />
                      <input 
                        className="flex-1 text-sm font-bold text-slate-700 placeholder:text-slate-300 border-none focus:outline-none bg-transparent"
                        value={newBehaviorName}
                        onChange={e => setNewBehaviorName(e.target.value)}
                        placeholder="項目名稱..."
                      />
                      <input 
                        type="number"
                        className="w-12 text-sm font-bold text-slate-500 border-none focus:outline-none bg-transparent text-right"
                        value={newBehaviorValue}
                        onChange={e => setNewBehaviorValue(parseInt(e.target.value))}
                        min="1"
                        max="10"
                      />
                      <button 
                        onClick={handleAddBehavior}
                        disabled={!newBehaviorName}
                        className="bg-indigo-500 text-white p-1.5 rounded-md hover:bg-indigo-600 disabled:opacity-50"
                      >
                        <Plus size={16} />
                      </button>
                    </div>
                  </div>
                )}
                
                {/* NEW 2. Score Management Tab */}
                {activeSettingsTab === 'scores' && (
                  <div className="animate-in slide-in-from-right-4 duration-300">
                    <div className="bg-blue-50 border border-blue-100 p-4 rounded-xl mb-4">
                      <h3 className="font-bold text-blue-700 text-sm mb-3 flex items-center gap-2">
                        <Trophy size={16} /> 批量分數調整
                      </h3>
                      <div className="flex gap-2">
                        <button onClick={() => handleScoreBatchChange(1)} className="flex-1 bg-white hover:bg-emerald-50 text-emerald-600 border border-emerald-100 py-2 rounded-lg font-bold text-sm shadow-sm transition-all active:scale-95">全班 +1</button>
                        <button onClick={() => handleScoreBatchChange(5)} className="flex-1 bg-white hover:bg-emerald-50 text-emerald-600 border border-emerald-100 py-2 rounded-lg font-bold text-sm shadow-sm transition-all active:scale-95">全班 +5</button>
                        <button onClick={() => handleScoreBatchChange(-1)} className="flex-1 bg-white hover:bg-rose-50 text-rose-600 border border-rose-100 py-2 rounded-lg font-bold text-sm shadow-sm transition-all active:scale-95">全班 -1</button>
                        <button onClick={() => handleScoreBatchChange(-5)} className="flex-1 bg-white hover:bg-rose-50 text-rose-600 border border-rose-100 py-2 rounded-lg font-bold text-sm shadow-sm transition-all active:scale-95">全班 -5</button>
                      </div>
                    </div>

                    <div className="max-h-[300px] overflow-y-auto pr-1 space-y-2">
                      {sortedStudents.map(student => (
                        <div key={student.id} className="flex items-center justify-between bg-white p-3 rounded-xl border border-slate-100 shadow-sm">
                           <div className="flex items-center gap-3">
                              <span className="font-bold text-slate-400 text-xs w-6">{student.number}</span>
                              <span className="font-bold text-slate-700">{student.name}</span>
                           </div>
                           <div className="flex items-center gap-2">
                              <button 
                                onClick={() => handleIndividualScoreChange(student.id, student.score - 1)}
                                className="w-8 h-8 flex items-center justify-center rounded-lg bg-slate-100 hover:bg-rose-100 text-slate-500 hover:text-rose-600 transition-colors"
                              >
                                <Minus size={14} />
                              </button>
                              <input 
                                type="number" 
                                className="w-12 text-center font-bold text-slate-700 bg-transparent border-none focus:outline-none"
                                value={student.score}
                                onChange={(e) => handleIndividualScoreChange(student.id, parseInt(e.target.value) || 0)}
                              />
                              <button 
                                onClick={() => handleIndividualScoreChange(student.id, student.score + 1)}
                                className="w-8 h-8 flex items-center justify-center rounded-lg bg-slate-100 hover:bg-emerald-100 text-slate-500 hover:text-emerald-600 transition-colors"
                              >
                                <Plus size={14} />
                              </button>
                           </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* NEW 3. Avatar Management Tab */}
                {activeSettingsTab === 'avatars' && (
                  <div className="animate-in slide-in-from-right-4 duration-300">
                    <div className="flex flex-col gap-3 mb-4">
                        <div className="flex justify-between items-center">
                            <p className="text-slate-500 font-bold text-sm flex items-center gap-2">
                                <ImageIcon size={16} />
                                大頭貼批量管理
                            </p>
                            <div className="flex items-center gap-2">
                              <span className={`text-[10px] px-2 py-1 rounded-full border ${avatarServerStatus === 'online'
                                ? 'bg-emerald-50 text-emerald-600 border-emerald-200'
                                : avatarServerStatus === 'offline'
                                  ? 'bg-rose-50 text-rose-600 border-rose-200'
                                  : 'bg-amber-50 text-amber-600 border-amber-200'}`}>
                                後端：{avatarServerStatus === 'online' ? '已連線' : avatarServerStatus === 'offline' ? '未連線' : '檢查中'}
                              </span>
                              <button
                                onClick={checkAvatarServerHealth}
                                className="text-[10px] bg-white text-slate-500 border border-slate-200 hover:bg-slate-50 px-2 py-1 rounded-full"
                              >
                                重新檢查
                              </button>
                              <span className="text-[10px] bg-slate-100 text-slate-400 px-2 py-1 rounded-full">
                                  建議使用正方形圖片
                              </span>
                            </div>
                        </div>
                        
                        <div className="flex gap-2">
                            <label className="flex-1 bg-indigo-50 hover:bg-indigo-100 text-indigo-600 border border-indigo-200 py-2.5 rounded-xl font-bold text-sm shadow-sm transition-all active:scale-95 flex items-center justify-center gap-2 cursor-pointer">
                                <UploadCloud size={16} />
                                批量上傳 (依座號)
                                <input 
                                    type="file" 
                                    multiple 
                                    className="hidden" 
                                    accept="image/*" 
                              onChange={(e) => e.target.files && handleBatchUploadAvatars(e.target.files)} 
                                />
                            </label>
                            <button 
                                onClick={handleBatchRandomizeAvatars}
                                className="flex-1 bg-pink-50 hover:bg-pink-100 text-pink-600 border border-pink-200 py-2.5 rounded-xl font-bold text-sm shadow-sm transition-all active:scale-95 flex items-center justify-center gap-2"
                            >
                                <RefreshCw size={16} />
                                全部隨機產生
                            </button>
                        </div>
                        <p className="text-xs text-slate-400 px-1">
                            批量上傳時，請選取多張圖片。系統將依照檔名排序 (例如 01.jpg, 02.jpg) 並依座號順序分配給學生。
                        </p>
                        {avatarServerStatus === 'offline' && (
                          <p className="text-xs text-rose-500 px-1 font-bold">
                            上傳服務未連線，請確認已啟用 Node 後端（npm run backend）或已部署 upload-avatar.php。
                          </p>
                        )}
                    </div>

                    <div className="grid grid-cols-2 gap-3 max-h-[400px] overflow-y-auto pr-1 pb-2">
                       {sortedStudents.map(student => (
                         <div key={student.id} className="bg-white p-3 rounded-xl border border-slate-200 shadow-sm flex flex-col items-center relative group">
                            <div className="w-16 h-16 rounded-full overflow-hidden bg-slate-100 mb-2 border-2 border-slate-100">
                               <img src={student.avatar} alt={student.name} className="w-full h-full object-cover" />
                            </div>
                            <div className="text-xs font-bold text-slate-500 mb-2">{student.number} {student.name}</div>
                            
                            <div className="flex w-full gap-2">
                               <label className="flex-1 cursor-pointer bg-slate-50 hover:bg-indigo-50 text-slate-500 hover:text-indigo-600 py-1.5 rounded-lg flex items-center justify-center transition-colors border border-slate-100">
                                  <UploadCloud size={14} />
                                 <input type="file" className="hidden" accept="image/*" onChange={(e) => e.target.files && handleAvatarUpload(student.id, e.target.files[0])} />
                               </label>
                               <button 
                                 onClick={() => handleAvatarRegenerate(student.id)}
                                 className="flex-1 bg-slate-50 hover:bg-pink-50 text-slate-500 hover:text-pink-600 py-1.5 rounded-lg flex items-center justify-center transition-colors border border-slate-100"
                                 title="隨機產生"
                               >
                                  <RefreshCw size={14} />
                               </button>
                            </div>
                         </div>
                       ))}
                    </div>
                  </div>
                )}

                {/* 4. Recess Tab */}
                {activeSettingsTab === 'recess' && (
                   <div className="bg-indigo-50 border border-indigo-100 p-4 rounded-xl animate-in slide-in-from-right-4 duration-300">
                      <h3 className="font-bold text-indigo-700 text-sm mb-4 flex items-center gap-1">
                          <Coffee size={14} /> 下課模式設定
                      </h3>
                      <div className="flex flex-col gap-4">
                          <div>
                            <label className="text-xs font-bold text-slate-500 mb-2 block">大頭貼輪播速度 ({slideshowSpeed} 秒)</label>
                            <input 
                              type="range" 
                              min="2" 
                              max="15" 
                              step="1"
                              value={slideshowSpeed}
                              onChange={(e) => setSlideshowSpeed(parseInt(e.target.value))}
                              className="w-full h-2 bg-indigo-200 rounded-lg appearance-none cursor-pointer accent-indigo-500"
                            />
                            <div className="flex justify-between text-xs text-indigo-300 font-bold px-1 mt-1">
                              <span>快 (2秒)</span>
                              <span>慢 (15秒)</span>
                            </div>
                          </div>
                          
                          <div className="h-px bg-indigo-200/50"></div>

                          <div>
                            <label className="text-xs font-bold text-slate-500 mb-2 block">跑馬燈內容</label>
                            <textarea
                              value={recessMarqueeText}
                              onChange={(e) => setRecessMarqueeText(e.target.value)}
                              className="w-full text-sm p-3 rounded-lg border-2 border-slate-300 bg-white text-black focus:border-slate-800 focus:outline-none min-h-[80px] resize-none font-bold"
                              placeholder="輸入要顯示的提醒文字..."
                            />
                          </div>

                          <div className="p-3 bg-white/50 rounded-lg text-xs text-indigo-800 leading-relaxed">
                             開啟下課模式時，畫面將會輪播學生大頭貼並顯示當前時間，適合讓學生在下課時放鬆觀看。
                          </div>
                      </div>
                  </div>
                )}

                {/* 5. Students Tab */}
                {activeSettingsTab === 'students' && (
                  <div className="animate-in slide-in-from-right-4 duration-300">
                    <p className="text-slate-500 mb-2 font-bold text-sm flex items-center gap-2">
                      <FileText size={16} />
                      批量編輯名單
                    </p>
                    <p className="text-slate-400 text-xs mb-3">
                      請每行輸入一位學生，格式為：<span className="bg-slate-100 px-1 py-0.5 rounded text-slate-600">座號 姓名</span>
                    </p>

                    <textarea 
                      className="w-full bg-slate-50 border-2 border-slate-200 rounded-2xl p-4 font-mono text-sm leading-relaxed focus:border-indigo-400 focus:ring-4 focus:ring-indigo-50 focus:bg-white outline-none transition-all resize-none min-h-[300px]"
                      value={batchEditText}
                      onChange={(e) => setBatchEditText(e.target.value)}
                      placeholder="例如：&#10;01 王小明&#10;02 李大華"
                    />
                    
                    <button 
                      onClick={handleBatchSave}
                      className="w-full mt-4 py-3.5 font-bold bg-indigo-500 text-white rounded-2xl hover:bg-indigo-600 shadow-[0_4px_0_rgb(67,56,202)] hover:shadow-[0_2px_0_rgb(67,56,202)] hover:translate-y-[2px] active:shadow-none active:translate-y-[4px] transition-all flex items-center justify-center gap-2"
                    >
                      <Save size={18} />
                      儲存名單
                    </button>
                  </div>
                )}

                {/* 6. System Tab */}
                {activeSettingsTab === 'system' && (
                  <div className="animate-in slide-in-from-right-4 duration-300 space-y-4">
                     {/* Display Settings */}
                     <div className="bg-slate-50 border border-slate-100 p-4 rounded-xl">
                        <h3 className="font-bold text-slate-700 text-sm mb-4 flex items-center gap-2">
                           <Maximize size={16} className="text-indigo-500" />
                           顯示設定
                        </h3>
                        <div>
                          <label className="text-xs font-bold text-slate-500 mb-2 block">學生卡片大小 (等級 {cardSizeLevel})</label>
                          <input 
                            type="range" 
                            min="1" 
                            max="5" 
                            step="1"
                            value={cardSizeLevel}
                            onChange={(e) => setCardSizeLevel(parseInt(e.target.value))}
                            className="w-full h-2 bg-indigo-200 rounded-lg appearance-none cursor-pointer accent-indigo-500"
                          />
                          <div className="flex justify-between text-xs text-indigo-300 font-bold px-1 mt-1">
                             <span>極小</span>
                             <span>小</span>
                             <span>中</span>
                             <span>大</span>
                             <span>特大</span>
                          </div>
                        </div>
                     </div>

                     <div className="bg-rose-50 border border-rose-100 p-4 rounded-xl">
                        <div className="flex items-start gap-3">
                           <div className="bg-rose-100 p-2 rounded-lg text-rose-500">
                              <RefreshCcw size={20} />
                           </div>
                           <div className="flex-1">
                              <h3 className="font-bold text-rose-700 text-base">新學期重置</h3>
                              <p className="text-xs text-rose-500 mt-1 mb-3 leading-relaxed">
                                將所有學生的分數歸零，但會保留學生名單、大頭貼與分組設定。此動作將會產生一筆「分數歸零」的紀錄。
                              </p>
                              <button 
                                onClick={handleResetScores}
                                className="bg-white hover:bg-rose-100 text-rose-600 border border-rose-200 px-4 py-2 rounded-lg text-sm font-bold flex items-center gap-2 transition-colors shadow-sm w-full justify-center"
                              >
                                確認歸零所有分數
                              </button>
                           </div>
                        </div>
                    </div>

                     <div className="bg-emerald-50 border border-emerald-100 p-4 rounded-xl">
                        <div className="flex items-start gap-3">
                           <div className="bg-emerald-100 p-2 rounded-lg text-emerald-500">
                              <Upload size={20} />
                           </div>
                           <div className="flex-1">
                              <h3 className="font-bold text-emerald-700 text-base">資料備份</h3>
                              <p className="text-xs text-emerald-600 mt-1 mb-3 leading-relaxed">
                                將目前的學生名單（包含座號、姓名、分數與頭像連結）匯出成 CSV 檔案，方便備份或移轉資料。
                              </p>
                              <button 
                                onClick={handleExportStudents}
                                className="bg-white hover:bg-emerald-100 text-emerald-600 border border-emerald-200 px-4 py-2 rounded-lg text-sm font-bold flex items-center gap-2 transition-colors shadow-sm w-full justify-center"
                              >
                                <Upload size={16} className="rotate-180" />
                                匯出學生資料 (CSV)
                              </button>
                           </div>
                        </div>
                    </div>
                  </div>
                )}
            </div>
          </div>
        </div>
      )}

      {/* Group Edit Modal */}
      {groupToEdit && (
        <GroupEditModal
          group={groupToEdit}
          students={students}
          onSave={handleSaveGroup}
          onClose={() => setGroupToEdit(null)}
        />
      )}

      {/* Avatar Viewer Modal - MOVED TO ROOT, outside other modals */}
      {avatarToView && (
        <div 
            className="fixed inset-0 bg-slate-900/90 z-[70] flex items-center justify-center p-4 cursor-zoom-out animate-in fade-in duration-300 backdrop-blur-md"
            onClick={() => setAvatarToView(null)}
        >
            <div className="relative animate-in zoom-in-50 duration-300">
                <img 
                src={avatarToView} 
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

    </div>
  );
};
