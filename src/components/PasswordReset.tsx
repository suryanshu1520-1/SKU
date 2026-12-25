import { useState } from 'react';
import { motion } from 'motion/react';
import { supabase } from '../lib/supabase';
import { Loader2, Lock, CheckCircle2, AlertCircle, Eye, EyeOff } from 'lucide-react';

interface PasswordResetProps {
  onClose: () => void;
}

export default function PasswordReset({ onClose }: PasswordResetProps) {
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [status, setStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');
  const [errorMsg, setErrorMsg] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const handleUpdatePassword = async (e: React.FormEvent) => {
    e.preventDefault();

    if (newPassword.length < 6) {
      setErrorMsg('Password must be at least 6 characters.');
      setStatus('error');
      return;
    }

    if (newPassword !== confirmPassword) {
      setErrorMsg('Passwords do not match.');
      setStatus('error');
      return;
    }

    setStatus('loading');
    setErrorMsg('');

    try {
      const { error } = await supabase.auth.updateUser({ password: newPassword });
      if (error) throw error;

      setStatus('success');

      // Clear hash fragment from URL to prevent recovery loop
      window.history.replaceState(null, '', window.location.pathname);

      setTimeout(() => {
        onClose();
      }, 2000);
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to update password. Try again.');
      setStatus('error');
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-[300] flex items-center justify-center p-6 bg-canvas/60"
      onClick={onClose}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.9, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.9, y: 20 }}
        transition={{ type: "spring", damping: 25, stiffness: 300 }}
        onClick={(e) => e.stopPropagation()}
        className="bg-panel border border-line p-8 md:p-10 rounded-md max-w-md w-full shadow-pop"
      >
        <div className="flex flex-col items-center text-center">
          <div className="p-3 bg-raised border border-line rounded-md mb-6">
            <Lock className="w-6 h-6 text-good" />
          </div>

          <h2 className="text-xs font-semibold text-ink-2 mb-2">
            Reset Your Password
          </h2>
          <p className="text-xs text-ink-3 mb-6 font-sans leading-relaxed">
            Choose a new password for your account.
          </p>

          {status === 'success' ? (
            <div className="w-full p-4 bg-good/10 border border-good/25 text-good text-xs font-sans rounded-md leading-relaxed flex items-center gap-3">
              <CheckCircle2 className="w-5 h-5 shrink-0 text-good" />
              <span>Password updated successfully. Redirecting...</span>
            </div>
          ) : (
            <form onSubmit={handleUpdatePassword} className="w-full space-y-4">
              {/* New Password */}
              <div className="text-left">
                <label className="block text-xs font-sans text-ink-2 mb-1.5 font-medium">
                  New Password
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
                    <Lock className="h-4 w-4 text-ink-3" />
                  </div>
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className="block w-full pl-10 pr-10 py-2.5 border border-line rounded-md bg-raised/60 text-ink placeholder-ink-3 focus:outline-none focus:ring-1 focus:ring-good/60 focus:border-good/60 text-xs font-sans transition-all"
                    placeholder="Minimum 6 characters"
                    disabled={status === 'loading'}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute inset-y-0 right-0 pr-3 flex items-center text-ink-3 hover:text-ink transition-colors cursor-pointer"
                    tabIndex={-1}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {/* Confirm Password */}
              <div className="text-left">
                <label className="block text-xs font-sans text-ink-2 mb-1.5 font-medium">
                  Confirm New Password
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
                    <Lock className="h-4 w-4 text-ink-3" />
                  </div>
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className="block w-full pl-10 pr-3 py-2.5 border border-line rounded-md bg-raised/60 text-ink placeholder-ink-3 focus:outline-none focus:ring-1 focus:ring-good/60 focus:border-good/60 text-xs font-sans transition-all"
                    placeholder="Re-enter new password"
                    disabled={status === 'loading'}
                  />
                </div>
              </div>

              {errorMsg && (
                <div className="p-3 bg-bad/10 border border-bad/25 text-bad text-xs font-sans rounded-md flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 text-bad mt-0.5" />
                  <span>{errorMsg}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={status === 'loading'}
                className="w-full flex items-center justify-center gap-2 py-2.5 px-6 bg-good hover:bg-good text-on-gold font-sans text-xs font-semibold rounded-md transition-all shadow-pop disabled:opacity-50 cursor-pointer"
              >
                {status === 'loading' ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    UPDATING...
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="w-4 h-4" />
                    Update Password
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={onClose}
                className="text-xs text-ink-3 hover:text-ink font-sans transition-colors"
              >
                Cancel
              </button>
            </form>
          )}
        </div>
      </motion.div>
    </motion.div>
  );
}