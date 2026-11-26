import { useCallback, useEffect, useState } from 'react';
import AdminDashboard from './components/AdminDashboard.tsx';
import BookingPage from './components/BookingPage.tsx';
import DoctorsDirectory from './components/DoctorsDirectory.tsx';
import Footer from './components/Footer.tsx';
import HomePage from './components/HomePage.tsx';
import Navbar from './components/Navbar.tsx';
import PatientLookupPage from './components/PatientLookupPage.tsx';
import type { Doctor, PageView } from './types.ts';

export default function App() {
  const [currentPage, setCurrentPage] = useState<PageView>('home');
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [doctorsLoading, setDoctorsLoading] = useState(true);
  const [selectedSpecialty, setSelectedSpecialty] = useState<string>('All');
  const [selectedDoctorForBooking, setSelectedDoctorForBooking] = useState<string | null>(null);
  const [prefillBookingRef, setPrefillBookingRef] = useState<string>('');
  const [adminToken, setAdminToken] = useState<string | null>(null);

  const loadDoctors = useCallback(async () => {
    setDoctorsLoading(true);
    try {
      const res = await fetch('/api/doctors');
      const data = await res.json();
      if (res.ok && Array.isArray(data.doctors)) {
        setDoctors(data.doctors as Doctor[]);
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

  const handleNavigate = (page: PageView) => {
    setCurrentPage(page);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSelectSpecialty = (specialty: string) => {
    setSelectedSpecialty(specialty);
    handleNavigate('doctors');
  };

  const handleBookDoctor = (doctorId: string) => {
    setSelectedDoctorForBooking(doctorId);
    handleNavigate('book');
  };

  const handleGoToLookup = (bookingRef: string) => {
    setPrefillBookingRef(bookingRef);
    handleNavigate('lookup');
  };

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900">
      <Navbar currentPage={currentPage} onNavigate={handleNavigate} />

      <div className="flex-1">
        {currentPage === 'home' && (
          <HomePage
            doctors={doctors}
            onNavigate={handleNavigate}
            onSelectDoctorForBooking={handleBookDoctor}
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
            onGoToLookup={handleGoToLookup}
          />
        )}

        {currentPage === 'lookup' && (
          <PatientLookupPage prefillBookingRef={prefillBookingRef} />
        )}

        {currentPage === 'admin' && (
          <AdminDashboard
            adminToken={adminToken}
            onSetAdminToken={setAdminToken}
            onDoctorsUpdated={loadDoctors}
          />
        )}
      </div>

      <Footer onNavigate={handleNavigate} />
    </div>
  );
}
