import React, { useState, useRef } from 'react';
import { 
  Upload, 
  Eye, 
  Mail, 
  Users,
  Calendar,
  Award,
  CheckCircle,
  AlertCircle,
  Trash2,
  Plus
} from 'lucide-react';
import { 
  batchGenerateCertificates,
  previewCertificate,
  certificateTemplates,
  type CertificateData
} from '../lib/certificateGenerator';
import { emailService } from '../lib/emailService';
import { certificateHistoryService } from '../lib/certificateHistoryService';

interface CertificateCreatorProps {
  onComplete?: (batchId: string) => void;
}

interface ParticipantData {
  id: string;
  name: string;
  email: string;
  customData?: Record<string, string>;
}

const CertificateCreator: React.FC<CertificateCreatorProps> = ({ onComplete }) => {
  const [currentStep, setCurrentStep] = useState(0);
  const [eventDetails, setEventDetails] = useState({
    eventName: '',
    eventDate: '',
    organizerName: '',
    organizerTitle: '',
    organizationName: '',
    description: 'participation'
  });
  const [participants, setParticipants] = useState<ParticipantData[]>([]);
  const [selectedTemplate, setSelectedTemplate] = useState<string>('professional-purple');
  const [emailSettings, setEmailSettings] = useState({
    enabled: true,
    delayBetweenEmails: 2000,
    maxRetries: 3,
    customSubject: '',
    customMessage: ''
  });
  const [processing, setProcessing] = useState(false);
  const [progress, setProgress] = useState({ current: 0, total: 0, message: '' });
  const fileInputRef = useRef<HTMLInputElement>(null);

  const steps = [
    { title: 'Event Details', description: 'Basic event information' },
    { title: 'Participants', description: 'Add participant list' },
    { title: 'Template', description: 'Choose certificate design' },
    { title: 'Email Settings', description: 'Configure email delivery' },
    { title: 'Generate', description: 'Create and send certificates' }
  ];

  // Add single participant
  const addParticipant = () => {
    setParticipants([
      ...participants,
      { id: Date.now().toString(), name: '', email: '' }
    ]);
  };

  // Remove participant
  const removeParticipant = (id: string) => {
    setParticipants(participants.filter(p => p.id !== id));
  };

  // Update participant
  const updateParticipant = (id: string, field: keyof ParticipantData, value: string) => {
    setParticipants(participants.map(p => 
      p.id === id ? { ...p, [field]: value } : p
    ));
  };

  // Handle CSV upload
  const handleCSVUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (e) => {
      const csv = e.target?.result as string;
      const lines = csv.split('\n');
      const headers = lines[0].split(',').map(h => h.trim().toLowerCase());
      
      const nameIndex = headers.findIndex(h => h.includes('name'));
      const emailIndex = headers.findIndex(h => h.includes('email'));
      
      if (nameIndex === -1 || emailIndex === -1) {
        alert('CSV must contain "name" and "email" columns');
        return;
      }

      const newParticipants: ParticipantData[] = [];
      
      for (let i = 1; i < lines.length; i++) {
        const columns = lines[i].split(',').map(c => c.trim());
        if (columns.length >= Math.max(nameIndex, emailIndex) + 1) {
          newParticipants.push({
            id: Date.now().toString() + i,
            name: columns[nameIndex],
            email: columns[emailIndex]
          });
        }
      }
      
      setParticipants(prev => [...prev, ...newParticipants]);
    };
    
    reader.readAsText(file);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  // Generate preview
  const generatePreview = () => {
    if (participants.length === 0) return '';
    
    const sampleData: CertificateData = {
      participantName: participants[0].name || 'John Doe',
      eventName: eventDetails.eventName || 'Sample Event',
      eventDate: eventDetails.eventDate || new Date().toLocaleDateString(),
      organizerName: eventDetails.organizerName || 'Event Organizer',
      organizerTitle: eventDetails.organizerTitle,
      organizationName: eventDetails.organizationName,
      description: eventDetails.description,
      certificateNumber: 'CERT-PREVIEW-001',
      issueDate: new Date().toLocaleDateString()
    };
    
    return previewCertificate(sampleData, selectedTemplate);
  };

  // Start certificate generation
  const startGeneration = async () => {
    setProcessing(true);
    setProgress({ current: 0, total: participants.length, message: 'Starting generation...' });

    try {
      // Create batch in history service
      const batchId = await certificateHistoryService.createBatch(
        eventDetails.eventName,
        participants.map(p => ({
          name: p.name,
          email: p.email,
          customData: p.customData
        })),
        selectedTemplate,
        {
          enabled: emailSettings.enabled,
          delayBetweenEmails: emailSettings.delayBetweenEmails,
          maxRetries: emailSettings.maxRetries
        }
      );

      // Update batch status to generating
      await certificateHistoryService.updateBatchStatus(batchId, 'generating');

      // Prepare certificate data for all participants
      const certificateDataArray = participants.map(participant => ({
        participantName: participant.name,
        eventName: eventDetails.eventName,
        eventDate: eventDetails.eventDate,
        organizerName: eventDetails.organizerName,
        organizerTitle: eventDetails.organizerTitle,
        organizationName: eventDetails.organizationName,
        description: eventDetails.description
      }));

      // Generate certificates in batch
      setProgress(prev => ({ ...prev, message: 'Generating certificates...' }));
      
      const certificates = await batchGenerateCertificates(
        certificateDataArray,
        selectedTemplate,
        (current, total) => {
          setProgress({ current, total, message: `Generated ${current}/${total} certificates` });
        }
      );

      // Update participants with certificate data
      for (let i = 0; i < certificates.length; i++) {
        const cert = certificates[i];
        const participant = participants[i];
        
        await certificateHistoryService.updateParticipantStatus(
          batchId,
          participant.id,
          'generated',
          {
            certificateNumber: cert.certificateNumber
          }
        );
      }

      // Send emails if enabled
      if (emailSettings.enabled) {
        setProgress(prev => ({ ...prev, message: 'Queuing emails...' }));
        
        await certificateHistoryService.updateBatchStatus(batchId, 'sending');
        
        const emailData = certificates.map((cert, index) => ({
          to: participants[index].email,
          participantName: cert.participantName,
          certificateBlob: cert.pdf,
          certificateData: {
            participantName: cert.participantName,
            eventName: eventDetails.eventName,
            eventDate: eventDetails.eventDate,
            organizerName: eventDetails.organizerName,
            organizationName: eventDetails.organizationName,
            certificateNumber: cert.certificateNumber,
            issueDate: new Date().toLocaleDateString()
          }
        }));

        await emailService.batchAddToQueue(
          emailData,
          'certificate-delivery',
          emailSettings.delayBetweenEmails
        );

        // Update batch status to completed
        await certificateHistoryService.updateBatchStatus(batchId, 'completed');
        
        setProgress({ 
          current: certificates.length, 
          total: certificates.length, 
          message: 'Certificates generated and emails queued successfully!' 
        });
      } else {
        await certificateHistoryService.updateBatchStatus(batchId, 'completed');
        
        setProgress({ 
          current: certificates.length, 
          total: certificates.length, 
          message: 'Certificates generated successfully!' 
        });
      }

      if (onComplete) {
        onComplete(batchId);
      }

    } catch (error) {
      console.error('Certificate generation failed:', error);
      setProgress(prev => ({ 
        ...prev, 
        message: 'Generation failed: ' + (error instanceof Error ? error.message : 'Unknown error')
      }));
    } finally {
      setTimeout(() => {
        setProcessing(false);
      }, 2000);
    }
  };

  const canProceed = () => {
    switch (currentStep) {
      case 0: return eventDetails.eventName && eventDetails.eventDate && eventDetails.organizerName;
      case 1: return participants.length > 0 && participants.every(p => p.name && p.email);
      case 2: return selectedTemplate;
      case 3: return true;
      default: return false;
    }
  };

  if (processing) {
    return (
      <div className="bg-white/20 backdrop-blur-xl rounded-2xl border border-white/30 p-8">
        <div className="text-center">
          <div className="w-16 h-16 border-4 border-purple-500 border-t-transparent rounded-full animate-spin mx-auto mb-6"></div>
          <h2 className="text-2xl font-bold text-white mb-4">Generating Certificates</h2>
          <p className="text-white/80 mb-6">{progress.message}</p>
          
          {progress.total > 0 && (
            <div className="w-full max-w-md mx-auto">
              <div className="flex justify-between text-sm text-white/80 mb-2">
                <span>Progress</span>
                <span>{progress.current}/{progress.total}</span>
              </div>
              <div className="w-full bg-white/20 rounded-full h-3">
                <div 
                  className="bg-gradient-to-r from-purple-400 to-violet-400 h-3 rounded-full transition-all duration-300"
                  style={{ width: `${(progress.current / progress.total) * 100}%` }}
                ></div>
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Progress Steps */}
      <div className="bg-white/20 backdrop-blur-xl rounded-2xl border border-white/30 p-6">
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-2xl font-bold text-white">Create Certificates</h2>
        </div>
        
        <div className="flex items-center space-x-4 mb-8 overflow-x-auto pb-2">
          {steps.map((step, index) => (
            <div key={index} className="flex items-center space-x-4 min-w-0 flex-shrink-0">
              <div className="flex items-center space-x-3">
                <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-medium transition-colors ${
                  index <= currentStep 
                    ? 'bg-purple-500 text-white' 
                    : 'bg-white/20 text-white/60'
                }`}>
                  {index < currentStep ? <CheckCircle className="w-4 h-4" /> : index + 1}
                </div>
                <div className="hidden md:block">
                  <div className={`font-medium transition-colors ${
                    index <= currentStep ? 'text-white' : 'text-white/60'
                  }`}>
                    {step.title}
                  </div>
                  <div className="text-xs text-white/60">{step.description}</div>
                </div>
              </div>
              {index < steps.length - 1 && (
                <div className={`w-8 h-px transition-colors ${
                  index < currentStep ? 'bg-purple-400' : 'bg-white/20'
                }`}></div>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Step Content */}
      <div className="bg-white/15 backdrop-blur-xl rounded-2xl border border-white/20 p-6">
        {/* Step 0: Event Details */}
        {currentStep === 0 && (
          <div className="space-y-6">
            <div>
              <h3 className="text-xl font-semibold text-white mb-4">Event Information</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <label className="block text-white/80 text-sm font-medium mb-2">Event Name *</label>
                  <input
                    type="text"
                    value={eventDetails.eventName}
                    onChange={(e) => setEventDetails(prev => ({ ...prev, eventName: e.target.value }))}
                    className="w-full px-4 py-2 bg-white/10 border border-white/20 rounded-xl text-white placeholder-white/60 focus:outline-none focus:ring-2 focus:ring-purple-400"
                    placeholder="Enter event name"
                  />
                </div>
                
                <div>
                  <label className="block text-white/80 text-sm font-medium mb-2">Event Date *</label>
                  <input
                    type="date"
                    value={eventDetails.eventDate}
                    onChange={(e) => setEventDetails(prev => ({ ...prev, eventDate: e.target.value }))}
                    className="w-full px-4 py-2 bg-white/10 border border-white/20 rounded-xl text-white focus:outline-none focus:ring-2 focus:ring-purple-400"
                  />
                </div>
                
                <div>
                  <label className="block text-white/80 text-sm font-medium mb-2">Organizer Name *</label>
                  <input
                    type="text"
                    value={eventDetails.organizerName}
                    onChange={(e) => setEventDetails(prev => ({ ...prev, organizerName: e.target.value }))}
                    className="w-full px-4 py-2 bg-white/10 border border-white/20 rounded-xl text-white placeholder-white/60 focus:outline-none focus:ring-2 focus:ring-purple-400"
                    placeholder="Your name"
                  />
                </div>
                
                <div>
                  <label className="block text-white/80 text-sm font-medium mb-2">Organizer Title</label>
                  <input
                    type="text"
                    value={eventDetails.organizerTitle}
                    onChange={(e) => setEventDetails(prev => ({ ...prev, organizerTitle: e.target.value }))}
                    className="w-full px-4 py-2 bg-white/10 border border-white/20 rounded-xl text-white placeholder-white/60 focus:outline-none focus:ring-2 focus:ring-purple-400"
                    placeholder="Event Organizer"
                  />
                </div>
                
                <div>
                  <label className="block text-white/80 text-sm font-medium mb-2">Organization</label>
                  <input
                    type="text"
                    value={eventDetails.organizationName}
                    onChange={(e) => setEventDetails(prev => ({ ...prev, organizationName: e.target.value }))}
                    className="w-full px-4 py-2 bg-white/10 border border-white/20 rounded-xl text-white placeholder-white/60 focus:outline-none focus:ring-2 focus:ring-purple-400"
                    placeholder="Organization name"
                  />
                </div>
                
                <div>
                  <label className="block text-white/80 text-sm font-medium mb-2">Certificate Description</label>
                  <select
                    value={eventDetails.description}
                    onChange={(e) => setEventDetails(prev => ({ ...prev, description: e.target.value }))}
                    className="w-full px-4 py-2 bg-white/10 border border-white/20 rounded-xl text-white focus:outline-none focus:ring-2 focus:ring-purple-400"
                  >
                    <option value="participation" className="bg-gray-800">Participation</option>
                    <option value="completion" className="bg-gray-800">Completion</option>
                    <option value="achievement" className="bg-gray-800">Achievement</option>
                    <option value="excellence" className="bg-gray-800">Excellence</option>
                    <option value="recognition" className="bg-gray-800">Recognition</option>
                  </select>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Step 1: Participants */}
        {currentStep === 1 && (
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <h3 className="text-xl font-semibold text-white">Participants</h3>
              <div className="flex gap-3">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".csv"
                  onChange={handleCSVUpload}
                  className="hidden"
                />
                <button
                  onClick={() => fileInputRef.current?.click()}
                  className="px-4 py-2 bg-white/20 border border-white/30 rounded-xl text-white hover:bg-white/30 transition-colors flex items-center gap-2"
                >
                  <Upload className="w-4 h-4" />
                  Import CSV
                </button>
                <button
                  onClick={addParticipant}
                  className="px-4 py-2 bg-purple-500 text-white rounded-xl hover:bg-purple-600 transition-colors flex items-center gap-2"
                >
                  <Plus className="w-4 h-4" />
                  Add Participant
                </button>
              </div>
            </div>
            
            {participants.length === 0 ? (
              <div className="text-center py-12">
                <Users className="w-12 h-12 text-white/40 mx-auto mb-4" />
                <p className="text-white/80 mb-4">No participants added yet</p>
                <button
                  onClick={addParticipant}
                  className="px-6 py-2 bg-purple-500 text-white rounded-xl hover:bg-purple-600 transition-colors"
                >
                  Add First Participant
                </button>
              </div>
            ) : (
              <div className="space-y-3 max-h-96 overflow-y-auto">
                {participants.map((participant) => (
                  <div key={participant.id} className="flex items-center gap-4 p-4 bg-white/10 rounded-xl">
                    <div className="flex-1 grid grid-cols-1 md:grid-cols-2 gap-4">
                      <input
                        type="text"
                        placeholder="Participant name"
                        value={participant.name}
                        onChange={(e) => updateParticipant(participant.id, 'name', e.target.value)}
                        className="px-3 py-2 bg-white/10 border border-white/20 rounded-lg text-white placeholder-white/60 focus:outline-none focus:ring-2 focus:ring-purple-400"
                      />
                      <input
                        type="email"
                        placeholder="Email address"
                        value={participant.email}
                        onChange={(e) => updateParticipant(participant.id, 'email', e.target.value)}
                        className="px-3 py-2 bg-white/10 border border-white/20 rounded-lg text-white placeholder-white/60 focus:outline-none focus:ring-2 focus:ring-purple-400"
                      />
                    </div>
                    <button
                      onClick={() => removeParticipant(participant.id)}
                      className="p-2 text-red-400 hover:bg-red-400/20 rounded-lg transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Step 2: Template Selection */}
        {currentStep === 2 && (
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <h3 className="text-xl font-semibold text-white">Choose Template</h3>
              <button
                className="px-4 py-2 bg-white/20 border border-white/30 rounded-xl text-white hover:bg-white/30 transition-colors flex items-center gap-2"
              >
                <Eye className="w-4 h-4" />
                Preview
              </button>
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {certificateTemplates.map((template) => (
                <div
                  key={template.id}
                  onClick={() => setSelectedTemplate(template.id)}
                  className={`p-4 rounded-xl border-2 cursor-pointer transition-all ${
                    selectedTemplate === template.id
                      ? 'border-purple-400 bg-purple-500/20'
                      : 'border-white/20 bg-white/10 hover:border-white/30'
                  }`}
                >
                  <div className="flex items-center gap-3 mb-3">
                    <div 
                      className="w-4 h-4 rounded-full"
                      style={{ backgroundColor: template.primaryColor }}
                    ></div>
                    <h4 className="text-white font-medium">{template.name}</h4>
                  </div>
                  
                  <div className="space-y-2 text-sm text-white/70">
                    <div className="flex justify-between">
                      <span>Style:</span>
                      <span className="capitalize">{template.borderStyle}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Layout:</span>
                      <span className="capitalize">{template.layout}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Font:</span>
                      <span className="capitalize">{template.fontFamily}</span>
                    </div>
                  </div>
                  
                  <div className="mt-3 p-2 bg-black/20 rounded-lg">
                    <div className="flex gap-1">
                      <div 
                        className="w-3 h-3 rounded"
                        style={{ backgroundColor: template.primaryColor }}
                      ></div>
                      <div 
                        className="w-3 h-3 rounded"
                        style={{ backgroundColor: template.secondaryColor }}
                      ></div>
                      <div 
                        className="w-3 h-3 rounded"
                        style={{ backgroundColor: template.accentColor }}
                      ></div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
            
            {/* Template Preview */}
            {selectedTemplate && participants.length > 0 && (
              <div className="mt-6">
                <h4 className="text-white font-medium mb-3">Preview</h4>
                <div className="bg-white rounded-lg p-4 max-h-96 overflow-auto">
                  <div 
                    dangerouslySetInnerHTML={{ __html: generatePreview() }}
                    className="transform scale-50 origin-top-left"
                    style={{ width: '200%', height: '200%' }}
                  />
                </div>
              </div>
            )}
          </div>
        )}

        {/* Step 3: Email Settings */}
        {currentStep === 3 && (
          <div className="space-y-6">
            <h3 className="text-xl font-semibold text-white">Email Settings</h3>
            
            <div className="space-y-4">
              <div className="flex items-center gap-3">
                <input
                  type="checkbox"
                  id="emailEnabled"
                  checked={emailSettings.enabled}
                  onChange={(e) => setEmailSettings(prev => ({ ...prev, enabled: e.target.checked }))}
                  className="w-4 h-4 text-purple-500 bg-white/10 border-white/20 rounded focus:ring-purple-400"
                />
                <label htmlFor="emailEnabled" className="text-white">
                  Send certificates via email
                </label>
              </div>
              
              {emailSettings.enabled && (
                <div className="space-y-4 ml-6">
                  <div>
                    <label className="block text-white/80 text-sm font-medium mb-2">
                      Delay between emails (milliseconds)
                    </label>
                    <input
                      type="number"
                      value={emailSettings.delayBetweenEmails}
                      onChange={(e) => setEmailSettings(prev => ({ ...prev, delayBetweenEmails: parseInt(e.target.value) }))}
                      className="w-full px-4 py-2 bg-white/10 border border-white/20 rounded-xl text-white focus:outline-none focus:ring-2 focus:ring-purple-400"
                      min="1000"
                      step="1000"
                    />
                    <p className="text-white/60 text-xs mt-1">Recommended: 2000ms to avoid rate limiting</p>
                  </div>
                  
                  <div>
                    <label className="block text-white/80 text-sm font-medium mb-2">
                      Max retry attempts
                    </label>
                    <input
                      type="number"
                      value={emailSettings.maxRetries}
                      onChange={(e) => setEmailSettings(prev => ({ ...prev, maxRetries: parseInt(e.target.value) }))}
                      className="w-full px-4 py-2 bg-white/10 border border-white/20 rounded-xl text-white focus:outline-none focus:ring-2 focus:ring-purple-400"
                      min="1"
                      max="5"
                    />
                  </div>
                </div>
              )}
            </div>
            
            <div className="bg-blue-500/20 border border-blue-500/30 rounded-xl p-4">
              <div className="flex items-start gap-3">
                <AlertCircle className="w-5 h-5 text-blue-400 mt-0.5" />
                <div className="text-blue-100">
                  <p className="font-medium mb-1">Email Configuration Required</p>
                  <p className="text-sm">
                    To send emails, you need to configure your SMTP settings in the dashboard. 
                    Certificates will be generated and can be downloaded manually if email is not configured.
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Step 4: Generate */}
        {currentStep === 4 && (
          <div className="space-y-6">
            <h3 className="text-xl font-semibold text-white">Review & Generate</h3>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-4">
                <div className="bg-white/10 rounded-xl p-4">
                  <h4 className="text-white font-medium mb-3 flex items-center gap-2">
                    <Calendar className="w-4 h-4" />
                    Event Details
                  </h4>
                  <div className="space-y-2 text-sm text-white/80">
                    <div className="flex justify-between">
                      <span>Event:</span>
                      <span className="text-white">{eventDetails.eventName}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Date:</span>
                      <span className="text-white">{eventDetails.eventDate}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Organizer:</span>
                      <span className="text-white">{eventDetails.organizerName}</span>
                    </div>
                  </div>
                </div>
                
                <div className="bg-white/10 rounded-xl p-4">
                  <h4 className="text-white font-medium mb-3 flex items-center gap-2">
                    <Users className="w-4 h-4" />
                    Participants
                  </h4>
                  <div className="text-sm text-white/80">
                    <p>Total: <span className="text-white font-medium">{participants.length}</span></p>
                  </div>
                </div>
              </div>
              
              <div className="space-y-4">
                <div className="bg-white/10 rounded-xl p-4">
                  <h4 className="text-white font-medium mb-3 flex items-center gap-2">
                    <Award className="w-4 h-4" />
                    Template
                  </h4>
                  <div className="text-sm text-white/80">
                    <p>{certificateTemplates.find(t => t.id === selectedTemplate)?.name}</p>
                  </div>
                </div>
                
                <div className="bg-white/10 rounded-xl p-4">
                  <h4 className="text-white font-medium mb-3 flex items-center gap-2">
                    <Mail className="w-4 h-4" />
                    Email Settings
                  </h4>
                  <div className="text-sm text-white/80">
                    <p>Email delivery: <span className="text-white">{emailSettings.enabled ? 'Enabled' : 'Disabled'}</span></p>
                    {emailSettings.enabled && (
                      <p>Delay: <span className="text-white">{emailSettings.delayBetweenEmails}ms</span></p>
                    )}
                  </div>
                </div>
              </div>
            </div>
            
            <div className="text-center">
              <button
                onClick={startGeneration}
                className="px-8 py-3 bg-gradient-to-r from-purple-500 to-violet-600 text-white rounded-xl hover:from-purple-600 hover:to-violet-700 transition-all duration-200 font-medium shadow-lg"
              >
                Generate {participants.length} Certificate{participants.length !== 1 ? 's' : ''}
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Navigation */}
      <div className="flex justify-between">
        <button
          onClick={() => setCurrentStep(Math.max(0, currentStep - 1))}
          disabled={currentStep === 0}
          className="px-6 py-2 bg-white/20 border border-white/30 rounded-xl text-white hover:bg-white/30 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
        >
          Previous
        </button>
        
        <button
          onClick={() => setCurrentStep(Math.min(steps.length - 1, currentStep + 1))}
          disabled={currentStep === steps.length - 1 || !canProceed()}
          className="px-6 py-2 bg-purple-500 text-white rounded-xl hover:bg-purple-600 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {currentStep === steps.length - 1 ? 'Generate' : 'Next'}
        </button>
      </div>
    </div>
  );
};

export default CertificateCreator;