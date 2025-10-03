import React, { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { Eye, EyeOff, Mail, Lock, Chrome } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';

const Login: React.FC = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const { signIn, signInWithGoogle } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const from = location.state?.from?.pathname || '/dashboard';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      await signIn(email, password);
      navigate(from, { replace: true });
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Failed to sign in');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setLoading(true);
    setError('');

    try {
      await signInWithGoogle();
      navigate(from, { replace: true });
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Failed to sign in with Google');
    } finally {
      setLoading(false);
    }
  };

  return (
        <div className="min-h-screen relative overflow-hidden flex items-center justify-center py-12 px-4 sm:px-6 lg:px-8" style={{background: 'var(--gradient-hero)'}}>
      {/* Animated Background Elements */}
      <div className="absolute inset-0 overflow-hidden">
        <div className="absolute -top-40 -right-40 w-80 h-80 bg-gradient-to-br from-violet-400 to-purple-600 rounded-full opacity-25 animate-float"></div>
        <div className="absolute -bottom-40 -left-40 w-80 h-80 bg-gradient-to-tr from-fuchsia-400 to-pink-600 rounded-full opacity-25 animate-float" style={{animationDelay: '1s'}}></div>
        <div className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 w-96 h-96 bg-gradient-to-r from-indigo-400 to-purple-400 rounded-full opacity-15 animate-float" style={{animationDelay: '2s'}}></div>
        <div className="absolute top-10 left-10 w-64 h-64 bg-gradient-to-br from-purple-300 to-violet-500 rounded-full opacity-20 animate-float" style={{animationDelay: '3s'}}></div>
      </div>

      <div className="max-w-md w-full space-y-8 relative z-10">
        <div className="text-center">
          <div className="mx-auto h-24 w-24 bg-gradient-to-br from-violet-500 via-purple-500 to-indigo-600 rounded-3xl flex items-center justify-center shadow-2xl transform rotate-3 hover:rotate-0 transition-all duration-500 border-2 border-white/30">
            <span className="text-4xl font-bold text-white drop-shadow-lg">E</span>
          </div>
          <h2 className="mt-8 text-center text-5xl font-extrabold bg-gradient-to-r from-white via-purple-100 to-violet-200 bg-clip-text text-transparent drop-shadow-xl">
            Welcome Back!
          </h2>
          <p className="mt-4 text-center text-lg text-purple-100/90 drop-shadow-md">
            Sign in to{' '}
            <span className="font-bold bg-gradient-to-r from-violet-200 to-fuchsia-200 bg-clip-text text-transparent">
              EventEye
            </span>
          </p>
          <p className="mt-3 text-center text-sm text-purple-200/80">
            Don't have an account?{' '}
            <Link to="/register" className="font-semibold text-violet-200 hover:text-white transition-colors duration-300 underline underline-offset-2">
              Create one now
            </Link>
          </p>
        </div>

        <form className="mt-10 space-y-6" onSubmit={handleSubmit}>
          {error && (
            <div className="bg-gradient-to-r from-red-50 to-pink-50 border-2 border-red-200 rounded-xl p-4 shadow-lg">
              <div className="flex items-center">
                <div className="h-5 w-5 text-red-500 mr-3">⚠️</div>
                <p className="text-sm text-red-700 font-medium">{error}</p>
              </div>
            </div>
          )}

          <div className="space-y-6">
            <div className="group">
              <label htmlFor="email" className="form-label">
                📧 Email address
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                                      <Mail className="h-6 w-6 text-purple-300/70" />
                </div>
                <input
                  id="email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  required
                  className="w-full pl-14 pr-4 py-4 bg-white/15 border-2 border-white/30 rounded-2xl text-white placeholder-purple-200/70 focus:outline-none focus:ring-2 focus:ring-violet-400/60 focus:border-violet-400/40 transition-all duration-300 backdrop-blur-md shadow-lg hover:bg-white/20 font-medium"
                  placeholder="your@email.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>
            </div>

            <div className="group">
              <label htmlFor="password" className="form-label">
                🔒 Password
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                                      <Lock className="h-6 w-6 text-purple-300/70" />
                </div>
                <input
                  id="password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  required
                  className="w-full pl-14 pr-14 py-4 bg-white/15 border-2 border-white/30 rounded-2xl text-white placeholder-purple-200/70 focus:outline-none focus:ring-2 focus:ring-violet-400/60 focus:border-violet-400/40 transition-all duration-300 backdrop-blur-md shadow-lg hover:bg-white/20 font-medium"
                  placeholder="Enter your password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
                <button
                  type="button"
                  className="absolute inset-y-0 right-0 pr-4 flex items-center hover:bg-gray-50 rounded-r-xl transition-colors duration-200"
                  onClick={() => setShowPassword(!showPassword)}
                >
                  {showPassword ? (
                    <EyeOff className="h-5 w-5 text-gray-400 hover:text-gray-600" />
                  ) : (
                    <Eye className="h-5 w-5 text-gray-400 hover:text-gray-600" />
                  )}
                </button>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between">
            <div className="flex items-center">
              <input
                id="remember-me"
                name="remember-me"
                type="checkbox"
                className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded transition-colors duration-200"
              />
              <label htmlFor="remember-me" className="ml-3 block text-sm text-gray-700 font-medium">
                Remember me
              </label>
            </div>

            <div className="text-sm">
              <Link
                to="/forgot-password"
                className="font-semibold text-blue-600 hover:text-blue-500 transition-colors duration-200 hover:underline"
              >
                Forgot password?
              </Link>
            </div>
          </div>

          <div className="space-y-6">
            <button
              type="submit"
              disabled={loading}
                            className="w-full bg-gradient-to-r from-violet-500 via-purple-500 to-indigo-600 text-white py-4 px-6 rounded-2xl font-bold hover:from-violet-600 hover:via-purple-600 hover:to-indigo-700 focus:outline-none focus:ring-2 focus:ring-violet-400/60 disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-300 transform hover:scale-105 shadow-2xl text-lg disabled:transform-none"
            >
              {loading ? (
                <div className="flex items-center">
                  <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white mr-3"></div>
                  Signing you in...
                </div>
              ) : (
                <div className="flex items-center justify-center">
                  <span>✨ Sign In</span>
                </div>
              )}
            </button>

            <div className="relative">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t-2 border-gray-200" />
              </div>
              <div className="relative flex justify-center text-sm">
                <span className="px-6 py-2 bg-gradient-to-r from-violet-900/80 to-purple-900/80 text-purple-100/90 backdrop-blur-md rounded-full border border-white/20 shadow-lg font-medium">Or continue with</span>
              </div>
            </div>

            <button
              type="button"
              onClick={handleGoogleSignIn}
              disabled={loading}
                            className="w-full bg-white/15 border-2 border-white/30 text-white py-4 px-6 rounded-2xl font-semibold hover:bg-white/25 focus:outline-none focus:ring-2 focus:ring-violet-400/60 disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-300 backdrop-blur-md flex items-center justify-center group shadow-xl hover:shadow-2xl transform hover:scale-105 text-lg disabled:transform-none"
            >
              <div className="flex items-center justify-center">
                <Chrome className="h-5 w-5 mr-3 group-hover:text-blue-600 transition-colors duration-200" />
                <span className="group-hover:text-blue-700">Sign in with Google</span>
              </div>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default Login;