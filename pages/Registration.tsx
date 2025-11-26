
import React, { useState, useEffect, useRef } from 'react';
import { Camera, CameraRef } from '../components/Camera';
import { Button } from '../components/Button';
import { storageService } from '../services/storage';
import { ClassModel, SubjectModel } from '../types';
import { generateId } from '../constants';
import { Plus, UserPlus, ArrowLeft, Camera as CameraIcon, Loader2 } from 'lucide-react';

export const Registration: React.FC<{ onBack: () => void, showToast: (m: string, t: any) => void }> = ({ onBack, showToast }) => {
  const [activeTab, setActiveTab] = useState<'CLASS' | 'SUBJECT' | 'STUDENT'>('CLASS');
  const [classes, setClasses] = useState<ClassModel[]>([]);
  const [subjects, setSubjects] = useState<SubjectModel[]>([]);
  const [students, setStudents] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [editingClassId, setEditingClassId] = useState<string | null>(null);
  const [editingClassName, setEditingClassName] = useState('');
  const [editingSubjectId, setEditingSubjectId] = useState<string | null>(null);
  const [editingSubjectName, setEditingSubjectName] = useState('');
  const [editingSubjectCode, setEditingSubjectCode] = useState('');
  const [editingStudentId, setEditingStudentId] = useState<string | null>(null);
  
  // Forms
  const [className, setClassName] = useState('');
  const [subName, setSubName] = useState('');
  const [subCode, setSubCode] = useState('');
  
  // Student Form
  const [studentName, setStudentName] = useState('');
  const [studentPrn, setStudentPrn] = useState('');
  const [studentDob, setStudentDob] = useState('');
  const [selectedClass, setSelectedClass] = useState('');
  const [capturedImage, setCapturedImage] = useState<string | null>(null);
  
  const cameraRef = useRef<CameraRef>(null);

  useEffect(() => {
    refreshData();
  }, []);

  const refreshData = async () => {
    setIsLoading(true);
    try {
      const cls = await storageService.getClasses();
      const sub = await storageService.getSubjects();
      const studs = await storageService.getStudents();
      setClasses(cls);
      setSubjects(sub);
      setStudents(studs);
    } catch (e) {
      showToast("Error loading data", "error");
    } finally {
      setIsLoading(false);
    }
  };

  const handleAddClass = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!className) return;
    setIsSubmitting(true);
    try {
      await storageService.addClass({ id: generateId(), name: className });
      setClassName('');
      await refreshData();
      showToast('Class added successfully', 'success');
    } catch (e) {
      console.error(e);
      showToast('Failed to add class. Check DB connection.', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSaveClass = async (id?: string) => {
    if (!editingClassName) return;
    setIsSubmitting(true);
    try {
      if (editingClassId && id === editingClassId) {
        await storageService.updateClass({ id: editingClassId, name: editingClassName });
        showToast('Class updated', 'success');
      }
      setEditingClassId(null);
      setEditingClassName('');
      await refreshData();
    } catch (e) {
      console.error(e);
      showToast('Failed to update class', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteClass = async (id: string) => {
    if (!confirm('Delete this class? This action cannot be undone.')) return;
    const ok = await storageService.deleteClass(id);
    if (ok) { showToast('Class deleted', 'success'); await refreshData(); }
    else showToast('Failed to delete class', 'error');
  };

  const handleAddSubject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!subName || !subCode) return;
    setIsSubmitting(true);
    try {
      await storageService.addSubject({ id: generateId(), name: subName, code: subCode });
      setSubName('');
      setSubCode('');
      await refreshData();
      showToast('Subject added successfully', 'success');
    } catch (e) {
      console.error(e);
      showToast('Failed to add subject', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleEditSubject = (s: SubjectModel) => {
    setEditingSubjectId(s.id);
    setEditingSubjectName(s.name);
    setEditingSubjectCode(s.code);
  };

  const handleSaveSubject = async () => {
    if (!editingSubjectId || !editingSubjectName || !editingSubjectCode) return;
    setIsSubmitting(true);
    try {
      await storageService.updateSubject({ id: editingSubjectId, name: editingSubjectName, code: editingSubjectCode });
      showToast('Subject updated', 'success');
      setEditingSubjectId(null);
      setEditingSubjectName('');
      setEditingSubjectCode('');
      await refreshData();
    } catch (e) {
      console.error(e);
      showToast('Failed to update subject', 'error');
    } finally { setIsSubmitting(false); }
  };

  const handleDeleteSubject = async (id: string) => {
    if (!confirm('Delete this subject?')) return;
    const ok = await storageService.deleteSubject(id);
    if (ok) { showToast('Subject deleted', 'success'); await refreshData(); }
    else showToast('Failed to delete subject', 'error');
  };

  const handleCapture = () => {
    if (cameraRef.current) {
      const img = cameraRef.current.capture();
      setCapturedImage(img);
    }
  };

  const handleRegisterStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!studentName || !studentPrn || !studentDob || !selectedClass || !capturedImage) {
      showToast('Please fill all fields, DOB, and capture a photo', 'error');
      return;
    }
    
    setIsSubmitting(true);
    try {
      if (editingStudentId) {
        // Update existing student
        await storageService.updateStudent({
          id: editingStudentId,
          name: studentName,
          prn: studentPrn,
          dob: studentDob,
          classId: selectedClass,
          photoBase64: capturedImage
        });
        showToast('Student updated successfully!', 'success');
      } else {
        await storageService.addStudent({
          id: generateId(),
          name: studentName,
          prn: studentPrn,
          dob: studentDob,
          classId: selectedClass,
          photoBase64: capturedImage
        });
        showToast('Student registered successfully!', 'success');
      }

      // Reset
      setStudentName('');
      setStudentPrn('');
      setStudentDob('');
      setCapturedImage(null);
      setEditingStudentId(null);
      await refreshData();
    } catch (e) {
      console.error(e);
      showToast('Failed to register student', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleEditStudent = (s: any) => {
    setEditingStudentId(s.id);
    setSelectedClass(s.classId);
    setStudentName(s.name);
    setStudentPrn(s.prn);
    setStudentDob(s.dob);
    setCapturedImage(s.photoBase64);
    // switch to student tab
    setActiveTab('STUDENT');
  };

  const handleDeleteStudent = async (id: string) => {
    if (!confirm('Delete this student? This will remove their face data.')) return;
    const ok = await storageService.deleteStudent(id);
    if (ok) { showToast('Student deleted', 'success'); await refreshData(); }
    else showToast('Failed to delete student', 'error');
  };

  return (
    <div className="max-w-4xl mx-auto">
      <div className="flex items-center gap-4 mb-8">
        <Button variant="ghost" onClick={onBack}><ArrowLeft className="w-5 h-5" /> Back</Button>
        <h1 className="text-3xl font-bold text-white">Registration Center</h1>
      </div>

      <div className="flex gap-2 mb-6 bg-slate-800 p-1 rounded-lg w-fit">
        {['CLASS', 'SUBJECT', 'STUDENT'].map((tab) => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab as any)}
            className={`px-4 py-2 rounded-md text-sm font-medium transition-colors ${
              activeTab === tab 
              ? 'bg-blue-600 text-white shadow-sm' 
              : 'text-slate-400 hover:text-white'
            }`}
          >
            {tab === 'CLASS' ? 'Add Class' : tab === 'SUBJECT' ? 'Add Subject' : 'Enroll Student'}
          </button>
        ))}
      </div>

      <div className="bg-slate-800 border border-slate-700 rounded-2xl p-6 shadow-xl relative min-h-[300px]">
        
        {isLoading && (
          <div className="absolute inset-0 bg-slate-800/80 z-20 flex items-center justify-center rounded-2xl">
            <Loader2 className="w-8 h-8 animate-spin text-blue-500" />
          </div>
        )}

        {activeTab === 'CLASS' && (
          <form onSubmit={handleAddClass} className="space-y-4">
            <h2 className="text-xl font-bold text-white mb-4">Register New Class</h2>
            <div>
              <label className="block text-slate-400 mb-1">Class Name / ID</label>
              <input 
                value={className}
                onChange={(e) => setClassName(e.target.value)}
                className="w-full bg-slate-900 border border-slate-700 rounded-lg px-4 py-3 text-white focus:ring-2 focus:ring-blue-500 outline-none"
                placeholder="e.g. CS-Final-Year-A"
                disabled={isSubmitting}
              />
            </div>
            <Button type="submit" isLoading={isSubmitting}><Plus className="w-4 h-4" /> Add Class</Button>
            
            <div className="mt-8">
              <h3 className="text-lg font-semibold text-white mb-3">Existing Classes</h3>
              <div className="flex flex-col gap-2">
                {classes.length === 0 && <span className="text-slate-500 italic">No classes found.</span>}
                {classes.map(c => (
                  <div key={c.id} className="flex items-center justify-between bg-slate-900 border border-slate-700 rounded px-3 py-2">
                    <div>
                      {editingClassId === c.id ? (
                        <input value={editingClassName} onChange={e => setEditingClassName(e.target.value)} className="bg-transparent outline-none text-white" />
                      ) : (
                        <span className="text-slate-200 font-medium">{c.name}</span>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      {editingClassId === c.id ? (
                        <>
                          <button onClick={() => handleSaveClass(c.id)} className="px-3 py-1 bg-emerald-600 rounded text-sm">Save</button>
                          <button onClick={() => { setEditingClassId(null); setEditingClassName(''); }} className="px-3 py-1 bg-slate-700 rounded text-sm">Cancel</button>
                        </>
                      ) : (
                        <>
                          <button onClick={() => { setEditingClassId(c.id); setEditingClassName(c.name); }} className="px-3 py-1 bg-blue-600 rounded text-sm">Edit</button>
                          <button onClick={() => handleDeleteClass(c.id)} className="px-3 py-1 bg-red-600 rounded text-sm">Delete</button>
                        </>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </form>
        )}

        {activeTab === 'SUBJECT' && (
          <form onSubmit={handleAddSubject} className="space-y-4">
            <h2 className="text-xl font-bold text-white mb-4">Register New Subject</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-slate-400 mb-1">Subject Name</label>
                <input 
                  value={subName}
                  onChange={(e) => setSubName(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-700 rounded-lg px-4 py-3 text-white focus:ring-2 focus:ring-blue-500 outline-none"
                  placeholder="e.g. Machine Learning"
                  disabled={isSubmitting}
                />
              </div>
              <div>
                <label className="block text-slate-400 mb-1">Subject Code</label>
                <input 
                  value={subCode}
                  onChange={(e) => setSubCode(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-700 rounded-lg px-4 py-3 text-white focus:ring-2 focus:ring-blue-500 outline-none"
                  placeholder="e.g. CS-405"
                  disabled={isSubmitting}
                />
              </div>
            </div>
            <Button type="submit" isLoading={isSubmitting}><Plus className="w-4 h-4" /> Add Subject</Button>

            <div className="mt-8">
              <h3 className="text-lg font-semibold text-white mb-3">Existing Subjects</h3>
              <div className="flex flex-col gap-2">
                {subjects.length === 0 && <span className="text-slate-500 italic">No subjects found.</span>}
                {subjects.map(s => (
                  <div key={s.id} className="flex items-center justify-between bg-slate-900 border border-slate-700 rounded px-3 py-2">
                    <div>
                      {editingSubjectId === s.id ? (
                        <div className="flex gap-2">
                          <input value={editingSubjectName} onChange={e => setEditingSubjectName(e.target.value)} className="bg-transparent outline-none text-white" />
                          <input value={editingSubjectCode} onChange={e => setEditingSubjectCode(e.target.value)} className="bg-transparent outline-none text-slate-300 w-28" />
                        </div>
                      ) : (
                        <span className="text-slate-200 font-medium">{s.name} <span className="text-slate-400">({s.code})</span></span>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      {editingSubjectId === s.id ? (
                        <>
                          <button onClick={handleSaveSubject} className="px-3 py-1 bg-emerald-600 rounded text-sm">Save</button>
                          <button onClick={() => { setEditingSubjectId(null); setEditingSubjectName(''); setEditingSubjectCode(''); }} className="px-3 py-1 bg-slate-700 rounded text-sm">Cancel</button>
                        </>
                      ) : (
                        <>
                          <button onClick={() => handleEditSubject(s)} className="px-3 py-1 bg-blue-600 rounded text-sm">Edit</button>
                          <button onClick={() => handleDeleteSubject(s.id)} className="px-3 py-1 bg-red-600 rounded text-sm">Delete</button>
                        </>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </form>
        )}

        {activeTab === 'STUDENT' && (
          <form onSubmit={handleRegisterStudent} className="space-y-6">
            <h2 className="text-xl font-bold text-white mb-4">Enroll Student</h2>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              <div className="space-y-4">
                <div>
                  <label className="block text-slate-400 mb-1">Select Class</label>
                  <select 
                    value={selectedClass}
                    onChange={(e) => setSelectedClass(e.target.value)}
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg px-4 py-3 text-white focus:ring-2 focus:ring-blue-500 outline-none"
                    disabled={isSubmitting}
                  >
                    <option value="">-- Select Class --</option>
                    {classes.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">Full Name</label>
                  <input 
                    value={studentName}
                    onChange={(e) => setStudentName(e.target.value)}
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg px-4 py-3 text-white focus:ring-2 focus:ring-blue-500 outline-none"
                    placeholder="John Doe"
                    disabled={isSubmitting}
                  />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-slate-400 mb-1">PRN / Roll No</label>
                    <input 
                      value={studentPrn}
                      onChange={(e) => setStudentPrn(e.target.value)}
                      className="w-full bg-slate-900 border border-slate-700 rounded-lg px-4 py-3 text-white focus:ring-2 focus:ring-blue-500 outline-none"
                      placeholder="123456"
                      disabled={isSubmitting}
                    />
                  </div>
                  <div>
                    <label className="block text-slate-400 mb-1">Date of Birth</label>
                    <input 
                      type="date"
                      value={studentDob}
                      onChange={(e) => setStudentDob(e.target.value)}
                      className="w-full bg-slate-900 border border-slate-700 rounded-lg px-4 py-3 text-white focus:ring-2 focus:ring-blue-500 outline-none"
                      disabled={isSubmitting}
                    />
                  </div>
                </div>
              </div>

              <div className="space-y-4">
                 <label className="block text-slate-400 mb-1">Face Data</label>
                 {capturedImage ? (
                   <div className="relative rounded-xl overflow-hidden border-2 border-emerald-500 shadow-lg">
                      <img src={capturedImage} alt="Captured" className="w-full h-auto" />
                      <button 
                        type="button"
                        onClick={() => setCapturedImage(null)}
                        className="absolute bottom-2 right-2 bg-red-600 text-white text-xs px-2 py-1 rounded"
                        disabled={isSubmitting}
                      >
                        Retake
                      </button>
                   </div>
                 ) : (
                   <div className="space-y-2">
                     <Camera ref={cameraRef} autoStart={true} />
                     <Button type="button" onClick={handleCapture} className="w-full" variant="secondary" disabled={isSubmitting}>
                       <CameraIcon className="w-4 h-4" /> Capture Face
                     </Button>
                   </div>
                 )}
              </div>
            </div>

            <div className="pt-4 border-t border-slate-700 flex justify-end">
              <Button type="submit" disabled={!capturedImage} isLoading={isSubmitting}>
                <UserPlus className="w-4 h-4" /> {editingStudentId ? 'Save Changes' : 'Register Student'}
              </Button>
            </div>
          </form>
        )}

        {/* Student List */}
        {activeTab === 'STUDENT' && (
          <div className="mt-8">
            <h3 className="text-lg font-semibold text-white mb-3">Registered Students</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {students.length === 0 && <div className="text-slate-500 italic">No students enrolled yet.</div>}
              {students.map(s => (
                <div key={s.id} className="bg-slate-900 border border-slate-700 rounded p-3 flex items-center gap-3">
                  <div className="w-16 h-16 rounded-full overflow-hidden border-2 border-slate-700">
                    <img src={s.photoBase64} alt={s.name} className="w-full h-full object-cover" />
                  </div>
                  <div className="flex-1">
                    <div className="text-white font-medium">{s.name}</div>
                    <div className="text-slate-400 text-sm">PRN: {s.prn} • DOB: {s.dob}</div>
                    <div className="text-slate-400 text-sm">Class: {classes.find(c => c.id === s.classId)?.name || s.classId}</div>
                  </div>
                  <div className="flex flex-col gap-2">
                    <button onClick={() => handleEditStudent(s)} className="px-3 py-1 bg-blue-600 rounded text-sm">Edit</button>
                    <button onClick={() => handleDeleteStudent(s.id)} className="px-3 py-1 bg-red-600 rounded text-sm">Delete</button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
