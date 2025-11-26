
import React, { useEffect, useState, useRef } from 'react';
import { ViewState } from '../types';
import { storageService } from '../services/storage';
import { AttendanceSession } from '../types';
import { isFirebaseConfigured } from '../firebaseConfig';
import { isGeminiConfigured } from '../services/geminiService';
import { Camera, Users, ClipboardList, BookOpen, Download, Upload, Database, Cloud, AlertTriangle, CheckCircle, LogOut, Lock } from 'lucide-react';

interface DashboardProps {
  onNavigate: (view: ViewState) => void;
  onLogout: () => void;
}

export const Dashboard: React.FC<DashboardProps> = ({ onNavigate, onLogout }) => {
  const [stats, setStats] = useState({
    classes: 0,
    students: 0,
    attendanceToday: 0
  });
  const [loading, setLoading] = useState(true);
  const [activeSession, setActiveSession] = useState<AttendanceSession | null>(null);
  const [showSessionForm, setShowSessionForm] = useState(false);
  const [allClasses, setAllClasses] = useState<any[]>([]);
  const [allSubjects, setAllSubjects] = useState<any[]>([]);
  const [sessClass, setSessClass] = useState('');
  const [sessSubject, setSessSubject] = useState('');
  const [geoLat, setGeoLat] = useState('');
  const [geoLng, setGeoLng] = useState('');
  const [geoRadius, setGeoRadius] = useState('100');
  const [geoLoading, setGeoLoading] = useState(false);
  const [dbError, setDbError] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    checkHealthAndLoadStats();
    loadActiveSession();
  }, []);

  useEffect(() => {
    if (showSessionForm) {
      (async () => {
        try {
          const [cls, sub] = await Promise.all([storageService.getClasses(), storageService.getSubjects()]);
          setAllClasses(cls);
          setAllSubjects(sub);
        } catch (e) {
          console.warn('Failed to load classes/subjects for session form', e);
        }
      })();
    }
  }, [showSessionForm]);

  const loadActiveSession = async () => {
    try {
      const as = await storageService.getActiveSession();
      setActiveSession(as);
    } catch (e) {
      console.warn('Failed to load active session', e);
    }
  };

  const checkHealthAndLoadStats = async () => {
    setLoading(true);
    setDbError(null);

    // 1. Check DB Permissions first
    const health = await storageService.validateConnection();
    if (!health.success) {
      if (health.error === 'permission-denied') {
        setDbError('PERMISSION_DENIED');
      } else {
        setDbError('CONNECTION_ERROR');
      }
      setLoading(false);
      return;
    }

    // 2. Load Stats if healthy
    try {
      const today = new Date().toISOString().split('T')[0];
      
      const [allClasses, allStudents, allAttendance] = await Promise.all([
        storageService.getClasses(),
        storageService.getStudents(),
        storageService.getAttendance()
      ]);

      const todayCount = allAttendance.filter(a => a.date === today).length;
      
      setStats({
        classes: allClasses.length,
        students: allStudents.length,
        attendanceToday: todayCount
      });
    } catch (error) {
      console.error("Failed to load stats", error);
    } finally {
      setLoading(false);
    }
  };

  const handleExport = async () => {
    const json = await storageService.exportDatabase();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `faceguard_backup_${new Date().toISOString().split('T')[0]}.json`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleImportClick = () => {
    fileInputRef.current?.click();
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (event) => {
      const json = event.target?.result as string;
      if (json) {
        const success = await storageService.importDatabase(json);
        if (success) {
          alert("Database imported successfully (Local Mirror)!");
          checkHealthAndLoadStats();
        } else {
          alert("Failed to import database. Invalid format.");
        }
      }
    };
    reader.readAsText(file);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const MenuCard = ({ title, icon: Icon, desc, action, color }: any) => (
    <div 
      onClick={action}
      className="bg-slate-800 p-6 rounded-2xl border border-slate-700 hover:border-blue-500 cursor-pointer transition-all hover:shadow-xl hover:-translate-y-1 group relative overflow-hidden"
    >
      <div className={`absolute top-0 right-0 p-4 opacity-10 group-hover:opacity-20 transition-opacity`}>
         <Icon className="w-24 h-24" />
      </div>
      <div className={`w-12 h-12 rounded-xl flex items-center justify-center mb-4 ${color}`}>
        <Icon className="w-6 h-6 text-white" />
      </div>
      <h3 className="text-xl font-bold text-white mb-2">{title}</h3>
      <p className="text-slate-400 text-sm relative z-10">{desc}</p>
    </div>
  );

  return (
    <div className="max-w-6xl mx-auto space-y-8 pb-10">
      <div className="flex justify-between items-start pt-6">
        <div>
          <h1 className="text-4xl md:text-6xl font-extrabold text-transparent bg-clip-text bg-gradient-to-r from-blue-400 to-emerald-400 mb-2">
            FaceGuard AI
          </h1>
          <p className="text-slate-400 text-lg">
            Administrator Portal
          </p>
        </div>
        <button 
          onClick={onLogout}
          className="flex items-center gap-2 px-4 py-2 bg-slate-800 hover:bg-slate-700 text-red-400 rounded-lg transition-colors"
        >
          <LogOut className="w-4 h-4" /> Logout
        </button>
      </div>

      {/* CRITICAL ERROR BANNER FOR PERMISSIONS */}
      {dbError === 'PERMISSION_DENIED' && (
        <div className="bg-red-900/50 border-2 border-red-500 rounded-xl p-6 flex flex-col md:flex-row items-start gap-4 shadow-2xl animate-pulse">
           <Lock className="w-10 h-10 text-red-400 shrink-0" />
           <div>
             <h2 className="text-2xl font-bold text-white mb-2">Database is Locked (Production Mode)</h2>
             <p className="text-red-200 mb-4">
               The app cannot write data because your Firestore Security Rules are set to "allow write: if false".
             </p>
             <div className="bg-black/40 p-4 rounded-lg font-mono text-sm text-green-400 overflow-x-auto">
               <p className="text-slate-400 mb-2"># FIX: Go to Firebase Console &gt; Firestore &gt; Rules and paste this:</p>
               allow read, write: if true;
             </div>
             <button 
               onClick={checkHealthAndLoadStats}
               className="mt-4 px-6 py-2 bg-red-600 hover:bg-red-500 text-white rounded-lg font-bold"
             >
               I have updated the rules, Try Again
             </button>
           </div>
        </div>
      )}
      
      {/* System Status Banners (Only show if no critical error) */}
      {!dbError && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Firebase Status */}
          <div className={`p-4 rounded-xl border flex items-center gap-3 ${isFirebaseConfigured() ? 'bg-emerald-900/30 border-emerald-800' : 'bg-red-900/30 border-red-800'}`}>
            {isFirebaseConfigured() ? <Cloud className="w-6 h-6 text-emerald-400" /> : <Database className="w-6 h-6 text-red-400" />}
            <div>
              <h3 className={`font-bold ${isFirebaseConfigured() ? 'text-emerald-400' : 'text-red-400'}`}>
                {isFirebaseConfigured() ? 'Cloud Database Connected' : 'Local Mode Only'}
              </h3>
              <p className="text-xs text-slate-400">
                {isFirebaseConfigured() 
                  ? 'Syncing with Firebase Project.' 
                  : 'Data stays on this device.'}
              </p>
            </div>
          </div>

          {/* Gemini Status */}
          <div className={`p-4 rounded-xl border flex items-center gap-3 ${isGeminiConfigured() ? 'bg-blue-900/30 border-blue-800' : 'bg-amber-900/30 border-amber-800'}`}>
            {isGeminiConfigured() ? <CheckCircle className="w-6 h-6 text-blue-400" /> : <AlertTriangle className="w-6 h-6 text-amber-400" />}
            <div>
              <h3 className={`font-bold ${isGeminiConfigured() ? 'text-blue-400' : 'text-amber-400'}`}>
                {isGeminiConfigured() ? 'AI System Ready' : 'AI Key Missing'}
              </h3>
              <p className="text-xs text-slate-400">
                {isGeminiConfigured() 
                  ? 'Face recognition is active.' 
                  : 'Paste API Key in services/geminiService.ts'}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Active Session Panel */}
      <div className="bg-slate-800 border border-slate-700 rounded-2xl p-6">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-bold text-white">Lecture Session</h2>
          <div className="flex items-center gap-2">
            {activeSession ? (
              <div className="text-slate-300 text-sm">
                Active: <span className="font-mono text-white">{activeSession.id}</span>
              </div>
            ) : (
              <div className="text-slate-400 text-sm">No active session</div>
            )}
            <button
              onClick={() => setShowSessionForm(s => !s)}
              className="px-3 py-1 bg-slate-700 hover:bg-slate-600 rounded text-sm"
            >
              {showSessionForm ? 'Close' : (activeSession ? 'Manage' : 'Start')}
            </button>
          </div>
        </div>

        {showSessionForm && (
          <div className="mt-4 grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-slate-400 text-sm">Class</label>
              <select value={sessClass} onChange={e => setSessClass(e.target.value)} className="w-full mt-1 bg-slate-900 border border-slate-700 rounded px-3 py-2 text-white">
                <option value="">-- Select Class --</option>
                {allClasses.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>

            <div>
              <label className="block text-slate-400 text-sm">Subject</label>
              <select value={sessSubject} onChange={e => setSessSubject(e.target.value)} className="w-full mt-1 bg-slate-900 border border-slate-700 rounded px-3 py-2 text-white">
                <option value="">-- Select Subject --</option>
                {allSubjects.map(s => <option key={s.id} value={s.id}>{s.name} ({s.code})</option>)}
              </select>
            </div>

            <div>
              <label className="block text-slate-400 text-sm">Geofence (lat,lng,meters)</label>
              <div className="flex gap-2 mt-1">
                <input value={geoLat} onChange={e => setGeoLat(e.target.value)} placeholder="lat" className="bg-slate-900 border border-slate-700 rounded px-2 py-2 text-white flex-1" />
                <input value={geoLng} onChange={e => setGeoLng(e.target.value)} placeholder="lng" className="bg-slate-900 border border-slate-700 rounded px-2 py-2 text-white flex-1" />
                <input value={geoRadius} onChange={e => setGeoRadius(e.target.value)} placeholder="m" className="w-20 bg-slate-900 border border-slate-700 rounded px-2 py-2 text-white" />
              </div>
              <div className="mt-2">
                <button
                  onClick={async () => {
                    if (!navigator.geolocation) {
                      alert('Geolocation is not supported by your browser.');
                      return;
                    }
                    try {
                      setGeoLoading(true);
                      const pos = await new Promise<GeolocationPosition>((resolve, reject) => {
                        navigator.geolocation.getCurrentPosition(resolve, reject, { enableHighAccuracy: true, timeout: 15000 });
                      });
                      setGeoLat(pos.coords.latitude.toFixed(6));
                      setGeoLng(pos.coords.longitude.toFixed(6));
                      if (!geoRadius) setGeoRadius('100');
                      alert('Current location captured for geofence.');
                    } catch (err: any) {
                      console.error('Geolocation error', err);
                      alert('Failed to get current location: ' + (err?.message || err));
                    } finally {
                      setGeoLoading(false);
                    }
                  }}
                  disabled={geoLoading}
                  className="px-3 py-1 bg-slate-700 hover:bg-slate-600 rounded text-sm"
                >
                  {geoLoading ? 'Getting location...' : 'Use My Location'}
                </button>
              </div>
            </div>

            <div className="md:col-span-3 flex gap-2 mt-2">
              <button onClick={async () => {
                // Start session
                if (!sessClass || !sessSubject) {
                  alert('Select class and subject');
                  return;
                }
                const session: AttendanceSession = {
                  id: Date.now().toString(36),
                  classId: sessClass,
                  subjectId: sessSubject,
                  startTime: new Date().toISOString(),
                  endTime: null,
                  geofence: geoLat && geoLng ? { lat: Number(geoLat), lng: Number(geoLng), radiusMeters: Number(geoRadius || 100) } : null
                };
                const ok = await storageService.setActiveSession(session);
                if (ok) {
                  setActiveSession(session);
                  alert('Session started');
                  setShowSessionForm(false);
                } else {
                  alert('Failed to start session');
                }
              }} className="px-4 py-2 bg-blue-600 rounded">Start Session</button>

              {activeSession && (
                <button onClick={async () => {
                  const ok = await storageService.clearActiveSession();
                  if (ok) {
                    setActiveSession(null);
                    alert('Session ended');
                  } else {
                    alert('Failed to end session');
                  }
                }} className="px-4 py-2 bg-red-600 rounded">End Session</button>
              )}
            </div>
          </div>
        )}
      </div>

      <div className={`grid grid-cols-1 md:grid-cols-3 gap-6 ${dbError ? 'opacity-50 pointer-events-none' : ''}`}>
        <MenuCard 
          title="Registration" 
          icon={Users} 
          desc="Register Classes, Subjects, and Enroll Students with Face Data."
          action={() => onNavigate('REGISTER')}
          color="bg-purple-600"
        />
        <MenuCard 
          title="Take Attendance" 
          icon={Camera} 
          desc="Real-time facial recognition to mark presence automatically."
          action={() => onNavigate('ATTENDANCE')}
          color="bg-blue-600"
        />
        <MenuCard 
          title="Reports & Export" 
          icon={ClipboardList} 
          desc="View attendance logs and export to CSV/XML."
          action={() => onNavigate('REPORTS')}
          color="bg-emerald-600"
        />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mt-8">
        <div className="bg-slate-800/50 rounded-xl p-6 border border-slate-700">
          <h2 className="text-xl font-bold text-white mb-4 flex items-center gap-2">
            <BookOpen className="w-5 h-5 text-blue-400" />
            System Overview
          </h2>
          <div className="grid grid-cols-3 gap-4 text-center">
            <div className="p-4 bg-slate-900 rounded-lg">
              <div className="text-3xl font-bold text-white">{loading ? '-' : stats.classes}</div>
              <div className="text-xs text-slate-500 uppercase tracking-wider mt-1">Classes</div>
            </div>
            <div className="p-4 bg-slate-900 rounded-lg">
              <div className="text-3xl font-bold text-white">{loading ? '-' : stats.students}</div>
              <div className="text-xs text-slate-500 uppercase tracking-wider mt-1">Students</div>
            </div>
            <div className="p-4 bg-slate-900 rounded-lg">
              <div className="text-3xl font-bold text-emerald-400">{loading ? '-' : stats.attendanceToday}</div>
              <div className="text-xs text-slate-500 uppercase tracking-wider mt-1">Present</div>
            </div>
          </div>
        </div>

        <div className="bg-slate-800/50 rounded-xl p-6 border border-slate-700">
          <h2 className="text-xl font-bold text-white mb-4 flex items-center gap-2">
            <Database className="w-5 h-5 text-amber-400" />
            Data Backup
          </h2>
          <p className="text-slate-400 text-sm mb-6">
            Export a JSON copy of your database for safekeeping or to transfer to another device manually.
          </p>
          <div className="flex gap-4">
            <button 
              onClick={handleExport}
              className="flex-1 bg-slate-700 hover:bg-slate-600 text-white py-3 rounded-lg flex items-center justify-center gap-2 font-medium transition-colors"
            >
              <Download className="w-4 h-4" /> Backup JSON
            </button>
            <button 
              onClick={handleImportClick}
              className="flex-1 bg-slate-700 hover:bg-slate-600 text-white py-3 rounded-lg flex items-center justify-center gap-2 font-medium transition-colors"
            >
              <Upload className="w-4 h-4" /> Import Local
            </button>
            <input 
              type="file" 
              ref={fileInputRef} 
              onChange={handleFileChange} 
              className="hidden" 
              accept=".json"
            />
          </div>
        </div>
      </div>
    </div>
  );
};
