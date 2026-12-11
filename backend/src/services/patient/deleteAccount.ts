import type { Types } from 'mongoose';
import { Booking } from '../../models/Booking.js';
import { Consultation } from '../../models/Consultation.js';
import { EmailOtp } from '../../models/EmailOtp.js';
import { Patient } from '../../models/Patient.js';
import { PatientSession } from '../../models/PatientSession.js';
import { User } from '../../models/User.js';
import { AppError } from '../http.js';

// Appointments that are still running: the account cannot be deleted in the middle of one
const UNFINISHED = ['awaiting_payment', 'payment_review', 'confirmed', 'in_progress', 'chat_ended'];

/**
 * Deletes a patient account at the patient's request (from the app or the website).
 *
 * Personal details are removed: the email and name, the refund UPI id, the
 * onboarding details given on first open, saved AI chats and all logins. The
 * account record itself stays, blocked and nameless, so finished bookings,
 * payments and doctor earnings remain correct (kept as required by law).
 * Logging in again with the same email later starts a new, empty account.
 */
export const deletePatientAccount = async (patientId: Types.ObjectId): Promise<void> => {
  const patient = await Patient.findById(patientId);
  if (!patient) throw new AppError(404, 'Account not found.', 'not_found');

  if (await Booking.exists({ patient: patientId, status: { $in: UNFINISHED } })) {
    throw new AppError(
      409,
      'You have an appointment that is not finished yet. Cancel it or wait until it ends, then delete your account.',
      'unfinished_booking'
    );
  }

  const email = patient.email;
  await Patient.updateOne(
    { _id: patientId },
    { $set: { email: `deleted-${patientId}@deleted.invalid`, name: '', upiId: '', isBlocked: true } }
  );
  await Promise.all([
    PatientSession.deleteMany({ patient: patientId }),
    EmailOtp.deleteMany({ email }),
    User.deleteMany({ email }),
    Consultation.deleteMany({ account: patientId }),
    Booking.updateMany({ patient: patientId }, { $set: { 'patientInfo.name': 'Deleted user' } }),
  ]);
};
