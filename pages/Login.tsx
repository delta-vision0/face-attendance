import React, { useState } from 'react';
import { Button } from '../components/Button';
import { UserSession } from '../types';
import { storageService } from '../services/storage';
import { Lock, GraduationCap, ShieldCheck } from 'lucide-react';

interface LoginProps {
  onLogin: (session: UserSession) => void;
}

export const Login: React.FC<LoginProps> = ({ onLogin }) => {
  const [role, setRole] = useState<'ADMIN' | 'STUDENT'>('ADMIN');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setIsLoading(true);

    try {
      if (role === 'ADMIN') {
        // Hardcoded admin check
        if (username === 'admin' && password === 'admin123') {
          onLogin({ role: 'ADMIN' });
        } else {
          setError('Invalid Admin Credentials');
        }
      } else {
        // Student Login: Username = PRN, Password = DOB
        const student = await storageService.getStudentByPrn(username);
        
        if (student && student.dob === password) {
          onLogin({ role: 'STUDENT', studentData: student });
        } else {
          setError('Invalid PRN or Date of Birth');
        }
      }
    } catch (err) {
      setError('System Error. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-900 p-4">
      <div className="w-full max-w-md bg-slate-800 border border-slate-700 rounded-2xl shadow-2xl overflow-hidden">
        <div className="p-8 pb-4 text-center">
           <h1 className="text-3xl font-bold text-white mb-2">FaceGuard AI</h1>
           <p className="text-slate-400">Attendance Portal</p>
        </div>

        {/* Tabs */}
        <div className="flex border-b border-slate-700">
          <button 
            onClick={() => { setRole('ADMIN'); setUsername(''); setPassword(''); setError(''); }}
            className={`flex-1 py-4 text-sm font-semibold flex items-center justify-center gap-2 transition-colors ${role === 'ADMIN' ? 'bg-slate-700/50 text-blue-400 border-b-2 border-blue-400' : 'text-slate-500 hover:text-slate-300'}`}
          >
            <ShieldCheck className="w-4 h-4" /> Administrator
          </button>
          <button 
            onClick={() => { setRole('STUDENT'); setUsername(''); setPassword(''); setError(''); }}
            className={`flex-1 py-4 text-sm font-semibold flex items-center justify-center gap-2 transition-colors ${role === 'STUDENT' ? 'bg-slate-700/50 text-emerald-400 border-b-2 border-emerald-400' : 'text-slate-500 hover:text-slate-300'}`}
          >
            <GraduationCap className="w-4 h-4" /> Student
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-8 space-y-6">
           <div>
             <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">
               {role === 'ADMIN' ? 'Username' : 'Student PRN'}
             </label>
             <input 
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="w-full bg-slate-900 border border-slate-700 rounded-lg px-4 py-3 text-white outline-none focus:ring-2 focus:ring-blue-500"
                placeholder={role === 'ADMIN' ? 'Enter username' : 'e.g. 123456'}
                required
             />
           </div>

           <div>
             <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">
               {role === 'ADMIN' ? 'Password' : 'Date of Birth'}
             </label>
             <input 
                type={role === 'ADMIN' ? 'password' : 'date'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full bg-slate-900 border border-slate-700 rounded-lg px-4 py-3 text-white outline-none focus:ring-2 focus:ring-blue-500"
                placeholder={role === 'ADMIN' ? 'Enter password' : ''}
                required
             />
           </div>

           {error && (
             <div className="bg-red-900/30 border border-red-800 text-red-400 text-sm p-3 rounded-lg text-center">
               {error}
             </div>
           )}

           <Button type="submit" className="w-full py-3" isLoading={isLoading}>
             {role === 'ADMIN' ? 'Login as Admin' : 'Access Student Dashboard'}
           </Button>

           {role === 'ADMIN' && (
             <p className="text-center text-xs text-slate-600">Default: admin / admin123</p>
           )}
        </form>
      </div>
    </div>
  );
};