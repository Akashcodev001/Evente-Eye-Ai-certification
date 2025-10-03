import * as functions from 'firebase-functions';
import * as admin from 'firebase-admin';
import { PDFDocument, rgb, StandardFonts } from 'pdf-lib';
import * as QRCode from 'qrcode';
import * as sgMail from '@sendgrid/mail';
import { Twilio } from 'twilio';
import * as sharp from 'sharp';

// Initialize Firebase Admin
admin.initializeApp();

// Initialize external services
const sendgridApiKey = functions.config().sendgrid?.api_key;
if (sendgridApiKey) {
  sgMail.setApiKey(sendgridApiKey);
}

const twilioClient = functions.config().twilio ? new Twilio(
  functions.config().twilio.account_sid,
  functions.config().twilio.auth_token
) : null;

interface Participant {
  id: string;
  name: string;
  email: string;
  phone?: string;
  eventId: string;
}

interface Event {
  id: string;
  name: string;
  date: Date;
  organizerName: string;
  organizerEmail: string;
  templateUrl?: string;
  logoUrl?: string;
}

interface CertificateData {
  participantId: string;
  participantName: string;
  eventName: string;
  eventDate: string;
  organizerName: string;
  qrUrl: string;
  certificateId: string;
}

// Generate Certificate PDF
export const generateCertificate = functions.firestore
  .document('events/{eventId}/jobs/{jobId}')
  .onCreate(async (snap, context) => {
    const { eventId, jobId } = context.params;
    const jobData = snap.data();

    try {
      // Update job status to processing
      await snap.ref.update({ 
        status: 'processing', 
        startedAt: admin.firestore.FieldValue.serverTimestamp() 
      });

      // Get event and participants data
      const eventDoc = await admin.firestore().doc(`events/${eventId}`).get();
      const event = { id: eventId, ...eventDoc.data() } as Event;

      const participantsSnapshot = await admin.firestore()
        .collection(`events/${eventId}/participants`)
        .get();

      const participants = participantsSnapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as Participant[];

      const results = [];

      // Process participants in batches
      const batchSize = 10;
      for (let i = 0; i < participants.length; i += batchSize) {
        const batch = participants.slice(i, i + batchSize);
        const batchResults = await Promise.allSettled(
          batch.map(participant => processCertificate(participant, event))
        );
        results.push(...batchResults);
      }

      // Count successes and failures
      const successful = results.filter(r => r.status === 'fulfilled').length;
      const failed = results.filter(r => r.status === 'rejected').length;

      // Update job completion
      await snap.ref.update({
        status: 'completed',
        completedAt: admin.firestore.FieldValue.serverTimestamp(),
        results: {
          total: participants.length,
          successful,
          failed
        }
      });

      functions.logger.info(`Certificate generation completed for event ${eventId}: ${successful} successful, ${failed} failed`);

    } catch (error) {
      functions.logger.error('Error processing certificate generation job:', error);
      await snap.ref.update({
        status: 'failed',
        error: error instanceof Error ? error.message : 'Unknown error',
        completedAt: admin.firestore.FieldValue.serverTimestamp()
      });
    }
  });

async function processCertificate(participant: Participant, event: Event): Promise<void> {
  try {
    const certificateId = admin.firestore().collection('certificates').doc().id;
    
    // Generate QR code URL for verification
    const verificationUrl = `https://eventeyee-25560.web.app/verify?eventId=${event.id}&cid=${certificateId}`;
    
    // Create certificate data
    const certificateData: CertificateData = {
      participantId: participant.id,
      participantName: participant.name,
      eventName: event.name,
      eventDate: new Date(event.date).toLocaleDateString(),
      organizerName: event.organizerName,
      qrUrl: verificationUrl,
      certificateId
    };

    // Generate PDF certificate
    const pdfBytes = await createCertificatePDF(certificateData, event);

    // Upload PDF to Storage
    const bucket = admin.storage().bucket();
    const fileName = `certificates/${event.id}/${participant.id}.pdf`;
    const file = bucket.file(fileName);

    await file.save(pdfBytes, {
      metadata: {
        contentType: 'application/pdf',
        metadata: {
          participantId: participant.id,
          eventId: event.id,
          certificateId,
          generatedAt: new Date().toISOString()
        }
      }
    });

    // Make file publicly readable
    await file.makePublic();

    const publicUrl = `https://storage.googleapis.com/${bucket.name}/${fileName}`;

    // Store certificate metadata in Firestore
    await admin.firestore().doc(`events/${event.id}/certificates/${certificateId}`).set({
      participantId: participant.id,
      participantName: participant.name,
      participantEmail: participant.email,
      eventId: event.id,
      eventName: event.name,
      certificateId,
      storagePath: fileName,
      publicUrl,
      qrUrl: verificationUrl,
      status: 'generated',
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
      deliveryStatus: {
        email: 'pending',
        whatsapp: participant.phone ? 'pending' : 'not-applicable'
      },
      deliveryLog: []
    });

    // Send certificate via email
    if (sendgridApiKey && participant.email) {
      await sendCertificateEmail(participant, event, publicUrl, certificateData);
      
      // Update delivery status
      await admin.firestore().doc(`events/${event.id}/certificates/${certificateId}`).update({
        'deliveryStatus.email': 'sent',
        deliveryLog: admin.firestore.FieldValue.arrayUnion({
          method: 'email',
          status: 'sent',
          timestamp: admin.firestore.FieldValue.serverTimestamp(),
          recipient: participant.email
        })
      });
    }

    // Send certificate via WhatsApp (if phone number provided)
    if (twilioClient && participant.phone) {
      await sendCertificateWhatsApp(participant, event, publicUrl);
      
      // Update delivery status
      await admin.firestore().doc(`events/${event.id}/certificates/${certificateId}`).update({
        'deliveryStatus.whatsapp': 'sent',
        deliveryLog: admin.firestore.FieldValue.arrayUnion({
          method: 'whatsapp',
          status: 'sent',
          timestamp: admin.firestore.FieldValue.serverTimestamp(),
          recipient: participant.phone
        })
      });
    }

    functions.logger.info(`Certificate generated and delivered for participant ${participant.id}`);

  } catch (error) {
    functions.logger.error(`Error processing certificate for participant ${participant.id}:`, error);
    throw error;
  }
}

async function createCertificatePDF(data: CertificateData, event: Event): Promise<Uint8Array> {
  // Create a new PDF document
  const pdfDoc = await PDFDocument.create();
  const page = pdfDoc.addPage([842, 595]); // A4 landscape
  
  // Get fonts
  const helveticaFont = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const helveticaBoldFont = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  
  // Page dimensions
  const { width, height } = page.getSize();
  
  // Draw border
  page.drawRectangle({
    x: 50,
    y: 50,
    width: width - 100,
    height: height - 100,
    borderColor: rgb(0.2, 0.4, 0.8),
    borderWidth: 3,
  });
  
  // Inner border
  page.drawRectangle({
    x: 70,
    y: 70,
    width: width - 140,
    height: height - 140,
    borderColor: rgb(0.8, 0.8, 0.8),
    borderWidth: 1,
  });
  
  // Title
  page.drawText('CERTIFICATE OF ACHIEVEMENT', {
    x: width / 2 - 200,
    y: height - 150,
    size: 28,
    font: helveticaBoldFont,
    color: rgb(0.2, 0.4, 0.8),
  });
  
  // Subtitle
  page.drawText('This is to certify that', {
    x: width / 2 - 100,
    y: height - 200,
    size: 16,
    font: helveticaFont,
    color: rgb(0.3, 0.3, 0.3),
  });
  
  // Participant name
  page.drawText(data.participantName, {
    x: width / 2 - (data.participantName.length * 8),
    y: height - 250,
    size: 24,
    font: helveticaBoldFont,
    color: rgb(0.1, 0.1, 0.1),
  });
  
  // Achievement text
  page.drawText('has successfully participated in', {
    x: width / 2 - 130,
    y: height - 300,
    size: 16,
    font: helveticaFont,
    color: rgb(0.3, 0.3, 0.3),
  });
  
  // Event name
  page.drawText(data.eventName, {
    x: width / 2 - (data.eventName.length * 6),
    y: height - 340,
    size: 20,
    font: helveticaBoldFont,
    color: rgb(0.2, 0.4, 0.8),
  });
  
  // Date
  page.drawText(`Date: ${data.eventDate}`, {
    x: 100,
    y: 150,
    size: 14,
    font: helveticaFont,
    color: rgb(0.3, 0.3, 0.3),
  });
  
  // Organizer signature
  page.drawText('Organized by:', {
    x: width - 250,
    y: 170,
    size: 12,
    font: helveticaFont,
    color: rgb(0.3, 0.3, 0.3),
  });
  
  page.drawText(data.organizerName, {
    x: width - 250,
    y: 150,
    size: 14,
    font: helveticaBoldFont,
    color: rgb(0.1, 0.1, 0.1),
  });
  
  // Generate QR code
  try {
    const qrCodeDataUrl = await QRCode.toDataURL(data.qrUrl, {
      width: 100,
      margin: 1
    });
    
    // Convert data URL to buffer
    const qrImageBytes = Buffer.from(qrCodeDataUrl.split(',')[1], 'base64');
    const qrImage = await pdfDoc.embedPng(qrImageBytes);
    
    // Draw QR code
    page.drawImage(qrImage, {
      x: width - 150,
      y: height - 450,
      width: 80,
      height: 80,
    });
    
    // QR code label
    page.drawText('Verify Certificate', {
      x: width - 160,
      y: height - 470,
      size: 10,
      font: helveticaFont,
      color: rgb(0.3, 0.3, 0.3),
    });
  } catch (error) {
    functions.logger.warn('Could not generate QR code:', error);
  }
  
  // Certificate ID
  page.drawText(`Certificate ID: ${data.certificateId.substring(0, 8)}`, {
    x: 100,
    y: 100,
    size: 10,
    font: helveticaFont,
    color: rgb(0.5, 0.5, 0.5),
  });
  
  return await pdfDoc.save();
}

async function sendCertificateEmail(
  participant: Participant, 
  event: Event, 
  certificateUrl: string, 
  certificateData: CertificateData
): Promise<void> {
  const msg = {
    to: participant.email,
    from: {
      email: 'noreply@eventeye.com',
      name: 'EventEye Certificates'
    },
    subject: `Your certificate for ${event.name}`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2 style="color: #2563eb;">Congratulations, ${participant.name}!</h2>
        
        <p>You have successfully completed <strong>${event.name}</strong> on ${certificateData.eventDate}.</p>
        
        <p>Your certificate is ready for download:</p>
        
        <a href="${certificateUrl}" 
           style="display: inline-block; background-color: #2563eb; color: white; padding: 12px 24px; 
                  text-decoration: none; border-radius: 6px; margin: 20px 0;">
          Download Certificate
        </a>
        
        <p>You can also verify your certificate anytime by scanning the QR code or visiting:</p>
        <a href="${certificateData.qrUrl}">${certificateData.qrUrl}</a>
        
        <hr style="margin: 30px 0; border: none; border-top: 1px solid #eee;">
        
        <p style="color: #666; font-size: 14px;">
          This certificate was issued by ${event.organizerName} through EventEye.<br>
          Certificate ID: ${certificateData.certificateId}
        </p>
      </div>
    `,
  };

  await sgMail.send(msg);
}

async function sendCertificateWhatsApp(
  participant: Participant, 
  event: Event, 
  certificateUrl: string
): Promise<void> {
  if (!twilioClient || !participant.phone) return;

  const message = `🎉 Congratulations ${participant.name}!

You have successfully completed "${event.name}".

Your certificate is ready: ${certificateUrl}

Organized by: ${event.organizerName}
Powered by EventEye`;

  await twilioClient.messages.create({
    body: message,
    from: functions.config().twilio.phone_number,
    to: participant.phone,
  });
}

// Verification endpoint
export const verifyCertificate = functions.https.onRequest(async (req, res) => {
  // Enable CORS
  res.set('Access-Control-Allow-Origin', '*');
  res.set('Access-Control-Allow-Methods', 'GET, POST');
  res.set('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    res.status(200).end();
    return;
  }

  try {
    const { eventId, certificateId } = req.query;

    if (!eventId || !certificateId) {
      res.status(400).json({ 
        valid: false, 
        error: 'Missing eventId or certificateId' 
      });
      return;
    }

    // Get certificate data
    const certificateDoc = await admin.firestore()
      .doc(`events/${eventId}/certificates/${certificateId}`)
      .get();

    if (!certificateDoc.exists) {
      res.status(404).json({ 
        valid: false, 
        error: 'Certificate not found' 
      });
      return;
    }

    const certificateData = certificateDoc.data();
    const eventDoc = await admin.firestore().doc(`events/${eventId}`).get();
    
    if (!eventDoc.exists) {
      res.status(404).json({ 
        valid: false, 
        error: 'Event not found' 
      });
      return;
    }

    const eventData = eventDoc.data();

    res.json({
      valid: true,
      certificate: {
        id: certificateId,
        participantName: certificateData?.participantName,
        eventName: eventData?.name,
        eventDate: eventData?.date,
        organizerName: eventData?.organizerName,
        issuedAt: certificateData?.createdAt,
        publicUrl: certificateData?.publicUrl
      }
    });

  } catch (error) {
    functions.logger.error('Error verifying certificate:', error);
    res.status(500).json({ 
      valid: false, 
      error: 'Internal server error' 
    });
  }
});