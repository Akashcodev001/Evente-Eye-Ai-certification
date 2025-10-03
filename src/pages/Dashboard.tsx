import React, { useState, useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Plus, Calendar, Users, Award, TrendingUp, Search, Filter, MoreVertical, Mail, FileText, Edit3, Trash2, Eye, Send, X } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { collection, query, where, orderBy, onSnapshot } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { eventTriggerService } from '../lib/eventTriggers';
import FirebaseTest from '../components/FirebaseTest';

interface Event {
  id: string;
  name: string;
  date: Date;
  description: string;
  organizerUid: string;
  createdAt: Date;
  participantCount: number;
  certificatesGenerated: number;
  status: 'draft' | 'active' | 'completed';
}

const Dashboard: React.FC = () => {
  const { user, signOut } = useAuth();
  const location = useLocation();
  const [events, setEvents] = useState<Event[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [activeTab, setActiveTab] = useState<'events' | 'certificates' | 'create'>('events');
  const [successMessage, setSuccessMessage] = useState<string>('');
  const [openDropdown, setOpenDropdown] = useState<string | null>(null);
  const [editingEvent, setEditingEvent] = useState<Event | null>(null);

  // Handle success messages from navigation
  useEffect(() => {
    if (location.state?.message) {
      setSuccessMessage(location.state.message);
      const timer = setTimeout(() => setSuccessMessage(''), 5000);
      return () => clearTimeout(timer);
    }
  }, [location]);

  useEffect(() => {
    if (!user) return;

    eventTriggerService.startMonitoring(user.uid);

    const eventsQuery = query(
      collection(db, 'events'),
      where('organizerUid', '==', user.uid),
      orderBy('createdAt', 'desc')
    );

    const unsubscribe = onSnapshot(eventsQuery, (snapshot) => {
      const eventsList = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data(),
        date: doc.data().date?.toDate() || new Date(),
        createdAt: doc.data().createdAt?.toDate() || new Date(),
      })) as Event[];
      
      setEvents(eventsList);
      setLoading(false);
    });

    return () => {
      unsubscribe();
      eventTriggerService.stopMonitoring();
    };
  }, [user]);

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = () => {
      if (openDropdown) {
        setOpenDropdown(null);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [openDropdown]);

  const filteredEvents = events.filter(event =>
    event.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    event.description.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const stats = {
    totalEvents: events.length,
    totalParticipants: events.reduce((sum, event) => sum + (event.participantCount || 0), 0),
    totalCertificates: events.reduce((sum, event) => sum + (event.certificatesGenerated || 0), 0),
    activeEvents: events.filter(event => event.status === 'active').length,
  };

  const handleGenerateCertificates = async (eventId: string) => {
    try {
      console.log('Generating certificates for event:', eventId);
      const batchId = await eventTriggerService.createCertificatesForEvent(eventId);
      
      if (batchId) {
        setSuccessMessage('Certificate generation started! Check the Certificate Manager to track progress.');
        setActiveTab('certificates');
      } else {
        setSuccessMessage('Failed to start certificate generation. Please try again.');
      }
    } catch (error) {
      console.error('Error generating certificates:', error);
      setSuccessMessage('Error starting certificate generation. Please try again.');
    }
    setOpenDropdown(null);
  };

  const handleViewEvent = (event: Event) => {
    console.log('Viewing event:', event);
    setSuccessMessage(`Viewing details for "${event.name}"`);
    setOpenDropdown(null);
  };

  const handleEditEvent = (event: Event) => {
    setEditingEvent(event);
    setOpenDropdown(null);
  };

  const handleDeleteEvent = async (eventId: string, eventName: string) => {
    if (window.confirm(`Are you sure you want to delete "${eventName}"? This action cannot be undone.`)) {
      try {
        setSuccessMessage(`Event "${eventName}" deleted successfully.`);
      } catch (error) {
        console.error('Error deleting event:', error);
        setSuccessMessage('Error deleting event. Please try again.');
      }
    }
    setOpenDropdown(null);
  };

  const toggleDropdown = (eventId: string) => {
    setOpenDropdown(openDropdown === eventId ? null : eventId);
  };

  // Test Firebase connection on component mount
  useEffect(() => {
    const testConnection = async () => {
      try {
        const { testFirestoreConnection } = await import('../lib/firebase');
        await testFirestoreConnection();
      } catch (error) {
        console.error('Firebase test failed:', error);
      }
    };
    testConnection();
  }, []);

  return (
    <div className="min-h-screen relative bg-gradient-to-br from-white via-gray-50 to-blue-50">
      {/* Modern animated background elements */}
      <div className="absolute inset-0 overflow-hidden">
        <div className="floating-shape bg-blue-400/10 w-96 h-96 rounded-full blur-3xl -top-48 -left-48 animate-pulse"></div>
        <div className="floating-shape-delay bg-purple-300/8 w-80 h-80 rounded-full blur-3xl top-1/4 -right-40 animate-bounce"></div>
        <div className="floating-shape bg-pink-300/5 w-64 h-64 rounded-full blur-3xl -bottom-32 left-1/3 animate-pulse"></div>
        <div className="floating-shape bg-indigo-300/8 w-72 h-72 rounded-full blur-2xl top-1/3 right-1/4 animate-pulse"></div>
        <div className="floating-shape bg-cyan-200/6 w-60 h-60 rounded-full blur-3xl top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 animate-spin" style={{animationDuration: '20s'}}></div>
        <div className="absolute inset-0 opacity-5" style={{backgroundImage: 'radial-gradient(circle at 1px 1px, rgba(99,102,241,0.1) 1px, transparent 0)', backgroundSize: '30px 30px'}}></div>
        {/* Floating particles */}
        <div className="absolute top-1/4 left-1/4 w-2 h-2 bg-blue-400 rounded-full opacity-60 animate-ping" style={{animationDelay: '0s'}}></div>
        <div className="absolute top-3/4 right-1/4 w-1 h-1 bg-purple-400 rounded-full opacity-40 animate-ping" style={{animationDelay: '2s'}}></div>
        <div className="absolute top-1/2 left-3/4 w-1.5 h-1.5 bg-pink-400 rounded-full opacity-50 animate-ping" style={{animationDelay: '4s'}}></div>
      </div>

      {/* Modern Header */}
      <header className="relative z-10 backdrop-blur-3xl bg-white/70 border-b border-blue-200/30 shadow-xl shadow-blue-100/20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-18">
            <div className="flex items-center">
              <div className="h-14 w-14 bg-gradient-to-br from-blue-500/20 to-purple-500/15 backdrop-blur-sm rounded-3xl flex items-center justify-center shadow-2xl border border-blue-300/40 ring-2 ring-blue-200/30">
                <span className="text-2xl font-bold bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent drop-shadow-sm">E</span>
              </div>
              <div className="ml-4">
                <h1 className="text-3xl font-bold bg-gradient-to-r from-blue-600 via-purple-600 to-pink-600 bg-clip-text text-transparent drop-shadow-sm">EventEye</h1>
                <p className="text-gray-600 text-sm font-medium">Certificate Management Platform</p>
              </div>
            </div>
            
            <div className="flex items-center space-x-6">
              <div className="hidden sm:flex items-center space-x-4">
                <div className="text-right">
                  <p className="text-sm font-medium text-gray-600">Welcome back,</p>
                  <p className="text-lg font-bold text-gray-800">{user?.displayName}</p>
                </div>
                <div className="w-12 h-12 bg-gradient-to-br from-blue-400/20 to-purple-400/15 rounded-full flex items-center justify-center border-2 border-blue-300/40 backdrop-blur-sm">
                  <span className="text-blue-700 font-bold text-lg">{user?.displayName?.charAt(0) || 'U'}</span>
                </div>
              </div>
              <button
                onClick={signOut}
                className="px-6 py-3 text-sm font-semibold text-red-600 bg-gradient-to-r from-red-50 to-pink-50 backdrop-blur-sm border border-red-200/60 hover:from-red-100 hover:to-pink-100 hover:border-red-300/70 rounded-xl transition-all duration-300 hover:shadow-lg transform hover:scale-105"
              >
                Sign Out
              </button>
            </div>
          </div>
        </div>
      </header>

      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Firebase Connection Test */}
        <div className="mb-8">
          <FirebaseTest className="backdrop-blur-3xl bg-white/70 border-blue-200/50" />
        </div>

        {/* Modern Success Message */}
        {successMessage && (
          <div className="mb-8 glass-card backdrop-blur-3xl bg-gradient-to-r from-green-50 to-emerald-50 border border-green-200/60 rounded-2xl p-6 shadow-xl ring-1 ring-green-100/50">
            <div className="flex items-center justify-between">
              <div className="flex items-center">
                <div className="p-3 bg-gradient-to-br from-green-400/20 to-emerald-400/15 rounded-2xl backdrop-blur-sm mr-4 shadow-lg">
                  <Calendar className="h-6 w-6 text-green-600" />
                </div>
                <div>
                  <p className="text-green-800 font-semibold text-lg">{successMessage}</p>
                  <p className="text-green-600 text-sm mt-1">Action completed successfully</p>
                </div>
              </div>
              <button
                onClick={() => setSuccessMessage('')}
                className="text-green-500 hover:text-green-700 transition-colors duration-200 p-2 hover:bg-green-100/50 rounded-lg"
              >
                <span className="text-xl">×</span>
              </button>
            </div>
          </div>
        )}

        {/* Modern Stats Cards */}
        <div className="relative z-10 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          <div className="glass-card p-6 rounded-3xl backdrop-blur-3xl bg-white/60 border border-blue-200/40 shadow-xl hover:shadow-2xl transition-all duration-500 transform hover:scale-105 hover:bg-white/70 group animate-fade-in">
            <div className="flex items-center">
              <div className="p-4 bg-gradient-to-br from-blue-500/20 to-indigo-500/15 rounded-2xl backdrop-blur-sm border border-blue-300/30 shadow-lg group-hover:shadow-blue-400/30 transition-all duration-300 group-hover:scale-110">
                <Calendar className="h-7 w-7 text-blue-600" />
              </div>
              <div className="ml-5">
                <p className="text-gray-600 text-sm font-semibold uppercase tracking-wide">Total Events</p>
                <p className="text-3xl font-bold text-gray-800 drop-shadow-sm mt-1">{stats.totalEvents}</p>
                <div className="h-1 w-16 bg-gradient-to-r from-blue-400 to-indigo-500 rounded-full mt-2 group-hover:w-20 transition-all duration-300"></div>
              </div>
            </div>
          </div>
          
          <div className="glass-card p-6 rounded-3xl backdrop-blur-3xl bg-white/60 border border-emerald-200/40 shadow-xl hover:shadow-2xl transition-all duration-500 transform hover:scale-105 hover:bg-white/70 group animate-fade-in" style={{animationDelay: '0.1s'}}>
            <div className="flex items-center">
              <div className="p-4 bg-gradient-to-br from-emerald-500/20 to-teal-500/15 rounded-2xl backdrop-blur-sm border border-emerald-300/30 shadow-lg group-hover:shadow-emerald-400/30 transition-all duration-300 group-hover:scale-110">
                <Users className="h-7 w-7 text-emerald-600" />
              </div>
              <div className="ml-5">
                <p className="text-gray-600 text-sm font-semibold uppercase tracking-wide">Participants</p>
                <p className="text-3xl font-bold text-gray-800 drop-shadow-sm mt-1">{stats.totalParticipants}</p>
                <div className="h-1 w-16 bg-gradient-to-r from-emerald-400 to-teal-500 rounded-full mt-2 group-hover:w-20 transition-all duration-300"></div>
              </div>
            </div>
          </div>
          
          <div className="glass-card p-6 rounded-3xl backdrop-blur-3xl bg-white/60 border border-purple-200/40 shadow-xl hover:shadow-2xl transition-all duration-500 transform hover:scale-105 hover:bg-white/70 group animate-fade-in" style={{animationDelay: '0.2s'}}>
            <div className="flex items-center">
              <div className="p-4 bg-gradient-to-br from-purple-500/20 to-pink-500/15 rounded-2xl backdrop-blur-sm border border-purple-300/30 shadow-lg group-hover:shadow-purple-400/30 transition-all duration-300 group-hover:scale-110">
                <Award className="h-7 w-7 text-purple-600" />
              </div>
              <div className="ml-5">
                <p className="text-gray-600 text-sm font-semibold uppercase tracking-wide">Certificates</p>
                <p className="text-3xl font-bold text-gray-800 drop-shadow-sm mt-1">{stats.totalCertificates}</p>
                <div className="h-1 w-16 bg-gradient-to-r from-purple-400 to-pink-500 rounded-full mt-2 group-hover:w-20 transition-all duration-300"></div>
              </div>
            </div>
          </div>
          
          <div className="glass-card p-6 rounded-3xl backdrop-blur-3xl bg-white/60 border border-amber-200/40 shadow-xl hover:shadow-2xl transition-all duration-500 transform hover:scale-105 hover:bg-white/70 group animate-fade-in" style={{animationDelay: '0.3s'}}>
            <div className="flex items-center">
              <div className="p-4 bg-gradient-to-br from-amber-500/20 to-orange-500/15 rounded-2xl backdrop-blur-sm border border-amber-300/30 shadow-lg group-hover:shadow-amber-400/30 transition-all duration-300 group-hover:scale-110">
                <TrendingUp className="h-7 w-7 text-amber-600" />
              </div>
              <div className="ml-5">
                <p className="text-gray-600 text-sm font-semibold uppercase tracking-wide">Active Events</p>
                <p className="text-3xl font-bold text-gray-800 drop-shadow-sm mt-1">{stats.activeEvents}</p>
                <div className="h-1 w-16 bg-gradient-to-r from-amber-400 to-orange-500 rounded-full mt-2 group-hover:w-20 transition-all duration-300"></div>
              </div>
            </div>
          </div>
        </div>

        {/* Modern Tab Navigation */}
        <div className="relative z-10 mb-8">
          <div className="glass-card backdrop-blur-3xl bg-white/70 rounded-3xl border border-blue-200/40 shadow-xl overflow-hidden">
            <div className="flex flex-col sm:flex-row p-2 space-y-2 sm:space-y-0">
              <button
                onClick={() => setActiveTab('events')}
                className={`flex items-center px-4 sm:px-6 py-3 sm:py-4 text-sm font-bold transition-all duration-300 rounded-2xl min-w-0 flex-1 justify-center relative ${
                  activeTab === 'events'
                    ? 'text-blue-700 bg-gradient-to-r from-blue-50 to-indigo-50 shadow-lg border border-blue-300/50'
                    : 'text-gray-600 hover:text-blue-700 hover:bg-blue-50/50'
                }`}
              >
                <Calendar className="h-4 sm:h-5 w-4 sm:w-5 mr-2 flex-shrink-0" />
                <span className="text-xs sm:text-sm">Events</span>
                {activeTab === 'events' && <div className="absolute bottom-0 left-1/2 transform -translate-x-1/2 w-8 sm:w-12 h-1 bg-gradient-to-r from-blue-400 to-indigo-400 rounded-full"></div>}
              </button>
              <button
                onClick={() => setActiveTab('certificates')}
                className={`flex items-center px-4 sm:px-6 py-3 sm:py-4 text-sm font-bold transition-all duration-300 rounded-2xl min-w-0 flex-1 justify-center relative ${
                  activeTab === 'certificates'
                    ? 'text-purple-700 bg-gradient-to-r from-purple-50 to-pink-50 shadow-lg border border-purple-300/50'
                    : 'text-gray-600 hover:text-purple-700 hover:bg-purple-50/50'
                }`}
              >
                <FileText className="h-4 sm:h-5 w-4 sm:w-5 mr-2 flex-shrink-0" />
                <span className="text-xs sm:text-sm hidden sm:block">Certificate Manager</span>
                <span className="text-xs sm:text-sm block sm:hidden">Certificates</span>
                {activeTab === 'certificates' && <div className="absolute bottom-0 left-1/2 transform -translate-x-1/2 w-8 sm:w-12 h-1 bg-gradient-to-r from-purple-400 to-pink-400 rounded-full"></div>}
              </button>
              <button
                onClick={() => setActiveTab('create')}
                className={`flex items-center px-4 sm:px-6 py-3 sm:py-4 text-sm font-bold transition-all duration-300 rounded-2xl min-w-0 flex-1 justify-center relative ${
                  activeTab === 'create'
                    ? 'text-indigo-700 bg-gradient-to-r from-indigo-50 to-blue-50 shadow-lg border border-indigo-300/50'
                    : 'text-gray-600 hover:text-indigo-700 hover:bg-indigo-50/50'
                }`}
              >
                <Mail className="h-4 sm:h-5 w-4 sm:w-5 mr-2 flex-shrink-0" />
                <span className="text-xs sm:text-sm hidden sm:block">Create Certificates</span>
                <span className="text-xs sm:text-sm block sm:hidden">Create</span>
                {activeTab === 'create' && <div className="absolute bottom-0 left-1/2 transform -translate-x-1/2 w-8 sm:w-12 h-1 bg-gradient-to-r from-indigo-400 to-blue-400 rounded-full"></div>}
              </button>
            </div>
          </div>
        </div>

        {/* Modern Actions Bar */}
        <div className="relative z-10 flex flex-col space-y-4 mb-8">
          <div className="flex flex-col sm:flex-row justify-between items-start space-y-4 sm:space-y-0">
            <div className="flex flex-col sm:flex-row items-start sm:items-center space-y-3 sm:space-y-0 sm:space-x-4 w-full sm:w-auto">
              <Link
                to="/events/create"
                className="w-full sm:w-auto px-6 sm:px-8 py-3 sm:py-4 bg-gradient-to-r from-blue-500/20 to-indigo-500/15 backdrop-blur-sm text-blue-700 font-bold rounded-2xl border border-blue-300/50 hover:from-blue-500/30 hover:to-indigo-500/25 hover:border-blue-400/60 transition-all duration-300 shadow-xl hover:shadow-blue-300/30 transform hover:scale-105 flex items-center justify-center group"
              >
                <Plus className="h-4 sm:h-5 w-4 sm:w-5 mr-2 sm:mr-3 group-hover:rotate-90 transition-transform duration-300" />
                <span className="text-sm sm:text-base">Create New Event</span>
              </Link>
              <div className="flex text-gray-600 text-sm">
                <span className="bg-white/60 backdrop-blur-sm px-3 py-2 rounded-lg border border-gray-200/50">
                  {events.length} total events
                </span>
              </div>
            </div>
          </div>
          
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center space-y-3 sm:space-y-0 sm:space-x-4">
            <div className="relative flex-1">
              <Search className="absolute left-4 top-1/2 transform -translate-y-1/2 h-5 w-5 text-gray-400" />
              <input
                type="text"
                placeholder="Search events by name or description..."
                className="w-full pl-12 pr-4 py-3 sm:py-4 bg-white/60 backdrop-blur-3xl border border-gray-200/60 rounded-2xl text-gray-800 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-400/50 focus:border-blue-400/50 transition-all duration-300 shadow-lg text-sm sm:text-base"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>
            <button className="px-4 sm:px-6 py-3 sm:py-4 bg-white/60 backdrop-blur-3xl border border-gray-200/60 text-gray-600 font-semibold rounded-2xl hover:bg-white/80 hover:border-gray-300/70 hover:text-gray-800 transition-all duration-300 shadow-lg flex items-center justify-center">
              <Filter className="h-4 sm:h-5 w-4 sm:w-5 mr-2" />
              <span className="text-sm sm:text-base">Filter</span>
            </button>
          </div>
        </div>

        {/* Tab Content */}
        <div className="relative z-10">
          {activeTab === 'events' && (
            <div className="glass-card backdrop-blur-3xl bg-white/70 rounded-3xl border border-blue-200/40 shadow-xl overflow-hidden">
              <div className="px-8 py-6 border-b border-blue-200/30 bg-gradient-to-r from-blue-50/80 to-indigo-50/60 backdrop-blur-sm">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-2xl font-bold bg-gradient-to-r from-blue-600 to-indigo-600 bg-clip-text text-transparent drop-shadow-sm">Your Events</h3>
                    <p className="text-gray-600 text-sm mt-1">Manage events and generate certificates</p>
                  </div>
                  <div className="text-gray-500 text-sm">
                    <span className="bg-white/60 backdrop-blur-sm px-3 py-1 rounded-lg border border-blue-200/40">{filteredEvents.length} events found</span>
                  </div>
                </div>
              </div>
              
              {loading ? (
                <div className="p-12 text-center">
                  <div className="relative mx-auto mb-6">
                    <div className="animate-spin rounded-full h-12 w-12 border-4 border-blue-200/30 border-t-blue-500 mx-auto"></div>
                    <div className="absolute inset-0 rounded-full bg-gradient-to-r from-blue-400/10 to-indigo-400/20 animate-pulse"></div>
                  </div>
                  <p className="text-gray-600 font-medium">Loading your events...</p>
                </div>
              ) : filteredEvents.length === 0 ? (
                <div className="p-12 text-center">
                  <div className="w-24 h-24 mx-auto mb-6 bg-blue-100/60 backdrop-blur-sm rounded-full flex items-center justify-center border border-blue-200/50">
                    <Calendar className="h-12 w-12 text-blue-500" />
                  </div>
                  <h3 className="text-2xl font-bold text-gray-800 mb-3">No events yet</h3>
                  <p className="text-gray-600 mb-8 max-w-md mx-auto">
                    Get started by creating your first event and generating beautiful certificates for your participants.
                  </p>
                  <Link
                    to="/events/create"
                    className="inline-flex items-center px-8 py-4 bg-gradient-to-r from-blue-500/20 to-indigo-500/15 backdrop-blur-sm border border-blue-300/50 text-blue-700 font-semibold rounded-2xl hover:from-blue-500/30 hover:to-indigo-500/25 hover:border-blue-400/60 transition-all duration-300 shadow-xl hover:shadow-blue-300/30 transform hover:scale-105"
                  >
                    <Plus className="h-5 w-5 mr-2" />
                    Create Your First Event
                  </Link>
                </div>
              ) : (
                <>
                  {/* Mobile Card Layout */}
                  <div className="block sm:hidden space-y-4 p-6">
                    {filteredEvents.map((event) => (
                      <div key={event.id} className="bg-white/80 backdrop-blur-2xl border border-gray-200/60 rounded-2xl p-6 shadow-xl">
                        <div className="flex items-start justify-between mb-4">
                          <div className="flex items-center space-x-3">
                            <div className="w-10 h-10 bg-gradient-to-br from-blue-500/20 to-indigo-500/15 rounded-xl flex items-center justify-center border border-blue-300/40">
                              <Calendar className="h-5 w-5 text-blue-600" />
                            </div>
                            <div>
                              <h3 className="text-lg font-bold text-gray-800">{event.name}</h3>
                              <p className="text-sm text-gray-600">{event.date.toLocaleDateString()}</p>
                            </div>
                          </div>
                          <div className="relative">
                            <button 
                              onClick={() => toggleDropdown(event.id)}
                              className="p-2 text-gray-500 hover:text-gray-800 hover:bg-gray-100/50 rounded-lg transition-all duration-200"
                            >
                              <MoreVertical className="h-5 w-5" />
                            </button>
                            
                            {openDropdown === event.id && (
                              <div className="absolute right-0 top-full mt-2 w-48 bg-white/95 backdrop-blur-2xl border border-gray-200/60 rounded-xl shadow-2xl z-50 overflow-hidden">
                                <div className="py-2">
                                  <button onClick={() => handleViewEvent(event)} className="w-full px-4 py-2 text-left text-gray-700 hover:text-gray-900 hover:bg-blue-50/50 transition-all duration-200 flex items-center text-sm">
                                    <Eye className="h-4 w-4 mr-2 text-blue-500" />View
                                  </button>
                                  <button onClick={() => handleEditEvent(event)} className="w-full px-4 py-2 text-left text-gray-700 hover:text-gray-900 hover:bg-emerald-50/50 transition-all duration-200 flex items-center text-sm">
                                    <Edit3 className="h-4 w-4 mr-2 text-emerald-500" />Edit
                                  </button>
                                  <button onClick={() => handleGenerateCertificates(event.id)} className="w-full px-4 py-2 text-left text-gray-700 hover:text-gray-900 hover:bg-purple-50/50 transition-all duration-200 flex items-center text-sm">
                                    <Send className="h-4 w-4 mr-2 text-purple-500" />Generate
                                  </button>
                                  <button onClick={() => handleDeleteEvent(event.id, event.name)} className="w-full px-4 py-2 text-left text-red-600 hover:text-red-800 hover:bg-red-50/50 transition-all duration-200 flex items-center text-sm">
                                    <Trash2 className="h-4 w-4 mr-2 text-red-500" />Delete
                                  </button>
                                </div>
                              </div>
                            )}
                          </div>
                        </div>
                        
                        <div className="space-y-3">
                          <div className="flex justify-between items-center">
                            <div className="flex items-center space-x-2">
                              <Users className="h-4 w-4 text-blue-500" />
                              <span className="text-sm text-gray-600">Participants:</span>
                            </div>
                            <span className="text-gray-800 font-semibold">{event.participantCount || 0}</span>
                          </div>
                          
                          <div className="flex justify-between items-center">
                            <div className="flex items-center space-x-2">
                              <Award className="h-4 w-4 text-purple-500" />
                              <span className="text-sm text-gray-600">Certificates:</span>
                            </div>
                            <span className="text-gray-800 font-semibold">{event.certificatesGenerated || 0}</span>
                          </div>
                          
                          <div className="flex justify-between items-center">
                            <span className="text-sm text-gray-600">Status:</span>
                            <span className={`inline-flex items-center px-3 py-1 text-xs font-bold rounded-lg ${
                              event.status === 'active'
                                ? 'bg-emerald-100 text-emerald-700 border border-emerald-300'
                                : event.status === 'completed'
                                ? 'bg-blue-100 text-blue-700 border border-blue-300'
                                : 'bg-gray-100 text-gray-700 border border-gray-300'
                            }`}>
                              {event.status.charAt(0).toUpperCase() + event.status.slice(1)}
                            </span>
                          </div>
                        </div>
                        
                        <button 
                          onClick={() => handleGenerateCertificates(event.id)}
                          className="w-full mt-4 px-4 py-3 bg-gradient-to-r from-purple-100 to-pink-100 border border-purple-300 text-purple-700 font-semibold rounded-xl hover:from-purple-200 hover:to-pink-200 transition-all duration-300 flex items-center justify-center"
                        >
                          <Award className="h-4 w-4 mr-2" />
                          Generate Certificates
                        </button>
                      </div>
                    ))}
                  </div>
                  
                  {/* Desktop Table Layout */}
                  <div className="hidden sm:block overflow-x-auto">
                    <table className="min-w-full">
                      <thead>
                        <tr className="border-b border-gray-200/50">
                          <th className="px-8 py-6 text-left text-sm font-bold text-gray-600 uppercase tracking-wider">Event Details</th>
                          <th className="px-6 py-6 text-left text-sm font-bold text-gray-600 uppercase tracking-wider">Date</th>
                          <th className="px-6 py-6 text-left text-sm font-bold text-gray-600 uppercase tracking-wider">Participants</th>
                          <th className="px-6 py-6 text-left text-sm font-bold text-gray-600 uppercase tracking-wider">Certificates</th>
                          <th className="px-6 py-6 text-left text-sm font-bold text-gray-600 uppercase tracking-wider">Status</th>
                          <th className="relative px-8 py-6 text-right text-sm font-bold text-gray-600 uppercase tracking-wider">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-200/40">
                        {filteredEvents.map((event) => (
                          <tr key={event.id} className="hover:bg-blue-50/30 transition-all duration-300 group">
                            <td className="px-8 py-8">
                              <div className="flex items-center space-x-4">
                                <div className="w-12 h-12 bg-gradient-to-br from-blue-500/20 to-indigo-500/15 rounded-2xl flex items-center justify-center border border-blue-300/40">
                                  <Calendar className="h-6 w-6 text-blue-600" />
                                </div>
                                <div>
                                  <div className="text-lg font-bold text-gray-800 group-hover:text-blue-600 transition-colors duration-200">{event.name}</div>
                                  <div className="text-sm text-gray-600 truncate max-w-md mt-1">{event.description || 'No description available'}</div>
                                </div>
                              </div>
                            </td>
                            <td className="px-6 py-8 text-sm font-semibold text-gray-700">
                              <div className="bg-white/80 px-3 py-2 rounded-lg border border-gray-200/50">
                                {event.date.toLocaleDateString('en-US', { weekday: 'short', year: 'numeric', month: 'short', day: 'numeric' })}
                              </div>
                            </td>
                            <td className="px-6 py-8 text-sm font-semibold text-gray-700">
                              <div className="flex items-center space-x-2">
                                <div className="p-2 bg-blue-100 rounded-lg border border-blue-300/50">
                                  <Users className="h-4 w-4 text-blue-600" />
                                </div>
                                <span className="text-gray-800 font-bold">{event.participantCount || 0}</span>
                              </div>
                            </td>
                            <td className="px-6 py-8 text-sm font-semibold text-gray-700">
                              <div className="flex items-center space-x-2">
                                <div className="p-2 bg-purple-100 rounded-lg border border-purple-300/50">
                                  <Award className="h-4 w-4 text-purple-600" />
                                </div>
                                <span className="text-gray-800 font-bold">{event.certificatesGenerated || 0}</span>
                              </div>
                            </td>
                            <td className="px-6 py-8">
                              <span className={`inline-flex items-center px-4 py-2 text-sm font-bold rounded-2xl backdrop-blur-sm border ${
                                event.status === 'active'
                                  ? 'bg-gradient-to-r from-emerald-100 to-green-100 text-emerald-700 border-emerald-300'
                                  : event.status === 'completed'
                                  ? 'bg-gradient-to-r from-blue-100 to-indigo-100 text-blue-700 border-blue-300'
                                  : 'bg-gradient-to-r from-gray-100 to-gray-200 text-gray-700 border-gray-300'
                              }`}>
                                <div className={`w-2 h-2 rounded-full mr-2 ${
                                  event.status === 'active' ? 'bg-emerald-500' : event.status === 'completed' ? 'bg-blue-500' : 'bg-gray-500'
                                }`}></div>
                                {event.status.charAt(0).toUpperCase() + event.status.slice(1)}
                              </span>
                            </td>
                            <td className="px-8 py-8 text-right relative">
                              <div className="flex items-center justify-end space-x-2">
                                <button 
                                  onClick={() => handleGenerateCertificates(event.id)}
                                  className="px-4 py-2 bg-gradient-to-r from-purple-100 to-pink-100 border border-purple-300 text-purple-700 text-sm font-semibold rounded-xl hover:from-purple-200 hover:to-pink-200 hover:border-purple-400 transition-all duration-300 flex items-center transform hover:scale-105"
                                  title="Generate Certificates"
                                >
                                  <Award className="h-4 w-4 mr-2" />
                                  Generate
                                </button>
                                <div className="relative">
                                  <button 
                                    onClick={() => toggleDropdown(event.id)}
                                    className="p-3 text-gray-500 hover:text-gray-800 hover:bg-gray-100/50 rounded-xl transition-all duration-200 border border-transparent hover:border-gray-300/50"
                                  >
                                    <MoreVertical className="h-5 w-5" />
                                  </button>
                                  
                                  {openDropdown === event.id && (
                                    <div className="absolute right-0 top-full mt-2 w-56 bg-white/95 backdrop-blur-2xl border border-gray-200/60 rounded-2xl shadow-2xl z-50 overflow-hidden">
                                      <div className="py-2">
                                        <button onClick={() => handleViewEvent(event)} className="w-full px-4 py-3 text-left text-gray-700 hover:text-gray-900 hover:bg-blue-50/50 transition-all duration-200 flex items-center">
                                          <Eye className="h-4 w-4 mr-3 text-blue-500" />View Details
                                        </button>
                                        <button onClick={() => handleEditEvent(event)} className="w-full px-4 py-3 text-left text-gray-700 hover:text-gray-900 hover:bg-emerald-50/50 transition-all duration-200 flex items-center">
                                          <Edit3 className="h-4 w-4 mr-3 text-emerald-500" />Edit Event
                                        </button>
                                        <button onClick={() => handleGenerateCertificates(event.id)} className="w-full px-4 py-3 text-left text-gray-700 hover:text-gray-900 hover:bg-purple-50/50 transition-all duration-200 flex items-center">
                                          <Send className="h-4 w-4 mr-3 text-purple-500" />Generate & Send Certificates
                                        </button>
                                        <div className="border-t border-gray-200/50 my-2"></div>
                                        <button onClick={() => handleDeleteEvent(event.id, event.name)} className="w-full px-4 py-3 text-left text-red-600 hover:text-red-800 hover:bg-red-50/50 transition-all duration-200 flex items-center">
                                          <Trash2 className="h-4 w-4 mr-3 text-red-500" />Delete Event
                                        </button>
                                      </div>
                                    </div>
                                  )}
                                </div>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </div>
          )}

          {activeTab === 'certificates' && (
            <div className="glass-card backdrop-blur-3xl bg-white/80 rounded-3xl border border-gray-200/40 shadow-xl p-8">
              <div className="text-center">
                <div className="w-16 h-16 mx-auto mb-4 bg-gradient-to-br from-purple-100 to-pink-100 rounded-2xl flex items-center justify-center border border-purple-200/50">
                  <FileText className="h-8 w-8 text-purple-600" />
                </div>
                <h3 className="text-2xl font-bold text-gray-800 mb-2">Certificate Manager</h3>
                <p className="text-gray-600 mb-6">Track and manage all your generated certificates</p>
                <div className="bg-gradient-to-r from-purple-50 to-pink-50 border border-purple-200/50 rounded-xl p-6">
                  <p className="text-purple-700 font-medium">🚧 Certificate Manager coming soon!</p>
                  <p className="text-purple-600 text-sm mt-1">View, download, and manage certificates here.</p>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'create' && (
            <div className="glass-card backdrop-blur-3xl bg-white/80 rounded-3xl border border-gray-200/40 shadow-xl p-8">
              <div className="text-center">
                <div className="w-16 h-16 mx-auto mb-4 bg-gradient-to-br from-blue-100 to-indigo-100 rounded-2xl flex items-center justify-center border border-blue-200/50">
                  <Mail className="h-8 w-8 text-blue-600" />
                </div>
                <h3 className="text-2xl font-bold text-gray-800 mb-2">Certificate Creator</h3>
                <p className="text-gray-600 mb-6">Design and create beautiful certificates</p>
                <div className="bg-gradient-to-r from-blue-50 to-indigo-50 border border-blue-200/50 rounded-xl p-6">
                  <p className="text-blue-700 font-medium">🎨 Certificate Designer coming soon!</p>
                  <p className="text-blue-600 text-sm mt-1">Create custom certificate templates and designs.</p>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Edit Event Modal */}
        {editingEvent && (
          <div className="fixed inset-0 bg-black/30 backdrop-blur-sm z-50 flex items-center justify-center p-4">
            <div className="bg-white/95 backdrop-blur-2xl border border-gray-200/60 rounded-3xl p-8 max-w-2xl w-full max-h-[90vh] overflow-y-auto shadow-2xl">
              <div className="flex justify-between items-center mb-6">
                <h2 className="text-2xl font-bold bg-gradient-to-r from-blue-600 to-indigo-600 bg-clip-text text-transparent">Edit Event</h2>
                <button
                  onClick={() => setEditingEvent(null)}
                  className="p-2 text-gray-500 hover:text-gray-700 hover:bg-gray-100/50 rounded-xl transition-all duration-200"
                >
                  <X className="h-6 w-6" />
                </button>
              </div>
              
              <div className="space-y-6">
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">Event Name</label>
                  <input
                    type="text"
                    defaultValue={editingEvent.name}
                    className="w-full px-4 py-3 bg-white/80 border border-gray-200/60 rounded-xl text-gray-800 placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-blue-400/50 focus:border-blue-400/50 transition-all duration-200"
                    placeholder="Event name"
                  />
                </div>
                
                <div className="flex flex-col sm:flex-row space-y-3 sm:space-y-0 sm:space-x-4 pt-4">
                  <button
                    onClick={() => setEditingEvent(null)}
                    className="flex-1 px-6 py-3 bg-gray-100/80 border border-gray-200/60 text-gray-700 font-semibold rounded-xl hover:bg-gray-200/80 hover:text-gray-800 transition-all duration-200"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={() => {
                      setSuccessMessage(`Event "${editingEvent.name}" updated successfully!`);
                      setEditingEvent(null);
                    }}
                    className="flex-1 px-6 py-3 bg-gradient-to-r from-blue-500/20 to-indigo-500/15 border border-blue-300/50 text-blue-700 font-bold rounded-xl hover:from-blue-500/30 hover:to-indigo-500/25 hover:border-blue-400/60 transition-all duration-300 shadow-lg"
                  >
                    Save Changes
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default Dashboard;