// ============================================================
// Types for the standalone MR (Medical Representative) appointment page
// ============================================================

export interface MrProfile {
  id: string;
  phone: string;
  name: string;
  email: string | null;
  qualification: string | null;
  registration_number: string | null;
  clinic_hospital: string | null;
  address: string | null;
  city: string | null;
  state: string | null;
  pincode: string | null;
  created_at: string;
  updated_at: string;
}

export interface MrAppointment {
  id: string;
  mr_profile_id: string;
  appointment_date: string; // YYYY-MM-DD
  checked_in_at: string;    // ISO timestamp
  purpose: string | null;
  notes: string | null;
  created_at: string;
}

export interface MrLookupResult {
  profile: MrProfile | null;
  appointments: MrAppointment[];
}

export interface MrCheckInResult {
  profile: MrProfile;
  appointment: MrAppointment;
}
