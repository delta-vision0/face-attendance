import React, { useEffect, useState, useRef } from 'react';
import { Camera, CameraRef } from '../components/Camera';
import { identifyStudent } from '../services/geminiService';
import { AttendanceSession } from '../types';
import { StudentModel, SubjectModel, AttendanceRecord } from '../types';
import { storageService } from '../services/storage';
import { LogOut, User, Calendar, BookOpen, Clock } from 'lucide-react';
import { Button } from '../components/Button';

interface StudentDashboardProps {
  student: StudentModel;
  onLogout: () => void;
}

interface SubjectStat {
  subjectName: string;
  subjectCode: string;
  totalClassesHeld: number;
  attended: number;
  percentage: number;
}

export const StudentDashboard: React.FC<StudentDashboardProps> = ({ student, onLogout }) => {
  const [stats, setStats] = useState<SubjectStat[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [showCamera, setShowCamera] = useState(false);
  const [isProcessingAction, setIsProcessingAction] = useState(false);
  const cameraRef = useRef<CameraRef | null>(null);

  useEffect(() => {
    loadStudentStats();
  }, []);

  const loadStudentStats = async () => {
    setIsLoading(true);
    try {
      const allSubjects = await storageService.getSubjects();
      
      // Get all attendance for the student's class to determine "Total Classes Held"
      // Note: This logic assumes if a class was held, at least one student was marked present.
      const classAttendance = await storageService.getAttendanceByClass(student.classId);
      
      const subjectStats: SubjectStat[] = allSubjects.map(sub => {
        // 1. Filter attendance for this specific subject in this class
        const subjectRecords = classAttendance.filter(r => r.subjectId === sub.id);
        
        // 2. Count unique dates to find total lectures held
        const uniqueDates = new Set(subjectRecords.map(r => r.date));
        const totalClassesHeld = uniqueDates.size;

        // 3. Count how many times THIS student appears
        const attended = subjectRecords.filter(r => r.studentId === student.id).length;

        // 4. Calculate Percentage
        const percentage = totalClassesHeld > 0 ? (attended / totalClassesHeld) * 100 : 0;

        return {
          subjectName: sub.name,
          subjectCode: sub.code,
          totalClassesHeld,
          attended,
          percentage
        };
      });

      setStats(subjectStats);

    } catch (e) {
      console.error("Failed to load student stats", e);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6 pb-10">
      {/* Header Profile */}
      <div className="bg-slate-800 rounded-2xl p-6 border border-slate-700 shadow-xl flex flex-col md:flex-row items-center gap-6">
        <div className="w-24 h-24 rounded-full overflow-hidden border-4 border-blue-500 shadow-lg shrink-0">
          <img src={student.photoBase64} alt={student.name} className="w-full h-full object-cover" />
        </div>
        <div className="flex-1 text-center md:text-left">
           <h1 className="text-2xl font-bold text-white">{student.name}</h1>
           <p className="text-slate-400 font-mono text-sm mt-1">PRN: {student.prn}</p>
           <p className="text-slate-500 text-xs mt-1">Class ID: {student.classId}</p>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={onLogout} className="flex items-center gap-2 px-4 py-2 bg-slate-700 hover:bg-slate-600 text-red-300 rounded-lg transition-colors text-sm">
            <LogOut className="w-4 h-4" /> Logout
          </button>

          <button onClick={async () => {
            try {
              // 1. Load active session
              const session = await storageService.getActiveSession() as AttendanceSession | null;
              if (!session) { alert('No active lecture session'); return; }
              if (session.classId !== student.classId) { alert('No active session for your class'); return; }

              // 2. Check geofence if present
              if (session.geofence) {
                if (!navigator.geolocation) {
                  alert('Geolocation not supported');
                  return;
                }
                setIsProcessingAction(true);
                const pos = await new Promise<GeolocationPosition>((res, rej) => {
                  navigator.geolocation.getCurrentPosition(res, (e) => rej(e), { enableHighAccuracy: true, timeout: 10000 });
                });
                const toRad = (v: number) => v * Math.PI / 180;
                const R = 6371000; // meters
                const dLat = toRad(pos.coords.latitude - session.geofence.lat);
                const dLon = toRad(pos.coords.longitude - session.geofence.lng);
                const a = Math.sin(dLat/2) * Math.sin(dLat/2) + Math.cos(toRad(session.geofence.lat)) * Math.cos(toRad(pos.coords.latitude)) * Math.sin(dLon/2) * Math.sin(dLon/2);
                const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
                const dist = R * c;
                if (dist > (session.geofence.radiusMeters || 100)) {
                  alert('You are outside the allowed location for marking attendance.');
                  setIsProcessingAction(false);
                  return;
                }
                setIsProcessingAction(false);
              }

              // 3. Open camera to capture
              setShowCamera(true);
            } catch (e: any) {
              console.error(e);
              alert('Unable to start marking attendance: ' + (e?.message || e));
              setIsProcessingAction(false);
            }
          }} className="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded">Mark Attendance</button>
        </div>
      </div>

      {/* Camera Modal for marking attendance */}
      {showCamera && (
        <div className="fixed inset-0 bg-black/70 z-50 flex items-center justify-center p-4">
          <div className="w-full max-w-2xl bg-slate-900 rounded-2xl p-6 border border-slate-700">
            <h3 className="text-lg font-bold text-white mb-4">Show your face to the camera</h3>
            <div>
              <Camera ref={cameraRef} autoStart={true} />
            </div>
            <div className="mt-4 flex gap-2 justify-end">
              <button onClick={() => setShowCamera(false)} className="px-4 py-2 bg-slate-700 rounded">Cancel</button>
              <button onClick={async () => {
                if (!cameraRef.current) return;
                setIsProcessingAction(true);
                const frame = cameraRef.current.capture();
                if (!frame) { alert('Capture failed'); setIsProcessingAction(false); return; }
                try {
                  // Verify using Gemini
                  const { matchId, isReal, reason } = await identifyStudent(frame, [student]);
                  if (!isReal) { alert('Liveness/anti-spoof failed: ' + (reason || '')); setIsProcessingAction(false); return; }
                  if (!matchId) { alert('Face did not match stored profile.'); setIsProcessingAction(false); return; }

                  // Get active session to know subject/class
                  const session = await storageService.getActiveSession() as AttendanceSession | null;
                  if (!session) { alert('Session ended before marking.'); setIsProcessingAction(false); setShowCamera(false); return; }

                  const now = new Date();
                  const success = await storageService.markAttendance({
                    id: Date.now().toString(36),
                    studentId: student.id,
                    studentName: student.name,
                    prn: student.prn,
                    classId: session.classId,
                    subjectId: session.subjectId,
                    date: now.toISOString().split('T')[0],
                    time: now.toLocaleTimeString(),
                    status: 'Present'
                  });

                  if (success) {
                    alert('Attendance marked successfully');
                  } else {
                    alert('Attendance already marked for today');
                  }
                  setShowCamera(false);
                } catch (e) {
                  console.error(e);
                  alert('Verification error');
                } finally {
                  setIsProcessingAction(false);
                }
              }} className="px-4 py-2 bg-emerald-600 text-white rounded">Capture & Mark</button>
            </div>
          </div>
        </div>
      )}

      <div className="flex items-center gap-2 text-white text-lg font-bold px-2">
        <BookOpen className="w-5 h-5 text-blue-400" />
        My Attendance
      </div>

      {isLoading ? (
         <div className="text-center py-10 text-slate-500">Loading records...</div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {stats.map((stat, idx) => (
            <div key={idx} className="bg-slate-800 border border-slate-700 rounded-xl p-5 shadow-lg relative overflow-hidden group">
               {/* Progress Bar Background */}
               <div className="absolute bottom-0 left-0 h-1 bg-slate-700 w-full">
                  <div 
                    className={`h-full transition-all duration-1000 ${
                      stat.percentage >= 75 ? 'bg-emerald-500' : 
                      stat.percentage >= 60 ? 'bg-yellow-500' : 'bg-red-500'
                    }`} 
                    style={{ width: `${stat.percentage}%` }} 
                  />
               </div>

               <div className="flex justify-between items-start mb-4">
                 <div>
                    <h3 className="font-bold text-white text-lg">{stat.subjectName}</h3>
                    <span className="text-xs bg-slate-900 text-slate-400 px-2 py-1 rounded border border-slate-700">{stat.subjectCode}</span>
                 </div>
                 <div className={`text-2xl font-bold ${
                      stat.percentage >= 75 ? 'text-emerald-400' : 
                      stat.percentage >= 60 ? 'text-yellow-400' : 'text-red-400'
                    }`}>
                    {stat.percentage.toFixed(0)}%
                 </div>
               </div>

               <div className="grid grid-cols-2 gap-4 text-sm">
                  <div className="bg-slate-900/50 rounded p-2 text-center">
                    <div className="text-slate-400 text-xs mb-1">Total Classes</div>
                    <div className="font-mono text-white font-bold">{stat.totalClassesHeld}</div>
                  </div>
                  <div className="bg-slate-900/50 rounded p-2 text-center">
                    <div className="text-slate-400 text-xs mb-1">Attended</div>
                    <div className="font-mono text-white font-bold">{stat.attended}</div>
                  </div>
               </div>
            </div>
          ))}

          {stats.length === 0 && (
            <div className="col-span-full p-8 text-center bg-slate-800/50 rounded-xl text-slate-400">
              No subjects found.
            </div>
          )}
        </div>
      )}
    </div>
  );
};