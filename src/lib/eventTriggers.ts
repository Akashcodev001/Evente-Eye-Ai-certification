import { 
  collection, 
  doc, 
  addDoc, 
  getDoc,
  getDocs,
  onSnapshot, 
  query, 
  where, 
  serverTimestamp,
  Timestamp
} from 'firebase/firestore';
import { db } from './firebase';
import { certificateHistoryService } from './certificateHistoryService';

interface Event {
  id: string;
  name: string;
  organizerUid: string;
  organizerName: string;
  organizerEmail: string;
  participantCount: number;
  status: 'active' | 'draft' | 'completed';
  createdAt: Timestamp | Date;
}

interface EventParticipant {
  id: string;
  name: string;
  email: string;
  phone?: string;
  eventId: string;
}

/**
 * Service to handle automatic certificate generation when events are created
 */
export class EventTriggerService {
  private static instance: EventTriggerService;
  private listeners: Array<() => void> = [];

  static getInstance(): EventTriggerService {
    if (!EventTriggerService.instance) {
      EventTriggerService.instance = new EventTriggerService();
    }
    return EventTriggerService.instance;
  }

  /**
   * Start monitoring events for automatic certificate generation
   */
  startMonitoring(organizerUid: string): void {
    try {
      // Monitor new events for this organizer
      const eventsQuery = query(
        collection(db, 'events'),
        where('organizerUid', '==', organizerUid),
        where('status', '==', 'active')
      );

      const unsubscribe = onSnapshot(eventsQuery, async (snapshot) => {
        const newEvents = snapshot.docChanges()
          .filter(change => change.type === 'added')
          .map(change => ({
            id: change.doc.id,
            ...change.doc.data()
          } as Event));

        // Process each new event
        for (const event of newEvents) {
          await this.handleNewEvent(event);
        }
      });

      this.listeners.push(unsubscribe);
    } catch (error) {
      console.error('Error starting event monitoring:', error);
    }
  }

  /**
   * Handle a newly created event by creating certificate batch
   */
  private async handleNewEvent(event: Event): Promise<void> {
    try {
      console.log(`Processing new event: ${event.name} (${event.id})`);

      // Get event participants
      const participants = await this.getEventParticipants(event.id);
      
      if (participants.length === 0) {
        console.warn(`No participants found for event ${event.id}`);
        return;
      }

      // Create certificate batch automatically
      const batchData = {
        eventName: event.name,
        organizerId: event.organizerUid,
        organizerName: event.organizerName,
        organizerEmail: event.organizerEmail,
        templateId: 'professional-purple', // Default template
        eventId: event.id,
        participants: participants.map(p => ({
          name: p.name,
          email: p.email,
          phone: p.phone || ''
        })),
        emailSettings: {
          enabled: true,
          subject: `Certificate for ${event.name}`,
          message: `Dear {participantName},\\n\\nCongratulations on completing ${event.name}!\\n\\nPlease find your certificate attached.\\n\\nBest regards,\\n${event.organizerName}`,
          delayBetweenEmails: 2000, // 2 seconds
          maxRetries: 3
        },
        autoStart: true // Automatically start generation
      };

      console.log(`Creating certificate batch for event ${event.name} with ${participants.length} participants`);
      
      // Create the batch using the certificate history service
      const batchId = await certificateHistoryService.createBatch(
        batchData.eventName,
        batchData.participants,
        batchData.templateId,
        batchData.emailSettings
      );
      
      console.log(`Certificate batch created successfully: ${batchId}`);
      
      // Log the auto-creation
      await addDoc(collection(db, 'activity_logs'), {
        type: 'auto_certificate_batch_created',
        eventId: event.id,
        batchId: batchId,
        organizerUid: event.organizerUid,
        message: `Automatically created certificate batch for event "${event.name}"`,
        createdAt: serverTimestamp()
      });

    } catch (error) {
      console.error(`Error processing event ${event.id}:`, error);
      
      // Log the error
      await addDoc(collection(db, 'activity_logs'), {
        type: 'auto_certificate_batch_error',
        eventId: event.id,
        organizerUid: event.organizerUid,
        error: error instanceof Error ? error.message : 'Unknown error',
        message: `Failed to create certificate batch for event "${event.name}"`,
        createdAt: serverTimestamp()
      });
    }
  }

  /**
   * Get participants for an event
   */
  private async getEventParticipants(eventId: string): Promise<EventParticipant[]> {
    try {
      const participantsSnapshot = await getDocs(
        collection(db, `events/${eventId}/participants`)
      );

      return participantsSnapshot.docs.map(docSnap => ({
        id: docSnap.id,
        ...docSnap.data()
      } as EventParticipant));
    } catch (error) {
      console.error(`Error fetching participants for event ${eventId}:`, error);
      return [];
    }
  }

  /**
   * Stop monitoring events
   */
  stopMonitoring(): void {
    this.listeners.forEach(unsubscribe => unsubscribe());
    this.listeners = [];
  }

  /**
   * Create certificate batch for existing event
   */
  async createCertificatesForEvent(eventId: string): Promise<string | null> {
    try {
      // Get event details
      const eventDoc = doc(db, 'events', eventId);
      const eventSnapshot = await getDoc(eventDoc);
      
      if (!eventSnapshot.exists()) {
        throw new Error('Event not found');
      }

      const event = { id: eventId, ...eventSnapshot.data() } as Event;
      await this.handleNewEvent(event);
      
      return eventId;
    } catch (error) {
      console.error(`Error creating certificates for event ${eventId}:`, error);
      return null;
    }
  }
}

// Export singleton instance
export const eventTriggerService = EventTriggerService.getInstance();