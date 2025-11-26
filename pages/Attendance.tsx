
import React, { useState, useRef, useEffect } from 'react';
import { Camera, CameraRef } from '../components/Camera';
import { Button } from '../components/Button';
import { storageService } from '../services/storage';
import { identifyStudent } from '../services/geminiService';
import { ClassModel, SubjectModel, StudentModel } from '../types';
import { generateId } from '../constants';
import { ArrowLeft, Play, Square, CheckCircle, ShieldAlert } from 'lucide-react';

interface AttendanceProps {
  onBack: () => void;
  showToast: (m: string, t: any) => void;
}

export const Attendance: React.FC<AttendanceProps> = ({ onBack, showToast }) => {
  const [step, setStep] = useState<'SETUP' | 'SCANNING'>('SETUP');
  const [classes, setClasses] = useState<ClassModel[]>([]);
  const [subjects, setSubjects] = useState<SubjectModel[]>([]);
  
  const [selectedClass, setSelectedClass] = useState('');
  const [selectedSubject, setSelectedSubject] = useState('');
  
  const [isAutoMode, setIsAutoMode] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [candidates, setCandidates] = useState<StudentModel[]>([]);
  const [lastMarked, setLastMarked] = useState<{name: string, time: number} | null>(null);

  const cameraRef = useRef<CameraRef>(null);
  const intervalRef = useRef<number | null>(null);

  useEffect(() => {
    loadInitialData();
  }, []);

  const loadInitialData = async () => {
    try {
      const cls = await storageService.getClasses();
      const sub = await storageService.getSubjects();
      setClasses(cls);
      setSubjects(sub);
    } catch (e) {
      showToast("Error loading classes", "error");
    }
  };

  useEffect(() => {
    if (selectedClass) {
      loadStudents(selectedClass);
    }
  }, [selectedClass]);

  const loadStudents = async (id: string) => {
    try {
      const studs = await storageService.getStudentsByClass(id);
      setCandidates(studs);
    } catch (e) {
      showToast("Error loading students", "error");
    }
  };

  // Clean up interval on unmount
  useEffect(() => {
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, []);

  const handleStartSession = () => {
    if (!selectedClass || !selectedSubject) {
      showToast('Select class and subject first', 'error');
      return;
    }
    if (candidates.length === 0) {
      showToast('No students registered in this class', 'error');
      return;
    }
    setStep('SCANNING');
  };

  const processFrame = async () => {
    if (!cameraRef.current || isProcessing) return;

    const frame = cameraRef.current.capture();
    if (!frame) return;

    setIsProcessing(true);
    try {
      // Call Gemini API with Liveness Check
      const { matchId, isReal, reason } = await identifyStudent(frame, candidates);
      
      // 1. Check Liveness
      if (!isReal) {
        showToast(`⚠️ Security Alert: ${reason || "Fake face detected"}`, 'error');
        setIsProcessing(false);
        return;
      }

      // 2. Check Match
      if (matchId) {
        const student = candidates.find(c => c.id === matchId);
        if (student) {
          // Check if we just marked them to avoid spamming (3 sec cooldown)
          if (lastMarked && lastMarked.name === student.name && (Date.now() - lastMarked.time < 3000)) {
            // Recently marked, skip
          } else {
            const now = new Date();
            const success = await storageService.markAttendance({
              id: generateId(),
              studentId: student.id,
              studentName: student.name,
              prn: student.prn,
              classId: selectedClass,
              subjectId: selectedSubject,
              date: now.toISOString().split('T')[0],
              time: now.toLocaleTimeString(),
              status: 'Present'
            });

            if (success) {
              setLastMarked({ name: student.name, time: Date.now() });
              showToast(`Marked Present: ${student.name}`, 'success');
            } else {
              showToast(`${student.name} is already marked present.`, 'info');
            }
          }
        }
      } else {
         // Only show 'No Match' if manually triggered to avoid auto-mode spam
         if (!isAutoMode) {
           showToast("No matching student found in this class.", "info");
         }
      }
    } catch (e) {
      console.error(e);
      showToast("Verification failed due to an error.", "error");
    } finally {
      setIsProcessing(false);
    }
  };

  const toggleAutoMode = () => {
    if (isAutoMode) {
      // Stop
      if (intervalRef.current) clearInterval(intervalRef.current);
      intervalRef.current = null;
      setIsAutoMode(false);
    } else {
      // Start
      setIsAutoMode(true);
      // Process every 4 seconds to respect API rates and allow processing time
      intervalRef.current = window.setInterval(processFrame, 4000); 
    }
  };

  return (
    <div className="max-w-4xl mx-auto h-full flex flex-col">
      <div className="flex items-center gap-4 mb-6">
        <Button variant="ghost" onClick={onBack}><ArrowLeft className="w-5 h-5" /> Back</Button>
        <h1 className="text-3xl font-bold text-white">Attendance Session</h1>
      </div>

      {step === 'SETUP' && (
        <div className="bg-slate-800 border border-slate-700 rounded-2xl p-8 max-w-lg mx-auto w-full shadow-2xl">
          <h2 className="text-xl font-bold text-white mb-6">Session Configuration</h2>
          <div className="space-y-6">
            <div>
              <label className="block text-slate-400 mb-2">Select Class</label>
              <select 
                value={selectedClass}
                onChange={(e) => setSelectedClass(e.target.value)}
                className="w-full bg-slate-900 border border-slate-700 rounded-lg px-4 py-3 text-white outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="">-- Choose Class --</option>
                {classes.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
            
            <div>
              <label className="block text-slate-400 mb-2">Select Subject</label>
              <select 
                value={selectedSubject}
                onChange={(e) => setSelectedSubject(e.target.value)}
                className="w-full bg-slate-900 border border-slate-700 rounded-lg px-4 py-3 text-white outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="">-- Choose Subject --</option>
                {subjects.map(s => <option key={s.id} value={s.id}>{s.name} ({s.code})</option>)}
              </select>
            </div>

            <Button onClick={handleStartSession} className="w-full py-4 text-lg">
              Start Camera Session
            </Button>
          </div>
        </div>
      )}

      {step === 'SCANNING' && (
        <div className="flex flex-col items-center">
           {/* Feedback Overlay - Success */}
           {lastMarked && (Date.now() - lastMarked.time < 3000) && (
             <div className="fixed top-24 left-1/2 transform -translate-x-1/2 bg-emerald-500 text-white px-6 py-3 rounded-full shadow-2xl z-50 animate-bounce flex items-center gap-2">
               <CheckCircle className="w-6 h-6" />
               <span className="font-bold text-lg">Marked: {lastMarked.name}</span>
             </div>
           )}

           <div className="w-full max-w-2xl bg-black rounded-2xl overflow-hidden shadow-2xl relative border-4 border-slate-700">
             <Camera ref={cameraRef} autoStart={true} />
             
             {/* Scanning Line Animation */}
             {(isProcessing || isAutoMode) && (
               <div className="absolute top-0 left-0 w-full h-1 bg-blue-500 shadow-[0_0_15px_rgba(59,130,246,1)] animate-[scan_2s_ease-in-out_infinite] opacity-70 pointer-events-none"></div>
             )}
             
             <style>{`
               @keyframes scan {
                 0% { top: 0%; }
                 50% { top: 100%; }
                 100% { top: 0%; }
               }
             `}</style>
           </div>

           <div className="mt-8 flex gap-4 w-full max-w-lg">
             <Button 
               onClick={processFrame} 
               disabled={isAutoMode || isProcessing} 
               className="flex-1 py-4 text-lg"
             >
               {isProcessing ? 'Verifying...' : 'Manual Scan'}
             </Button>
             
             <Button 
               onClick={toggleAutoMode} 
               variant={isAutoMode ? "danger" : "secondary"}
               className="flex-1 py-4 text-lg"
             >
               {isAutoMode ? (
                 <><Square className="w-5 h-5 fill-current" /> Stop Auto</>
               ) : (
                 <><Play className="w-5 h-5 fill-current" /> Start Auto Mode</>
               )}
             </Button>
           </div>

           <div className="mt-6 bg-slate-800/80 p-4 rounded-lg text-slate-300 text-sm max-w-lg text-center border border-slate-700 space-y-2">
              <p className="flex items-center justify-center gap-2 text-blue-400 font-semibold"><ShieldAlert className="w-4 h-4" /> Liveness Detection Active</p>
              <p>System will reject photos, screens, and masks.</p>
              <p className="text-slate-500 text-xs">Auto Mode scans every 4 seconds.</p>
           </div>
        </div>
      )}
    </div>
  );
};
