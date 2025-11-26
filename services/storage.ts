
import { STORAGE_KEYS } from '../constants';
import { ClassModel, SubjectModel, StudentModel, AttendanceRecord } from '../types';
import { initializeApp } from "firebase/app";
import { 
  getFirestore, 
  collection, 
  getDocs, 
  addDoc, 
  query, 
  where,
  getDoc,
  Timestamp,
  doc,
  setDoc,
  deleteDoc
} from "firebase/firestore";
import { getAnalytics } from "firebase/analytics";
import { firebaseConfig, isFirebaseConfigured } from '../firebaseConfig';

// --- INITIALIZE ---
let db: any = null;
const useFirebase = isFirebaseConfigured();

if (useFirebase) {
  try {
    const app = initializeApp(firebaseConfig);
    db = getFirestore(app);
    // Initialize Analytics (optional, but good practice since provided in config)
    if (typeof window !== 'undefined') {
       try {
         getAnalytics(app);
       } catch (err) {
         console.warn("Analytics init skipped (environment may not support it)");
       }
    }
    console.log("🔥 Firebase initialized successfully");
  } catch (e) {
    console.error("Firebase init failed:", e);
  }
}

// --- LOCAL STORAGE HELPERS (Fallback) ---
const getLocal = <T>(key: string): T[] => {
  const data = localStorage.getItem(key);
  return data ? JSON.parse(data) : [];
};

const saveLocal = <T>(key: string, data: T[]) => {
  localStorage.setItem(key, JSON.stringify(data));
};

// --- SERVICE ---

export const storageService = {
  
  // --- CONNECTION CHECK ---
  validateConnection: async (): Promise<{ success: boolean; error?: string }> => {
    if (!useFirebase || !db) return { success: true }; // Local mode is always "connected"
    
    try {
      // Try to write a tiny temporary document to check if Rules allow writing
      const testRef = doc(db, '_health_check', 'ping');
      await setDoc(testRef, { lastCheck: new Date().toISOString() });
      await deleteDoc(testRef); // Clean up immediately
      return { success: true };
    } catch (e: any) {
      console.error("Connection Check Failed:", e);
      if (e.code === 'permission-denied') {
        return { success: false, error: 'permission-denied' };
      }
      return { success: false, error: e.message };
    }
  },

  // --- CLASSES ---
  getClasses: async (): Promise<ClassModel[]> => {
    if (useFirebase && db) {
      const snapshot = await getDocs(collection(db, 'classes'));
      return snapshot.docs.map(d => d.data() as ClassModel);
    }
    return getLocal<ClassModel>(STORAGE_KEYS.CLASSES);
  },

  addClass: async (cls: ClassModel): Promise<void> => {
    if (useFirebase && db) {
      // Use ID as doc ID for easier reference
      await setDoc(doc(db, 'classes', cls.id), cls);
    } else {
      const list = getLocal<ClassModel>(STORAGE_KEYS.CLASSES);
      list.push(cls);
      saveLocal(STORAGE_KEYS.CLASSES, list);
    }
  },

  updateClass: async (cls: ClassModel): Promise<boolean> => {
    if (useFirebase && db) {
      try {
        await setDoc(doc(db, 'classes', cls.id), cls);
        return true;
      } catch (e) {
        console.error('Failed to update class', e);
        return false;
      }
    }
    const list = getLocal<ClassModel>(STORAGE_KEYS.CLASSES);
    const idx = list.findIndex(c => c.id === cls.id);
    if (idx >= 0) {
      list[idx] = cls;
      saveLocal(STORAGE_KEYS.CLASSES, list);
      return true;
    }
    return false;
  },

  deleteClass: async (classId: string): Promise<boolean> => {
    if (useFirebase && db) {
      try {
        await deleteDoc(doc(db, 'classes', classId));
        return true;
      } catch (e) {
        console.error('Failed to delete class', e);
        return false;
      }
    }
    const list = getLocal<ClassModel>(STORAGE_KEYS.CLASSES).filter(c => c.id !== classId);
    saveLocal(STORAGE_KEYS.CLASSES, list);
    return true;
  },

  // --- SUBJECTS ---
  getSubjects: async (): Promise<SubjectModel[]> => {
    if (useFirebase && db) {
      const snapshot = await getDocs(collection(db, 'subjects'));
      return snapshot.docs.map(d => d.data() as SubjectModel);
    }
    return getLocal<SubjectModel>(STORAGE_KEYS.SUBJECTS);
  },

  addSubject: async (sub: SubjectModel): Promise<void> => {
    if (useFirebase && db) {
      await setDoc(doc(db, 'subjects', sub.id), sub);
    } else {
      const list = getLocal<SubjectModel>(STORAGE_KEYS.SUBJECTS);
      list.push(sub);
      saveLocal(STORAGE_KEYS.SUBJECTS, list);
    }
  },

  updateSubject: async (sub: SubjectModel): Promise<boolean> => {
    if (useFirebase && db) {
      try {
        await setDoc(doc(db, 'subjects', sub.id), sub);
        return true;
      } catch (e) {
        console.error('Failed to update subject', e);
        return false;
      }
    }
    const list = getLocal<SubjectModel>(STORAGE_KEYS.SUBJECTS);
    const idx = list.findIndex(s => s.id === sub.id);
    if (idx >= 0) {
      list[idx] = sub;
      saveLocal(STORAGE_KEYS.SUBJECTS, list);
      return true;
    }
    return false;
  },

  deleteSubject: async (subjectId: string): Promise<boolean> => {
    if (useFirebase && db) {
      try {
        await deleteDoc(doc(db, 'subjects', subjectId));
        return true;
      } catch (e) {
        console.error('Failed to delete subject', e);
        return false;
      }
    }
    const list = getLocal<SubjectModel>(STORAGE_KEYS.SUBJECTS).filter(s => s.id !== subjectId);
    saveLocal(STORAGE_KEYS.SUBJECTS, list);
    return true;
  },

  // --- STUDENTS ---
  getStudents: async (): Promise<StudentModel[]> => {
    if (useFirebase && db) {
      const snapshot = await getDocs(collection(db, 'students'));
      return snapshot.docs.map(d => d.data() as StudentModel);
    }
    return getLocal<StudentModel>(STORAGE_KEYS.STUDENTS);
  },

  getStudentsByClass: async (classId: string): Promise<StudentModel[]> => {
    if (useFirebase && db) {
      const q = query(collection(db, 'students'), where('classId', '==', classId));
      const snapshot = await getDocs(q);
      return snapshot.docs.map(d => d.data() as StudentModel);
    }
    return getLocal<StudentModel>(STORAGE_KEYS.STUDENTS).filter(s => s.classId === classId);
  },

  // New method for Authentication
  getStudentByPrn: async (prn: string): Promise<StudentModel | undefined> => {
    if (useFirebase && db) {
      const q = query(collection(db, 'students'), where('prn', '==', prn));
      const snapshot = await getDocs(q);
      if (!snapshot.empty) {
        return snapshot.docs[0].data() as StudentModel;
      }
      return undefined;
    }
    return getLocal<StudentModel>(STORAGE_KEYS.STUDENTS).find(s => s.prn === prn);
  },

  addStudent: async (student: StudentModel): Promise<void> => {
    if (useFirebase && db) {
      await setDoc(doc(db, 'students', student.id), student);
    } else {
      const list = getLocal<StudentModel>(STORAGE_KEYS.STUDENTS);
      list.push(student);
      saveLocal(STORAGE_KEYS.STUDENTS, list);
    }
  },

  updateStudent: async (student: StudentModel): Promise<boolean> => {
    if (useFirebase && db) {
      try {
        await setDoc(doc(db, 'students', student.id), student);
        return true;
      } catch (e) {
        console.error('Failed to update student', e);
        return false;
      }
    }
    const list = getLocal<StudentModel>(STORAGE_KEYS.STUDENTS);
    const idx = list.findIndex(s => s.id === student.id);
    if (idx >= 0) {
      list[idx] = student;
      saveLocal(STORAGE_KEYS.STUDENTS, list);
      return true;
    }
    return false;
  },

  deleteStudent: async (studentId: string): Promise<boolean> => {
    if (useFirebase && db) {
      try {
        await deleteDoc(doc(db, 'students', studentId));
        return true;
      } catch (e) {
        console.error('Failed to delete student', e);
        return false;
      }
    }
    const list = getLocal<StudentModel>(STORAGE_KEYS.STUDENTS).filter(s => s.id !== studentId);
    saveLocal(STORAGE_KEYS.STUDENTS, list);
    return true;
  },

  // --- ATTENDANCE ---
  getAttendance: async (): Promise<AttendanceRecord[]> => {
    if (useFirebase && db) {
      const snapshot = await getDocs(collection(db, 'attendance'));
      return snapshot.docs.map(d => d.data() as AttendanceRecord);
    }
    return getLocal<AttendanceRecord>(STORAGE_KEYS.ATTENDANCE);
  },

  // Get all attendance for a specific class to calculate totals
  getAttendanceByClass: async (classId: string): Promise<AttendanceRecord[]> => {
    if (useFirebase && db) {
      const q = query(collection(db, 'attendance'), where('classId', '==', classId));
      const snapshot = await getDocs(q);
      return snapshot.docs.map(d => d.data() as AttendanceRecord);
    }
    return getLocal<AttendanceRecord>(STORAGE_KEYS.ATTENDANCE).filter(r => r.classId === classId);
  },

  markAttendance: async (record: AttendanceRecord): Promise<boolean> => {
    if (useFirebase && db) {
      // Check for duplicates in Firestore
      const q = query(
        collection(db, 'attendance'),
        where('studentId', '==', record.studentId),
        where('subjectId', '==', record.subjectId),
        where('date', '==', record.date)
      );
      const snapshot = await getDocs(q);
      if (!snapshot.empty) return false; // Already marked

      await addDoc(collection(db, 'attendance'), record);
      return true;
    } else {
      const list = getLocal<AttendanceRecord>(STORAGE_KEYS.ATTENDANCE);
      const exists = list.some(
        r => r.studentId === record.studentId && 
             r.subjectId === record.subjectId && 
             r.date === record.date
      );
      if (!exists) {
        list.push(record);
        saveLocal(STORAGE_KEYS.ATTENDANCE, list);
        return true;
      }
      return false;
    }
  },
  
  // --- DATA SYNC (BACKUP) ---
  exportDatabase: async () => {
    // If using Firebase, we fetch everything fresh
    if (useFirebase && db) {
      const [classes, subjects, students, attendance] = await Promise.all([
        getDocs(collection(db, 'classes')),
        getDocs(collection(db, 'subjects')),
        getDocs(collection(db, 'students')),
        getDocs(collection(db, 'attendance'))
      ]);
      
      const data = {
        classes: classes.docs.map(d => d.data()),
        subjects: subjects.docs.map(d => d.data()),
        students: students.docs.map(d => d.data()),
        attendance: attendance.docs.map(d => d.data())
      };
      return JSON.stringify(data, null, 2);
    }
    
    // Local Fallback
    const data = {
      classes: getLocal(STORAGE_KEYS.CLASSES),
      subjects: getLocal(STORAGE_KEYS.SUBJECTS),
      students: getLocal(STORAGE_KEYS.STUDENTS),
      attendance: getLocal(STORAGE_KEYS.ATTENDANCE)
    };
    return JSON.stringify(data, null, 2);
  },

  importDatabase: async (jsonString: string) => {
    try {
      const data = JSON.parse(jsonString);
      if (useFirebase && db) {
         console.warn("Bulk import to Firestore is complex, saving to local only for now.");
      }
      if (data.classes) saveLocal(STORAGE_KEYS.CLASSES, data.classes);
      if (data.subjects) saveLocal(STORAGE_KEYS.SUBJECTS, data.subjects);
      if (data.students) saveLocal(STORAGE_KEYS.STUDENTS, data.students);
      if (data.attendance) saveLocal(STORAGE_KEYS.ATTENDANCE, data.attendance);
      return true;
    } catch (e) {
      console.error("Import failed", e);
      return false;
    }
  },

  // --- ACTIVE SESSION (Lecture in-progress) ---
  getActiveSession: async () => {
    if (useFirebase && db) {
      try {
        const ref = doc(db, 'meta', 'activeSession');
        const snap = await getDoc(ref);
        if (snap.exists()) return snap.data();
        return null;
      } catch (e) {
        console.error('Failed to get active session', e);
        return null;
      }
    }
    return getLocal(STORAGE_KEYS.ACTIVE_SESSION)[0] || null;
  },

  setActiveSession: async (session: any) => {
    if (useFirebase && db) {
      try {
        await setDoc(doc(db, 'meta', 'activeSession'), session);
        return true;
      } catch (e) {
        console.error('Failed to set active session', e);
        return false;
      }
    }
    saveLocal(STORAGE_KEYS.ACTIVE_SESSION, [session]);
    return true;
  },

  clearActiveSession: async () => {
    if (useFirebase && db) {
      try {
        await deleteDoc(doc(db, 'meta', 'activeSession'));
        return true;
      } catch (e) {
        console.error('Failed to clear active session', e);
        return false;
      }
    }
    saveLocal(STORAGE_KEYS.ACTIVE_SESSION, []);
    return true;
  }
};
