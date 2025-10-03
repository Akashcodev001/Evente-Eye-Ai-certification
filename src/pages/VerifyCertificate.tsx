import React, { useState, useEffect } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { CheckCircle, XCircle, ExternalLink, Download, Calendar, User, Award } from 'lucide-react';

interface CertificateVerification {
  valid: boolean;
  certificate?: {
    id: string;
    participantName: string;
    eventName: string;
    eventDate: string;
    organizerName: string;
    issuedAt: string;
    publicUrl: string;
  };
  error?: string;
}

const VerifyCertificate: React.FC = () => {
  const [searchParams] = useSearchParams();
  const [verification, setVerification] = useState<CertificateVerification | null>(null);
  const [loading, setLoading] = useState(true);

  const eventId = searchParams.get('eventId');
  const certificateId = searchParams.get('cid');

  useEffect(() => {
    const verifyCertificate = async () => {
      if (!eventId || !certificateId) {
        setVerification({
          valid: false,
          error: 'Missing verification parameters'
        });
        setLoading(false);
        return;
      }

      try {
        const response = await fetch(
          `https://us-central1-eventeyee-25560.cloudfunctions.net/verifyCertificate?eventId=${eventId}&certificateId=${certificateId}`
        );
        
        const data = await response.json();
        setVerification(data);
      } catch {
        setVerification({
          valid: false,
          error: 'Failed to verify certificate'
        });
      } finally {
        setLoading(false);
      }
    };

    verifyCertificate();
  }, [eventId, certificateId]);

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-indigo-900 via-blue-900 to-purple-900 flex items-center justify-center relative overflow-hidden">
        {/* Animated Background */}
        <div className="absolute inset-0">
          <div className="floating-shape bg-blue-500/20 w-96 h-96 rounded-full blur-3xl -top-48 -left-48"></div>
          <div className="floating-shape-delay bg-purple-500/20 w-80 h-80 rounded-full blur-3xl top-1/4 -right-40"></div>
          <div className="floating-shape bg-indigo-500/20 w-64 h-64 rounded-full blur-3xl -bottom-32 left-1/3"></div>
        </div>
        
        <div className="glass-card p-12 rounded-2xl backdrop-blur-xl border border-white/20 text-center">
          <div className="relative mx-auto mb-6">
            <div className="animate-spin rounded-full h-16 w-16 border-4 border-white/20 border-t-white mx-auto"></div>
            <div className="absolute inset-0 rounded-full bg-gradient-to-r from-indigo-500/20 to-purple-500/20 animate-pulse"></div>
          </div>
          <p className="text-white font-medium text-lg">Verifying certificate...</p>
          <p className="text-blue-200/80 text-sm mt-2">Please wait while we validate the certificate</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50 to-indigo-100">
      {/* Header */}
      <header className="backdrop-blur-md bg-white/80 border-b border-white/20 shadow-lg">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center h-16">
            <Link to="/" className="flex items-center group">
              <div className="h-10 w-10 bg-gradient-to-r from-indigo-500 to-purple-600 rounded-xl flex items-center justify-center shadow-lg group-hover:scale-105 transition-transform duration-200">
                <span className="text-lg font-bold text-white">E</span>
              </div>
              <span className="ml-4 text-2xl font-bold bg-gradient-to-r from-indigo-600 to-purple-600 bg-clip-text text-transparent">EventEye</span>
            </Link>
            <div className="ml-auto">
              <div className="px-4 py-2 bg-gradient-to-r from-indigo-100 to-purple-100 rounded-full">
                <span className="text-sm font-medium text-indigo-700">Certificate Verification</span>
              </div>
            </div>
          </div>
        </div>
      </header>

      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="text-center mb-12">
          <h1 className="text-4xl font-bold bg-gradient-to-r from-indigo-600 to-purple-600 bg-clip-text text-transparent mb-4">Certificate Verification</h1>
          <p className="text-xl text-slate-600">
            Verify the authenticity of EventEye certificates
          </p>
        </div>

        <div className="glass-card backdrop-blur-md bg-white/90 rounded-2xl border border-white/20 shadow-xl p-8 max-w-2xl mx-auto">
          {verification?.valid ? (
            <div className="text-center">
              {/* Success Icon */}
              <div className="mx-auto flex items-center justify-center h-20 w-20 rounded-full bg-gradient-to-br from-emerald-100 to-green-200 border-4 border-emerald-200 mb-8 shadow-lg">
                <CheckCircle className="h-10 w-10 text-emerald-600" />
              </div>

              <h2 className="text-3xl font-bold bg-gradient-to-r from-emerald-600 to-green-600 bg-clip-text text-transparent mb-3">Certificate Verified!</h2>
              <p className="text-slate-600 mb-8 text-lg">
                ✨ This is a valid certificate issued through EventEye.
              </p>

              {/* Certificate Details */}
              <div className="bg-gradient-to-br from-slate-50/80 to-blue-50/80 border border-slate-200/50 rounded-xl p-8 text-left space-y-6 backdrop-blur-sm shadow-inner">
                <div className="flex items-center p-3 bg-white/60 rounded-lg">
                  <div className="p-2 bg-indigo-100 rounded-lg mr-4">
                    <User className="h-5 w-5 text-indigo-600" />
                  </div>
                  <div>
                    <p className="text-sm font-medium text-slate-600">Participant</p>
                    <p className="font-bold text-slate-800 text-lg">
                      {verification.certificate?.participantName}
                    </p>
                  </div>
                </div>

                <div className="flex items-center p-3 bg-white/60 rounded-lg">
                  <div className="p-2 bg-purple-100 rounded-lg mr-4">
                    <Award className="h-5 w-5 text-purple-600" />
                  </div>
                  <div>
                    <p className="text-sm font-medium text-slate-600">Event</p>
                    <p className="font-bold text-slate-800 text-lg">
                      {verification.certificate?.eventName}
                    </p>
                  </div>
                </div>

                <div className="flex items-center p-3 bg-white/60 rounded-lg">
                  <div className="p-2 bg-blue-100 rounded-lg mr-4">
                    <Calendar className="h-5 w-5 text-blue-600" />
                  </div>
                  <div>
                    <p className="text-sm font-medium text-slate-600">Event Date</p>
                    <p className="font-bold text-slate-800">
                      {verification.certificate?.eventDate && 
                        new Date(verification.certificate.eventDate).toLocaleDateString('en-US', { 
                          year: 'numeric', 
                          month: 'long', 
                          day: 'numeric' 
                        })}
                    </p>
                  </div>
                </div>

                <div className="flex items-center p-3 bg-white/60 rounded-lg">
                  <div className="p-2 bg-emerald-100 rounded-lg mr-4">
                    <User className="h-5 w-5 text-emerald-600" />
                  </div>
                  <div>
                    <p className="text-sm font-medium text-slate-600">Organized by</p>
                    <p className="font-bold text-slate-800">
                      {verification.certificate?.organizerName}
                    </p>
                  </div>
                </div>

                <div className="flex items-center p-3 bg-white/60 rounded-lg">
                  <div className="p-2 bg-amber-100 rounded-lg mr-4">
                    <CheckCircle className="h-5 w-5 text-amber-600" />
                  </div>
                  <div>
                    <p className="text-sm font-medium text-slate-600">Certificate ID</p>
                    <p className="font-mono text-sm text-slate-800 bg-white/80 px-2 py-1 rounded">
                      {verification.certificate?.id}
                    </p>
                  </div>
                </div>

                <div className="flex items-center p-3 bg-white/60 rounded-lg">
                  <div className="p-2 bg-pink-100 rounded-lg mr-4">
                    <Calendar className="h-5 w-5 text-pink-600" />
                  </div>
                  <div>
                    <p className="text-sm font-medium text-slate-600">Issued At</p>
                    <p className="font-bold text-slate-800">
                      {verification.certificate?.issuedAt && 
                        new Date(verification.certificate.issuedAt).toLocaleDateString('en-US', { 
                          year: 'numeric', 
                          month: 'long', 
                          day: 'numeric' 
                        })}
                    </p>
                  </div>
                </div>
              </div>

              {/* Actions */}
              <div className="flex flex-col sm:flex-row gap-4 mt-10">
                {verification.certificate?.publicUrl && (
                  <a
                    href={verification.certificate.publicUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex-1 px-6 py-3 bg-gradient-to-r from-emerald-500 to-green-600 text-white font-bold rounded-xl hover:from-emerald-600 hover:to-green-700 transition-all duration-200 shadow-lg hover:shadow-xl transform hover:scale-105 flex items-center justify-center"
                  >
                    <Download className="h-5 w-5 mr-2" />
                    Download Certificate
                  </a>
                )}
                
                <a
                  href={verification.certificate?.publicUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex-1 px-6 py-3 bg-white/80 border border-slate-200 text-slate-600 font-medium rounded-xl hover:bg-white hover:border-indigo-200 hover:text-indigo-600 transition-all duration-200 shadow-sm flex items-center justify-center"
                >
                  <ExternalLink className="h-5 w-5 mr-2" />
                  View Certificate
                </a>
              </div>

              {/* Trust Badge */}
              <div className="mt-10 p-6 bg-gradient-to-r from-indigo-50/80 to-purple-50/80 border border-indigo-200/50 rounded-xl backdrop-blur-sm">
                <div className="flex items-center justify-center">
                  <div className="h-8 w-8 bg-gradient-to-r from-indigo-500 to-purple-600 rounded-lg flex items-center justify-center mr-3 shadow-lg">
                    <span className="text-sm font-bold text-white">E</span>
                  </div>
                  <div className="text-center">
                    <div className="text-base font-bold bg-gradient-to-r from-indigo-600 to-purple-600 bg-clip-text text-transparent">
                      Secured by EventEye
                    </div>
                    <div className="text-sm text-indigo-700">
                      Certificate Verification System
                    </div>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="text-center">
              {/* Error Icon */}
              <div className="mx-auto flex items-center justify-center h-20 w-20 rounded-full bg-gradient-to-br from-red-100 to-pink-200 border-4 border-red-200 mb-8 shadow-lg">
                <XCircle className="h-10 w-10 text-red-600" />
              </div>

              <h2 className="text-3xl font-bold bg-gradient-to-r from-red-600 to-pink-600 bg-clip-text text-transparent mb-3">Invalid Certificate</h2>
              <p className="text-slate-600 mb-6 text-lg">
                ⚠️ This certificate could not be verified.
              </p>
              
              <div className="bg-gradient-to-br from-red-50/80 to-pink-50/80 border border-red-200/50 rounded-xl p-6 mb-8 backdrop-blur-sm">
                <p className="text-red-800 font-medium">
                  {verification?.error || 'The certificate you are trying to verify is not valid or does not exist.'}
                </p>
              </div>

              <div className="bg-gradient-to-br from-slate-50/80 to-blue-50/80 border border-slate-200/50 rounded-xl p-6 text-left">
                <p className="font-semibold text-slate-800 mb-3">Possible reasons:</p>
                <ul className="space-y-2 text-slate-700">
                  <li className="flex items-start">
                    <div className="w-2 h-2 bg-red-400 rounded-full mt-2 mr-3 flex-shrink-0"></div>
                    The certificate link is incorrect or expired
                  </li>
                  <li className="flex items-start">
                    <div className="w-2 h-2 bg-red-400 rounded-full mt-2 mr-3 flex-shrink-0"></div>
                    The certificate has been revoked
                  </li>
                  <li className="flex items-start">
                    <div className="w-2 h-2 bg-red-400 rounded-full mt-2 mr-3 flex-shrink-0"></div>
                    The QR code is damaged or incomplete
                  </li>
                </ul>
              </div>

              <div className="mt-10">
                <Link to="/" className="px-8 py-3 bg-gradient-to-r from-indigo-500 to-purple-600 text-white font-bold rounded-xl hover:from-indigo-600 hover:to-purple-700 transition-all duration-200 shadow-lg hover:shadow-xl transform hover:scale-105">
                  Go to EventEye Home
                </Link>
              </div>
            </div>
          )}
        </div>

        {/* How it works section */}
        <div className="mt-20 max-w-4xl mx-auto">
          <div className="text-center mb-12">
            <h3 className="text-3xl font-bold bg-gradient-to-r from-indigo-600 to-purple-600 bg-clip-text text-transparent mb-4">
              How Certificate Verification Works
            </h3>
            <p className="text-slate-600 text-lg">Simple, secure, and reliable certificate authentication</p>
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            <div className="glass-card bg-white/90 rounded-2xl p-8 text-center backdrop-blur-sm border border-white/20 shadow-lg hover:shadow-xl transition-all duration-300 transform hover:scale-105">
              <div className="h-16 w-16 bg-gradient-to-br from-indigo-100 to-purple-200 rounded-2xl flex items-center justify-center mx-auto mb-6 shadow-lg">
                <Award className="h-8 w-8 text-indigo-600" />
              </div>
              <h4 className="text-xl font-bold text-slate-800 mb-3">Secure Generation</h4>
              <p className="text-slate-600">
                Certificates are generated with unique QR codes and cryptographic signatures, then stored securely in our system
              </p>
            </div>
            
            <div className="glass-card bg-white/90 rounded-2xl p-8 text-center backdrop-blur-sm border border-white/20 shadow-lg hover:shadow-xl transition-all duration-300 transform hover:scale-105">
              <div className="h-16 w-16 bg-gradient-to-br from-emerald-100 to-green-200 rounded-2xl flex items-center justify-center mx-auto mb-6 shadow-lg">
                <CheckCircle className="h-8 w-8 text-emerald-600" />
              </div>
              <h4 className="text-xl font-bold text-slate-800 mb-3">Instant Verification</h4>
              <p className="text-slate-600">
                Scan the QR code or enter certificate details for real-time verification against our secure database
              </p>
            </div>
            
            <div className="glass-card bg-white/90 rounded-2xl p-8 text-center backdrop-blur-sm border border-white/20 shadow-lg hover:shadow-xl transition-all duration-300 transform hover:scale-105">
              <div className="h-16 w-16 bg-gradient-to-br from-blue-100 to-cyan-200 rounded-2xl flex items-center justify-center mx-auto mb-6 shadow-lg">
                <ExternalLink className="h-8 w-8 text-blue-600" />
              </div>
              <h4 className="text-xl font-bold text-slate-800 mb-3">Publicly Accessible</h4>
              <p className="text-slate-600">
                Anyone can verify certificates without accounts or special software - just scan and verify
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default VerifyCertificate;