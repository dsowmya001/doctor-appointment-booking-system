import { useCallback, useEffect, useState } from 'react';
import AdminDashboard from './components/AdminDashboard.tsx';
import BookingPage from './components/BookingPage.tsx';
import DoctorsDirectory from './components/DoctorsDirectory.tsx';
import Footer from './components/Footer.tsx';
import HomePage from './components/HomePage.tsx';
import Navbar from './components/Navbar.tsx';
import PatientAccountPage from './components/PatientAccountPage.tsx';
import PatientAuthGate from './components/PatientAuthGate.tsx';
import PatientLookupPage from './components/PatientLookupPage.tsx';
import type { Doctor, PageView, PatientAccount } from './types.ts';
import { readJsonResponse } from './utils/api.ts';

function getInitialPageFromLocation(): PageView {
  if (typeof window === 'undefined') return 'home';
  const path = window.location.pathname.toLowerCase();
  const hash = window.location.hash.toLowerCase();
  if (path === '/admin' || hash === '#admin') {
    return 'admin';
  }
  return 'home';
}

export default function App() {
  const [currentPage, setCurrentPage] = useState<PageView>(getInitialPageFromLocation);
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [doctorsLoading, setDoctorsLoading] = useState(true);
  const [selectedSpecialty, setSelectedSpecialty] = useState<string>('All');
  const [selectedDoctorForBooking, setSelectedDoctorForBooking] = useState<string | null>(null);
  const [selectedDateForBooking, setSelectedDateForBooking] = useState<string | null>(null);
  const [selectedSlotForBooking, setSelectedSlotForBooking] = useState<string | null>(null);
  const [prefillBookingRef, setPrefillBookingRef] = useState<string>('');
  const [adminToken, setAdminToken] = useState<string | null>(null);

  // Patient session held strictly in memory (never localStorage/sessionStorage)
  const [patientToken, setPatientToken] = useState<string | null>(null);
  const [patientUser, setPatientUser] = useState<PatientAccount | null>(null);

  const loadDoctors = useCallback(async () => {
    setDoctorsLoading(true);
    try {
      const res = await fetch('/api/doctors');
      const data = await readJsonResponse<{ doctors?: Doctor[] }>(res);
      if (res.ok && Array.isArray(data.doctors)) {
        setDoctors(data.doctors);
      }
    } catch {
      // Keep UI graceful if network temporarily fails
    } finally {
      setDoctorsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDoctors();
  }, [loadDoctors]);

  const handleNavigate = useCallback((page: PageView) => {
    setCurrentPage(page);
    if (typeof window !== 'undefined') {
      if (page === 'admin') {
        if (window.location.hash !== '#admin') {
          window.history.replaceState(null, '', '#admin');
        }
      } else if (window.location.hash === '#admin' || window.location.pathname === '/admin') {
        window.history.replaceState(null, '', '/');
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, []);

  useEffect(() => {
    const syncFromUrl = () => {
      const next = getInitialPageFromLocation();
      if (next === 'admin') {
        setCurrentPage('admin');
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'a') {
        e.preventDefault();
        handleNavigate('admin');
      }
    };
    window.addEventListener('hashchange', syncFromUrl);
    window.addEventListener('popstate', syncFromUrl);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('hashchange', syncFromUrl);
      window.removeEventListener('popstate', syncFromUrl);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [handleNavigate]);

  const handleSelectSpecialty = (specialty: string) => {
    setSelectedSpecialty(specialty);
    handleNavigate('doctors');
  };

  const handleBookDoctor = (doctorId: string, date?: string, slot?: string) => {
    setSelectedDoctorForBooking(doctorId);
    setSelectedDateForBooking(date ?? null);
    setSelectedSlotForBooking(slot ?? null);
    handleNavigate('book');
  };

  const handleGoToLookup = (bookingRef: string) => {
    setPrefillBookingRef(bookingRef);
    handleNavigate('lookup');
  };

  const handlePatientAuthSuccess = (token: string, patient: PatientAccount) => {
    setPatientToken(token);
    setPatientUser(patient);
    handleNavigate('home');
  };

  const handlePatientSignOut = () => {
    setPatientToken(null);
    setPatientUser(null);
    handleNavigate('home');
  };

  // Owner Admin view stays directly accessible via /admin, #admin, Ctrl+Shift+A, or Staff Portal
  if (currentPage === 'admin') {
    return (
      <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900">
        <div className="flex-1">
          <AdminDashboard
            adminToken={adminToken}
            onSetAdminToken={setAdminToken}
            onDoctorsUpdated={loadDoctors}
            onBackToPublic={() => handleNavigate('home')}
          />
        </div>
        <Footer onNavigate={handleNavigate} />
      </div>
    );
  }

  // First screen of the website: Sign In or Create Account gate
  if (!patientToken || !patientUser) {
    return (
      <PatientAuthGate
        onAuthSuccess={handlePatientAuthSuccess}
        onOpenAdmin={() => handleNavigate('admin')}
      />
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900">
      <Navbar
        currentPage={currentPage}
        patientUser={patientUser}
        onNavigate={handleNavigate}
      />

      <div className="flex-1">
        {currentPage === 'home' && (
          <HomePage
            doctors={doctors}
            onNavigate={handleNavigate}
            onSelectDoctorForBooking={(doctorId) => handleBookDoctor(doctorId)}
            onSelectSpecialty={handleSelectSpecialty}
          />
        )}

        {currentPage === 'doctors' && (
          <DoctorsDirectory
            doctors={doctors}
            loading={doctorsLoading}
            initialSpecialty={selectedSpecialty}
            onBookDoctor={handleBookDoctor}
          />
        )}

        {currentPage === 'book' && (
          <BookingPage
            doctors={doctors}
            initialDoctorId={selectedDoctorForBooking}
            initialDate={selectedDateForBooking}
            initialSlot={selectedSlotForBooking}
            patientToken={patientToken}
            patientUser={patientUser}
            onGoToLookup={handleGoToLookup}
            onGoToAccount={() => handleNavigate('account')}
          />
        )}

        {currentPage === 'lookup' && (
          <PatientLookupPage
            prefillBookingRef={prefillBookingRef}
            patientUser={patientUser}
            onGoToAccount={() => handleNavigate('account')}
          />
        )}

        {currentPage === 'account' && (
          <PatientAccountPage
            patientToken={patientToken}
            patientUser={patientUser}
            onAuthSuccess={handlePatientAuthSuccess}
            onSignOut={handlePatientSignOut}
            onBookNew={() => handleNavigate('book')}
          />
        )}
      </div>

      <Footer onNavigate={handleNavigate} />
    </div>
  );
}
