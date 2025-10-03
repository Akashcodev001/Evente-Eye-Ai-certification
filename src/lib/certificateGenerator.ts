import jsPDF from 'jspdf';
import html2canvas from 'html2canvas';

// Certificate template interface
export interface CertificateTemplate {
  id: string;
  name: string;
  backgroundColor: string;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  fontFamily: string;
  borderStyle: 'classic' | 'modern' | 'ornate' | 'minimal';
  layout: 'standard' | 'landscape' | 'portrait';
}

// Predefined professional templates
export const certificateTemplates: CertificateTemplate[] = [
  {
    id: 'professional-purple',
    name: 'Professional Purple',
    backgroundColor: '#ffffff',
    primaryColor: '#667eea',
    secondaryColor: '#764ba2',
    accentColor: '#9C4D97',
    fontFamily: 'serif',
    borderStyle: 'classic',
    layout: 'landscape'
  },
  {
    id: 'elegant-gold',
    name: 'Elegant Gold',
    backgroundColor: '#fefefe',
    primaryColor: '#d4af37',
    secondaryColor: '#b8860b',
    accentColor: '#ffd700',
    fontFamily: 'serif',
    borderStyle: 'ornate',
    layout: 'landscape'
  },
  {
    id: 'modern-blue',
    name: 'Modern Blue',
    backgroundColor: '#f8fafc',
    primaryColor: '#1e40af',
    secondaryColor: '#3b82f6',
    accentColor: '#60a5fa',
    fontFamily: 'sans-serif',
    borderStyle: 'modern',
    layout: 'landscape'
  },
  {
    id: 'minimal-black',
    name: 'Minimal Black',
    backgroundColor: '#ffffff',
    primaryColor: '#1f2937',
    secondaryColor: '#374151',
    accentColor: '#6b7280',
    fontFamily: 'sans-serif',
    borderStyle: 'minimal',
    layout: 'portrait'
  }
];

// Certificate data interface
export interface CertificateData {
  participantName: string;
  eventName: string;
  eventDate: string;
  organizerName: string;
  organizerTitle?: string;
  organizationName?: string;
  certificateNumber?: string;
  issueDate: string;
  description?: string;
  achievements?: string[];
  logoUrl?: string;
  signatureUrl?: string;
}

// Generate certificate HTML for rendering
export const generateCertificateHTML = (
  data: CertificateData, 
  template: CertificateTemplate
): string => {
  const borderStyles = {
    classic: `
      border: 8px solid ${template.primaryColor};
      border-radius: 20px;
      box-shadow: inset 0 0 0 4px ${template.secondaryColor}, 
                  0 10px 30px rgba(0,0,0,0.1);
    `,
    modern: `
      border: 2px solid ${template.primaryColor};
      border-radius: 8px;
      background: linear-gradient(135deg, ${template.backgroundColor} 0%, ${template.primaryColor}10 100%);
      box-shadow: 0 20px 40px rgba(0,0,0,0.1);
    `,
    ornate: `
      border: 12px solid transparent;
      background: linear-gradient(${template.backgroundColor}, ${template.backgroundColor}) padding-box,
                  linear-gradient(45deg, ${template.primaryColor}, ${template.secondaryColor}, ${template.accentColor}) border-box;
      border-radius: 25px;
      box-shadow: 0 15px 35px rgba(0,0,0,0.15);
    `,
    minimal: `
      border: 1px solid ${template.primaryColor}40;
      border-radius: 4px;
      background: ${template.backgroundColor};
      box-shadow: 0 8px 25px rgba(0,0,0,0.08);
    `
  };

  const fontStack = template.fontFamily === 'serif' 
    ? '"Playfair Display", "Times New Roman", serif' 
    : '"Inter", "Helvetica Neue", sans-serif';

  return `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <link href="https://fonts.googleapis.com/css2?family=Playfair+Display:wght@400;600;700&family=Inter:wght@300;400;500;600&display=swap" rel="stylesheet">
      <style>
        * {
          margin: 0;
          padding: 0;
          box-sizing: border-box;
        }
        
        body {
          font-family: ${fontStack};
          background: linear-gradient(135deg, #f5f7fa 0%, #c3cfe2 100%);
          padding: 40px;
          min-height: 100vh;
          display: flex;
          align-items: center;
          justify-content: center;
        }
        
        .certificate {
          width: ${template.layout === 'portrait' ? '800px' : '1200px'};
          height: ${template.layout === 'portrait' ? '1000px' : '800px'};
          background: ${template.backgroundColor};
          ${borderStyles[template.borderStyle]}
          display: flex;
          flex-direction: column;
          justify-content: center;
          align-items: center;
          text-align: center;
          padding: 80px 60px;
          position: relative;
          overflow: hidden;
        }
        
        .certificate::before {
          content: '';
          position: absolute;
          top: 0;
          left: 0;
          right: 0;
          bottom: 0;
          background: radial-gradient(circle at 20% 50%, ${template.primaryColor}15 0%, transparent 50%),
                      radial-gradient(circle at 80% 50%, ${template.secondaryColor}10 0%, transparent 50%);
          pointer-events: none;
        }
        
        .certificate-header {
          margin-bottom: 40px;
          z-index: 10;
          position: relative;
        }
        
        .certificate-title {
          font-size: 48px;
          font-weight: 700;
          color: ${template.primaryColor};
          margin-bottom: 15px;
          letter-spacing: 2px;
          text-transform: uppercase;
        }
        
        .certificate-subtitle {
          font-size: 24px;
          color: ${template.secondaryColor};
          font-weight: 400;
          letter-spacing: 1px;
        }
        
        .certificate-body {
          flex: 1;
          display: flex;
          flex-direction: column;
          justify-content: center;
          align-items: center;
          z-index: 10;
          position: relative;
        }
        
        .recipient-section {
          margin-bottom: 40px;
        }
        
        .awarded-to {
          font-size: 20px;
          color: ${template.secondaryColor};
          margin-bottom: 15px;
          font-weight: 500;
        }
        
        .recipient-name {
          font-size: 56px;
          font-weight: 700;
          color: ${template.primaryColor};
          margin-bottom: 20px;
          background: linear-gradient(135deg, ${template.primaryColor}, ${template.accentColor});
          -webkit-background-clip: text;
          -webkit-text-fill-color: transparent;
          background-clip: text;
        }
        
        .achievement-section {
          margin-bottom: 40px;
          max-width: 800px;
        }
        
        .achievement-text {
          font-size: 22px;
          color: ${template.secondaryColor};
          line-height: 1.6;
          margin-bottom: 15px;
        }
        
        .event-name {
          font-size: 32px;
          font-weight: 600;
          color: ${template.primaryColor};
          margin: 10px 0;
        }
        
        .event-date {
          font-size: 18px;
          color: ${template.accentColor};
          font-weight: 500;
        }
        
        .certificate-footer {
          display: flex;
          justify-content: space-between;
          align-items: flex-end;
          width: 100%;
          margin-top: 60px;
          z-index: 10;
          position: relative;
        }
        
        .signature-section {
          text-align: center;
          flex: 1;
          margin: 0 40px;
        }
        
        .signature-line {
          width: 200px;
          height: 2px;
          background: ${template.primaryColor};
          margin: 0 auto 10px;
        }
        
        .signature-text {
          font-size: 16px;
          color: ${template.secondaryColor};
          font-weight: 500;
        }
        
        .organizer-name {
          font-size: 18px;
          color: ${template.primaryColor};
          font-weight: 600;
          margin-bottom: 5px;
        }
        
        .certificate-number {
          position: absolute;
          bottom: 20px;
          right: 30px;
          font-size: 12px;
          color: ${template.accentColor};
          opacity: 0.7;
        }
        
        .issue-date {
          position: absolute;
          bottom: 20px;
          left: 30px;
          font-size: 12px;
          color: ${template.accentColor};
          opacity: 0.7;
        }
        
        .logo {
          position: absolute;
          top: 30px;
          left: 30px;
          width: 80px;
          height: 80px;
          object-fit: contain;
        }
        
        .decoration {
          position: absolute;
          top: 50%;
          left: 50%;
          transform: translate(-50%, -50%);
          width: 120%;
          height: 120%;
          background: url('data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><circle cx="50" cy="50" r="40" fill="none" stroke="${encodeURIComponent(template.primaryColor)}" stroke-width="0.5" opacity="0.1"/></svg>') center/contain no-repeat;
          pointer-events: none;
        }
        
        @media print {
          body {
            background: white;
            padding: 0;
          }
          
          .certificate {
            box-shadow: none;
            border: 2px solid ${template.primaryColor};
          }
        }
      </style>
    </head>
    <body>
      <div class="certificate">
        <div class="decoration"></div>
        
        ${data.logoUrl ? `<img src="${data.logoUrl}" alt="Logo" class="logo">` : ''}
        
        <div class="certificate-header">
          <div class="certificate-title">Certificate</div>
          <div class="certificate-subtitle">of ${data.description || 'Participation'}</div>
        </div>
        
        <div class="certificate-body">
          <div class="recipient-section">
            <div class="awarded-to">This is to certify that</div>
            <div class="recipient-name">${data.participantName}</div>
          </div>
          
          <div class="achievement-section">
            <div class="achievement-text">
              has successfully ${data.description || 'participated in'}
            </div>
            <div class="event-name">${data.eventName}</div>
            <div class="event-date">held on ${data.eventDate}</div>
          </div>
          
          ${data.achievements && data.achievements.length > 0 ? `
            <div class="achievements">
              ${data.achievements.map(achievement => `
                <div class="achievement-item">${achievement}</div>
              `).join('')}
            </div>
          ` : ''}
        </div>
        
        <div class="certificate-footer">
          <div class="signature-section">
            <div class="signature-line"></div>
            <div class="organizer-name">${data.organizerName}</div>
            <div class="signature-text">${data.organizerTitle || 'Event Organizer'}</div>
            ${data.organizationName ? `<div class="signature-text">${data.organizationName}</div>` : ''}
          </div>
        </div>
        
        ${data.certificateNumber ? `<div class="certificate-number">Certificate No: ${data.certificateNumber}</div>` : ''}
        <div class="issue-date">Issued: ${data.issueDate}</div>
      </div>
    </body>
    </html>
  `;
};

// Generate PDF from HTML
export const generateCertificatePDF = async (
  data: CertificateData,
  template: CertificateTemplate
): Promise<Blob> => {
  return new Promise((resolve, reject) => {
    try {
      // Create a temporary container
      const container = document.createElement('div');
      container.style.position = 'absolute';
      container.style.left = '-10000px';
      container.style.top = '-10000px';
      container.style.width = template.layout === 'portrait' ? '800px' : '1200px';
      container.style.height = template.layout === 'portrait' ? '1000px' : '800px';
      
      // Add HTML content
      container.innerHTML = generateCertificateHTML(data, template);
      document.body.appendChild(container);
      
      // Wait for fonts and images to load
      setTimeout(async () => {
        try {
          const canvas = await html2canvas(container.firstElementChild as HTMLElement, {
            width: template.layout === 'portrait' ? 800 : 1200,
            height: template.layout === 'portrait' ? 1000 : 800,
            scale: 2, // Higher resolution
            useCORS: true,
            allowTaint: true,
            backgroundColor: template.backgroundColor
          });
          
          // Create PDF
          const pdf = new jsPDF({
            orientation: template.layout === 'portrait' ? 'portrait' : 'landscape',
            unit: 'mm',
            format: 'a4'
          });
          
          const imgWidth = template.layout === 'portrait' ? 210 : 297;
          const imgHeight = template.layout === 'portrait' ? 297 : 210;
          
          const imgData = canvas.toDataURL('image/jpeg', 1.0);
          pdf.addImage(imgData, 'JPEG', 0, 0, imgWidth, imgHeight);
          
          // Clean up
          document.body.removeChild(container);
          
          // Return as blob
          const pdfBlob = pdf.output('blob');
          resolve(pdfBlob);
        } catch (error) {
          document.body.removeChild(container);
          reject(error);
        }
      }, 2000); // Wait for fonts to load
    } catch (error) {
      reject(error);
    }
  });
};

// Generate certificate with custom template
export const generateCustomCertificate = async (
  data: CertificateData,
  templateId: string = 'professional-purple'
): Promise<Blob> => {
  const template = certificateTemplates.find(t => t.id === templateId) || certificateTemplates[0];
  return generateCertificatePDF(data, template);
};

// Batch generate certificates
export const batchGenerateCertificates = async (
  participants: Array<Omit<CertificateData, 'certificateNumber' | 'issueDate'>>,
  templateId: string = 'professional-purple',
  onProgress?: (completed: number, total: number) => void
): Promise<Array<{ participantName: string; pdf: Blob; certificateNumber: string }>> => {
  const results = [];
  const template = certificateTemplates.find(t => t.id === templateId) || certificateTemplates[0];
  
  for (let i = 0; i < participants.length; i++) {
    const participant = participants[i];
    const certificateNumber = `CERT-${Date.now()}-${String(i + 1).padStart(4, '0')}`;
    const issueDate = new Date().toLocaleDateString();
    
    const certificateData: CertificateData = {
      ...participant,
      certificateNumber,
      issueDate
    };
    
    try {
      const pdf = await generateCertificatePDF(certificateData, template);
      results.push({
        participantName: participant.participantName,
        pdf,
        certificateNumber
      });
      
      if (onProgress) {
        onProgress(i + 1, participants.length);
      }
    } catch (error) {
      console.error(`Failed to generate certificate for ${participant.participantName}:`, error);
    }
  }
  
  return results;
};

// Preview certificate (returns HTML for preview)
export const previewCertificate = (
  data: CertificateData,
  templateId: string = 'professional-purple'
): string => {
  const template = certificateTemplates.find(t => t.id === templateId) || certificateTemplates[0];
  return generateCertificateHTML(data, template);
};

export default {
  generateCustomCertificate,
  batchGenerateCertificates,
  previewCertificate,
  certificateTemplates
};