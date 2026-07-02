export type BloodType =
  | 'A+'
  | 'A-'
  | 'B+'
  | 'B-'
  | 'AB+'
  | 'AB-'
  | 'O+'
  | 'O-';

export interface DonorLocation {
  region?: string;
  city?: string;
  subCity?: string;
  woreda?: string;
  kebele?: string;
  street?: string;
  homeNumber?: string;
}

export interface Donor {
  id: string;
  fullName: string;
  email: string;
  phone: string;

  username?: string;
  password?: string;
  bloodType: BloodType;
  fanNumber?: string; // 16-digit Unique ID
  appointmentRegion?: string;
  appointmentPlace?: string;
  appointmentTime?: string;
  donationAppointmentDate?: string;
  hasDisability?: string; // 'Yes' or 'No' (kept as string for dropdown simplicity, or boolean if easier)
  disabilityType?: string;
  lastDonation?: string;
  location: string; // Keep for backward compatibility
  locationDetails?: DonorLocation; // New detailed location
  latitude?: number;
  longitude?: number;
  availability: 'ready' | 'resting' | 'Passed_Test' | 'Failed_Test';
  totalDonations: number;
  impactScore: number;
  profilePicture?: string; // URL or base64 string for profile picture
  idCardFront?: string | null;
  idCardBack?: string | null;
  weight?: string | number; // Updated to string to match Prisma schema behavior
  age?: number;
  birthDate?: string; // ISO Date string
  medicalCondition?: string;
  gender?: string;
  maritalStatus?: string;
  lotteryId?: string;
  status?: 'Active' | 'Inactive' | 'Pending' | 'Rejected';
  rejectionReason?: string;
  donationStatus?: string; // 'Pending' | 'Passed'
  createdAt?: string;
}


