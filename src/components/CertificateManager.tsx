import React, { useState, useEffect } from 'react';
import { 
  Award, 
  Mail, 
  Users, 
  Calendar,
  Clock,
  CheckCircle,
  XCircle,
  AlertCircle,
  Play,
  Pause,
  RotateCcw,
  Eye,
  BarChart3,
  Search,
  Plus,
  FileText
} from 'lucide-react';
import { certificateTemplates } from '../lib/certificateGenerator';
import { certificateHistoryService, type CertificateBatch } from '../lib/certificateHistoryService';
import { emailService } from '../lib/emailService';

interface CertificateManagerProps {
  onCreateNew?: () => void;
}

const CertificateManager: React.FC<CertificateManagerProps> = ({ onCreateNew }) => {
  const [batches, setBatches] = useState<CertificateBatch[]>([]);
  const [selectedBatch, setSelectedBatch] = useState<CertificateBatch | null>(null);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterStatus, setFilterStatus] = useState<string>('all');
  const [showAnalytics, setShowAnalytics] = useState(false);
  const [emailQueue, setEmailQueue] = useState(emailService.getQueueStatus());

  // Load batches on component mount
  useEffect(() => {
    loadBatches();
    
    // Update email queue status periodically
    const interval = setInterval(() => {
      setEmailQueue(emailService.getQueueStatus());
    }, 2000);
    
    return () => clearInterval(interval);
  }, []);

  const loadBatches = async () => {
    try {
      setLoading(true);
      const userBatches = await certificateHistoryService.getUserBatches();
      setBatches(userBatches);
    } catch (error) {
      console.error('Failed to load batches:', error);
    } finally {
      setLoading(false);
    }
  };

  const getStatusColor = (status: CertificateBatch['status']) => {
    switch (status) {
      case 'completed': return 'text-green-600 bg-green-50 border-green-200';
      case 'generating': return 'text-blue-600 bg-blue-50 border-blue-200';
      case 'sending': return 'text-purple-600 bg-purple-50 border-purple-200';
      case 'failed': return 'text-red-600 bg-red-50 border-red-200';
      case 'paused': return 'text-yellow-600 bg-yellow-50 border-yellow-200';
      default: return 'text-gray-600 bg-gray-50 border-gray-200';
    }
  };

  const getStatusIcon = (status: CertificateBatch['status']) => {
    switch (status) {
      case 'completed': return <CheckCircle className="w-4 h-4" />;
      case 'generating': return <Clock className="w-4 h-4 animate-spin" />;
      case 'sending': return <Mail className="w-4 h-4" />;
      case 'failed': return <XCircle className="w-4 h-4" />;
      case 'paused': return <Pause className="w-4 h-4" />;
      default: return <AlertCircle className="w-4 h-4" />;
    }
  };

  const filteredBatches = batches.filter(batch => {
    const matchesSearch = batch.eventName.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesFilter = filterStatus === 'all' || batch.status === filterStatus;
    return matchesSearch && matchesFilter;
  });

  const handleBatchAction = async (batchId: string, action: 'pause' | 'resume' | 'cancel' | 'retry') => {
    try {
      switch (action) {
        case 'pause':
          await certificateHistoryService.pauseBatch(batchId);
          break;
        case 'resume':
          await certificateHistoryService.resumeBatch(batchId);
          break;
        case 'cancel':
          await certificateHistoryService.cancelBatch(batchId);
          break;
        case 'retry':
          await certificateHistoryService.retryFailedParticipants(batchId);
          break;
      }
      await loadBatches();
    } catch (error) {
      console.error(`Failed to ${action} batch:`, error);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-96">
        <div className="text-center">
          <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-gray-600">Loading certificates...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header Section */}
      <div className="bg-white/20 backdrop-blur-xl rounded-2xl border border-white/30 p-6">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h2 className="text-2xl font-bold text-white mb-2">Certificate Management</h2>
            <p className="text-white/80">Generate, send, and track certificates for your events</p>
          </div>
          <div className="flex gap-3">
            <button
              onClick={() => setShowAnalytics(!showAnalytics)}
              className="px-4 py-2 bg-white/20 border border-white/30 rounded-xl text-white hover:bg-white/30 transition-all duration-200 flex items-center gap-2"
            >
              <BarChart3 className="w-4 h-4" />
              Analytics
            </button>
            <button
              onClick={onCreateNew}
              className="px-6 py-2 bg-gradient-to-r from-purple-500 to-violet-600 text-white rounded-xl hover:from-purple-600 hover:to-violet-700 transition-all duration-200 flex items-center gap-2 shadow-lg"
            >
              <Plus className="w-4 h-4" />
              Create New
            </button>
          </div>
        </div>

        {/* Email Queue Status */}
        {(emailQueue.pending > 0 || emailQueue.processing > 0) && (
          <div className="bg-blue-500/20 border border-blue-500/30 rounded-xl p-4 mb-4">
            <div className="flex items-center gap-3">
              <Mail className="w-5 h-5 text-blue-400" />
              <div className="flex-1">
                <div className="flex items-center gap-4 text-sm text-blue-100">
                  <span>Email Queue: {emailQueue.pending} pending</span>
                  <span>{emailQueue.processing} processing</span>
                  {emailQueue.failed > 0 && (
                    <span className="text-red-300">{emailQueue.failed} failed</span>
                  )}
                </div>
                <div className="w-full bg-blue-800/50 rounded-full h-2 mt-2">
                  <div 
                    className="bg-blue-400 h-2 rounded-full transition-all duration-300"
                    style={{ 
                      width: `${emailQueue.total > 0 ? ((emailQueue.total - emailQueue.pending) / emailQueue.total) * 100 : 0}%` 
                    }}
                  ></div>
                </div>
              </div>
              {emailQueue.failed > 0 && (
                <button
                  onClick={() => emailService.retryFailedEmails()}
                  className="px-3 py-1 bg-red-500/20 border border-red-500/30 rounded-lg text-red-200 hover:bg-red-500/30 transition-colors text-sm"
                >
                  Retry Failed
                </button>
              )}
            </div>
          </div>
        )}

        {/* Search and Filter */}
        <div className="flex gap-4 mb-6">
          <div className="flex-1 relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-white/60 w-4 h-4" />
            <input
              type="text"
              placeholder="Search events..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-2 bg-white/10 border border-white/20 rounded-xl text-white placeholder-white/60 focus:outline-none focus:ring-2 focus:ring-purple-400 focus:border-transparent"
            />
          </div>
          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            className="px-4 py-2 bg-white/10 border border-white/20 rounded-xl text-white focus:outline-none focus:ring-2 focus:ring-purple-400"
          >
            <option value="all" className="bg-gray-800">All Status</option>
            <option value="creating" className="bg-gray-800">Creating</option>
            <option value="generating" className="bg-gray-800">Generating</option>
            <option value="sending" className="bg-gray-800">Sending</option>
            <option value="completed" className="bg-gray-800">Completed</option>
            <option value="failed" className="bg-gray-800">Failed</option>
            <option value="paused" className="bg-gray-800">Paused</option>
          </select>
        </div>
      </div>

      {/* Statistics Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        {[
          { 
            title: 'Total Batches', 
            value: batches.length.toString(), 
            icon: FileText, 
            color: 'from-blue-500 to-cyan-500' 
          },
          { 
            title: 'Total Certificates', 
            value: batches.reduce((sum, batch) => sum + batch.processedCount, 0).toString(), 
            icon: Award, 
            color: 'from-purple-500 to-violet-500' 
          },
          { 
            title: 'Emails Sent', 
            value: batches.reduce((sum, batch) => sum + batch.sentCount, 0).toString(), 
            icon: Mail, 
            color: 'from-green-500 to-emerald-500' 
          },
          { 
            title: 'Success Rate', 
            value: `${Math.round((batches.filter(b => b.status === 'completed').length / Math.max(batches.length, 1)) * 100)}%`, 
            icon: CheckCircle, 
            color: 'from-orange-500 to-red-500' 
          }
        ].map((stat, index) => (
          <div key={index} className="bg-white/15 backdrop-blur-xl rounded-xl border border-white/20 p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-white/80 text-sm">{stat.title}</p>
                <p className="text-2xl font-bold text-white mt-1">{stat.value}</p>
              </div>
              <div className={`p-3 rounded-xl bg-gradient-to-br ${stat.color} shadow-lg`}>
                <stat.icon className="w-5 h-5 text-white" />
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Batches List */}
      <div className="bg-white/15 backdrop-blur-xl rounded-2xl border border-white/20 overflow-hidden">
        <div className="p-6 border-b border-white/20">
          <h3 className="text-xl font-semibold text-white">Certificate Batches</h3>
        </div>
        
        <div className="overflow-x-auto">
          {filteredBatches.length === 0 ? (
            <div className="text-center py-12">
              <Award className="w-12 h-12 text-white/40 mx-auto mb-4" />
              <p className="text-white/80">No certificate batches found</p>
              <button
                onClick={onCreateNew}
                className="mt-4 px-6 py-2 bg-gradient-to-r from-purple-500 to-violet-600 text-white rounded-xl hover:from-purple-600 hover:to-violet-700 transition-all duration-200"
              >
                Create Your First Batch
              </button>
            </div>
          ) : (
            <table className="w-full">
              <thead>
                <tr className="border-b border-white/10">
                  <th className="text-left p-4 text-white/80 font-medium">Event</th>
                  <th className="text-left p-4 text-white/80 font-medium">Status</th>
                  <th className="text-left p-4 text-white/80 font-medium">Progress</th>
                  <th className="text-left p-4 text-white/80 font-medium">Participants</th>
                  <th className="text-left p-4 text-white/80 font-medium">Created</th>
                  <th className="text-left p-4 text-white/80 font-medium">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredBatches.map((batch) => (
                  <tr 
                    key={batch.id} 
                    className="border-b border-white/5 hover:bg-white/5 transition-colors cursor-pointer"
                    onClick={() => setSelectedBatch(batch)}
                  >
                    <td className="p-4">
                      <div>
                        <p className="text-white font-medium">{batch.eventName}</p>
                        <p className="text-white/60 text-sm">{batch.organizationName || 'No organization'}</p>
                      </div>
                    </td>
                    <td className="p-4">
                      <span className={`inline-flex items-center gap-2 px-3 py-1 rounded-full text-sm font-medium border ${getStatusColor(batch.status)}`}>
                        {getStatusIcon(batch.status)}
                        {batch.status.charAt(0).toUpperCase() + batch.status.slice(1)}
                      </span>
                    </td>
                    <td className="p-4">
                      <div className="w-full">
                        <div className="flex justify-between text-sm text-white/80 mb-1">
                          <span>{batch.processedCount}/{batch.totalParticipants}</span>
                          <span>{Math.round((batch.processedCount / batch.totalParticipants) * 100)}%</span>
                        </div>
                        <div className="w-full bg-white/20 rounded-full h-2">
                          <div 
                            className="bg-gradient-to-r from-purple-400 to-violet-400 h-2 rounded-full transition-all duration-300"
                            style={{ width: `${(batch.processedCount / batch.totalParticipants) * 100}%` }}
                          ></div>
                        </div>
                      </div>
                    </td>
                    <td className="p-4">
                      <div className="flex items-center gap-2 text-white/80">
                        <Users className="w-4 h-4" />
                        <span>{batch.totalParticipants}</span>
                      </div>
                    </td>
                    <td className="p-4">
                      <div className="flex items-center gap-2 text-white/80 text-sm">
                        <Calendar className="w-4 h-4" />
                        <span>{batch.createdAt.toLocaleDateString()}</span>
                      </div>
                    </td>
                    <td className="p-4">
                      <div className="flex items-center gap-2">
                        {batch.status === 'generating' && (
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              handleBatchAction(batch.id, 'pause');
                            }}
                            className="p-2 text-yellow-400 hover:bg-yellow-400/20 rounded-lg transition-colors"
                            title="Pause"
                          >
                            <Pause className="w-4 h-4" />
                          </button>
                        )}
                        
                        {batch.status === 'paused' && (
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              handleBatchAction(batch.id, 'resume');
                            }}
                            className="p-2 text-green-400 hover:bg-green-400/20 rounded-lg transition-colors"
                            title="Resume"
                          >
                            <Play className="w-4 h-4" />
                          </button>
                        )}
                        
                        {batch.failedCount > 0 && (
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              handleBatchAction(batch.id, 'retry');
                            }}
                            className="p-2 text-blue-400 hover:bg-blue-400/20 rounded-lg transition-colors"
                            title="Retry Failed"
                          >
                            <RotateCcw className="w-4 h-4" />
                          </button>
                        )}
                        
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedBatch(batch);
                          }}
                          className="p-2 text-white/60 hover:bg-white/10 rounded-lg transition-colors"
                          title="View Details"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* Batch Details Modal */}
      {selectedBatch && (
        <BatchDetailsModal 
          batch={selectedBatch} 
          onClose={() => setSelectedBatch(null)}
          onUpdate={loadBatches}
        />
      )}
    </div>
  );
};

// Batch Details Modal Component
interface BatchDetailsModalProps {
  batch: CertificateBatch;
  onClose: () => void;
  onUpdate: () => void;
}

const BatchDetailsModal: React.FC<BatchDetailsModalProps> = ({ batch, onClose }) => {
  const [activeTab, setActiveTab] = useState<'overview' | 'participants' | 'logs' | 'errors'>('overview');

  const getParticipantStatusColor = (status: string) => {
    switch (status) {
      case 'sent': return 'text-green-600 bg-green-50';
      case 'generated': return 'text-blue-600 bg-blue-50';
      case 'sending': return 'text-purple-600 bg-purple-50';
      case 'failed': return 'text-red-600 bg-red-50';
      default: return 'text-gray-600 bg-gray-50';
    }
  };

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl max-w-4xl w-full max-h-[90vh] overflow-hidden">
        {/* Modal Header */}
        <div className="bg-gradient-to-r from-purple-500 to-violet-600 p-6 text-white">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-2xl font-bold">{batch.eventName}</h3>
              <p className="opacity-90 mt-1">{batch.organizationName || 'Event Certificate Batch'}</p>
            </div>
            <button
              onClick={onClose}
              className="p-2 hover:bg-white/20 rounded-lg transition-colors"
            >
              <XCircle className="w-6 h-6" />
            </button>
          </div>
        </div>

        {/* Tab Navigation */}
        <div className="border-b border-gray-200">
          <nav className="flex space-x-8 px-6">
            {[
              { id: 'overview', label: 'Overview', icon: BarChart3 },
              { id: 'participants', label: 'Participants', icon: Users },
              { id: 'logs', label: 'Activity Logs', icon: FileText },
              { id: 'errors', label: 'Errors', icon: AlertCircle }
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as 'overview' | 'participants' | 'logs' | 'errors')}
                className={`flex items-center gap-2 py-4 px-2 border-b-2 font-medium text-sm transition-colors ${
                  activeTab === tab.id
                    ? 'border-purple-500 text-purple-600'
                    : 'border-transparent text-gray-500 hover:text-gray-700'
                }`}
              >
                <tab.icon className="w-4 h-4" />
                {tab.label}
                {tab.id === 'errors' && batch.errors.length > 0 && (
                  <span className="bg-red-100 text-red-800 text-xs px-2 py-1 rounded-full">
                    {batch.errors.length}
                  </span>
                )}
              </button>
            ))}
          </nav>
        </div>

        {/* Tab Content */}
        <div className="p-6 max-h-96 overflow-y-auto">
          {activeTab === 'overview' && (
            <div className="space-y-6">
              {/* Progress Overview */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div className="text-center p-4 bg-gray-50 rounded-lg">
                  <div className="text-2xl font-bold text-gray-900">{batch.totalParticipants}</div>
                  <div className="text-sm text-gray-600">Total Participants</div>
                </div>
                <div className="text-center p-4 bg-blue-50 rounded-lg">
                  <div className="text-2xl font-bold text-blue-600">{batch.processedCount}</div>
                  <div className="text-sm text-gray-600">Processed</div>
                </div>
                <div className="text-center p-4 bg-green-50 rounded-lg">
                  <div className="text-2xl font-bold text-green-600">{batch.sentCount}</div>
                  <div className="text-sm text-gray-600">Emails Sent</div>
                </div>
                <div className="text-center p-4 bg-red-50 rounded-lg">
                  <div className="text-2xl font-bold text-red-600">{batch.failedCount}</div>
                  <div className="text-sm text-gray-600">Failed</div>
                </div>
              </div>

              {/* Template Info */}
              <div className="bg-gray-50 rounded-lg p-4">
                <h4 className="font-medium text-gray-900 mb-2">Certificate Template</h4>
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-purple-400 to-violet-500"></div>
                  <div>
                    <p className="font-medium">{certificateTemplates.find(t => t.id === batch.templateId)?.name || 'Custom Template'}</p>
                    <p className="text-sm text-gray-600">Template ID: {batch.templateId}</p>
                  </div>
                </div>
              </div>

              {/* Timing Information */}
              <div className="bg-gray-50 rounded-lg p-4">
                <h4 className="font-medium text-gray-900 mb-3">Timing Information</h4>
                <div className="space-y-2 text-sm">
                  <div className="flex justify-between">
                    <span className="text-gray-600">Created:</span>
                    <span>{batch.createdAt.toLocaleString()}</span>
                  </div>
                  {batch.startedAt && (
                    <div className="flex justify-between">
                      <span className="text-gray-600">Started:</span>
                      <span>{batch.startedAt.toLocaleString()}</span>
                    </div>
                  )}
                  {batch.completedAt && (
                    <div className="flex justify-between">
                      <span className="text-gray-600">Completed:</span>
                      <span>{batch.completedAt.toLocaleString()}</span>
                    </div>
                  )}
                  {batch.estimatedCompletion && batch.status === 'generating' && (
                    <div className="flex justify-between">
                      <span className="text-gray-600">Estimated Completion:</span>
                      <span>{batch.estimatedCompletion.toLocaleString()}</span>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {activeTab === 'participants' && (
            <div className="space-y-4">
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="border-b border-gray-200">
                      <th className="text-left p-2 text-gray-600 font-medium">Name</th>
                      <th className="text-left p-2 text-gray-600 font-medium">Email</th>
                      <th className="text-left p-2 text-gray-600 font-medium">Status</th>
                      <th className="text-left p-2 text-gray-600 font-medium">Certificate #</th>
                      <th className="text-left p-2 text-gray-600 font-medium">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {batch.participants.map((participant) => (
                      <tr key={participant.id} className="border-b border-gray-100">
                        <td className="p-2 font-medium">{participant.name}</td>
                        <td className="p-2 text-gray-600">{participant.email}</td>
                        <td className="p-2">
                          <span className={`px-2 py-1 rounded-full text-xs font-medium ${getParticipantStatusColor(participant.status)}`}>
                            {participant.status}
                          </span>
                        </td>
                        <td className="p-2 text-gray-600 text-sm">{participant.certificateNumber || '-'}</td>
                        <td className="p-2">
                          <div className="flex items-center gap-1">
                            {participant.certificateUrl && (
                              <a
                                href={participant.certificateUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="p-1 text-blue-600 hover:bg-blue-50 rounded transition-colors"
                                title="View Certificate"
                              >
                                <Eye className="w-4 h-4" />
                              </a>
                            )}
                            {participant.status === 'failed' && (
                              <button
                                className="p-1 text-orange-600 hover:bg-orange-50 rounded transition-colors"
                                title="Retry"
                              >
                                <RotateCcw className="w-4 h-4" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {activeTab === 'logs' && (
            <div className="space-y-3">
              {batch.logs.length === 0 ? (
                <p className="text-gray-500 text-center py-8">No activity logs yet</p>
              ) : (
                batch.logs.map((log) => (
                  <div key={log.id} className="flex items-start gap-3 p-3 bg-gray-50 rounded-lg">
                    <div className={`p-1 rounded-full mt-1 ${
                      log.type === 'error' ? 'bg-red-100 text-red-600' :
                      log.type === 'warning' ? 'bg-yellow-100 text-yellow-600' :
                      log.type === 'success' ? 'bg-green-100 text-green-600' :
                      'bg-blue-100 text-blue-600'
                    }`}>
                      {log.type === 'error' ? <XCircle className="w-4 h-4" /> :
                       log.type === 'warning' ? <AlertCircle className="w-4 h-4" /> :
                       log.type === 'success' ? <CheckCircle className="w-4 h-4" /> :
                       <FileText className="w-4 h-4" />}
                    </div>
                    <div className="flex-1">
                      <p className="text-gray-900">{log.message}</p>
                      <p className="text-xs text-gray-500 mt-1">{log.timestamp.toLocaleString()}</p>
                      {log.details && (
                        <pre className="text-xs bg-gray-100 p-2 rounded mt-2 overflow-x-auto">
                          {JSON.stringify(log.details, null, 2)}
                        </pre>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {activeTab === 'errors' && (
            <div className="space-y-3">
              {batch.errors.length === 0 ? (
                <div className="text-center py-8">
                  <CheckCircle className="w-12 h-12 text-green-500 mx-auto mb-3" />
                  <p className="text-gray-500">No errors recorded</p>
                </div>
              ) : (
                batch.errors.map((error) => (
                  <div key={error.id} className="border border-red-200 bg-red-50 rounded-lg p-4">
                    <div className="flex items-start gap-3">
                      <XCircle className="w-5 h-5 text-red-500 mt-0.5" />
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-1">
                          <span className="font-medium text-red-900">{error.type.toUpperCase()}</span>
                          {error.participantName && (
                            <span className="text-red-700">- {error.participantName}</span>
                          )}
                        </div>
                        <p className="text-red-800">{error.message}</p>
                        <p className="text-xs text-red-600 mt-1">{error.timestamp.toLocaleString()}</p>
                        {error.resolved && error.resolution && (
                          <div className="mt-2 p-2 bg-green-100 border border-green-200 rounded text-sm text-green-800">
                            <strong>Resolved:</strong> {error.resolution}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default CertificateManager;