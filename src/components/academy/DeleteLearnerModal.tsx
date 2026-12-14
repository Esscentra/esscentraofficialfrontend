import { useEffect, useState } from 'react';
import { Modal } from '@/components/ui/Modal';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { useToast } from '@/components/ui/Toast';
import { getErrorMessage } from '@/lib/utils';
import { deleteApplication } from '@/lib/academyApi';

export interface LearnerToDelete {
  id: string;
  applicationReference: string;
  fullName: string;
  paid: boolean;
}

/** Deleting can't be undone, so it says what goes, what stays, and asks for the reference. */
export function DeleteLearnerModal({
  learner,
  onClose,
  onDeleted,
}: {
  learner: LearnerToDelete | null;
  onClose: () => void;
  onDeleted: () => void;
}) {
  const toast = useToast();
  const [typed, setTyped] = useState('');
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setTyped('');
    setReason('');
  }, [learner?.id]);

  const matches = !!learner && typed.trim().toUpperCase() === learner.applicationReference;

  const submit = async () => {
    if (!learner || !matches || busy) return;
    setBusy(true);
    try {
      const res = await deleteApplication(learner.id, {
        confirmReference: typed.trim(),
        reason: reason.trim() || undefined,
      });
      toast.success(`${res.applicationReference} deleted`, res.paymentKept ? 'The payment record was kept.' : undefined);
      onDeleted();
    } catch (e) {
      toast.error('Could not delete the learner', getErrorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal open={!!learner} onClose={() => !busy && onClose()} title="Delete this learner?">
      {learner && (
        <form
          className="space-y-5"
          onSubmit={(e) => {
            e.preventDefault();
            void submit();
          }}
        >
          <div className="space-y-3 text-sm leading-relaxed text-slate-300">
            <p>
              <strong className="text-white">{learner.fullName}</strong> ({learner.applicationReference}) will lose access
              to their learner profile. This can't be undone.
            </p>
            <ul className="list-disc space-y-1.5 pl-5">
              <li>Erased: contact details, application answers, notes, learner profile and logged emails.</li>
              <li>
                {learner.paid
                  ? "Kept: the payment with the payer's name, and attendance marks."
                  : 'Kept: the reference number and attendance marks, without a name.'}
              </li>
              {learner.paid && <li>The fee isn't refunded. If a refund is due, make it in Razorpay.</li>}
            </ul>
          </div>
          <Input
            label={`Type ${learner.applicationReference} to confirm`}
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            autoComplete="off"
            spellCheck={false}
            autoFocus
          />
          <Input
            label="Reason (optional)"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            maxLength={300}
            hint="Saved in the audit trail. Leave out personal details."
          />
          <div className="flex flex-wrap justify-end gap-3">
            <Button type="button" variant="secondary" onClick={onClose} disabled={busy}>
              Keep learner
            </Button>
            <Button type="submit" variant="danger" loading={busy} disabled={!matches}>
              Delete learner
            </Button>
          </div>
        </form>
      )}
    </Modal>
  );
}
