
import { Behavior, Group, Student } from "./types.ts";

export const INITIAL_STUDENTS: Student[] = [
  { id: '1', number: '1', name: '徐仕泓', avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=Felix', score: 0 },
  { id: '2', number: '2', name: '顧芫碩', avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=Aneka', score: 0 },
  { id: '3', number: '3', name: '陳宇杰', avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=Bob', score: 0 },
  { id: '4', number: '4', name: '張雙合', avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=Caleb', score: 0 },
  { id: '5', number: '5', name: '王梓亦', avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=David', score: 0 },
  { id: '8', number: '8', name: '謝竣繹', avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=Edward', score: 0 },
  { id: '9', number: '9', name: '沈楷恩', avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=Frank', score: 0 },
  { id: '10', number: '10', name: '歐晉誠', avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=George', score: 0 },
  { id: '11', number: '11', name: '林澤維', avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=Harry', score: 0 },
  { id: '12', number: '12', name: '張容溱', avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=Ivy', score: 0 },
  { id: '13', number: '13', name: '姬心琳', avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=Jack', score: 0 },
  { id: '14', number: '14', name: '朱宣潔', avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=Katherine', score: 0 },
  { id: '15', number: '15', name: '劉昀穎', avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=Leo', score: 0 },
  { id: '16', number: '16', name: '楊榮加', avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=Mia', score: 0 },
  { id: '17', number: '17', name: '劉虹吟', avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=Nina', score: 0 },
  { id: '18', number: '18', name: '金韋秀', avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=Oliver', score: 0 },
  { id: '19', number: '19', name: '賴彥妤', avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=Penelope', score: 0 },
  { id: '20', number: '20', name: '林采卿', avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=Quinn', score: 0 },
  { id: '21', number: '21', name: '黃訢絮', avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=Rachel', score: 0 },
  { id: '22', number: '22', name: '彭禹晴', avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=Sam', score: 0 },
  { id: '23', number: '23', name: '張雙羽', avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=Tina', score: 0 },
  { id: '24', number: '24', name: '江品潔', avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=Ursula', score: 0 },
  { id: '25', number: '25', name: '曹天爵', avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=Victor', score: 0 },
  { id: '26', number: '26', name: '蔡昕芸', avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=Wendy', score: 0 },
  { id: '27', number: '27', name: '陳寵羽', avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=Xander', score: 0 },
];

export const INITIAL_GROUPS: Group[] = [
  { id: 'g1', name: '第一組', studentIds: ['1', '2', '3', '4', '5'] },
  { id: 'g2', name: '第二組', studentIds: ['8', '9', '10', '11', '12'] },
  { id: 'g3', name: '第三組', studentIds: ['13', '14', '15', '16', '17'] },
  { id: 'g4', name: '第四組', studentIds: ['18', '19', '20', '21', '22'] },
  { id: 'g5', name: '第五組', studentIds: ['23', '24', '25', '26', '27'] },
];

export const INITIAL_POSITIVE_BEHAVIORS: Behavior[] = [
  { id: 'p1', name: '樂於助人', value: 1, icon: '🤝', type: 'positive' },
  { id: 'p2', name: '專注學習', value: 1, icon: '🎯', type: 'positive' },
  { id: 'p3', name: '積極參與', value: 2, icon: '🙋', type: 'positive' },
  { id: 'p4', name: '團隊合作', value: 3, icon: '🧩', type: 'positive' },
  { id: 'p5', name: '堅持不懈', value: 2, icon: '💪', type: 'positive' },
];

export const INITIAL_NEGATIVE_BEHAVIORS: Behavior[] = [
  { id: 'n1', name: '分心', value: -1, icon: '⚠️', type: 'negative' },
  { id: 'n2', name: '愛講話', value: -1, icon: '💬', type: 'negative' },
  { id: 'n3', name: '未帶用品', value: -2, icon: '🎒', type: 'negative' },
  { id: 'n4', name: '不禮貌', value: -4, icon: '🚫', type: 'negative' },
];
