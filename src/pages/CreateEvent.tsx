import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Upload, Calendar, Users, FileText } from 'lucide-react';
import { collection, serverTimestamp, writeBatch, doc } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useAuth } from '../hooks/useAuth';
import Papa from 'papaparse';

interface ParticipantData {
  name: string;
  email: string;
  phone?: string;
}

const CreateEvent: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  
  const [formData, setFormData] = useState({
    name: '',
    description: '',
    date: '',
    location: '',
    organizer: user?.displayName || '',
    organizerEmail: user?.email || ''
  });
  
  const [participants, setParticipants] = useState<ParticipantData[]>([
    { name: '', email: '', phone: '' }
  ]);
  
  const [, setCsvFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [csvPreview, setCsvPreview] = useState<ParticipantData[]>([]);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value
    });
  };

  const handleParticipantChange = (index: number, field: keyof ParticipantData, value: string) => {
    const newParticipants = [...participants];
    newParticipants[index] = { ...newParticipants[index], [field]: value };
    setParticipants(newParticipants);
  };

  const addParticipant = () => {
    setParticipants([...participants, { name: '', email: '', phone: '' }]);
  };

  const removeParticipant = (index: number) => {
    if (participants.length > 1) {
      setParticipants(participants.filter((_, i) => i !== index));
    }
  };

  const handleCsvUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setCsvFile(file);
      
      Papa.parse(file, {
        header: true,
        complete: (results) => {
          const parsedData = results.data as Record<string, string>[];
          const validParticipants: ParticipantData[] = parsedData
            .filter(row => row.name && row.email)
            .map(row => ({
              name: row.name || row.Name || '',
              email: row.email || row.Email || '',
              phone: row.phone || row.Phone || row.mobile || row.Mobile || ''
            }));
          
          setCsvPreview(validParticipants);
        },
        error: (error) => {
          setError(`Error parsing CSV: ${error.message}`);
        }
      });
    }
  };

  const useCsvParticipants = () => {
    setParticipants(csvPreview);
    setCsvFile(null);
    setCsvPreview([]);
  };

  const validateForm = () => {
    const errors: string[] = [];
    
    if (!formData.name.trim()) {
      errors.push('Event name is required');
    }
    
    if (!formData.date) {
      errors.push('Event date is required');
    } else {
      const eventDate = new Date(formData.date);
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      if (eventDate < today) {
        errors.push('Event date cannot be in the past');
      }
    }
    
    if (!formData.organizer.trim()) {
      errors.push('Organizer name is required');
    }
    
    const validParticipants = participants.filter(p => p.name.trim() && p.email.trim());
    if (validParticipants.length === 0) {
      errors.push('Please add at least one participant with name and email');
    }
    
    // Validate email format for all participants
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    const invalidEmails = validParticipants.filter(p => !emailRegex.test(p.email));
    if (invalidEmails.length > 0) {
      errors.push(`Invalid email format for: ${invalidEmails.map(p => p.name).join(', ')}`);
    }
    
    return errors;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      setError('You must be logged in to create an event');
      return;
    }

    // Validate form
    const validationErrors = validateForm();
    if (validationErrors.length > 0) {
      setError(validationErrors.join('. '));
      return;
    }

    setLoading(true);
    setError('');

    try {
      const validParticipants = participants.filter(p => p.name.trim() && p.email.trim());

      // Use batch writes for better atomicity and error handling
      const batch = writeBatch(db);
      const timestamp = serverTimestamp();
      
      // Create event document reference
      const eventRef = doc(collection(db, 'events'));
      
      // Event data
      const eventData = {
        name: formData.name.trim(),
        description: formData.description.trim(),
        date: new Date(formData.date),
        location: formData.location.trim(),
        organizerUid: user.uid,
        organizerName: formData.organizer.trim(),
        organizerEmail: formData.organizerEmail || user.email || '',
        status: 'active' as const, // Set to active instead of draft
        participantCount: validParticipants.length,
        certificatesGenerated: 0,
        createdAt: timestamp,
        updatedAt: timestamp
      };

      // Add event to batch
      batch.set(eventRef, eventData);
      
      // Add participants to batch
      validParticipants.forEach((participant, index) => {
        const participantRef = doc(collection(db, `events/${eventRef.id}/participants`));
        batch.set(participantRef, {
          ...participant,
          name: participant.name.trim(),
          email: participant.email.trim().toLowerCase(),
          phone: participant.phone?.trim() || '',
          eventId: eventRef.id,
          participantIndex: index,
          status: 'registered',
          createdAt: timestamp
        });
      });

      // Create certificate batch tracking document
      const batchRef = doc(collection(db, 'certificate_batches'));
      batch.set(batchRef, {
        eventId: eventRef.id,
        eventName: formData.name.trim(),
        organizerUid: user.uid,
        organizerName: formData.organizer.trim(),
        organizerEmail: formData.organizerEmail || user.email || '',
        participantCount: validParticipants.length,
        status: 'pending',
        progress: {
          generated: 0,
          emailed: 0,
          failed: 0
        },
        participants: validParticipants.map(p => ({
          name: p.name.trim(),
          email: p.email.trim().toLowerCase(),
          status: 'pending'
        })),
        createdAt: timestamp,
        updatedAt: timestamp
      });

      // Commit the batch
      await batch.commit();

      // Show success message and navigate
      console.log('Event created successfully:', eventRef.id);
      navigate('/dashboard', { 
        state: { 
          message: `Event "${formData.name}" created successfully with ${validParticipants.length} participants!`,
          type: 'success'
        }
      });
    } catch (error) {
      console.error('Error creating event:', error);
      
      let errorMessage = 'Failed to create event. Please try again.';
      
      if (error instanceof Error) {
        if (error.message.includes('permission-denied')) {
          errorMessage = 'Permission denied. Please check your account permissions.';
        } else if (error.message.includes('network')) {
          errorMessage = 'Network error. Please check your internet connection and try again.';
        } else if (error.message.includes('quota-exceeded')) {
          errorMessage = 'Storage quota exceeded. Please contact support.';
        } else {
          errorMessage = error.message;
        }
      }
      
      setError(errorMessage);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50 to-indigo-100">
      {/* Header */}
      <div className="backdrop-blur-md bg-white/80 border-b border-white/20 shadow-lg">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center h-16">
            <button
              onClick={() => navigate('/dashboard')}
              className="flex items-center px-4 py-2 text-slate-600 hover:text-indigo-600 border border-slate-200 hover:border-indigo-200 rounded-lg transition-all duration-200 hover:shadow-md mr-6"
            >
              <ArrowLeft className="h-4 w-4 mr-2" />
              Back to Dashboard
            </button>
            <h1 className="text-2xl font-bold bg-gradient-to-r from-indigo-600 to-purple-600 bg-clip-text text-transparent">Create New Event</h1>
          </div>
        </div>
      </div>

      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <form onSubmit={handleSubmit} className="space-y-8">
          {error && (
            <div className="glass-card bg-red-500/10 border border-red-400/20 rounded-xl p-4 backdrop-blur-sm">
              <p className="text-sm text-red-600 font-medium">{error}</p>
            </div>
          )}

          {/* Event Details */}
          <div className="glass-card backdrop-blur-md bg-white/90 rounded-2xl border border-white/20 shadow-xl p-8">
            <div className="flex items-center mb-8">
              <div className="p-3 bg-gradient-to-br from-indigo-500 to-purple-600 rounded-xl text-white shadow-lg mr-4">
                <Calendar className="h-6 w-6" />
              </div>
              <div>
                <h2 className="text-xl font-bold text-slate-800">Event Details</h2>
                <p className="text-slate-600 text-sm">Configure your event information</p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <label htmlFor="name" className="block text-sm font-semibold text-slate-700 mb-2">
                  Event Name *
                </label>
                <input
                  type="text"
                  id="name"
                  name="name"
                  required
                  className="w-full px-4 py-3 bg-white/80 border border-slate-200 rounded-xl text-slate-700 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-400/50 focus:border-transparent transition-all duration-200 shadow-sm"
                  value={formData.name}
                  onChange={handleInputChange}
                  placeholder="e.g., Annual Tech Conference 2024"
                />
              </div>

              <div>
                <label htmlFor="date" className="block text-sm font-semibold text-slate-700 mb-2">
                  Event Date *
                </label>
                <input
                  type="date"
                  id="date"
                  name="date"
                  required
                  className="w-full px-4 py-3 bg-white/80 border border-slate-200 rounded-xl text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-400/50 focus:border-transparent transition-all duration-200 shadow-sm"
                  value={formData.date}
                  onChange={handleInputChange}
                />
              </div>

              <div className="md:col-span-2">
                <label htmlFor="description" className="block text-sm font-semibold text-slate-700 mb-2">
                  Description
                </label>
                <textarea
                  id="description"
                  name="description"
                  rows={4}
                  className="w-full px-4 py-3 bg-white/80 border border-slate-200 rounded-xl text-slate-700 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-400/50 focus:border-transparent transition-all duration-200 shadow-sm resize-none"
                  value={formData.description}
                  onChange={handleInputChange}
                  placeholder="Brief description of your event..."
                />
              </div>

              <div>
                <label htmlFor="location" className="block text-sm font-semibold text-slate-700 mb-2">
                  Location
                </label>
                <input
                  type="text"
                  id="location"
                  name="location"
                  className="w-full px-4 py-3 bg-white/80 border border-slate-200 rounded-xl text-slate-700 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-400/50 focus:border-transparent transition-all duration-200 shadow-sm"
                  value={formData.location}
                  onChange={handleInputChange}
                  placeholder="Event venue or virtual platform"
                />
              </div>

              <div>
                <label htmlFor="organizer" className="block text-sm font-semibold text-slate-700 mb-2">
                  Organizer Name *
                </label>
                <input
                  type="text"
                  id="organizer"
                  name="organizer"
                  required
                  className="w-full px-4 py-3 bg-white/80 border border-slate-200 rounded-xl text-slate-700 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-400/50 focus:border-transparent transition-all duration-200 shadow-sm"
                  value={formData.organizer}
                  onChange={handleInputChange}
                  placeholder="Your name or organization"
                />
              </div>
            </div>
          </div>

          {/* Participants Section */}
          <div className="glass-card backdrop-blur-md bg-white/90 rounded-2xl border border-white/20 shadow-xl p-8">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between mb-8 space-y-4 sm:space-y-0">
              <div className="flex items-center">
                <div className="p-3 bg-gradient-to-br from-emerald-500 to-green-600 rounded-xl text-white shadow-lg mr-4">
                  <Users className="h-6 w-6" />
                </div>
                <div>
                  <h2 className="text-xl font-bold text-slate-800">Participants</h2>
                  <p className="text-slate-600 text-sm">Add participants manually or upload CSV</p>
                </div>
              </div>
              
              <div className="flex items-center space-x-3">
                <label htmlFor="csv-upload" className="px-4 py-2 bg-white/80 border border-slate-200 text-slate-600 font-medium rounded-xl hover:bg-white hover:border-indigo-200 hover:text-indigo-600 transition-all duration-200 shadow-sm cursor-pointer flex items-center">
                  <Upload className="h-4 w-4 mr-2" />
                  Upload CSV
                </label>
                <input
                  id="csv-upload"
                  type="file"
                  accept=".csv"
                  onChange={handleCsvUpload}
                  className="hidden"
                />
                
                <button
                  type="button"
                  onClick={addParticipant}
                  className="px-4 py-2 bg-gradient-to-r from-indigo-500 to-purple-600 text-white font-medium rounded-xl hover:from-indigo-600 hover:to-purple-700 transition-all duration-200 shadow-lg hover:shadow-xl transform hover:scale-105 flex items-center"
                >
                  Add Participant
                </button>
              </div>
            </div>

            {/* CSV Preview */}
            {csvPreview.length > 0 && (
              <div className="mb-6 p-6 bg-gradient-to-br from-blue-50/80 to-indigo-50/80 border border-blue-200/50 rounded-xl backdrop-blur-sm">
                <h3 className="text-base font-semibold text-blue-900 mb-3">
                  CSV Preview ({csvPreview.length} participants found)
                </h3>
                <div className="max-h-40 overflow-y-auto space-y-2">
                  {csvPreview.slice(0, 5).map((participant, index) => (
                    <div key={index} className="flex items-center p-2 bg-white/60 rounded-lg">
                      <div className="w-8 h-8 bg-blue-100 rounded-full flex items-center justify-center mr-3">
                        <span className="text-sm font-medium text-blue-600">{index + 1}</span>
                      </div>
                      <div className="text-sm text-blue-800">
                        <span className="font-medium">{participant.name}</span> - {participant.email}
                      </div>
                    </div>
                  ))}
                  {csvPreview.length > 5 && (
                    <div className="text-sm text-blue-600 font-medium text-center py-2">
                      ... and {csvPreview.length - 5} more participants
                    </div>
                  )}
                </div>
                <button
                  type="button"
                  onClick={useCsvParticipants}
                  className="mt-4 px-6 py-2 bg-gradient-to-r from-blue-500 to-indigo-600 text-white font-medium rounded-xl hover:from-blue-600 hover:to-indigo-700 transition-all duration-200 shadow-lg hover:shadow-xl transform hover:scale-105"
                >
                  Use These Participants
                </button>
              </div>
            )}

            {/* Manual Participant Entry */}
            <div className="space-y-4">
              {participants.map((participant, index) => (
                <div key={index} className="grid grid-cols-1 md:grid-cols-4 gap-4 p-6 bg-white/60 border border-slate-200/50 rounded-xl backdrop-blur-sm hover:bg-white/80 transition-all duration-200">
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-2">Name *</label>
                    <input
                      type="text"
                      required
                      className="w-full px-3 py-2 bg-white/80 border border-slate-200 rounded-lg text-slate-700 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-400/50 focus:border-transparent transition-all duration-200 text-sm"
                      value={participant.name}
                      onChange={(e) => handleParticipantChange(index, 'name', e.target.value)}
                      placeholder="Participant name"
                    />
                  </div>
                  
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-2">Email *</label>
                    <input
                      type="email"
                      required
                      className="w-full px-3 py-2 bg-white/80 border border-slate-200 rounded-lg text-slate-700 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-400/50 focus:border-transparent transition-all duration-200 text-sm"
                      value={participant.email}
                      onChange={(e) => handleParticipantChange(index, 'email', e.target.value)}
                      placeholder="email@example.com"
                    />
                  </div>
                  
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-2">Phone (Optional)</label>
                    <input
                      type="tel"
                      className="w-full px-3 py-2 bg-white/80 border border-slate-200 rounded-lg text-slate-700 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-400/50 focus:border-transparent transition-all duration-200 text-sm"
                      value={participant.phone}
                      onChange={(e) => handleParticipantChange(index, 'phone', e.target.value)}
                      placeholder="+1234567890"
                    />
                  </div>
                  
                  <div className="flex items-end">
                    {participants.length > 1 && (
                      <button
                        type="button"
                        onClick={() => removeParticipant(index)}
                        className="w-full px-3 py-2 text-red-600 border border-red-200 rounded-lg hover:bg-red-50 hover:border-red-300 transition-all duration-200 text-sm font-medium"
                      >
                        Remove
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-6 p-4 bg-gradient-to-r from-slate-100/80 to-blue-100/60 border border-slate-200/50 rounded-xl backdrop-blur-sm">
              <h4 className="text-sm font-semibold text-slate-700 mb-2 flex items-center">
                <FileText className="h-4 w-4 mr-2 text-indigo-500" />
                CSV Format Guide:
              </h4>
              <p className="text-xs text-slate-600">
                Upload a CSV file with columns: <code className="bg-white/80 px-1 py-0.5 rounded text-indigo-600 font-mono">name</code>, <code className="bg-white/80 px-1 py-0.5 rounded text-indigo-600 font-mono">email</code>, <code className="bg-white/80 px-1 py-0.5 rounded text-indigo-600 font-mono">phone</code> (optional)
              </p>
            </div>
          </div>

          {/* Certificate Preview */}
          <div className="glass-card backdrop-blur-md bg-white/90 rounded-2xl border border-white/20 shadow-xl p-8">
            <div className="flex items-center mb-8">
              <div className="p-3 bg-gradient-to-br from-purple-500 to-pink-600 rounded-xl text-white shadow-lg mr-4">
                <FileText className="h-6 w-6" />
              </div>
              <div>
                <h2 className="text-xl font-bold text-slate-800">Certificate Preview</h2>
                <p className="text-slate-600 text-sm">See how your certificates will look</p>
              </div>
            </div>

            <div className="certificate-preview">
              <div className="max-w-2xl mx-auto bg-gradient-to-br from-white via-blue-50/30 to-indigo-50/50 border-4 border-gradient-to-r border-indigo-500 rounded-2xl p-8 shadow-2xl backdrop-blur-sm">
                <div className="text-center">
                  <h1 className="text-4xl font-bold bg-gradient-to-r from-indigo-600 to-purple-600 bg-clip-text text-transparent mb-6">
                    CERTIFICATE OF ACHIEVEMENT
                  </h1>
                  <p className="text-slate-600 mb-6 text-lg">This is to certify that</p>
                  <h2 className="text-3xl font-bold text-slate-800 mb-6 border-b-2 border-indigo-200 pb-2 inline-block">
                    [Participant Name]
                  </h2>
                  <p className="text-slate-600 mb-4 text-lg">has successfully participated in</p>
                  <h3 className="text-2xl font-semibold bg-gradient-to-r from-indigo-600 to-purple-600 bg-clip-text text-transparent mb-8">
                    {formData.name || '[Event Name]'}
                  </h3>
                  
                  <div className="flex justify-between items-end mt-12">
                    <div className="text-left">
                      <p className="text-sm font-medium text-slate-600">Date:</p>
                      <p className="font-bold text-slate-800">
                        {formData.date ? new Date(formData.date).toLocaleDateString() : '[Event Date]'}
                      </p>
                    </div>
                    
                    <div className="text-center">
                      <div className="w-20 h-20 bg-gradient-to-br from-indigo-100 to-purple-100 border-2 border-indigo-300 rounded-xl flex items-center justify-center mb-2">
                        <span className="text-sm font-medium text-indigo-600">QR</span>
                      </div>
                      <p className="text-xs font-medium text-slate-600">Verify Certificate</p>
                    </div>
                    
                    <div className="text-right">
                      <p className="text-sm font-medium text-slate-600">Organized by:</p>
                      <p className="font-bold text-slate-800">{formData.organizer || '[Organizer]'}</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Submit Button */}
          <div className="flex flex-col sm:flex-row justify-end space-y-3 sm:space-y-0 sm:space-x-4 pt-6 border-t border-slate-200/50">
            <button
              type="button"
              onClick={() => navigate('/dashboard')}
              className="px-8 py-3 bg-white/80 border border-slate-200 text-slate-600 font-medium rounded-xl hover:bg-white hover:border-indigo-200 hover:text-indigo-600 transition-all duration-200 shadow-sm"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="px-8 py-3 bg-gradient-to-r from-indigo-500 to-purple-600 text-white font-bold rounded-xl hover:from-indigo-600 hover:to-purple-700 focus:outline-none focus:ring-2 focus:ring-indigo-400/50 disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-200 shadow-lg hover:shadow-xl transform hover:scale-105 disabled:transform-none flex items-center justify-center"
            >
              {loading ? (
                <>
                  <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white mr-2"></div>
                  Creating Event...
                </>
              ) : (
                'Create Event & Generate Certificates'
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default CreateEvent;