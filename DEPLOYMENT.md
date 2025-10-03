# EventEye - Certificate Automation System 🎓

## Overview
EventEye is a comprehensive certificate automation platform that allows event organizers to:
- ✨ Create events and manage participants
- 🎨 Generate personalized PDF certificates with QR verification
- 📊 Track delivery status and manage certificate distribution
- 🔍 Verify certificate authenticity via QR codes
- 📧 Automated email and WhatsApp delivery
- 🔒 Secure access control and data protection

## 🚀 Live Demo
- **Website**: https://eventeyee-25560.web.app
- **Verify Demo**: https://eventeyee-25560.web.app/verify?eventId=demo&cid=sample
- **Test Credentials**: Use Google OAuth or create a new account

## 🛠 Tech Stack
- **Frontend**: React 19 + Vite + TypeScript + Tailwind CSS
- **Backend**: Firebase Cloud Functions (Node.js 18+)
- **Database**: Firebase Firestore (NoSQL)
- **Storage**: Firebase Storage
- **Authentication**: Firebase Auth (Email/Password + Google OAuth)
- **PDF Generation**: pdf-lib + QR code generation
- **Email**: SendGrid API
- **WhatsApp**: Twilio API
- **UI Components**: Custom components with Tailwind CSS

## 📁 Project Structure
```
event-eye/
├── src/                           # React frontend source
│   ├── components/                # Reusable UI components
│   ├── contexts/                  # React contexts (Auth)
│   ├── hooks/                     # Custom React hooks
│   ├── lib/                      # Firebase configuration
│   ├── pages/                    # Page components
│   │   ├── Login.tsx            # Authentication page
│   │   ├── Register.tsx         # User registration
│   │   ├── Dashboard.tsx        # Main dashboard
│   │   ├── CreateEvent.tsx      # Event creation form
│   │   └── VerifyCertificate.tsx # Public verification
│   └── types/                   # TypeScript type definitions
├── functions/                    # Firebase Cloud Functions
│   ├── src/
│   │   └── index.ts            # Certificate generation logic
│   ├── package.json            # Function dependencies
│   └── tsconfig.json           # TypeScript config
├── public/                      # Static assets
├── firebase.json               # Firebase configuration
├── firestore.rules            # Database security rules
├── storage.rules              # Storage security rules
├── tailwind.config.js         # Tailwind CSS config
└── .env.example              # Environment variables template
```

## 🏃‍♂️ Quick Start

### Prerequisites
- **Node.js** 18+ ([Download](https://nodejs.org/))
- **Firebase CLI**: `npm install -g firebase-tools`
- **Firebase Project** with the following services enabled:
  - Authentication (Email/Password + Google)
  - Firestore Database
  - Cloud Storage
  - Cloud Functions
  - Hosting

### 📥 Installation

1. **Clone and install dependencies:**
```bash
cd event-eye
npm install
cd functions && npm install && cd ..
```

2. **Set up environment variables:**
```bash
cp .env.example .env.local
```
Edit `.env.local` with your Firebase configuration:
```env
VITE_FIREBASE_API_KEY=your_api_key
VITE_FIREBASE_AUTH_DOMAIN=your_project.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=your_project_id
VITE_FIREBASE_STORAGE_BUCKET=your_project.appspot.com
VITE_FIREBASE_MESSAGING_SENDER_ID=your_sender_id
VITE_FIREBASE_APP_ID=your_app_id

# Optional: External API keys
SENDGRID_API_KEY=your_sendgrid_key
TWILIO_ACCOUNT_SID=your_twilio_sid
TWILIO_AUTH_TOKEN=your_twilio_token
```

3. **Firebase Authentication:**
```bash
firebase login
firebase use --add  # Select your Firebase project
```

4. **Deploy security rules:**
```bash
firebase deploy --only firestore:rules,storage
```

### 🔧 Development

1. **Start the frontend development server:**
```bash
npm run dev
```
Visit: http://localhost:5173

2. **Start Firebase emulators (optional but recommended):**
```bash
npm run serve
```
This starts emulators for:
- Authentication: http://localhost:9099
- Firestore: http://localhost:8080
- Storage: http://localhost:9199
- Functions: http://localhost:5001
- Hosting: http://localhost:5000

3. **Build Cloud Functions:**
```bash
cd functions
npm run build
```

### 🚀 Deployment

#### Full Deployment
```bash
npm run deploy
```

#### Individual Services
```bash
# Deploy only hosting (frontend)
firebase deploy --only hosting

# Deploy only functions
npm run functions:deploy

# Deploy only database rules
firebase deploy --only firestore:rules

# Deploy only storage rules
firebase deploy --only storage
```

### 🔐 Firebase Configuration

#### 1. Enable Authentication Providers
1. Go to Firebase Console → Authentication → Sign-in method
2. Enable **Email/Password**
3. Enable **Google** (add your OAuth client IDs)

#### 2. Create Firestore Database
1. Go to Firebase Console → Firestore Database
2. Create database in **production mode**
3. Deploy the security rules: `firebase deploy --only firestore:rules`

#### 3. Set up Cloud Storage
1. Go to Firebase Console → Storage
2. Set up with default settings
3. Deploy storage rules: `firebase deploy --only storage`

#### 4. Configure External APIs (Optional)

**SendGrid Email Setup:**
```bash
firebase functions:config:set sendgrid.api_key="your_sendgrid_api_key"
```

**Twilio WhatsApp Setup:**
```bash
firebase functions:config:set twilio.account_sid="your_account_sid"
firebase functions:config:set twilio.auth_token="your_auth_token"
firebase functions:config:set twilio.phone_number="your_whatsapp_number"
```

## 📋 Features

### 🔐 Authentication
- Email/Password registration and login
- Google OAuth integration
- Protected routes and user sessions
- Automatic user profile creation in Firestore

### 📊 Event Management
- Create events with details (name, date, description, location)
- Upload participant lists via CSV or manual entry
- Real-time event dashboard with statistics
- Event status tracking (draft, active, completed)

### 🎨 Certificate Generation
- Professional certificate templates
- Automatic PDF generation with participant details
- QR code integration for verification
- Batch processing with progress tracking
- Custom branding and styling options

### 📧 Automated Delivery
- Email delivery via SendGrid
- WhatsApp delivery via Twilio (optional)
- Delivery status tracking and retry logic
- Comprehensive delivery logs

### 🔍 Certificate Verification
- Public verification system via QR codes
- No authentication required for verification
- Detailed certificate information display
- Tamper-proof verification process

### 📱 User Experience
- Responsive design (mobile, tablet, desktop)
- Modern UI with Tailwind CSS
- Real-time updates with Firebase
- Loading states and error handling
- Professional certificate templates

## 🔒 Security Features

### Firestore Security Rules
- **Events**: Only authenticated organizers can create/manage their events
- **Participants**: Organizers can manage, public can read for verification
- **Certificates**: Organizers can manage, public can read for verification
- **User Data**: Users can only access their own data

### Storage Security Rules
- **Certificates**: Public read access, Cloud Functions write-only
- **Event Assets**: Organizer-only access
- **User Uploads**: User-specific access control

### Data Protection
- All sensitive operations server-side via Cloud Functions
- Certificate generation and delivery handled securely
- QR codes point to verification endpoints only
- No sensitive data exposed to client-side

## 📖 Usage Guide

### 1. Creating an Account
1. Visit the EventEye website
2. Click "Sign Up" or use Google OAuth
3. Complete your profile information
4. Access the dashboard

### 2. Creating an Event
1. Click "Create Event" from the dashboard
2. Fill in event details (name, date, description)
3. Add participants manually or upload CSV file
4. Review certificate template preview
5. Click "Create Event & Generate Certificates"

### 3. CSV Upload Format
Create a CSV file with the following columns:
```csv
name,email,phone
John Doe,john@example.com,+1234567890
Jane Smith,jane@example.com,+0987654321
```

### 4. Certificate Verification
1. Scan QR code on certificate
2. Or visit verification URL manually
3. View certificate details and authenticity status
4. Download original certificate if valid

### 5. Managing Events
- View all events in the dashboard
- Monitor certificate generation progress
- Track delivery status (email/WhatsApp)
- Search and filter events
- Access event statistics

## 🔧 API Endpoints

### Cloud Functions
- **Certificate Generation**: Triggered by Firestore job creation
- **Certificate Verification**: Public HTTPS endpoint
- **Email Delivery**: Integrated with SendGrid
- **WhatsApp Delivery**: Integrated with Twilio

### Verification API
```
GET /verifyCertificate?eventId={eventId}&certificateId={certificateId}

Response:
{
  "valid": true,
  "certificate": {
    "id": "cert123",
    "participantName": "John Doe",
    "eventName": "Tech Conference 2024",
    "eventDate": "2024-10-15",
    "organizerName": "Tech Corp",
    "issuedAt": "2024-10-16T10:30:00Z",
    "publicUrl": "https://storage.googleapis.com/..."
  }
}
```

## 🐛 Troubleshooting

### Common Issues

**1. Firebase Authentication Errors**
- Verify API keys in `.env.local`
- Check Firebase console authentication settings
- Ensure authorized domains are configured

**2. Certificate Generation Fails**
- Check Cloud Functions logs: `firebase functions:log`
- Verify Firestore security rules
- Ensure required Firebase services are enabled

**3. Email Delivery Issues**
- Verify SendGrid API key configuration
- Check SendGrid account status and limits
- Review delivery logs in Firestore

**4. Build/Deployment Errors**
- Ensure Node.js version compatibility (18+)
- Clear node_modules and reinstall dependencies
- Check Firebase CLI authentication

### Debug Commands
```bash
# View function logs
firebase functions:log

# Check Firestore data
firebase firestore:indexes

# Validate security rules
firebase firestore:rules get

# Test functions locally
firebase emulators:start --only functions
```

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests if applicable
5. Submit a pull request

## 📄 License

MIT License - see LICENSE file for details

## 🆘 Support

- **Documentation**: Check this README and inline comments
- **Issues**: Report bugs via GitHub Issues
- **Firebase Help**: [Firebase Documentation](https://firebase.google.com/docs)
- **React Help**: [React Documentation](https://react.dev)

## 🙏 Acknowledgments

- Firebase for backend infrastructure
- Tailwind CSS for styling system
- pdf-lib for PDF generation
- Lucide React for icons
- Papa Parse for CSV handling

---

**Built with ❤️ by the EventEye Team**

**🚀 Ready to automate your certificate generation? Get started now!**