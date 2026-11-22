import { useState } from 'react';
import { useStore } from '../store.jsx';
import { Icon } from '../components/ui.jsx';

const AGREEMENT_TEXT = `AI Authorized Agent Service Agreement

1. ACCESSIBILITY DECLARATION
I declare that I am using AI communication services that may assist with speech, hearing, or other accessibility needs. The AI system can communicate with third parties on my behalf.

2. CALL AUTHORIZATION
I authorize the AI employees to make phone calls on my behalf to conduct business operations including but not limited to: scheduling appointments, requesting quotes, making reservations, confirming orders, and general business communication.

3. SCOPE OF AUTHORITY
The AI employees have authority to:
• Request information and quotes
• Schedule and confirm appointments
• Negotiate terms within approved parameters
• Represent my business identity

The AI employees do NOT have authority to:
• Complete financial transactions without explicit instruction
• Sign legal documents
• Make commitments beyond routine business operations

4. ACCURACY OF INFORMATION
I confirm that all business information provided to the AI system is accurate and current. I am responsible for updating any changes to business details, policies, or preferences.

5. DATA SECURITY
We do not store your login credentials or passwords. Your accounts remain secure on your local machine. The AI system uses saved sessions only—never stores sensitive authentication information.

6. CALL RECORDS
The system maintains logs of AI calls and communications. These records are for business operations and record-keeping purposes only.

7. LIABILITY
I assume responsibility for actions taken by AI employees acting under this authorization. The business using this service is liable for calls made and representations made by the AI system.

8. EFFECTIVE DATE
This agreement is effective upon acceptance and continues until terminated by the user.

By accepting these terms, you authorize the AI staff system to operate as described above.`;

export default function Onboarding() {
  const { state, actions } = useStore();
  const [step, setStep] = useState('terms');
  const [agreed, setAgreed] = useState(false);
  const [phoneChoice, setPhoneChoice] = useState(null);
  const [saving, setSaving] = useState(false);

  const handleAgree = async () => {
    setSaving(true);
    try {
      await actions.completeOnboarding({ step: 'terms', agreed: true });
      setStep('phone');
    } finally {
      setSaving(false);
    }
  };

  const handlePhoneChoice = async (choice) => {
    setPhoneChoice(choice);
    setSaving(true);
    try {
      await actions.completeOnboarding({ step: 'phone', phoneChoice: choice });
      setStep('done');
    } finally {
      setSaving(false);
    }
  };

  const handleFinish = async () => {
    setSaving(true);
    try {
      await actions.markOnboardingComplete();
      window.location.hash = '#/team';
    } finally {
      setSaving(false);
    }
  };

  return (
    <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '20px', background: 'var(--bg)' }}>
      <div style={{ maxWidth: '650px', width: '100%' }}>
        {step === 'terms' && (
          <div className="stack" style={{ '--gap': '24px' }}>
            <div className="stack" style={{ '--gap': '8px' }}>
              <h1 style={{ fontSize: '32px', fontWeight: 600, margin: 0, color: 'var(--ink)' }}>Welcome to AI Staff</h1>
              <p className="muted" style={{ fontSize: '15px', margin: 0 }}>Let's get your business set up to hire AI employees</p>
            </div>

            <div className="card card-pad stack" style={{ '--gap': '16px' }}>
              <h2 className="h2" style={{ fontSize: '18px', marginBottom: '8px' }}>Service Agreement</h2>
              <p className="small muted" style={{ margin: 0 }}>Please review our authorization agreement. We never store your login credentials—only saved sessions.</p>

              <div style={{
                background: 'var(--surface)',
                border: '1px solid var(--border)',
                borderRadius: '10px',
                padding: '16px',
                maxHeight: '320px',
                overflow: 'auto',
                fontSize: '13px',
                lineHeight: 1.6,
                whiteSpace: 'pre-wrap',
                wordBreak: 'break-word',
                color: 'var(--ink2)',
                fontFamily: 'var(--mono)',
              }}>
                {AGREEMENT_TEXT}
              </div>

              <label className="inline" style={{ gap: 10, alignItems: 'flex-start', padding: '12px 0' }}>
                <input
                  type="checkbox"
                  checked={agreed}
                  onChange={(e) => setAgreed(e.target.checked)}
                  style={{ marginTop: '3px', width: '18px', height: '18px', cursor: 'pointer', accentColor: 'var(--accent)' }}
                />
                <span className="small" style={{ lineHeight: 1.5 }}>
                  I have read and agree to the AI Authorized Agent Service Agreement
                </span>
              </label>

              <button
                type="button"
                className="btn btn-primary"
                disabled={!agreed || saving}
                onClick={handleAgree}
                style={{ width: '100%' }}
              >
                {saving ? 'Saving…' : 'Continue to phone setup'}
              </button>
            </div>
          </div>
        )}

        {step === 'phone' && (
          <div className="stack" style={{ '--gap': '24px' }}>
            <div className="stack" style={{ '--gap': '8px' }}>
              <h1 style={{ fontSize: '32px', fontWeight: 600, margin: 0, color: 'var(--ink)' }}>Phone Setup</h1>
              <p className="muted" style={{ fontSize: '15px', margin: 0 }}>Choose how your AI employees will handle calls</p>
            </div>

            <div className="card card-pad stack" style={{ '--gap': '12px' }}>
              <p className="small" style={{ margin: 0, marginBottom: '12px', color: 'var(--ink2)' }}>
                Your AI employees can make and receive business calls. Select one primary option below, or skip and add more later via Telnyx.
              </p>

              <button
                type="button"
                className="card card-pad"
                onClick={() => handlePhoneChoice('port')}
                disabled={saving}
                style={{
                  cursor: 'pointer',
                  border: phoneChoice === 'port' ? '2px solid var(--accent)' : '1px solid var(--border)',
                  background: phoneChoice === 'port' ? 'var(--accent-soft)' : 'var(--surface)',
                  padding: '16px',
                  transition: 'all 0.2s',
                }}
              >
                <div className="inline between" style={{ gap: 12 }}>
                  <div className="stack" style={{ '--gap': '4px', textAlign: 'left', flex: 1 }}>
                    <strong className="small">Port my business phone</strong>
                    <span className="tiny muted">Use your existing business number. We'll guide you through Telnyx porting.</span>
                  </div>
                  <Icon name="phone" size={24} style={{ flex: 'none', color: 'var(--accent)', opacity: phoneChoice === 'port' ? 1 : 0.3 }} />
                </div>
              </button>

              <button
                type="button"
                className="card card-pad"
                onClick={() => handlePhoneChoice('textnow')}
                disabled={saving}
                style={{
                  cursor: 'pointer',
                  border: phoneChoice === 'textnow' ? '2px solid var(--accent)' : '1px solid var(--border)',
                  background: phoneChoice === 'textnow' ? 'var(--accent-soft)' : 'var(--surface)',
                  padding: '16px',
                  transition: 'all 0.2s',
                }}
              >
                <div className="inline between" style={{ gap: 12 }}>
                  <div className="stack" style={{ '--gap': '4px', textAlign: 'left', flex: 1 }}>
                    <strong className="small">Use TextNow (Free)</strong>
                    <span className="tiny muted">A free phone number for incoming and outgoing calls. Get started immediately.</span>
                  </div>
                  <Icon name="phone" size={24} style={{ flex: 'none', color: 'var(--accent)', opacity: phoneChoice === 'textnow' ? 1 : 0.3 }} />
                </div>
              </button>

              <div style={{ height: '1px', background: 'var(--border)' }} />

              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => handlePhoneChoice('skip')}
                disabled={saving}
              >
                Skip for now (set up later)
              </button>
            </div>
          </div>
        )}

        {step === 'done' && (
          <div className="stack" style={{ '--gap': '24px' }}>
            <div className="stack" style={{ '--gap': '8px' }}>
              <h1 style={{ fontSize: '32px', fontWeight: 600, margin: 0, color: 'var(--ink)' }}>All set!</h1>
              <p className="muted" style={{ fontSize: '15px', margin: 0 }}>Your AI team is ready to hire and deploy</p>
            </div>

            <div className="card card-pad stack" style={{ '--gap': '16px' }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <div className="stack" style={{ '--gap': '8px', padding: '14px', background: 'var(--accent-soft)', borderRadius: '10px', textAlign: 'center' }}>
                  <Icon name="check-circle" size={32} style={{ color: 'var(--accent)', margin: '0 auto' }} />
                  <strong className="small">Agreement signed</strong>
                  <span className="tiny muted">✓ Authorized for calls</span>
                </div>

                <div className="stack" style={{ '--gap': '8px', padding: '14px', background: 'var(--accent-soft)', borderRadius: '10px', textAlign: 'center' }}>
                  <Icon name="phone" size={32} style={{ color: 'var(--accent)', margin: '0 auto' }} />
                  <strong className="small">Phone ready</strong>
                  <span className="tiny muted">✓ {phoneChoice === 'port' ? 'Porting setup' : phoneChoice === 'textnow' ? 'TextNow active' : 'To configure'}</span>
                </div>
              </div>

              <div style={{ background: 'var(--bg)', border: '1px solid var(--border-soft)', borderRadius: '10px', padding: '14px' }}>
                <p className="small" style={{ margin: 0, lineHeight: 1.6 }}>
                  You can now hire your first AI employee. Visit <strong>My team</strong> to add them, or explore the <strong>Setup</strong> menu to connect more services.
                </p>
              </div>

              <button
                type="button"
                className="btn btn-primary"
                onClick={handleFinish}
                disabled={saving}
                style={{ width: '100%' }}
              >
                {saving ? 'Starting up…' : 'Go to my team'}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
