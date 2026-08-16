import React, { useState } from 'react';
import { 
  auth, 
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword
} from '../services/firebase';
import { User } from 'firebase/auth';
import { motion } from 'motion/react';
import { Mail, Lock, ArrowRight, ShieldCheck, Loader, AlertCircle } from 'lucide-react';
import { StockDigitizerLogo } from './StockDigitizerLogo';

interface AuthViewProps {
  onAuthSuccess: (user: User | { email: string; displayName: string; phoneNumber?: string; isDemo?: boolean }) => void;
}

export function AuthView({ onAuthSuccess }: AuthViewProps) {
  const [isSignUp, setIsSignUp] = useState<boolean>(false);
  const [emailOrUser, setEmailOrUser] = useState<string>('');
  const [password, setPassword] = useState<string>('');
  
  // Status states
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Helper to transform plain username to email format
  const getCleanEmail = (input: string): string => {
    const trimmed = input.trim();
    if (!trimmed.includes('@')) {
      return `${trimmed.toLowerCase()}@stockdigitizer.com`;
    }
    return trimmed;
  };

  const handleEmailAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!emailOrUser || !password) {
      setErrorMsg('Please enter both username/email and password.');
      return;
    }

    if (password.length < 6) {
      setErrorMsg('Password should be at least 6 characters.');
      return;
    }

    setIsLoading(true);
    setErrorMsg(null);
    setSuccessMsg(null);

    const targetEmail = getCleanEmail(emailOrUser);

    try {
      if (isSignUp) {
        if (!targetEmail.includes('.') || targetEmail.length < 5) {
          throw new Error('Please specify a valid full email address format (e.g., operator@domain.com) to create a real account.');
        }
        const userCredential = await createUserWithEmailAndPassword(auth, targetEmail, password);
        setSuccessMsg('Account created successfully! Session linked securely.');
        setTimeout(() => {
          onAuthSuccess(userCredential.user);
        }, 1000);
      } else {
        const userCredential = await signInWithEmailAndPassword(auth, targetEmail, password);
        setSuccessMsg('Logged in successfully!');
        setTimeout(() => {
          onAuthSuccess(userCredential.user);
        }, 1000);
      }
    } catch (err: any) {
      console.error(err);
      let message = err.message || 'An error occurred during authentication.';
      
      if (err.code === 'auth/wrong-password' || err.code === 'auth/invalid-credential') {
        message = 'Invalid username or password.';
      } else if (err.code === 'auth/email-already-in-use') {
        message = 'This email address is already registered.';
      } else if (err.code === 'auth/user-not-found') {
        message = 'No account found with this username/email.';
      } else if (err.code === 'auth/weak-password') {
        message = 'The security passcode is too weak. Must be at least 6 characters.';
      } else if (err.code === 'auth/network-request-failed') {
        message = 'Network connection to authentication server failed. Please check you are online.';
      }

      setErrorMsg(message);
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F9F9F9] flex items-center justify-center p-6 relative overflow-hidden">
      {/* Dynamic vector backdrop decoration */}
      <div className="absolute inset-0 select-none opacity-40 pointer-events-none" style={{ backgroundImage: 'radial-gradient(#d4af37 1.5px, transparent 1.5px)', backgroundSize: '32px 32px' }}></div>
      <div className="absolute top-1/4 left-1/4 w-[400px] h-[400px] bg-[#D4AF37]/5 rounded-full blur-[120px] pointer-events-none"></div>
      <div className="absolute bottom-1/4 right-1/4 w-[400px] h-[400px] bg-neutral-800/5 rounded-full blur-[120px] pointer-events-none"></div>

      <div className="absolute top-6 left-8 flex items-center gap-3">
        <StockDigitizerLogo className="w-8 h-8" />
        <div>
          <h1 className="font-display text-[#2C2C2C] text-sm tracking-wide font-semibold">STOCK DIGITIZER</h1>
          <p className="text-[10px] tracking-widest text-[#D4AF37] uppercase font-bold">LEDGER SYSTEM</p>
        </div>
      </div>

      <motion.div 
        initial={{ opacity: 0, y: 15 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease: "easeOut" }}
        className="w-full max-w-md bg-white border border-[#E5E5E5] rounded-3xl p-8 relative z-10 shadow-xl"
      >
        <div className="text-center mb-8 flex flex-col items-center">
          <StockDigitizerLogo className="w-16 h-16 mb-4" />
          <h2 className="text-2xl font-display font-semibold text-[#2C2C2C] leading-tight">STOCK DIGITIZER</h2>
          <p className="text-xs text-gray-400 mt-2 font-sans">
            Please log in with your email to synchronize batches with the central ledger.
          </p>
        </div>

        {/* Global Feedback Statuses */}
        {errorMsg && (
          <div className="p-3.5 bg-rose-50 border border-rose-100 rounded-xl mb-5 text-xs text-rose-700 flex flex-col gap-2">
            <div className="flex items-start gap-2.5">
              <AlertCircle className="w-4.5 h-4.5 flex-shrink-0" />
              <span className="leading-normal">{errorMsg}</span>
            </div>
            {errorMsg.includes('operation-not-allowed') && (
              <div className="mt-1 text-[11px] text-rose-800 bg-white/50 p-2 rounded-lg border border-rose-200/50 leading-relaxed font-sans">
                <strong>Why this happens:</strong> Email/Password login isn't enabled in your Firebase console. 
                <br />
                <span className="block mt-1">
                  💡 <strong>Tip:</strong> Click the <strong>"Enter App via Demo Mode"</strong> button below to instantly login as a guest and explore the Home Page and Dashboard!
                </span>
              </div>
            )}
          </div>
        )}

        {successMsg && (
          <div className="p-3.5 bg-emerald-50 border border-emerald-100 rounded-xl mb-5 text-xs text-emerald-800 flex items-start gap-2.5">
            <ShieldCheck className="w-4.5 h-4.5 flex-shrink-0 text-emerald-600" />
            <span className="leading-normal font-medium">{successMsg}</span>
          </div>
        )}

        {/* Form Container */}
        <form onSubmit={handleEmailAuth} className="space-y-4">
          <div>
            <label className="block text-[10px] font-bold text-gray-400 mb-1.5 uppercase tracking-wider">Username / Email Address</label>
            <div className="relative">
              <Mail className="w-4 h-4 text-gray-400 absolute left-3.5 top-3.5" />
              <input
                type="text"
                required
                placeholder="e.g., operator@domain.com"
                value={emailOrUser}
                onChange={(e) => setEmailOrUser(e.target.value)}
                className="w-full text-xs rounded-xl border-[#E5E5E5] pl-10.5 pr-4 py-3 bg-white text-gray-850 shadow-sm focus:border-[#D4AF37] focus:ring-1 focus:ring-[#D4AF37] font-semibold"
              />
            </div>
          </div>

          <div>
            <label className="block text-[10px] font-bold text-gray-400 mb-1.5 uppercase tracking-wider">Passcode Credentials</label>
            <div className="relative">
              <Lock className="w-4 h-4 text-gray-400 absolute left-3.5 top-3.5" />
              <input
                type="password"
                required
                placeholder="Enter security password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full text-xs rounded-xl border-[#E5E5E5] pl-10.5 pr-4 py-3 bg-white text-gray-850 shadow-sm focus:border-[#D4AF37] focus:ring-1 focus:ring-[#D4AF37] font-semibold"
              />
            </div>
          </div>

          <div className="pt-2">
            <button
              type="submit"
              disabled={isLoading}
              className="w-full bg-[#2C2C2C] text-[#D4AF37] border border-transparent rounded-xl py-3.5 font-semibold text-xs transition-all duration-200 active:scale-[0.98] cursor-pointer flex items-center justify-center gap-2 hover:bg-black/90 shadow-sm font-semibold"
            >
              {isLoading ? (
                <Loader className="w-4 h-4 animate-spin text-[#D4AF37]" />
              ) : (
                <>
                  {isSignUp ? 'Construct Operator Profile' : 'Gain Workspace Entry'} 
                  <ArrowRight className="w-3.5 h-3.5" />
                </>
              )}
            </button>
          </div>

          <div className="relative flex py-2 items-center">
            <div className="flex-grow border-t border-[#E5E5E5]"></div>
            <span className="flex-shrink mx-3 text-[10px] text-gray-400 font-bold uppercase tracking-wider">or bypass</span>
            <div className="flex-grow border-t border-[#E5E5E5]"></div>
          </div>

          <div>
            <button
              type="button"
              onClick={() => {
                onAuthSuccess({ 
                  email: 'demo@stockdigitizer.com', 
                  displayName: 'Demo Operator', 
                  isDemo: true 
                });
              }}
              className="w-full bg-white hover:bg-[#F4EFE0] text-[#2C2C2C] border-2 border-[#D4AF37]/40 hover:border-[#D4AF37] rounded-xl py-3.5 font-bold text-xs transition-all duration-205 active:scale-[0.98] cursor-pointer flex items-center justify-center gap-2 shadow-sm font-sans"
            >
              <ShieldCheck className="w-4 h-4 text-[#D4AF37]" />
              Enter App via Demo Mode
            </button>
          </div>

          <div className="text-center pt-3 text-xs text-gray-400">
            {isSignUp ? (
              <span>Already hold an access credential? <button type="button" onClick={() => setIsSignUp(false)} className="text-[#D4AF37] font-semibold underline cursor-pointer">Login as established user</button></span>
            ) : (
              <span>First session deployment? <button type="button" onClick={() => setIsSignUp(true)} className="text-[#D4AF37] font-semibold underline cursor-pointer">Setup username & password</button></span>
            )}
          </div>
        </form>
      </motion.div>
    </div>
  );
}
