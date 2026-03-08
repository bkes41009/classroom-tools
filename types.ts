
export interface Student {
  id: string;
  number: string;
  name: string;
  avatar: string;
  score: number;
  isAbsent?: boolean;
}

export interface Group {
  id: string;
  name: string;
  studentIds: string[];
}

export interface Behavior {
  id: string;
  name: string;
  value: number;
  icon: string; // Emoji char
  type: 'positive' | 'negative';
}

export interface Log {
  id: string;
  studentId: string; // 'ALL' if whole class
  studentName: string;
  behaviorName: string;
  pointChange: number;
  timestamp: number;
}

export interface JournalEntry {
  id: string;
  title: string;
  content: string;
  timestamp: number;
}

export type ViewMode = 'students' | 'groups';
