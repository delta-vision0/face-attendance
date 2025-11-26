export interface ClassModel {
  id: string;
  name: string; // e.g., "CS-2024-A"
}

export interface SubjectModel {
  id: string;
  name: string; // e.g., "Data Structures"
  code: string; // e.g., "CS101"
}

export interface StudentModel {
  id: string;
  name: string;
  prn: string; // Permanent Registration Number
  dob: string; // YYYY-MM-DD
  classId: string;
  photoBase64: string; // The reference image for matching
}

export interface AttendanceRecord {
  id: string;
  studentId: string;
  studentName: string;
  prn: string;
  classId: string;
  subjectId: string;
  date: string; // YYYY-MM-DD
  time: string; // HH:MM:SS
  status: 'Present';
}

export interface AttendanceSession {
  id: string;
  classId: string;
  subjectId: string;
  startTime: string; // ISO string
  endTime?: string | null; // ISO string or null while active
  geofence?: {
    lat: number;
    lng: number;
    radiusMeters: number;
  } | null;
}

export type ViewState = 'DASHBOARD' | 'REGISTER' | 'ATTENDANCE' | 'REPORTS';

export interface ToastMessage {
  id: number;
  message: string;
  type: 'success' | 'error' | 'info';
}

export interface UserSession {
  role: 'ADMIN' | 'STUDENT';
  studentData?: StudentModel;
}