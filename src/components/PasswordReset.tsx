import React, { useState } from 'react';
import { CircleAlert, CircleCheck } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { Button, Dialog, Notice, PasswordField } from './ui';

interface PasswordResetProps {
  onClose: () => void;
}

export default function PasswordReset({ onClose }: PasswordResetProps) {
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [status, setStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');
  const [errorMsg, setErrorMsg] = useState('');

  const handleUpdatePassword = async (e: React.FormEvent) => {
    e.preventDefault();

    if (newPassword.length < 6) {
      setErrorMsg('Use at least 6 characters.');
      setStatus('error');
      return;
    }

    if (newPassword !== confirmPassword) {
      setErrorMsg('The two passwords do not match.');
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
      setErrorMsg(err.message || 'Your password was not changed. Please try again.');
      setStatus('error');
    }
  };

  return (
    <Dialog isOpen onClose={onClose} title="Choose a new password">
      {status === 'success' ? (
        <Notice tone="good" icon={CircleCheck} role="status" className="mb-3">Your password is changed. You are signed in.</Notice>
      ) : (
        <form onSubmit={handleUpdatePassword} className="space-y-5 pb-2">
          <PasswordField label="New password" hint="At least 6 characters" autoComplete="new-password" value={newPassword} onChange={setNewPassword} disabled={status === 'loading'} />
          <PasswordField label="Type it again" autoComplete="new-password" value={confirmPassword} onChange={setConfirmPassword} disabled={status === 'loading'} />
          {errorMsg && <Notice tone="bad" icon={CircleAlert} role="alert">{errorMsg}</Notice>}
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button onClick={onClose}>Cancel</Button>
            <Button type="submit" variant="primary" loading={status === 'loading'}>Save password</Button>
          </div>
        </form>
      )}
    </Dialog>
  );
}
