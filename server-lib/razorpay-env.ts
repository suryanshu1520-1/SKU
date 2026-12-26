/** Reads a Razorpay credential, dropping stray quotes and spaces from a pasted value. */
function clean(value: string | undefined): string {
  return (value || '').trim().replace(/^["']+|["']+$/g, '').trim();
}

export function razorpayCredentials(): { keyId: string; keySecret: string } | null {
  const keyId = clean(process.env.RAZORPAY_KEY_ID);
  const keySecret = clean(process.env.RAZORPAY_KEY_SECRET);
  return keyId && keySecret ? { keyId, keySecret } : null;
}
