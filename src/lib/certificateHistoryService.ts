import { 
  collection, 
  doc, 
  addDoc, 
  updateDoc, 
  getDocs, 
  getDoc,
  query, 
  where, 
  orderBy, 
  limit,
  startAfter,
  Timestamp,
  increment,
  arrayUnion,
  serverTimestamp
} from 'firebase/firestore';
import { auth, db, safeFirestoreOperation } from './firebase';


// Certificate batch interface
export interface CertificateBatch {
  id: string;
  eventName: string;
  organizerId: string;
  organizerName: string;
  organizationName?: string;
  templateId: string;
  status: 'creating' | 'generating' | 'sending' | 'completed' | 'failed' | 'paused';
  totalParticipants: number;
  processedCount: number;
  sentCount: number;
  failedCount: number;
  createdAt: Date;
  startedAt?: Date;
  completedAt?: Date;
  estimatedCompletion?: Date;
  processingRate: number; // certificates per minute
  emailConfig?: {
    enabled: boolean;
    delayBetweenEmails: number;
    maxRetries: number;
  };
  participants: CertificateParticipant[];
  errors: CertificateError[];
  logs: CertificateLog[];
}

// Individual certificate participant
export interface CertificateParticipant {
  id: string;
  name: string;
  email: string;
  status: 'pending' | 'generating' | 'generated' | 'sending' | 'sent' | 'failed';
  certificateNumber?: string;
  certificateUrl?: string;
  generatedAt?: Date;
  sentAt?: Date;
  attempts: number;
  lastError?: string;
  customData?: Record<string, string>; // Custom fields like department, position, etc.
}

// Certificate error tracking
export interface CertificateError {
  id: string;
  participantId?: string;
  participantName?: string;
  type: 'generation' | 'email' | 'upload' | 'validation';
  message: string;
  timestamp: Date;
  resolved: boolean;
  resolution?: string;
}

// Certificate processing log
export interface CertificateLog {
  id: string;
  timestamp: Date;
  type: 'info' | 'warning' | 'error' | 'success';
  message: string;
  details?: Record<string, string | number | boolean>;
}

// Certificate analytics
export interface CertificateAnalytics {
  organizerId: string;
  totalCertificatesGenerated: number;
  totalBatches: number;
  totalParticipants: number;
  averageProcessingTime: number; // in minutes
  successRate: number; // percentage
  mostUsedTemplate: string;
  monthlyStats: {
    month: string;
    certificatesGenerated: number;
    batchesCreated: number;
  }[];
  recentActivity: {
    date: Date;
    action: string;
    details: string;
  }[];
}

// Certificate history service
export class CertificateHistoryService {
  private readonly BATCH_COLLECTION = 'certificate_batches';
  private readonly ANALYTICS_COLLECTION = 'certificate_analytics';
  
  // Create new certificate batch
  async createBatch(
    eventName: string,
    participants: Omit<CertificateParticipant, 'id' | 'status' | 'attempts'>[],
    templateId: string,
    emailConfig?: CertificateBatch['emailConfig']
  ): Promise<string> {
    if (!auth.currentUser) {
      throw new Error('User must be authenticated');
    }
    
    const batchData: Omit<CertificateBatch, 'id'> = {
      eventName,
      organizerId: auth.currentUser.uid,
      organizerName: auth.currentUser.displayName || 'Unknown',
      organizationName: auth.currentUser.email?.split('@')[1] || undefined,
      templateId,
      status: 'creating',
      totalParticipants: participants.length,
      processedCount: 0,
      sentCount: 0,
      failedCount: 0,
      createdAt: new Date(),
      processingRate: 0,
      emailConfig: emailConfig || {
        enabled: true,
        delayBetweenEmails: 2000,
        maxRetries: 3
      },
      participants: participants.map((p, index) => ({
        ...p,
        id: `participant_${Date.now()}_${index}`,
        status: 'pending',
        attempts: 0
      })),
      errors: [],
      logs: [{
        id: `log_${Date.now()}`,
        timestamp: new Date(),
        type: 'info',
        message: `Batch created with ${participants.length} participants`,
        details: { eventName, templateId }
      }]
    };
    
    const result = await safeFirestoreOperation(async () => {
      const docRef = await addDoc(collection(db, this.BATCH_COLLECTION), {
        ...batchData,
        createdAt: Timestamp.fromDate(batchData.createdAt),
        participants: batchData.participants,
        errors: [],
        logs: batchData.logs.map(log => ({
          ...log,
          timestamp: Timestamp.fromDate(log.timestamp)
        }))
      });
      return docRef.id;
    });
    
    if (!result) {
      throw new Error('Failed to create certificate batch');
    }
    
    // Update analytics
    await this.updateAnalytics(auth.currentUser.uid, {
      batchesCreated: 1,
      participantsAdded: participants.length
    });
    
    return result;
  }
  
  // Get batch by ID
  async getBatch(batchId: string): Promise<CertificateBatch | null> {
    const result = await safeFirestoreOperation(async () => {
      const docRef = doc(db, this.BATCH_COLLECTION, batchId);
      const docSnap = await getDoc(docRef);
      
      if (!docSnap.exists()) {
        return null;
      }
      
      const data = docSnap.data();
      return {
        ...data,
        id: docSnap.id,
        createdAt: data.createdAt?.toDate() || new Date(),
        startedAt: data.startedAt?.toDate(),
        completedAt: data.completedAt?.toDate(),
        estimatedCompletion: data.estimatedCompletion?.toDate(),
        participants: data.participants?.map((p: any) => ({
          ...p,
          generatedAt: p.generatedAt?.toDate(),
          sentAt: p.sentAt?.toDate()
        })) || [],
        errors: data.errors?.map((e: any) => ({
          ...e,
          timestamp: e.timestamp?.toDate() || new Date()
        })) || [],
        logs: data.logs?.map((l: any) => ({
          ...l,
          timestamp: l.timestamp?.toDate() || new Date()
        })) || []
      } as CertificateBatch;
    });
    
    return result || null;
  }
  
  // Get all batches for current user
  async getUserBatches(
    userId?: string,
    pageSize: number = 20,
    lastBatch?: CertificateBatch
  ): Promise<CertificateBatch[]> {
    const targetUserId = userId || auth.currentUser?.uid;
    if (!targetUserId) {
      throw new Error('User ID required');
    }
    
    const result = await safeFirestoreOperation(async () => {
      let q = query(
        collection(db, this.BATCH_COLLECTION),
        where('organizerId', '==', targetUserId),
        orderBy('createdAt', 'desc'),
        limit(pageSize)
      );
      
      if (lastBatch) {
        q = query(q, startAfter(Timestamp.fromDate(lastBatch.createdAt)));
      }
      
      const querySnapshot = await getDocs(q);
      return querySnapshot.docs.map(doc => {
        const data = doc.data();
        return {
          ...data,
          id: doc.id,
          createdAt: data.createdAt?.toDate() || new Date(),
          startedAt: data.startedAt?.toDate(),
          completedAt: data.completedAt?.toDate(),
          estimatedCompletion: data.estimatedCompletion?.toDate(),
          participants: data.participants?.map((p: any) => ({
            ...p,
            generatedAt: p.generatedAt?.toDate(),
            sentAt: p.sentAt?.toDate()
          })) || [],
          errors: data.errors?.map((e: any) => ({
            ...e,
            timestamp: e.timestamp?.toDate() || new Date()
          })) || [],
          logs: data.logs?.map((l: any) => ({
            ...l,
            timestamp: l.timestamp?.toDate() || new Date()
          })) || []
        } as CertificateBatch;
      });
    });
    
    return result || [];
  }
  
  // Update batch status
  async updateBatchStatus(
    batchId: string, 
    status: CertificateBatch['status'],
    additionalData?: Partial<CertificateBatch>
  ): Promise<void> {
    const updateData: any = {
      status,
      ...additionalData
    };
    
    // Add timestamps for status changes
    if (status === 'generating' && !additionalData?.startedAt) {
      updateData.startedAt = serverTimestamp();
    } else if (status === 'completed' && !additionalData?.completedAt) {
      updateData.completedAt = serverTimestamp();
    }
    
    await safeFirestoreOperation(async () => {
      const docRef = doc(db, this.BATCH_COLLECTION, batchId);
      await updateDoc(docRef, updateData);
    });
    
    // Add log entry
    await this.addBatchLog(batchId, {
      type: 'info',
      message: `Batch status changed to: ${status}`,
      details: additionalData ? { status: additionalData.status || '' } : undefined
    });
  }
  
  // Update participant status
  async updateParticipantStatus(
    batchId: string,
    participantId: string,
    status: CertificateParticipant['status'],
    additionalData?: Partial<CertificateParticipant>
  ): Promise<void> {
    const batch = await this.getBatch(batchId);
    if (!batch) {
      throw new Error('Batch not found');
    }
    
    const participantIndex = batch.participants.findIndex(p => p.id === participantId);
    if (participantIndex === -1) {
      throw new Error('Participant not found');
    }
    
    // Update participant
    batch.participants[participantIndex] = {
      ...batch.participants[participantIndex],
      status,
      ...additionalData
    };
    
    // Add timestamp for status changes
    if (status === 'generated' && !additionalData?.generatedAt) {
      batch.participants[participantIndex].generatedAt = new Date();
    } else if (status === 'sent' && !additionalData?.sentAt) {
      batch.participants[participantIndex].sentAt = new Date();
    }
    
    // Update counters
    const statusCounts = this.calculateStatusCounts(batch.participants);
    
    await safeFirestoreOperation(async () => {
      const docRef = doc(db, this.BATCH_COLLECTION, batchId);
      await updateDoc(docRef, {
        participants: batch.participants.map(p => ({
          ...p,
          generatedAt: p.generatedAt ? Timestamp.fromDate(p.generatedAt) : null,
          sentAt: p.sentAt ? Timestamp.fromDate(p.sentAt) : null
        })),
        processedCount: statusCounts.processed,
        sentCount: statusCounts.sent,
        failedCount: statusCounts.failed
      });
    });
  }
  
  // Add batch log entry
  async addBatchLog(
    batchId: string,
    log: Omit<CertificateLog, 'id' | 'timestamp'>
  ): Promise<void> {
    const newLog: CertificateLog = {
      ...log,
      id: `log_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      timestamp: new Date()
    };
    
    await safeFirestoreOperation(async () => {
      const docRef = doc(db, this.BATCH_COLLECTION, batchId);
      await updateDoc(docRef, {
        logs: arrayUnion({
          ...newLog,
          timestamp: Timestamp.fromDate(newLog.timestamp)
        })
      });
    });
  }
  
  // Add batch error
  async addBatchError(
    batchId: string,
    error: Omit<CertificateError, 'id' | 'timestamp' | 'resolved'>
  ): Promise<void> {
    const newError: CertificateError = {
      ...error,
      id: `error_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      timestamp: new Date(),
      resolved: false
    };
    
    await safeFirestoreOperation(async () => {
      const docRef = doc(db, this.BATCH_COLLECTION, batchId);
      await updateDoc(docRef, {
        errors: arrayUnion({
          ...newError,
          timestamp: Timestamp.fromDate(newError.timestamp)
        })
      });
    });
    
    // Update failed count
    await safeFirestoreOperation(async () => {
      const docRef = doc(db, this.BATCH_COLLECTION, batchId);
      await updateDoc(docRef, {
        failedCount: increment(1)
      });
    });
    
    // Add log entry
    await this.addBatchLog(batchId, {
      type: 'error',
      message: `Error occurred: ${error.type}`,
      details: { error: error.message, participantName: error.participantName || 'Unknown' }
    });
  }
  
  // Calculate processing statistics
  async calculateProcessingStats(batchId: string): Promise<{
    processingRate: number;
    estimatedCompletion: Date | null;
    timeElapsed: number;
    timeRemaining: number | null;
  }> {
    const batch = await this.getBatch(batchId);
    if (!batch || !batch.startedAt) {
      return {
        processingRate: 0,
        estimatedCompletion: null,
        timeElapsed: 0,
        timeRemaining: null
      };
    }
    
    const now = new Date();
    const timeElapsed = (now.getTime() - batch.startedAt.getTime()) / 1000 / 60; // minutes
    const processingRate = timeElapsed > 0 ? batch.processedCount / timeElapsed : 0;
    
    const remaining = batch.totalParticipants - batch.processedCount;
    const timeRemaining = processingRate > 0 ? remaining / processingRate : null;
    const estimatedCompletion = timeRemaining ? new Date(now.getTime() + timeRemaining * 60 * 1000) : null;
    
    return {
      processingRate,
      estimatedCompletion,
      timeElapsed,
      timeRemaining
    };
  }
  
  // Get analytics for user
  async getUserAnalytics(userId?: string): Promise<CertificateAnalytics> {
    const targetUserId = userId || auth.currentUser?.uid;
    if (!targetUserId) {
      throw new Error('User ID required');
    }
    
    // Get existing analytics document
    const analyticsDoc = await safeFirestoreOperation(async () => {
      const docRef = doc(db, this.ANALYTICS_COLLECTION, targetUserId);
      const docSnap = await getDoc(docRef);
      return docSnap.exists() ? docSnap.data() : null;
    });
    
    if (analyticsDoc) {
      return {
        ...analyticsDoc,
        recentActivity: analyticsDoc.recentActivity?.map((activity: any) => ({
          ...activity,
          date: activity.date?.toDate() || new Date()
        })) || []
      } as CertificateAnalytics;
    }
    
    // Create initial analytics
    const initialAnalytics: CertificateAnalytics = {
      organizerId: targetUserId,
      totalCertificatesGenerated: 0,
      totalBatches: 0,
      totalParticipants: 0,
      averageProcessingTime: 0,
      successRate: 100,
      mostUsedTemplate: 'professional-purple',
      monthlyStats: [],
      recentActivity: []
    };
    
    await safeFirestoreOperation(async () => {
      const docRef = doc(db, this.ANALYTICS_COLLECTION, targetUserId);
      await updateDoc(docRef, {
        ...initialAnalytics,
        recentActivity: []
      });
    });
    
    return initialAnalytics;
  }
  
  // Update user analytics
  private async updateAnalytics(
    userId: string,
    updates: {
      batchesCreated?: number;
      participantsAdded?: number;
      certificatesGenerated?: number;
      processingTime?: number;
    }
  ): Promise<void> {
    await safeFirestoreOperation(async () => {
      const docRef = doc(db, this.ANALYTICS_COLLECTION, userId);
      const updateData: Record<string, string | number | object> = {};
      
      if (updates.batchesCreated) {
        updateData.totalBatches = increment(updates.batchesCreated);
      }
      if (updates.participantsAdded) {
        updateData.totalParticipants = increment(updates.participantsAdded);
      }
      if (updates.certificatesGenerated) {
        updateData.totalCertificatesGenerated = increment(updates.certificatesGenerated);
      }
      
      // Add to recent activity
      if (Object.keys(updateData).length > 0) {
        updateData.recentActivity = arrayUnion({
          date: Timestamp.now(),
          action: 'Batch Processing',
          details: `Generated ${updates.certificatesGenerated || 0} certificates`
        });
      }
      
      await updateDoc(docRef, updateData);
    });
  }
  
  // Helper function to calculate status counts
  private calculateStatusCounts(participants: CertificateParticipant[]) {
    return participants.reduce(
      (counts, participant) => {
        if (['generated', 'sending', 'sent'].includes(participant.status)) {
          counts.processed++;
        }
        if (participant.status === 'sent') {
          counts.sent++;
        }
        if (participant.status === 'failed') {
          counts.failed++;
        }
        return counts;
      },
      { processed: 0, sent: 0, failed: 0 }
    );
  }
  
  // Pause batch processing
  async pauseBatch(batchId: string): Promise<void> {
    await this.updateBatchStatus(batchId, 'paused');
  }
  
  // Resume batch processing
  async resumeBatch(batchId: string): Promise<void> {
    await this.updateBatchStatus(batchId, 'generating');
  }
  
  // Cancel batch processing
  async cancelBatch(batchId: string): Promise<void> {
    await this.updateBatchStatus(batchId, 'failed', {
      completedAt: new Date()
    });
    
    await this.addBatchLog(batchId, {
      type: 'warning',
      message: 'Batch processing cancelled by user'
    });
  }
  
  // Retry failed participants
  async retryFailedParticipants(batchId: string): Promise<void> {
    const batch = await this.getBatch(batchId);
    if (!batch) {
      throw new Error('Batch not found');
    }
    
    // Reset failed participants to pending
    const updates = batch.participants
      .filter(p => p.status === 'failed')
      .map(participant => ({
        ...participant,
        status: 'pending' as const,
        attempts: 0,
        lastError: undefined
      }));
    
    if (updates.length > 0) {
      await safeFirestoreOperation(async () => {
        const docRef = doc(db, this.BATCH_COLLECTION, batchId);
        await updateDoc(docRef, {
          participants: batch.participants.map(p => 
            p.status === 'failed' ? { ...p, status: 'pending', attempts: 0, lastError: null } : p
          ),
          failedCount: 0,
          status: 'generating'
        });
      });
      
      await this.addBatchLog(batchId, {
        type: 'info',
        message: `Retrying ${updates.length} failed participants`
      });
    }
  }
}

// Export singleton instance
export const certificateHistoryService = new CertificateHistoryService();

export default CertificateHistoryService;