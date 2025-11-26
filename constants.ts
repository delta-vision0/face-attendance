
export const STORAGE_KEYS = {
  CLASSES: 'faceguard_classes',
  SUBJECTS: 'faceguard_subjects',
  STUDENTS: 'faceguard_students',
  ATTENDANCE: 'faceguard_attendance',
  ACTIVE_SESSION: 'faceguard_active_session',
};

// Using the fastest vision model available
export const AI_MODEL = 'gemini-2.5-flash'; 

export const DATE_FORMAT_OPTIONS: Intl.DateTimeFormatOptions = {
  year: 'numeric',
  month: 'long',
  day: 'numeric',
};

// Safe ID Generator (Replaces crypto.randomUUID for better compatibility)
export const generateId = () => {
  return Date.now().toString(36) + Math.random().toString(36).substr(2, 9);
};
