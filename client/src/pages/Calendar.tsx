import React, { useState, useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight, Plus, Clock, Video, Globe, Link2, Copy, X } from 'lucide-react';

export default function Calendar() {
  const location = useLocation();
  const qTab = new URLSearchParams(location.search).get('tab');
  const [activeTab, setActiveTab] = useState<'calendar' | 'bookings'>(qTab === 'bookings' ? 'bookings' : 'calendar');
  const [view, setView] = useState<'month' | 'week'>('month');
  const [events, setEvents] = useState([
    { day: 2, title: '10:00 AM Sync', color: 'bg-purple-100 text-purple-700 border-purple-200' },
    { day: 5, title: 'Proj Deadline', color: 'bg-green-100 text-green-700 border-green-200' },
    { day: 14, title: 'All-Hands', color: 'bg-blue-100 text-blue-700 border-blue-200' }
  ]);
  const [showEventModal, setShowEventModal] = useState(false);
  const [eventForm, setEventForm] = useState({ day: 10, title: '', time: '11:00 AM' });

  const [eventTypes, setEventTypes] = useState([
    { id: '1', title: '30 Minute Meeting', duration: '30 mins', medium: 'Web conferencing', accent: 'border-t-blue-500' },
    { id: '2', title: 'Discovery Call', duration: '15 mins', medium: 'Phone call', accent: 'border-t-purple-500' }
  ]);
  const [showBookingModal, setShowBookingModal] = useState(false);
  const [bookingForm, setBookingForm] = useState({ title: '', duration: '30 mins', medium: 'Web conferencing' });
  const [copiedId, setCopiedId] = useState<string | null>(null);

  useEffect(() => {
    const t = new URLSearchParams(location.search).get('tab');
    if (t === 'bookings' || t === 'calendar') setActiveTab(t);
  }, [location.search]);

  const handleCreateEvent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!eventForm.title.trim()) return;
    setEvents(prev => [...prev, { day: Number(eventForm.day), title: `${eventForm.time} ${eventForm.title}`, color: 'bg-indigo-100 text-indigo-700 border-indigo-200' }]);
    setEventForm({ day: 10, title: '', time: '11:00 AM' });
    setShowEventModal(false);
  };

  const handleCreateBookingType = (e: React.FormEvent) => {
    e.preventDefault();
    if (!bookingForm.title.trim()) return;
    setEventTypes(prev => [...prev, { id: Date.now().toString(), ...bookingForm, accent: 'border-t-emerald-500' }]);
    setBookingForm({ title: '', duration: '30 mins', medium: 'Web conferencing' });
    setShowBookingModal(false);
  };

  const copyBookingLink = (id: string) => {
    navigator.clipboard?.writeText(`${window.location.origin}/calendar?tab=bookings&type=${id}`).catch(() => {});
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  return (
    <div className="h-[calc(100vh-4rem)] bg-white flex flex-col rounded-2xl shadow-sm border border-gray-200 overflow-hidden">
      <div className="px-6 py-4 border-b border-gray-200 flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="flex bg-gray-100 rounded-xl p-1 text-xs font-bold">
            <button onClick={() => setActiveTab('calendar')} className={`px-3.5 py-1.5 rounded-lg ${activeTab === 'calendar' ? 'bg-white shadow-xs text-blue-600' : 'text-gray-500'}`}>
              Calendar
            </button>
            <button onClick={() => setActiveTab('bookings')} className={`px-3.5 py-1.5 rounded-lg ${activeTab === 'bookings' ? 'bg-white shadow-xs text-blue-600' : 'text-gray-500'}`}>
              Public Booking Links ({eventTypes.length})
            </button>
          </div>

          {activeTab === 'calendar' && (
            <div className="flex items-center gap-2">
              <div className="flex bg-gray-100 rounded-lg p-1 text-xs">
                <button onClick={() => setView('month')} className={`px-3 py-1 rounded-md font-medium ${view === 'month' ? 'bg-white shadow-xs text-gray-900' : 'text-gray-500'}`}>Month</button>
                <button onClick={() => setView('week')} className={`px-3 py-1 rounded-md font-medium ${view === 'week' ? 'bg-white shadow-xs text-gray-900' : 'text-gray-500'}`}>Week</button>
              </div>
              <button className="p-1.5 text-gray-500 hover:bg-gray-100 rounded-lg"><ChevronLeft className="w-4 h-4" /></button>
              <h2 className="text-base font-bold text-gray-900 min-w-[120px] text-center">October 2026</h2>
              <button className="p-1.5 text-gray-500 hover:bg-gray-100 rounded-lg"><ChevronRight className="w-4 h-4" /></button>
            </div>
          )}
        </div>

        {activeTab === 'calendar' ? (
          <button onClick={() => setShowEventModal(true)} className="bg-blue-600 hover:bg-blue-700 text-white font-semibold py-2 px-4 rounded-xl flex items-center gap-2 text-xs shadow-sm">
            <Plus className="w-4 h-4" /> Create Event
          </button>
        ) : (
          <button onClick={() => setShowBookingModal(true)} className="bg-blue-600 hover:bg-blue-700 text-white font-semibold py-2 px-4 rounded-xl flex items-center gap-2 text-xs shadow-sm">
            <Plus className="w-4 h-4" /> New Event Type
          </button>
        )}
      </div>

      {activeTab === 'calendar' ? (
        <div className="flex-1 flex overflow-hidden">
          <div className="w-64 border-r border-gray-200 p-4 hidden lg:block bg-gray-50">
            <h3 className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-4">My Calendars</h3>
            <div className="space-y-2 text-sm text-gray-700">
              <label className="flex items-center gap-2"><input type="checkbox" defaultChecked className="rounded text-blue-600" /> Personal</label>
              <label className="flex items-center gap-2"><input type="checkbox" defaultChecked className="rounded text-purple-600" /> Work & Meetings</label>
              <label className="flex items-center gap-2"><input type="checkbox" defaultChecked className="rounded text-green-600" /> Project Deadlines</label>
            </div>
            <h3 className="text-xs font-bold text-gray-500 uppercase tracking-wider mt-8 mb-4">Upcoming</h3>
            <div className="bg-white p-3 rounded-lg border border-gray-200 shadow-xs">
              <div className="text-xs font-bold text-blue-600 mb-1">Tomorrow, 10:00 AM</div>
              <div className="text-sm font-semibold text-gray-900">Q4 Strategy Sync</div>
              <div className="flex items-center gap-1 mt-2 text-xs text-gray-500"><Video className="w-3 h-3" /> Video Meeting</div>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto bg-gray-50/50 p-6">
            <div className="grid grid-cols-7 gap-px bg-gray-200 rounded-xl overflow-hidden border border-gray-200 shadow-xs">
              {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(day => (
                <div key={day} className="bg-white py-2 text-center text-xs font-bold text-gray-500 uppercase tracking-wider">{day}</div>
              ))}
              {Array.from({ length: view === 'week' ? 7 : 35 }).map((_, i) => {
                const day = i - 2;
                const isCurrentMonth = day > 0 && day <= 31;
                const isToday = day === 2;
                const dayEvents = events.filter(ev => ev.day === day);
                return (
                  <div key={i} className={`min-h-[110px] bg-white p-2 hover:bg-gray-50 ${!isCurrentMonth ? 'opacity-50 bg-gray-50' : ''}`}>
                    <div className={`text-sm font-medium w-7 h-7 flex items-center justify-center rounded-full mb-1 ${isToday ? 'bg-blue-600 text-white' : 'text-gray-700'}`}>
                      {day > 0 ? (day > 31 ? day - 31 : day) : 30 + day}
                    </div>
                    {dayEvents.map((ev, idx) => (
                      <div key={idx} className={`${ev.color} text-xs font-semibold px-2 py-1 rounded truncate mb-1 border`}>{ev.title}</div>
                    ))}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      ) : (
        <div className="flex-1 p-6 overflow-y-auto max-w-5xl mx-auto w-full">
          <div className="flex items-center gap-4 mb-6">
            <div className="w-14 h-14 rounded-full bg-blue-600 text-white flex items-center justify-center font-black text-xl">
              <CalendarIcon className="w-7 h-7" />
            </div>
            <div>
              <h2 className="text-xl font-black text-gray-900">Public Scheduling & Appointments</h2>
              <span className="text-blue-600 font-bold text-sm flex items-center gap-1"><Link2 className="w-4 h-4" /> athena.com/schedule</span>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {eventTypes.map(et => (
              <div key={et.id} className={`bg-white border border-gray-200 shadow-xs rounded-2xl p-6 relative border-t-4 ${et.accent}`}>
                <button onClick={() => copyBookingLink(et.id)} className="absolute top-4 right-4 text-gray-400 hover:text-blue-600" title="Copy booking link">
                  <Copy className="w-5 h-5" />
                </button>
                <h3 className="text-lg font-black text-gray-900 mb-2">{et.title}</h3>
                <p className="text-gray-500 font-semibold flex items-center gap-2 text-xs mb-4">
                  <Clock className="w-4 h-4" /> {et.duration} <Globe className="w-4 h-4 ml-2" /> {et.medium}
                </p>
                <div className="pt-4 border-t border-gray-100 flex justify-between items-center text-xs">
                  <span className="text-emerald-600 font-bold">{copiedId === et.id ? 'Link copied!' : 'Active booking page'}</span>
                  <button onClick={() => copyBookingLink(et.id)} className="px-3.5 py-1.5 border border-gray-200 font-bold rounded-lg hover:bg-gray-50">Share Link</button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {showEventModal && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-sm w-full p-6 shadow-xl">
            <div className="flex justify-between items-center mb-4">
              <h3 className="font-bold">Create Calendar Event</h3>
              <button onClick={() => setShowEventModal(false)}><X className="w-5 h-5 text-gray-400" /></button>
            </div>
            <form onSubmit={handleCreateEvent} className="space-y-3 text-xs">
              <input required placeholder="Event Title" value={eventForm.title} onChange={e => setEventForm({ ...eventForm, title: e.target.value })} className="w-full border rounded-xl p-2.5" />
              <input type="number" min={1} max={31} value={eventForm.day} onChange={e => setEventForm({ ...eventForm, day: Number(e.target.value) })} placeholder="Day of Month (1-31)" className="w-full border rounded-xl p-2.5" />
              <input value={eventForm.time} onChange={e => setEventForm({ ...eventForm, time: e.target.value })} placeholder="Time (e.g. 2:00 PM)" className="w-full border rounded-xl p-2.5" />
              <button type="submit" className="w-full py-2.5 bg-blue-600 text-white rounded-xl font-bold">Add Event</button>
            </form>
          </div>
        </div>
      )}

      {showBookingModal && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-sm w-full p-6 shadow-xl">
            <div className="flex justify-between items-center mb-4">
              <h3 className="font-bold">New Booking Event Type</h3>
              <button onClick={() => setShowBookingModal(false)}><X className="w-5 h-5 text-gray-400" /></button>
            </div>
            <form onSubmit={handleCreateBookingType} className="space-y-3 text-xs">
              <input required placeholder="Event Type Name (e.g. Product Demo)" value={bookingForm.title} onChange={e => setBookingForm({ ...bookingForm, title: e.target.value })} className="w-full border rounded-xl p-2.5" />
              <input required placeholder="Duration (e.g. 45 mins)" value={bookingForm.duration} onChange={e => setBookingForm({ ...bookingForm, duration: e.target.value })} className="w-full border rounded-xl p-2.5" />
              <select value={bookingForm.medium} onChange={e => setBookingForm({ ...bookingForm, medium: e.target.value })} className="w-full border rounded-xl p-2.5 bg-white">
                <option>Web conferencing</option><option>Phone call</option><option>In-person</option>
              </select>
              <button type="submit" className="w-full py-2.5 bg-blue-600 text-white rounded-xl font-bold">Create Event Type</button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
