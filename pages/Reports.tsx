import React, { useState, useEffect } from 'react';
import { Button } from '../components/Button';
import { storageService } from '../services/storage';
import { ClassModel, SubjectModel, AttendanceRecord } from '../types';
import { ArrowLeft, FileSpreadsheet, FileCode, Loader2 } from 'lucide-react';

export const Reports: React.FC<{ onBack: () => void }> = ({ onBack }) => {
  const [records, setRecords] = useState<AttendanceRecord[]>([]);
  const [classes, setClasses] = useState<ClassModel[]>([]);
  const [subjects, setSubjects] = useState<SubjectModel[]>([]);
  const [loading, setLoading] = useState(true);

  // Filters
  const [filterClass, setFilterClass] = useState('');
  const [filterSubject, setFilterSubject] = useState('');
  const [filterDate, setFilterDate] = useState(new Date().toISOString().split('T')[0]);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    setLoading(true);
    try {
      const [r, c, s] = await Promise.all([
        storageService.getAttendance(),
        storageService.getClasses(),
        storageService.getSubjects()
      ]);
      setRecords(r);
      setClasses(c);
      setSubjects(s);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const filteredRecords = records.filter(r => {
    return (
      (!filterClass || r.classId === filterClass) &&
      (!filterSubject || r.subjectId === filterSubject) &&
      (!filterDate || r.date === filterDate)
    );
  });

  const getClassName = (id: string) => classes.find(c => c.id === id)?.name || id;
  const getSubName = (id: string) => subjects.find(s => s.id === id)?.name || id;

  const downloadCSV = () => {
    const headers = ['Date', 'Time', 'Student Name', 'PRN', 'Class', 'Subject', 'Status'];
    const rows = filteredRecords.map(r => [
      r.date,
      r.time,
      r.studentName,
      r.prn,
      getClassName(r.classId),
      getSubName(r.subjectId),
      r.status
    ]);

    const csvContent = "data:text/csv;charset=utf-8," 
      + [headers.join(','), ...rows.map(e => e.join(','))].join('\n');

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `attendance_report_${filterDate}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const downloadXML = () => {
    let xml = '<?xml version="1.0" encoding="UTF-8"?>\n<attendance_report>\n';
    filteredRecords.forEach(r => {
      xml += `  <record>
    <date>${r.date}</date>
    <time>${r.time}</time>
    <student>${r.studentName}</student>
    <prn>${r.prn}</prn>
    <class>${getClassName(r.classId)}</class>
    <subject>${getSubName(r.subjectId)}</subject>
    <status>${r.status}</status>
  </record>\n`;
    });
    xml += '</attendance_report>';

    const blob = new Blob([xml], { type: 'text/xml' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `attendance_report_${filterDate}.xml`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="max-w-5xl mx-auto">
      <div className="flex items-center gap-4 mb-8">
        <Button variant="ghost" onClick={onBack}><ArrowLeft className="w-5 h-5" /> Back</Button>
        <h1 className="text-3xl font-bold text-white">Attendance Reports</h1>
      </div>

      {/* Filters */}
      <div className="bg-slate-800 p-6 rounded-xl border border-slate-700 mb-8 flex flex-col md:flex-row gap-4 items-end">
        <div className="flex-1 w-full">
          <label className="text-slate-400 text-sm mb-1 block">Date</label>
          <input 
            type="date" 
            value={filterDate}
            onChange={(e) => setFilterDate(e.target.value)}
            className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-white"
          />
        </div>
        <div className="flex-1 w-full">
          <label className="text-slate-400 text-sm mb-1 block">Class</label>
          <select 
            value={filterClass} 
            onChange={e => setFilterClass(e.target.value)}
            className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-white"
          >
            <option value="">All Classes</option>
            {classes.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </div>
        <div className="flex-1 w-full">
           <label className="text-slate-400 text-sm mb-1 block">Subject</label>
           <select 
            value={filterSubject} 
            onChange={e => setFilterSubject(e.target.value)}
            className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-white"
          >
            <option value="">All Subjects</option>
            {subjects.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </div>
      </div>

      {/* Actions */}
      <div className="flex justify-between items-center mb-4">
        <h2 className="text-xl font-semibold text-white">Records ({filteredRecords.length})</h2>
        <div className="flex gap-2">
          <Button onClick={downloadCSV} variant="secondary" disabled={loading || filteredRecords.length === 0}>
            <FileSpreadsheet className="w-4 h-4" /> Export CSV
          </Button>
          <Button onClick={downloadXML} variant="secondary" disabled={loading || filteredRecords.length === 0}>
            <FileCode className="w-4 h-4" /> Export XML
          </Button>
        </div>
      </div>

      {/* Table */}
      <div className="bg-slate-800 rounded-xl border border-slate-700 overflow-hidden shadow-lg relative min-h-[200px]">
        {loading && (
          <div className="absolute inset-0 bg-slate-800/90 z-20 flex items-center justify-center">
             <Loader2 className="w-10 h-10 animate-spin text-blue-500" />
          </div>
        )}
        
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm text-slate-300">
            <thead className="bg-slate-900 text-slate-200 uppercase font-bold text-xs">
              <tr>
                <th className="px-6 py-4">Time</th>
                <th className="px-6 py-4">PRN</th>
                <th className="px-6 py-4">Student Name</th>
                <th className="px-6 py-4">Class</th>
                <th className="px-6 py-4">Subject</th>
                <th className="px-6 py-4">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-700">
              {filteredRecords.length > 0 ? filteredRecords.map((r) => (
                <tr key={r.id} className="hover:bg-slate-700/50 transition-colors">
                  <td className="px-6 py-4 whitespace-nowrap font-mono">{r.time}</td>
                  <td className="px-6 py-4 whitespace-nowrap font-mono text-blue-400">{r.prn}</td>
                  <td className="px-6 py-4 font-medium text-white">{r.studentName}</td>
                  <td className="px-6 py-4">{getClassName(r.classId)}</td>
                  <td className="px-6 py-4">{getSubName(r.subjectId)}</td>
                  <td className="px-6 py-4 text-emerald-400 font-bold">{r.status}</td>
                </tr>
              )) : (
                <tr>
                  <td colSpan={6} className="px-6 py-12 text-center text-slate-500">
                    {!loading && "No attendance records found for the selected filters."}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};