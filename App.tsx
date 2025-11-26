import React, { useState } from 'react';
import { Dashboard } from './pages/Dashboard';
import { Registration } from './pages/Registration';
import { Attendance } from './pages/Attendance';
import { Reports } from './pages/Reports';
import { Login } from './pages/Login';
import { StudentDashboard } from './pages/StudentDashboard';
import { ViewState, ToastMessage, UserSession } from './types';
import { XCircle, CheckCircle, Info } from 'lucide-react';

export default function App() {
  const [session, setSession] = useState<UserSession | null>(null);
  const [view, setView] = useState<ViewState>('DASHBOARD');
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const addToast = (message: string, type: 'success' | 'error' | 'info' = 'info') => {
    const id = Date.now();
    setToasts(prev => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts(prev => prev.filter(t => t.id !== id));
    }, 3000);
  };

  const handleLogin = (userSession: UserSession) => {
    setSession(userSession);
    setView('DASHBOARD'); // Reset view on login
  };

  const handleLogout = () => {
    setSession(null);
    setView('DASHBOARD');
  };

  const renderContent = () => {
    // 1. Not Logged In
    if (!session) {
      return <Login onLogin={handleLogin} />;
    }

    // 2. Student View
    if (session.role === 'STUDENT' && session.studentData) {
      return <StudentDashboard student={session.studentData} onLogout={handleLogout} />;
    }

    // 3. Admin View
    switch(view) {
      case 'REGISTER': return <Registration onBack={() => setView('DASHBOARD')} showToast={addToast} />;
      case 'ATTENDANCE': return <Attendance onBack={() => setView('DASHBOARD')} showToast={addToast} />;
      case 'REPORTS': return <Reports onBack={() => setView('DASHBOARD')} />;
      default: return <Dashboard onNavigate={setView} onLogout={handleLogout} />;
    }
  };

  return (
    <div className="min-h-screen bg-slate-900 text-slate-100 p-4 md:p-6 relative">
      {/* Toast Container */}
      <div className="fixed top-4 right-4 z-50 flex flex-col gap-2 pointer-events-none">
        {toasts.map(toast => (
          <div 
            key={toast.id}
            className={`pointer-events-auto flex items-center gap-3 px-4 py-3 rounded-lg shadow-xl border animate-[slideIn_0.3s_ease-out] ${
              toast.type === 'success' ? 'bg-emerald-900/90 border-emerald-500 text-emerald-100' :
              toast.type === 'error' ? 'bg-red-900/90 border-red-500 text-red-100' :
              'bg-blue-900/90 border-blue-500 text-blue-100'
            }`}
          >
            {toast.type === 'success' && <CheckCircle className="w-5 h-5" />}
            {toast.type === 'error' && <XCircle className="w-5 h-5" />}
            {toast.type === 'info' && <Info className="w-5 h-5" />}
            <span className="font-medium text-sm">{toast.message}</span>
          </div>
        ))}
      </div>

      <style>{`
        @keyframes slideIn {
          from { opacity: 0; transform: translateX(100%); }
          to { opacity: 1; transform: translateX(0); }
        }
      `}</style> 
      
      {renderContent()}
    </div>
  );
}