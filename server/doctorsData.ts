export interface DoctorSeed {
  id: string;
  name: string;
  specialty: string;
  qualification: string;
  experienceYears: number;
  feeInr: number;
  slotDurationMin: number;
  workingDays: number[]; // 0 = Sun ... 6 = Sat in Asia/Kolkata
  startTime: string; // HH:mm
  endTime: string; // HH:mm
  breakStart: string; // HH:mm
  breakEnd: string; // HH:mm
  languages: string[];
  roomNumber: string;
  bio: string;
  imageUrl: string;
}

export const SEED_DOCTORS: DoctorSeed[] = [
  {
    id: 'dr-priya-sharma',
    name: 'Dr. Priya Sharma',
    specialty: 'Cardiology',
    qualification: 'MD (General Medicine), DM (Cardiology)',
    experienceYears: 14,
    feeInr: 900,
    slotDurationMin: 30,
    workingDays: [1, 2, 3, 4, 5, 6],
    startTime: '09:30',
    endTime: '17:30',
    breakStart: '13:00',
    breakEnd: '14:30',
    languages: ['English', 'Hindi', 'Kannada'],
    roomNumber: 'Suite 201 · Wing A',
    bio: 'Specializes in preventive cardiology, hypertension management, echocardiography, and lipid risk assessment.',
    imageUrl: '/src/assets/images/doc_ananya_sharma_1795682579229.jpg',
  },
  {
    id: 'dr-vikram-singh',
    name: 'Dr. Vikram Singh',
    specialty: 'Orthopedics',
    qualification: 'MBBS, MS (Orthopedics), Fellowship in Sports Medicine',
    experienceYears: 11,
    feeInr: 800,
    slotDurationMin: 30,
    workingDays: [1, 2, 3, 4, 5, 6],
    startTime: '10:00',
    endTime: '18:00',
    breakStart: '13:30',
    breakEnd: '15:00',
    languages: ['English', 'Hindi', 'Marathi'],
    roomNumber: 'Suite 104 · Wing B',
    bio: 'Focuses on joint preservation, ligament rehabilitation, posture-related spine care, and minimally invasive arthroscopy.',
    imageUrl: '/src/assets/images/doc_rohan_deshmukh_1795682580489.jpg',
  },
  {
    id: 'dr-meera-nair',
    name: 'Dr. Meera Nair',
    specialty: 'Pediatrics',
    qualification: 'MBBS, MD (Pediatrics), IAP Fellowship',
    experienceYears: 10,
    feeInr: 650,
    slotDurationMin: 20,
    workingDays: [1, 2, 3, 4, 5, 6],
    startTime: '09:00',
    endTime: '17:00',
    breakStart: '13:00',
    breakEnd: '14:00',
    languages: ['English', 'Malayalam', 'Kannada', 'Hindi'],
    roomNumber: 'Suite 102 · Wing A',
    bio: 'Provides newborn wellness checks, childhood immunization planning, developmental screening, and pediatric nutrition guidance.',
    imageUrl: '/src/assets/images/doc_meera_nair_1795682581082.jpg',
  },
  {
    id: 'dr-vivek-kulkarni',
    name: 'Dr. Vivek Kulkarni',
    specialty: 'Neurology',
    qualification: 'MD (Medicine), DM (Neurology)',
    experienceYears: 16,
    feeInr: 1000,
    slotDurationMin: 30,
    workingDays: [2, 3, 4, 5, 6],
    startTime: '10:30',
    endTime: '18:30',
    breakStart: '13:30',
    breakEnd: '15:00',
    languages: ['English', 'Kannada', 'Marathi', 'Hindi'],
    roomNumber: 'Suite 302 · Wing A',
    bio: 'Experienced in migraine protocols, peripheral neuropathy, sleep-linked neurological care, and stroke recovery follow-ups.',
    imageUrl: '/src/assets/images/doc_vikram_kulkarni_1795682581253.jpg',
  },
  {
    id: 'dr-amara-iyer',
    name: 'Dr. Amara Iyer',
    specialty: 'Dermatology',
    qualification: 'MBBS, MD (Dermatology, Venereology & Leprology)',
    experienceYears: 8,
    feeInr: 700,
    slotDurationMin: 20,
    workingDays: [1, 2, 3, 4, 5],
    startTime: '10:00',
    endTime: '17:40',
    breakStart: '13:20',
    breakEnd: '14:20',
    languages: ['English', 'Tamil', 'Kannada', 'Hindi'],
    roomNumber: 'Suite 205 · Wing B',
    bio: 'Treats clinical eczema, acne, hair-fall diagnostics, allergy patch testing, and evidence-based skin barrier care.',
    imageUrl: '/src/assets/images/doc_priya_iyer_1795682581710.jpg',
  },
  {
    id: 'dr-arjun-malhotra',
    name: 'Dr. Arjun Malhotra',
    specialty: 'Internal Medicine',
    qualification: 'MBBS, MD (Internal Medicine), PG Dip Diabetology',
    experienceYears: 12,
    feeInr: 600,
    slotDurationMin: 20,
    workingDays: [0, 1, 2, 3, 4, 5, 6],
    startTime: '08:30',
    endTime: '19:00',
    breakStart: '13:30',
    breakEnd: '15:00',
    languages: ['English', 'Hindi', 'Punjabi'],
    roomNumber: 'Suite 101 · Wing A',
    bio: 'Primary care consultant for metabolic disorders, diabetes care, seasonal fevers, thyroid balance, and adult preventive checkups.',
    imageUrl: '/src/assets/images/doc_arjun_malhotra_1795682581716.jpg',
  },
];
