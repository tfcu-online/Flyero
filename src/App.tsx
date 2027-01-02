import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react';
import {
  ArrowRight, ArrowUpDown, BadgeCheck, BarChart3, Briefcase, CalendarDays, Check, ChevronDown,
  Globe2, LayoutDashboard, LogIn, Mail, Menu, Phone, Plane, QrCode, Search,
  ShieldCheck, Sparkles, Ticket, Users, X, MapPin, Plus, Pencil, Trash2, UserRound, FileText,
  Settings, CreditCard, Bell, Send, Radio, Download, Image as ImageIcon, Ban
} from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { BRAND_NAME } from '@/config';
import { searchLiveFlights, type LiveFlight } from '@/lib/liveFlights';
import { AuthScreen, AlertsScreen, TripsScreen } from '@/components/AccountScreens';
import { AdminGate } from '@/components/AdminGate';
import { AdminSecurity, AdminTeam } from '@/components/AdminTeam';
import { AdminSite } from '@/components/AdminSite';
import { AdminTravellers } from '@/components/AdminTravellers';
import { AdminPayments } from '@/components/AdminPayments';
import { AdminNotifications } from '@/components/AdminNotifications';
import { NoticeDialog } from '@/components/NoticeDialog';
import { addMileageByEmail, DEFAULT_SITE, fetchSiteSettings, getMileageCredits, isGiftCardKind, notifyBookingConfirmed, paymentProofUrl, sendBookingEmail, setMileageCredits as saveMileageCredits, uploadPaymentProof, type SiteSettings } from '@/lib/site';
import { NoticeBanner, NoticeBell, useTravellerNotices } from '@/components/TravellerNotices';
import { listBookingHistory, logBookingActivity, notifyBookingFlagged, type BookingActivity, type BookingHistoryEntry } from '@/lib/site';
import { flightNumber } from '@/lib/ticket';
import { TicketQr } from '@/components/TicketQr';
import { BookingFormModal, FlightFormModal } from '@/components/AdminForms';
import { SupportLauncher } from '@/components/SupportLauncher';
import ScrollToggle from '@/components/ScrollToggle';
import { can, fetchAdminProfile, isSuper, type AdminProfile } from '@/lib/admin';
import type { User } from '@supabase/supabase-js';
import { EnhancedCheckout } from '@/components/CheckoutFlow';
import { formatMiles, MILEAGE_PER_BOOKING, routeMileage } from '@/lib/mileage';
import { AboutPage, ContactPage, DealsPage, HelpPage } from '@/components/SitePages';
import { adminSessionActive, clearAdminSession, markAdminSession, touchAdminSession } from '@/lib/adminSession';
import { AirlineLogo } from '@/components/AirlineLogo';
import { openETicket, openBoardingPassDoc, openETicketPdf, openBoardingPassPdf, DocumentDownloads } from '@/components/TravelDocuments';
import { ensureFlightForBooking } from '@/lib/flightFactory';
import { airlineColors, cityImages, defaultDestination, defaultOrigin, fallbackFlights, isBlockedRoute } from '@/lib/routes';

export type Flight = {
  id: string;
  stopover_cities?: string | null;
  origin_code: string;
  origin_city: string;
  destination_code: string;
  destination_city: string;
  destination_country: string;
  airline: string;
  airline_code: string;
  flight_number?: string | null;
  departure_date?: string | null;
  departure_time: string;
  arrival_date?: string | null;
  arrival_time: string;
  duration: string;
  stops: string;
  cabin: string;
  price: number;
  original_price: number | null;
  seats_left: number;
  image_url: string;
  featured: boolean;
  active: boolean;
  approved: boolean;
};

export type Booking = {
  id: string;
  booking_reference: string;
  passenger_name: string;
  passenger_email: string;
  passenger_phone: string | null;
  passenger_gender?: string | null;
  travel_date: string;
  arrival_date?: string | null;
  user_id?: string | null;
  passengers: number;
  total_amount: number;
  status: string;
  created_at: string;
  flight_id: string | null;
  checkin_status?: string;
  checked_in_at?: string | null;
  seat_number?: string | null;
  boarding_group?: string | null;
  ticket_number?: string | null;
  payment_method?: string | null;
  payment_txid?: string | null;
  payment_proof_path?: string | null;
  mileage_used?: number | null;
  mileage_awarded?: boolean | null;
  checked_bags?: number;
  priority_boarding?: boolean;
  travel_insurance?: boolean;
  addons_total?: number;
  flights?: { origin_code?: string | null; destination_code?: string | null; origin_city: string; destination_city: string; airline: string; airline_code?: string | null; flight_number?: string | null; departure_time?: string | null; arrival_time?: string | null; duration?: string | null; stops?: string | null; stopover_cities?: string | null; image_url?: string } | null;
};

type View = 'home' | 'results' | 'checkout' | 'admin' | 'checkin' | 'boarding' | 'auth' | 'trips' | 'alerts' | 'deals' | 'about' | 'contact' | 'help';
type SearchMode = 'round' | 'oneway';
type FlightSource = 'live' | 'isft';

const BOOKING_COLUMNS = '*, flights(origin_code, destination_code, origin_city, destination_city, airline, airline_code, flight_number, departure_time, arrival_time, duration, stops, stopover_cities, image_url)';
// The public ticket shows bookings.payment_status, which no longer follows status on its own.
const paymentStatusFor = (status: string) =>
  status === 'confirmed' ? { payment_status: 'paid' } : status === 'rejected' ? { payment_status: 'flagged' } : {};
const HISTORY_LABELS: Record<string, string> = { confirmed: 'Confirm Payment', flagged: 'Flag Payment', cancelled: 'Cancel booking', checked_in: 'Desk check-in', deleted: 'Deleted' };
const money = (value: number) => '$' + value.toLocaleString('en-US');
const airlineStyle = (code: string) => { const c = airlineColors[code.toUpperCase()] ?? { bg: '#f1f5fc', color: '#0a1530' }; return { background: c.bg, color: c.color }; };
const liveFlightToFlight = (flight: LiveFlight): Flight => ({ id: flight.id, origin_code: flight.originCode, origin_city: flight.originCode, destination_code: flight.destinationCode, destination_city: flight.destinationCode, destination_country: 'Live provider', airline: flight.airline, airline_code: flight.airlineCode, departure_time: flight.departureTime, arrival_time: flight.arrivalTime, duration: flight.duration, stops: flight.stops, cabin: 'Economy', price: flight.price, original_price: null, seats_left: 22 + ([...flight.id].reduce((hash, char) => (hash * 31 + char.charCodeAt(0)) % 58, 7) % 58), image_url: cityImages.london, featured: false, active: true, approved: true });
const PAYMENT_LABELS: Record<string, string> = {
  btc: 'Bitcoin', bitcoin: 'Bitcoin', usdt: 'USDT', eth: 'Ethereum', usdc: 'USDC', sol: 'Solana',
  cashapp: 'Cash App', cash_app: 'Cash App', paypal: 'PayPal', venmo: 'Venmo', chime: 'Chime',
  bank_transfer: 'Bank transfer', card: 'Card',
  gift_flyero: 'Flyero gift card', gift_razer_gold: 'Razer Gold', gift_steam: 'Steam', gift_apple: 'Apple', gift_visa: 'Visa',
};
const paymentLabel = (kind?: string | null) => {
  const key = (kind ?? '').toLowerCase();
  return PAYMENT_LABELS[key] ?? (kind ? kind.replace(/_/g, ' ') : '');
};

const dateLabel = (value: string) => new Date(`${value}T12:00:00`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
// Inventory dates are optional, so an empty string keeps older routes readable instead of printing Invalid Date.
const scheduleDate = (value?: string | null) => (value ? dateLabel(value) : '');

function App() {
  const [view, setView] = useState<View>('home');
  const [flights, setFlights] = useState<Flight[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [selectedFlight, setSelectedFlight] = useState<Flight | null>(null);
  const [searchMode, setSearchMode] = useState<SearchMode>('round');
  const [flightSource, setFlightSource] = useState<FlightSource>('live');
  const [origin, setOrigin] = useState(defaultOrigin);
  const [destination, setDestination] = useState(defaultDestination);
  const [travelDate, setTravelDate] = useState('2026-12-18');
  const [returnDate, setReturnDate] = useState('2026-12-25');
  const [passengers, setPassengers] = useState(1);
  const [query, setQuery] = useState('');
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [notice, setNotice] = useState<{ title: string; message: string } | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSearching, setIsSearching] = useState(false);
  const [searchResults, setSearchResults] = useState<Flight[] | null>(null);
  const [checkedBooking, setCheckedBooking] = useState<Booking | null>(null);
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [adminProfile, setAdminProfile] = useState<AdminProfile | null>(null);
  const [adminStage, setAdminStage] = useState<'challenge' | 'enrol' | null>(null);
  const [authMode, setAuthMode] = useState<'signin' | 'signup'>('signin');
  const [pendingFlight, setPendingFlight] = useState<Flight | null>(null);
  const [activeNav, setActiveNav] = useState('flights');
  const [site, setSite] = useState<SiteSettings>(DEFAULT_SITE);

  useEffect(() => {
    void fetchSiteSettings().then(setSite);
  }, []);

  useEffect(() => {
    document.title = `${site.site_name} — flights, e-tickets and check-in`;
  }, [site.site_name]);

  useEffect(() => {
    if (view === 'home') setActiveNav('flights');
    else if (view === 'checkin' || view === 'boarding') setActiveNav('checkin');
    else if (view === 'admin') setActiveNav('manage');
    else if (view === 'trips' || view === 'alerts') setActiveNav('account');
    else if (view === 'deals') setActiveNav('deals');
    else if (view === 'about') setActiveNav('about');
    else if (view === 'contact') setActiveNav('contact');
    else if (view === 'help') setActiveNav('help');
  }, [view]);

  useEffect(() => {
    if (!isMenuOpen) return;
    const isPhone = window.matchMedia('(max-width: 760px)').matches;
    const previous = document.body.style.overflow;
    if (isPhone) document.body.style.overflow = 'hidden';
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') setIsMenuOpen(false); };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = previous;
    };
  }, [isMenuOpen]);

  const go = (target: View) => {
    setIsMenuOpen(false);
    setView(target);
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const [mileageCredits, setMileageCredits] = useState(0);

  useEffect(() => {
    if (!currentUser) { setMileageCredits(0); return; }
    void getMileageCredits(currentUser.id).then(setMileageCredits);
  }, [currentUser]);

  useEffect(() => {
    let mounted = true;
    void supabase.auth.getUser().then(({ data }) => { if (mounted) setCurrentUser(data.user); });
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => setCurrentUser(session?.user ?? null));
    return () => { mounted = false; listener.subscription.unsubscribe(); };
  }, []);

  useEffect(() => {
    const loadData = async () => {
      const flightResponse = await supabase.from('flights').select('*').eq('active', true).eq('approved', true).order('featured', { ascending: false });
      const visibleFlights = ((flightResponse.data ?? []) as Flight[]).filter(
        (flight) => !isBlockedRoute(flight),
      );
      setFlights(visibleFlights.length ? visibleFlights : fallbackFlights);
      if (currentUser) {
        const bookingResponse = await supabase.from('bookings').select('*, flights(origin_code, destination_code, origin_city, destination_city, airline, airline_code, flight_number, departure_time, arrival_time, duration, stops, stopover_cities, image_url)').order('created_at', { ascending: false });
        setBookings((bookingResponse.data ?? []) as Booking[]);
      } else setBookings([]);
      setIsLoading(false);
    };
    void loadData();
  }, [currentUser]);

  const featured = flights.filter((flight) => flight.featured).slice(0, 4);
  const destinations = useMemo(() => Array.from(new Map(flights.map((flight) => [flight.destination_city, flight])).values()), [flights]);
  const matchingFlights = flights.filter((flight) => {
    const routeMatch = flight.origin_city.toLowerCase().includes(origin.toLowerCase()) && flight.destination_city.toLowerCase().includes(destination.toLowerCase());
    const textMatch = `${flight.airline} ${flight.destination_city} ${flight.destination_country}`.toLowerCase().includes(query.toLowerCase());
    return routeMatch && textMatch;
  });

  const searchFlights = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setView('results');
    setNotice(null);
    setSearchResults(null);
    if (flightSource === 'isft') {
      setIsSearching(false);
      setSearchResults(flights.filter((flight) => flight.active !== false));
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    setIsSearching(true);
    try {
      const liveResults = await searchLiveFlights(origin, destination, travelDate, passengers, searchMode === 'round');
      setSearchResults(liveResults.map(liveFlightToFlight));
      
    } catch {
      // A provider outage leaves the saved catalogue results in place.
    } finally {
      setIsSearching(false);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const startBooking = (flight: Flight) => {
    setSelectedFlight(flight);
    setPendingFlight(flight);
    setView('checkout');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const submitBooking = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!selectedFlight) return;
    const form = new FormData(event.currentTarget);
    const payable = Number(form.get('total_amount') ?? 0) > 0;
    if (payable && !String(form.get('payment_txid') ?? '').trim()) {
      setNotice({ title: 'Payment reference missing', message: 'Add the transaction ID or payment reference for the payment you made, then submit again.' });
      return;
    }
    if (payable && !form.get('paid_confirmed')) {
      setNotice({ title: 'Tick “I have paid” to continue', message: 'Confirm the payment left your account and that the reference above matches it, then tick the box and submit.' });
      return;
    }
    const reference = `FY${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
    const proofPaths: string[] = [];
    for (const field of ['payment_proof', 'payment_receipt']) {
      const file = form.get(field);
      if (file instanceof File && file.size > 0) {
        const path = await uploadPaymentProof(file, reference);
        if (path) proofPaths.push(path);
      }
    }
    const flightId = (await ensureFlightForBooking(selectedFlight.origin_city, selectedFlight.destination_city)) ?? selectedFlight.id;
    const booking = {
      flight_id: flightId,
      booking_reference: reference,
      passenger_name: String(form.get('name')),
      passenger_email: String(form.get('email')),
      passenger_phone: String(form.get('phone') ?? ''),
      passenger_gender: String(form.get('gender') ?? 'Prefer not to say'),
      travel_date: travelDate,
      passengers,
      total_amount: Number(form.get('total_amount') ?? (selectedFlight.price * passengers + Number(form.get('checked_bags') ?? 0) * 65 + (form.get('priority_boarding') === 'true' ? 29 : 0) + (form.get('travel_insurance') === 'true' ? 42 : 0))),
      seat_number: String(form.get('seat_number')),
      boarding_group: ['A', 'B', 'C'][Math.floor(Math.random() * 3)],
      ticket_number: `FY-${Date.now().toString().slice(-8)}`,
      checked_bags: Number(form.get('checked_bags') ?? 0),
      priority_boarding: form.get('priority_boarding') === 'true',
      travel_insurance: form.get('travel_insurance') === 'true',
      addons_total: Number(form.get('checked_bags') ?? 0) * 65 + (form.get('priority_boarding') === 'true' ? 29 : 0) + (form.get('travel_insurance') === 'true' ? 42 : 0),
      status: 'pending',
      payment_status: payable ? 'pending' : 'paid',
      payment_method: String(form.get('payment_method') ?? ''),
      payment_txid: String(form.get('payment_txid') ?? '').trim() || null,
      payment_proof_path: proofPaths.join(',') || null,
      mileage_used: Number(form.get('mileage_used') ?? 0),
    };
    const bookingColumns = '*, flights(origin_code, destination_code, origin_city, destination_city, airline, airline_code, flight_number, departure_time, arrival_time, duration, stops, stopover_cities, image_url)';
    let { data } = await supabase.from('bookings').insert(booking).select(bookingColumns).maybeSingle();
    if (!data) {
      // The mileage and TXID columns arrive with a migration; a booking must still go through before it runs.
      const fallback = Object.fromEntries(Object.entries(booking).filter(([key]) => !['payment_txid', 'mileage_used', 'payment_proof_path', 'boarding_group', 'ticket_number', 'payment_status'].includes(key)));
      ({ data } = await supabase.from('bookings').insert(fallback).select(bookingColumns).maybeSingle());
    }
    let created: Booking | null = null;
    if (data) {
      if (booking.mileage_used > 0 && currentUser) {
        const remaining = Math.max(0, mileageCredits - booking.mileage_used);
        await saveMileageCredits(currentUser.id, remaining);
        setMileageCredits(remaining);
      }
      setBookings((current) => [data as Booking, ...current]);
      const { data: bookedFlight } = await supabase.from('flights').select('*').eq('id', flightId).maybeSingle();
      created = data as Booking;
      if (bookedFlight) {
        if (!flights.some((flight) => flight.id === bookedFlight.id)) setFlights((current) => [...current, bookedFlight as Flight]);
        created = { ...created, flights: bookedFlight as Booking['flights'] };
        setBookings((current) => current.map((item) => item.id === (data as Booking).id ? { ...item, flights: bookedFlight } : item));
      }
      void supabase.functions.invoke('send-booking-email', { body: { email: booking.passenger_email, reference, name: booking.passenger_name, origin: selectedFlight.origin_city, destination: selectedFlight.destination_city, travelDate, seat: booking.seat_number, boardingGroup: 'Pending check-in', ticketNumber: reference, total: money(Number(booking.total_amount)) } });
    }
    setNotice({ title: 'Booking received', message: `Reference ${reference}. Your boarding pass is ready below. Your e-ticket is issued once our team confirms the payment.` });
    if (created) {
      setCheckedBooking(created);
      setView('boarding');
    } else {
      setView('home');
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openAuth = () => { setAuthMode('signin'); setView('auth'); };
  const enterAdmin = async (user: User) => {
    const profile = await fetchAdminProfile(user.id);
    setIsMenuOpen(false);
    if (!profile) {
      setNotice({ title: 'Access denied', message: 'This account is not an approved administrator.' });
      setView('trips');
      return;
    }
    setAdminProfile(profile);
    const unlocked = adminSessionActive(user.id);
    if (unlocked) touchAdminSession(user.id);
    setAdminStage(unlocked ? null : profile.totp_enabled ? 'challenge' : 'enrol');
    setView('admin');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };
  const openAdmin = () => { if (!currentUser) { openAuth(); return; } void enterAdmin(currentUser); };
  const openCheckIn = () => { if (currentUser) setView('checkin'); else openAuth(); setIsMenuOpen(false); window.scrollTo({ top: 0, behavior: 'smooth' }); };
  const openAccount = () => { if (currentUser) setView('trips'); else openAuth(); setIsMenuOpen(false); window.scrollTo({ top: 0, behavior: 'smooth' }); };
  const openAlerts = () => { if (currentUser) setView('alerts'); else openAuth(); setIsMenuOpen(false); window.scrollTo({ top: 0, behavior: 'smooth' }); };
  const notices = useTravellerNotices(currentUser?.id);
  const completeAuth = (user: User) => { setCurrentUser(user); if (pendingFlight) { setView('checkout'); window.scrollTo({ top: 0, behavior: 'smooth' }); return; } void enterAdmin(user); };

  if (isLoading) return <div className="app-shell" />;

  return (
    <div className="app-shell">
      {view !== 'admin' && <header className="topbar">
        <button className="brand" onClick={() => setView('home')} aria-label={`${site.site_name} home`}>
          <span className="brand-mark"><img src={site.logo_url} alt="" /></span>
          <span>{site.site_name}<span className="brand-dot">.</span></span>
        </button>
        <nav className={`main-nav ${isMenuOpen ? 'is-open' : ''}`}>
          <button className={activeNav === 'flights' ? 'is-active' : ''} onClick={() => go('home')}>Flights</button>
          <button className={activeNav === 'deals' ? 'is-active' : ''} onClick={() => go('deals')}>Deals</button>
          <a href="/verify" className={activeNav === 'verify' ? 'is-active' : ''} onClick={() => setActiveNav('verify')}>Verify ticket</a>
          <button className={activeNav === 'checkin' ? 'is-active' : ''} onClick={() => { setActiveNav('checkin'); setIsMenuOpen(false); openCheckIn(); }}>Check-in</button>
          {currentUser && <button className={activeNav === 'manage' ? 'is-active' : ''} onClick={() => { setActiveNav('manage'); setIsMenuOpen(false); openAdmin(); }}>Manage</button>}
          <button className={activeNav === 'about' ? 'is-active' : ''} onClick={() => go('about')}>About</button>
          <button className={activeNav === 'contact' ? 'is-active' : ''} onClick={() => go('contact')}>Contact</button>
          <button className={`drawer-signin ${activeNav === 'account' ? 'is-active' : ''}`} onClick={() => { setActiveNav('account'); setIsMenuOpen(false); openAccount(); }}><LogIn size={17} /> {currentUser ? 'My trips' : 'Sign in'}</button>
        </nav>
        <div className="header-actions">
          <button className="text-button">USD <ChevronDown size={14} /></button>
          {currentUser && <NoticeBell
            items={notices.items}
            unread={notices.unread}
            onDismiss={(id) => void notices.dismiss(id)}
            onOpen={() => notices.items.filter((item) => !item.read).forEach((item) => void notices.markRead(item.id))}
            onPriceAlerts={openAlerts}
          />}
          <button className="account-button" onClick={openAccount}><UserRound size={16} /> {currentUser ? 'My trips' : 'Sign in'}</button>
          <button className="menu-button" onClick={() => setIsMenuOpen((open) => !open)} aria-label="Open menu">{isMenuOpen ? <X /> : <Menu />}</button>
        </div>
      </header>}
      {view !== 'admin' && currentUser && <NoticeBanner item={notices.banner} onDismiss={(id) => void notices.dismiss(id)} />}
      {isMenuOpen && <button className="menu-scrim" aria-label="Close menu" onClick={() => setIsMenuOpen(false)} />}

      {notice && (
        <NoticeDialog
          title={notice.title}
          message={notice.message}
          tone={notice.title === 'Access denied' ? 'alert' : 'success'}
          onClose={() => setNotice(null)}
        />
      )}
      {view === 'home' && <Home featured={featured} destinations={destinations} onSeeAll={() => go('deals')} searchMode={searchMode} setSearchMode={setSearchMode} flightSource={flightSource} setFlightSource={setFlightSource} origin={origin} setOrigin={setOrigin} destination={destination} setDestination={setDestination} travelDate={travelDate} setTravelDate={setTravelDate} returnDate={returnDate} setReturnDate={setReturnDate} passengers={passengers} setPassengers={setPassengers} onSearch={searchFlights} onBook={startBooking} />}
      {view === 'deals' && <DealsPage flights={flights} onBook={startBooking} onSearch={() => go('home')} />}
      {view === 'about' && <AboutPage onSearch={() => go('home')} />}
      {view === 'contact' && <ContactPage email={site.support_email} phone={site.support_phone} />}
      {view === 'help' && <HelpPage email={site.support_email} phone={site.support_phone} onCheckIn={openCheckIn} onContact={() => go('contact')} />}
      {view === 'results' && <Results source={flightSource} flights={searchResults ?? (matchingFlights.length ? matchingFlights : flights)} origin={origin} destination={destination} query={query} setQuery={setQuery} onBack={() => setView('home')} onBook={startBooking} isLive={Boolean(searchResults)} isSearching={isSearching} travelDate={travelDate} />}
      {view === 'checkout' && selectedFlight && !currentUser && <BookingGate flight={selectedFlight} onSignIn={openAuth} onBack={() => setView('results')} />}
      {view === 'checkout' && selectedFlight && currentUser && <EnhancedCheckout flight={selectedFlight} travelDate={travelDate} passengers={passengers} setTravelDate={setTravelDate} setPassengers={setPassengers} onSubmit={submitBooking} onBack={() => setView('results')} mileageCredits={mileageCredits} />}
      {view === 'auth' && <AuthScreen mode={authMode} onModeChange={setAuthMode} onBack={() => { setPendingFlight(null); setView('home'); }} onSuccess={completeAuth} site={site} reason={pendingFlight ? 'Sign in or create a free account to continue. Every booking is kept in your trips, so we ask for an account before checkout.' : ''} />}
      {view === 'admin' && adminProfile && !adminStage && <Admin flights={flights} bookings={bookings} profile={adminProfile} onBack={() => setView('home')} onFlightsChange={setFlights} onBookingsChange={setBookings} />}
      {view === 'admin' && adminProfile && adminStage && <AdminGate profile={adminProfile} mode={adminStage} onUnlocked={() => { markAdminSession(adminProfile.user_id); setAdminStage(null); }} onExit={() => setView('home')} />}
      {view === 'checkin' && <CheckIn onBack={() => setView('home')} onComplete={(booking) => { setCheckedBooking(booking); setView('boarding'); }} />}
      {view === 'boarding' && checkedBooking && <BoardingPass booking={checkedBooking} onBack={() => setView('home')} onCheckInAgain={() => setView('checkin')} />}
      {view === 'trips' && currentUser && <TripsScreen user={currentUser} bookings={bookings} onBack={() => setView('home')} onCheckIn={openCheckIn} onSignOut={() => { clearAdminSession(currentUser.id); void supabase.auth.signOut(); }} />}
      {view === 'alerts' && currentUser && <AlertsScreen user={currentUser} onBack={() => setView('home')} />}
      {view !== 'admin' && <SupportLauncher />}
      {view !== 'admin' && (
        <footer className="footer">
          <div className="footer-top">
            <div className="footer-brand-block">
              <div className="footer-brand-row">
                <span className="brand-mark"><img src={site.logo_url} alt="" /></span>
                <span className="footer-brand">{site.site_name}<span className="brand-dot">.</span></span>
              </div>
              <p>Fly anywhere. Book in minutes. Search airlines flying to every corner of the world and get your e-ticket in one place.</p>
              <div className="footer-trust"><ShieldCheck size={18} /> Every booking is reviewed and confirmed by our team.</div>
            </div>
            <div className="footer-columns">
              <div>
                <h4>Explore</h4>
                <button onClick={() => go('results')}>Search flights</button>
                <button onClick={() => go('deals')}>Flight deals</button>
                <button onClick={() => go('about')}>About us</button>
              </div>
              <div>
                <h4>Support</h4>
                <button onClick={() => go('contact')}>Contact</button>
                <button onClick={() => go('help')}>Help centre</button>
              </div>
            </div>
          </div>
          <div className="footer-bottom">
            <span>© 2026 {site.site_name}. All rights reserved.</span>
            <div className="footer-contact">
              <a href={`mailto:${site.support_email}`}><Mail size={15} /> {site.support_email}</a>
              <a href={`tel:${site.support_phone.replace(/[^+\d]/g, '')}`}><Phone size={15} /> {site.support_phone}</a>
            </div>
          </div>
          <div className="footer-legal">
            <a href="/policies/privacy">Privacy</a>
            <a href="/policies/terms">Terms</a>
            <a href="/policies/refunds">Refunds</a>
            <a href="/policies/cookies">Cookies</a>
            <a href="/policies/baggage">Baggage</a>
            <a href="/policies/accessibility">Accessibility</a>
          </div>
        </footer>
      )}
      <ScrollToggle />
    </div>
  );
}

type SearchProps = { searchMode: SearchMode; setSearchMode: (mode: SearchMode) => void; flightSource: FlightSource; setFlightSource: (source: FlightSource) => void; origin: string; setOrigin: (value: string) => void; destination: string; setDestination: (value: string) => void; travelDate: string; setTravelDate: (value: string) => void; returnDate: string; setReturnDate: (value: string) => void; passengers: number; setPassengers: (value: number) => void; onSearch: (event: FormEvent<HTMLFormElement>) => void };
function SearchCard({ searchMode, setSearchMode, flightSource, setFlightSource, origin, setOrigin, destination, setDestination, travelDate, setTravelDate, returnDate, setReturnDate, passengers, setPassengers, onSearch }: SearchProps) {
  return <form className="search-card" id="search" onSubmit={onSearch}>
    <div className="source-bar">
      <div className="source-tabs">
        <button type="button" className={flightSource === 'live' ? 'active' : ''} onClick={() => setFlightSource('live')}><Radio size={15} /> Live flight</button>
        <button type="button" className={flightSource === 'isft' ? 'active' : ''} onClick={() => setFlightSource('isft')}><Ticket size={15} /> ISFT</button>
      </div>
      <p className="source-hint">{flightSource === 'live' ? 'Live airline inventory' : 'Flights loaded by our team'}</p>
    </div>
    <div className="search-tabs"><button type="button" className={searchMode === 'round' ? 'active' : ''} onClick={() => setSearchMode('round')}>Round trip</button><button type="button" className={searchMode === 'oneway' ? 'active' : ''} onClick={() => setSearchMode('oneway')}>One way</button></div>
    <label className="passenger-select"><Users size={18} /><select value={passengers} onChange={(event) => setPassengers(Number(event.target.value))}><option value={1}>1 passenger</option><option value={2}>2 passengers</option><option value={3}>3 passengers</option><option value={4}>4 passengers</option></select><ChevronDown size={16} /></label>
    <div className="route-fields"><label><span>From</span><div><Plane size={20} /><input value={origin} onChange={(event) => setOrigin(event.target.value)} placeholder="City, country or airport" required /></div></label><button type="button" className="swap-button" onClick={() => { const oldOrigin = origin; setOrigin(destination); setDestination(oldOrigin); }}><ArrowUpDown size={18} /></button><label><span>To</span><div><MapPin size={20} /><input value={destination} onChange={(event) => setDestination(event.target.value)} placeholder="City, country or airport" required /></div></label></div>
    <div className="date-row"><label className="date-field"><CalendarDays size={20} /><span>Depart</span><input type="date" value={travelDate} onChange={(event) => setTravelDate(event.target.value)} required /></label>{searchMode === 'round' && <label className="date-field"><CalendarDays size={20} /><span>Return</span><input type="date" value={returnDate} min={travelDate} onChange={(event) => setReturnDate(event.target.value)} /></label>}</div>
    <button className="primary-button search-submit" type="submit"><Search size={19} /> Search</button>
  </form>;
}

const AIRLINES = [{ name: 'Emirates', code: 'EK' }, { name: 'Qatar Airways', code: 'QR' }, { name: 'British Airways', code: 'BA' }, { name: 'Lufthansa', code: 'LH' }, { name: 'Air France', code: 'AF' }, { name: 'Turkish Airlines', code: 'TK' }, { name: 'Ethiopian', code: 'ET' }, { name: 'Singapore Airlines', code: 'SQ' }, { name: 'Delta', code: 'DL' }, { name: 'KLM', code: 'KL' }, { name: 'Virgin Atlantic', code: 'VS' }, { name: 'Air Peace', code: 'P4' }];
const STEPS: Array<[string, string, string, ReactNode]> = [
  ['01', 'Search', "Enter where you are and where you're going. We show the airlines on that route.", <Search size={22} />],
  ['02', 'Customize', 'Pick your cabin class and baggage. Your total updates as you go.', <Briefcase size={22} />],
  ['03', 'Confirm', 'Our team reviews your booking and confirms it for you.', <BadgeCheck size={22} />],
  ['04', 'Get your e-ticket', 'Download a barcoded e-ticket you can verify any time.', <Ticket size={22} />],
  ['05', 'Check in online', 'Check in and get a QR boarding pass on your phone.', <QrCode size={22} />],
];
function Home({ featured, destinations, searchMode, setSearchMode, flightSource, setFlightSource, origin, setOrigin, destination, setDestination, travelDate, setTravelDate, returnDate, setReturnDate, passengers, setPassengers, onSearch, onBook, onSeeAll }: { featured: Flight[]; destinations: Flight[]; onBook: (flight: Flight) => void; onSeeAll: () => void } & SearchProps) {
  const pickDestination = (city: string) => { setDestination(city); document.getElementById('search')?.scrollIntoView({ behavior: 'smooth', block: 'center' }); };
  return <main>
    <section className="hero"><div className="hero-glow" /><div className="hero-copy"><div className="eyebrow"><Sparkles size={15} /> Flights to every continent</div><h1>Where are you <em>flying</em> next?</h1><p>Tell us where you are and where you want to go. We find the airlines flying that route, you pick your seat, and we issue your e-ticket.</p><div className="hero-points"><span><Globe2 size={19} /> 60+ global hubs</span><span><Plane size={19} /> 40+ top airlines</span><span><ShieldCheck size={19} /> Verified e-tickets</span></div></div><SearchCard {...{ searchMode, setSearchMode, flightSource, setFlightSource, origin, setOrigin, destination, setDestination, travelDate, setTravelDate, returnDate, setReturnDate, passengers, setPassengers, onSearch }} /></section>
    <section className="section featured-section" id="deals"><div className="section-heading"><div><div className="eyebrow coral"><span /> Featured deals</div><h2>Popular routes<br />at promo fares</h2><p>Hand-picked fares on the world's busiest routes. Limited seats at these prices.</p></div><button className="link-button" onClick={onSeeAll}>View all deals <ArrowRight size={18} /></button></div><div className="deal-grid">{featured.map((flight) => <DealCard key={flight.id} flight={flight} onBook={onBook} />)}</div></section>
    <section className="destinations-section" id="destinations"><div className="section-heading compact"><div><div className="eyebrow coral"><span /> More to explore</div><h2>Routes worth taking</h2><p className="destination-count">{destinations.length}+ destinations</p></div></div><div className="destination-strip">{destinations.map((flight) => <button key={flight.id} onClick={() => pickDestination(flight.destination_city)}><img src={flight.image_url} alt={`${flight.destination_city} skyline`} loading="lazy" /><span><strong>{flight.destination_city}</strong><small>{flight.destination_country}</small></span><ArrowRight size={22} /></button>)}</div></section>
    <section className="airline-section"><div className="eyebrow centered">Compare fares from the world's leading airlines</div><div className="airline-grid">{AIRLINES.map((airline) => <div className="airline-tile" key={airline.code} title={airline.name}><AirlineLogo className="airline-logo" code={airline.code} style={airlineStyle(airline.code)} /></div>)}</div></section>
    <section className="process-section" id="how-it-works"><div className="eyebrow coral centered"><span /> How it works</div><h2>From search to<br />boarding in five steps</h2><div className="process-grid">{STEPS.map(([num, title, text, icon]) => <div className="process-step" key={num}><span className="process-icon">{icon}</span><b className="process-number">{num}</b><h3>{title}</h3><p>{text}</p></div>)}</div></section>
    <section className="cta-section"><div className="cta-banner"><img src={cityImages.tokyo} alt="" aria-hidden="true" /><div className="cta-overlay" /><div className="cta-copy"><h2>The world is waiting.<br />Your seat is ready.</h2><p>London to Tokyo, New York to Paris, Dubai to Sydney. Find the route, lock your fare, and fly.</p><button className="cta-button" onClick={onSeeAll}>Explore deals <ArrowRight size={18} /></button></div></div></section>
  </main>;
}

function DealCard({ flight, onBook }: { flight: Flight; onBook: (flight: Flight) => void }) { const discount = flight.original_price ? Math.round((1 - flight.price / flight.original_price) * 100) : 0; const badge = discount >= 28 ? `-${discount}%` : flight.seats_left <= 3 ? 'Flash sale' : 'Best seller'; return <article className="deal-card"><div className="deal-image"><img src={flight.image_url} alt={`${flight.destination_city} skyline`} /><span className="deal-badge">{badge}</span><div className="deal-location"><small>{flight.origin_code} <Plane size={13} /> {flight.destination_code}</small><h3>{flight.destination_city}</h3><span>from {flight.origin_city}</span></div></div><div className="deal-body"><div className="airline-line"><AirlineLogo className="mini-logo" code={flight.airline_code} style={airlineStyle(flight.airline_code)} /><span>{flight.airline}</span></div><span className="muted">{flight.cabin} · {formatMiles(routeMileage(flight.origin_code, flight.destination_code, flight.duration))} · Round trip</span><div className="deal-price"><div><strong>{money(flight.price)}</strong><del>{flight.original_price ? money(flight.original_price) : ''}</del></div><button onClick={() => onBook(flight)} aria-label={`Book flight to ${flight.destination_city}`}><ArrowRight /></button></div></div></article>; }

const durationMinutes = (value: string) => {
  const hours = /(\d+)\s*h/i.exec(value);
  const mins = /(\d+)\s*m/i.exec(value);
  return (hours ? Number(hours[1]) * 60 : 0) + (mins ? Number(mins[1]) : 0);
};

function BookingGate({ flight, onSignIn, onBack }: { flight: Flight; onSignIn: () => void; onBack: () => void }) {
  return (
    <main className="checkout-page">
      <button className="back-link" onClick={onBack}>← Back to results</button>
      <div className="booking-gate">
        <span className="booking-gate-icon"><Ticket size={26} /></span>
        <h1>Sign in to book this flight</h1>
        <p>Create a free account or sign in so you can track your booking and download your e-ticket.</p>
        <div className="booking-gate-flight">
          <span>{flight.origin_code} → {flight.destination_code}</span>
          <small>{flight.airline} · {flight.duration} · {flight.stops}</small>
          <strong>{money(flight.price)}</strong>
        </div>
        <button className="primary-button" onClick={onSignIn}><LogIn size={17} /> Sign in to continue</button>
      </div>
    </main>
  );
}

function PickCard({ flight, tag, onBook }: { flight: Flight; tag: 'Cheapest' | 'Fastest'; onBook: (flight: Flight) => void }) {
  const fastest = tag === 'Fastest';
  return (
    <button type="button" className={`pick-card ${tag.toLowerCase()}`} onClick={() => onBook(flight)}>
      <span className="pick-tag">{tag}</span>
      <strong className="pick-figure">{fastest ? flight.duration : money(flight.price)}</strong>
      <span className="pick-sub">{flight.airline} · {fastest ? money(flight.price) : flight.duration}</span>
    </button>
  );
}

function Results({ flights, origin, destination, query, setQuery, onBack, onBook, isLive, isSearching, travelDate, source = 'live' }: { flights: Flight[]; origin: string; destination: string; query: string; setQuery: (value: string) => void; onBack: () => void; onBook: (flight: Flight) => void; isLive: boolean; isSearching: boolean; travelDate: string; source?: FlightSource }) {
  const cheapest = flights.length > 1 ? flights.reduce((best, flight) => (flight.price < best.price ? flight : best), flights[0]) : null;
  const fastest = flights.length > 1 ? flights.reduce((best, flight) => (durationMinutes(flight.duration) < durationMinutes(best.duration) ? flight : best), flights[0]) : null;
  return (
    <main className="results-page">
      <div className="results-top">
        <button className="back-link" onClick={onBack}>← Back to explore</button>
        <div className="results-route">
          <span>{origin}</span>
          <ArrowRight size={17} />
          <span>{destination}</span>
          <small>· {source === 'isft' ? `ISFT · ${flights.length} simulated flights` : isLive ? 'Live flights' : isSearching ? 'Searching live fares…' : `${flights.length} flights found`}</small>
        </div>
      </div>
      <div className="results-layout">
        <aside className="filters">
          <span className="eyebrow coral"><span /> Refine search</span>
          <h2>Find your <br />best flight</h2>
          <label>Search airlines or cities<input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Try Emirates" /></label>
          <div className="filter-block">
            <b>Stops</b>
            <label className="check-row"><input type="checkbox" defaultChecked /> Non-stop <span>8</span></label>
            <label className="check-row"><input type="checkbox" /> 1 stop <span>4</span></label>
          </div>
          <div className="filter-block">
            <b>Cabin class</b>
            <label className="check-row"><input type="checkbox" defaultChecked /> Economy <span>12</span></label>
            <label className="check-row"><input type="checkbox" /> Business <span>3</span></label>
          </div>
        </aside>
        <section className="result-list">
          <div className="list-header">
            <div>
              <h1>{source === 'isft' ? 'Simulated terminal' : 'Flights from'} {source === 'isft' ? '' : origin}</h1>
              <p>Best matches for {destination} · {dateLabel(travelDate)}</p>
            </div>
            <button className="sort-button">Sort: Recommended <ChevronDown size={16} /></button>
          </div>
          {flights.length === 0 ? (
            <div className="empty-state"><Plane size={32} /><h3>No flights found</h3><p>Try a different city or airline.</p></div>
          ) : (
            <>
              {cheapest && fastest && (
                <div className="flight-picks">
                  <PickCard flight={cheapest} tag="Cheapest" onBook={onBook} />
                  <PickCard flight={fastest} tag="Fastest" onBook={onBook} />
                </div>
              )}
              <div className="flight-list">
                {flights.map((flight) => <FlightRow key={flight.id} flight={flight} onBook={onBook} />)}
              </div>
            </>
          )}
        </section>
      </div>
    </main>
  );
}

function FlightRow({ flight, onBook }: { flight: Flight; onBook: (flight: Flight) => void }) {
  return (
    <article className="flight-row">
      <div className="flight-airline">
        <AirlineLogo className="large-logo" code={flight.airline_code} />
        <div>
          <strong>{flight.airline}</strong>
          <small className="flight-sub"><span>{flight.cabin}</span><span>{flight.seats_left} seats left</span><span>{formatMiles(routeMileage(flight.origin_code, flight.destination_code, flight.duration))}</span></small>
        </div>
      </div>
      <div className="flight-times">
        <div><strong>{flight.departure_time}</strong><small>{flight.origin_code}</small></div>
        <div className="flight-duration"><span>{flight.duration}</span><i /><small>{flight.stops}</small></div>
        <div><strong>{flight.arrival_time}</strong><small>{flight.destination_code}</small></div>
      </div>
      <div className="row-price">
        <small>from</small>
        <strong>{money(flight.price)}</strong>
        <button onClick={() => onBook(flight)}>Select <ArrowRight size={15} /></button>
      </div>
    </article>
  );
}


function Admin({ flights, bookings, profile, onBack, onFlightsChange, onBookingsChange }: { flights: Flight[]; bookings: Booking[]; profile: AdminProfile; onBack: () => void; onFlightsChange: (flights: Flight[]) => void; onBookingsChange: (bookings: Booking[]) => void }) { const [tab, setTab] = useState<'overview' | 'flights' | 'bookings' | 'team' | 'security' | 'site' | 'travellers' | 'payments' | 'notifications'>('overview');
  const [adminMenu, setAdminMenu] = useState(false);

  useEffect(() => {
    const keepAlive = window.setInterval(() => touchAdminSession(profile.user_id), 60_000);
    return () => window.clearInterval(keepAlive);
  }, [profile.user_id]);

  useEffect(() => {
    if (!adminMenu) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = previous; };
  }, [adminMenu]); const [cardMenu, setCardMenu] = useState<{ id: string; kind: 'menu' | 'docs' | 'verify' | 'delete' } | null>(null);
  useEffect(() => {
    if (!cardMenu) return;
    const onDown = (event: MouseEvent) => {
      const target = event.target as HTMLElement | null;
      if (target?.closest('.card-menu, .booking-docs, .booking-verify')) return;
      setCardMenu(null);
    };
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') setCardMenu(null); };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('mousedown', onDown); document.removeEventListener('keydown', onKey); };
  }, [cardMenu]);
  useEffect(() => {
    if (!isSuper(profile)) return;
    void listBookingHistory().then(setHistory);
  }, [profile]);
  const [showForm, setShowForm] = useState(false); const [editing, setEditing] = useState<Flight | null>(null); const [editingBooking, setEditingBooking] = useState<Booking | null>(null); const [cardNote, setCardNote] = useState(''); const [formNote, setFormNote] = useState(''); const [history, setHistory] = useState<BookingHistoryEntry[]>([]); const revenue = bookings.reduce((sum, booking) => sum + Number(booking.total_amount), 0); const saveFlight = async (event: FormEvent<HTMLFormElement>) => { event.preventDefault(); const form = new FormData(event.currentTarget); const stopoverList = String(form.get('stopover_cities') ?? '').split(',').map((city) => city.trim()).filter(Boolean); const payload = { origin_code: String(form.get('origin_code')), origin_city: String(form.get('origin_city')), destination_code: String(form.get('destination_code')), destination_city: String(form.get('destination_city')), destination_country: String(form.get('destination_country')), airline: String(form.get('airline')), airline_code: String(form.get('airline_code')), departure_date: String(form.get('departure_date') ?? '') || null, departure_time: String(form.get('departure_time')), arrival_date: String(form.get('arrival_date') ?? '') || null, arrival_time: String(form.get('arrival_time')), duration: String(form.get('duration')), price: Number(form.get('price')), seats_left: Number(form.get('seats_left')), image_url: String(form.get('image_url')) || cityImages.london, featured: false, active: true, cabin: 'Economy',
    flight_number: String(form.get('flight_number') ?? '').trim().toUpperCase() || null,
    stopover_cities: stopoverList.join(', ') || null,
    stops: stopoverList.length ? stopoverList.length + ' stop' + (stopoverList.length > 1 ? 's' : '') : 'Non-stop' }; // Databases that have not run the schedule-date migration still have to accept a route.
    const writeFlight = async (body: Record<string, unknown>) => editing
      ? supabase.from('flights').update(body).eq('id', editing.id).select().maybeSingle()
      : supabase.from('flights').insert(body).select().maybeSingle();
    // Older databases reject the schedule dates and the flight number column; the rest must still save.
    const without = (...keys: string[]) => Object.fromEntries(Object.entries(payload).filter(([key]) => !keys.includes(key)));
    let { data } = await writeFlight(payload);
    if (!data) ({ data } = await writeFlight(without('departure_date', 'arrival_date')));
    if (!data) ({ data } = await writeFlight(without('departure_date', 'arrival_date', 'flight_number')));
    if (!data) { setFormNote('That flight could not be saved. Check the required fields and try again.'); return; }
    const saved = data as Flight;
    onFlightsChange(editing ? flights.map((flight) => (flight.id === saved.id ? saved : flight)) : [...flights, saved]);
    setEditing(null); setShowForm(false); setFormNote(''); }; const saveBooking = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!editingBooking) return;
    const form = new FormData(event.currentTarget);
    const patch = {
      passenger_name: String(form.get('passenger_name')),
      passenger_email: String(form.get('passenger_email')),
      passenger_phone: String(form.get('passenger_phone') ?? ''),
      passenger_gender: String(form.get('passenger_gender') ?? 'Prefer not to say'),
      travel_date: String(form.get('travel_date')),
      arrival_date: String(form.get('arrival_date') ?? '') || null,
      seat_number: String(form.get('seat_number') ?? ''),
      total_amount: Number(form.get('total_amount')),
      status: String(form.get('status')),
      ...paymentStatusFor(String(form.get('status'))),
    };
    // The carrier lives on the flight row, so an airline correction is written there.
    const airline = String(form.get('airline') ?? '').trim();
    const airlineCode = String(form.get('airline_code') ?? '').trim().toUpperCase();
    const departureTime = String(form.get('departure_time') ?? '').trim();
    const arrivalTime = String(form.get('arrival_time') ?? '').trim();
    const flightNumber = String(form.get('flight_number') ?? '').trim().toUpperCase();
    if (editingBooking.flight_id && (airline || airlineCode || departureTime || arrivalTime || flightNumber)) {
      const { data: flight } = await supabase
        .from('flights')
        .update({
          ...(airline ? { airline } : {}),
          ...(airlineCode ? { airline_code: airlineCode } : {}),
          ...(departureTime ? { departure_time: departureTime } : {}),
          ...(arrivalTime ? { arrival_time: arrivalTime } : {}),
          ...(flightNumber ? { flight_number: flightNumber } : {}),
        })
        .eq('id', editingBooking.flight_id)
        .select()
        .maybeSingle();
      if (flight) onFlightsChange(flights.map((item) => item.id === (flight as Flight).id ? flight as Flight : item));
    }
    if (patch.status === 'confirmed' && editingBooking.status !== 'confirmed') {
      notifyConfirmed({ ...editingBooking, status: patch.status, travel_date: patch.travel_date });
    }
    let { data } = await supabase.from('bookings').update(patch).eq('id', editingBooking.id).select(BOOKING_COLUMNS).maybeSingle();
    if (!data) {
      // Arrival date arrives with a migration; the rest of the correction must still save.
      const rest = Object.fromEntries(Object.entries(patch).filter(([key]) => key !== 'arrival_date' && key !== 'payment_status'));
      ({ data } = await supabase.from('bookings').update(rest).eq('id', editingBooking.id).select(BOOKING_COLUMNS).maybeSingle());
    }
    if (data) onBookingsChange(bookings.map((booking) => booking.id === editingBooking.id ? data as Booking : booking));
    setEditingBooking(null);
  };
  const notifyConfirmed = (booking: Booking) => {
    if (!booking.user_id) return;
    void notifyBookingConfirmed({
      userId: booking.user_id,
      reference: booking.booking_reference,
      route: booking.flights ? `${booking.flights.origin_city} → ${booking.flights.destination_city}` : 'your flight',
      travelDate: dateLabel(booking.travel_date),
      createdBy: profile.user_id,
    });
  };
  const removeFlight = async (id: string) => { await supabase.from('flights').delete().eq('id', id); onFlightsChange(flights.filter((flight) => flight.id !== id)); }; const toggleApproval = async (flight: Flight) => { const { data } = await supabase.from('flights').update({ approved: !flight.approved }).eq('id', flight.id).select().maybeSingle(); if (data) onFlightsChange(flights.map((f) => f.id === flight.id ? data as Flight : f)); }; const actor = { id: profile.user_id, name: profile.full_name ?? profile.email, email: profile.email };
  const logActivity = (booking: Booking, action: BookingActivity, note?: string) =>
    void logBookingActivity({ booking, action, note, actor });
  const loadHistory = async () => setHistory(await listBookingHistory());
  const manualCheckIn = async (booking: Booking) => {
    setCardMenu(null);
    if (booking.checkin_status === 'checked_in') {
      setCardNote(`${booking.passenger_name} is already checked in${booking.seat_number ? ` in seat ${booking.seat_number}` : ''}.`);
      return;
    }
    if (booking.status !== 'confirmed') {
      setCardNote(`Confirm the payment for ${booking.booking_reference} before checking this traveller in.`);
      return;
    }
    const seat = booking.seat_number || `${Math.floor(Math.random() * 28) + 2}${['A', 'B', 'C', 'D', 'E', 'F'][Math.floor(Math.random() * 6)]}`;
    const boardingGroup = booking.boarding_group || ['A', 'B', 'C'][Math.floor(Math.random() * 3)];
    const ticketNumber = booking.ticket_number || `FY-${Date.now().toString().slice(-8)}`;
    const { data, error } = await supabase
      .from('bookings')
      .update({ checkin_status: 'checked_in', checked_in_at: new Date().toISOString(), seat_number: seat, boarding_group: boardingGroup, ticket_number: ticketNumber })
      .eq('id', booking.id)
      .select(BOOKING_COLUMNS)
      .maybeSingle();
    if (error || !data) {
      setCardNote(`Check-in failed for ${booking.booking_reference}: ${error?.message ?? 'please try again'}.`);
      return;
    }
    const checked = data as Booking;
    onBookingsChange(bookings.map((item) => (item.id === checked.id ? checked : item)));
    setCardNote(`${checked.passenger_name} is checked in · seat ${seat} · group ${boardingGroup} · ticket ${ticketNumber}. Their boarding pass is ready to download.`);
    logActivity(checked, 'checked_in', `Checked in at the desk · seat ${seat} · group ${boardingGroup}`);
    void loadHistory();
  };
  const deleteBooking = async (booking: Booking) => {
    setCardMenu(null);
    const logged = await logBookingActivity({ booking, action: 'deleted', note: 'Deleted from the traveller desk', actor });
    if (logged) {
      setCardNote(`Nothing was deleted, because the history entry could not be written (${logged}). Run supabase/migrations/20270102090000_add_booking_history.sql, then try again.`);
      return;
    }
    const { error } = await supabase.from('bookings').delete().eq('id', booking.id);
    if (error) {
      setCardNote(`Could not delete ${booking.booking_reference}: ${error.message}`);
      return;
    }
    onBookingsChange(bookings.filter((item) => item.id !== booking.id));
    setCardNote(`${booking.booking_reference} deleted from the traveller desk. The record stays in booking history for the Super Admin.`);
    void loadHistory();
  };
  const updateBooking = async (id: string, status: string) => {
    await supabase.from('bookings').update({ status, ...paymentStatusFor(status) }).eq('id', id);
    onBookingsChange(bookings.map((booking) => booking.id === id ? { ...booking, status, ...paymentStatusFor(status) } : booking));
    const target = bookings.find((booking) => booking.id === id);
    if (!target) return;
    const moved = { ...target, status };
    if (status === 'confirmed') {
      if (target.status !== 'confirmed') {
        void addMileageByEmail(target.passenger_email, MILEAGE_PER_BOOKING);
        void supabase.from('bookings').update({ mileage_awarded: true }).eq('id', id);
        notifyConfirmed(target);
        logActivity(moved, 'confirmed', 'Payment confirmed at the desk');
      }
      void sendBookingEmail({
        email: target.passenger_email,
        name: target.passenger_name,
        reference: target.booking_reference,
        origin: target.flights?.origin_city,
        destination: target.flights?.destination_city,
        travelDate: target.travel_date,
        seat: target.seat_number ?? undefined,
        total: money(Number(target.total_amount)),
        note: 'Your payment is confirmed and your e-ticket is issued. Download it from My trips.',
      });
    }
    if (status === 'rejected') {
      void sendBookingEmail({
        email: target.passenger_email,
        name: target.passenger_name,
        reference: target.booking_reference,
        origin: target.flights?.origin_city,
        destination: target.flights?.destination_city,
        travelDate: target.travel_date,
        total: money(Number(target.total_amount)),
        note: 'There is a problem with your payment. Check the amount and the reference, try again, or contact support through the live chat.',
      });
      logActivity(moved, 'flagged', 'Payment flagged at the desk');
      if (target.user_id) {
        void notifyBookingFlagged({
          userId: target.user_id,
          reference: target.booking_reference,
          route: target.flights ? `${target.flights.origin_city} → ${target.flights.destination_city}` : 'your flight',
          travelDate: dateLabel(target.travel_date),
          createdBy: profile.user_id,
        });
        setCardNote(`${target.booking_reference} flagged. The traveller has been notified to try again or open the live chat.`);
      } else {
        setCardNote(`${target.booking_reference} flagged and emailed. No traveller account is linked, so nothing was pushed to a bell.`);
      }
    }
    if (status === 'cancelled') {
      logActivity(moved, 'cancelled', 'Booking cancelled at the desk');
      setCardNote(`${target.booking_reference} cancelled.`);
    }
    void loadHistory();
  }; return <main className="admin-shell">
      <aside className={`admin-side ${adminMenu ? 'is-open' : ''}`}>
        <div className="admin-side-brand">
          <span className="brand-mark"><img src="/flyero-mark.png" alt="" /></span>
          <span><strong>Flyero</strong><small>Admin console</small></span>
          <button className="admin-side-close" onClick={() => setAdminMenu(false)} aria-label="Close menu"><X size={18} /></button>
        </div>
        <nav className="admin-side-nav">
          <button className={tab === 'overview' ? 'active' : ''} onClick={() => { setTab('overview'); setAdminMenu(false); }}><LayoutDashboard size={17} /> Overview</button>
          {can(profile, 'flights') && <button className={tab === 'flights' ? 'active' : ''} onClick={() => { setTab('flights'); setAdminMenu(false); }}><Plane size={17} /> Flight inventory</button>}
          {can(profile, 'bookings') && <button className={tab === 'bookings' ? 'active' : ''} onClick={() => { setTab('bookings'); setAdminMenu(false); }}><Ticket size={17} /> Bookings <span>{bookings.length}</span></button>}
          {can(profile, 'bookings') && <button className={tab === 'travellers' ? 'active' : ''} onClick={() => { setTab('travellers'); setAdminMenu(false); }}><UserRound size={17} /> Travellers</button>}
          {can(profile, 'team') && <button className={tab === 'team' ? 'active' : ''} onClick={() => { setTab('team'); setAdminMenu(false); }}><Users size={17} /> Team</button>}
          {isSuper(profile) && <button className={tab === 'site' ? 'active' : ''} onClick={() => { setTab('site'); setAdminMenu(false); }}><Settings size={17} /> Site</button>}
          {isSuper(profile) && <button className={tab === 'payments' ? 'active' : ''} onClick={() => { setTab('payments'); setAdminMenu(false); }}><CreditCard size={17} /> Payments</button>}
          {isSuper(profile) && <button className={tab === 'notifications' ? 'active' : ''} onClick={() => { setTab('notifications'); setAdminMenu(false); }}><Bell size={17} /> Notifications</button>}
          {can(profile, 'security') && <button className={tab === 'security' ? 'active' : ''} onClick={() => { setTab('security'); setAdminMenu(false); }}><ShieldCheck size={17} /> Security</button>}
        </nav>
        <div className="admin-side-foot">
          <span className="admin-who"><ShieldCheck size={16} /><span><strong>{profile.full_name || profile.email}</strong><small>{profile.title}</small></span></span>
          <button className="admin-side-link" onClick={onBack}><ArrowRight size={15} /> View site</button>
        </div>
      </aside>
      {adminMenu && <button className="admin-scrim" onClick={() => setAdminMenu(false)} aria-label="Close menu" />}
      <div className="admin-main">
        <header className="admin-topbar">
          <button className="admin-burger" onClick={() => setAdminMenu((open) => !open)} aria-label="Admin menu">{adminMenu ? <X /> : <Menu />}</button>
          <div className="admin-topbar-title"><small>Operations centre</small><strong>{({ overview: 'Overview', flights: 'Flight inventory', bookings: 'Bookings', travellers: 'Travellers', team: 'Team', site: 'Site settings', payments: 'Payments', notifications: 'Notifications', security: 'Security' } as Record<string, string>)[tab]}</strong></div>
          <button className="admin-view-site" onClick={onBack}>View site</button>
        </header>
        <div className="admin-body">
        {tab === 'overview' && <><div className="metric-grid"><Metric icon={<BarChart3 />} label="Total revenue" value={money(revenue)} trend="+18.4%" /><Metric icon={<Ticket />} label="Confirmed bookings" value={String(bookings.length)} trend="+12.8%" /><Metric icon={<Plane />} label="Active flights" value={String(flights.filter((flight) => flight.active).length)} trend="+4 routes" /><Metric icon={<Users />} label="Travellers" value={String(bookings.reduce((sum, booking) => sum + booking.passengers, 0))} trend="This month" /></div><div className="admin-panels"><section className="panel"><div className="panel-heading"><div><span className="eyebrow coral"><span /> Latest activity</span><h2>Recent bookings</h2></div><button className="link-button" onClick={() => setTab('bookings')}>View all <ArrowRight size={16} /></button></div>{bookings.slice(0, 4).map((booking) => <BookingLine key={booking.id} booking={booking} />)}{bookings.length === 0 && <div className="empty-small">No bookings yet. Your next traveller will appear here.</div>}</section><section className="panel performance"><div className="panel-heading"><div><span className="eyebrow coral"><span /> Route pulse</span><h2>Top destinations</h2></div></div>{flights.slice(0, 5).map((flight, index) => <div className="route-bar" key={flight.id}><span>{flight.destination_city}</span><div><i style={{ width: `${84 - index * 12}%` }} /></div><b>{84 - index * 12}%</b></div>)}</section></div></>}{tab === 'flights' && <section className="panel full-panel"><div className="panel-heading"><div><span className="eyebrow coral"><span /> Inventory control</span><h2>Flight inventory</h2><p>Manage routes visible in the customer search. Toggle approval to publish or unpublish flights.</p></div><button className="primary-button small-button" onClick={() => { setEditing(null); setShowForm(true); }}><Plus size={17} /> Simulate flight</button></div><div className="table-wrap"><table><thead><tr><th>Route</th><th>Airline</th><th>Schedule</th><th>Fare</th><th>Seats</th><th>Approved</th><th /></tr></thead><tbody>{flights.map((flight) => <tr key={flight.id}><td><strong>{flight.origin_code} → {flight.destination_code}</strong><small>{flight.origin_city} to {flight.destination_city}</small></td><td>{flight.airline}<small>{flightNumber({ flight_id: flight.id, airline_code: flight.airline_code, flight_number: flight.flight_number })}</small></td><td><span className="schedule-pair">{scheduleDate(flight.departure_date)} {flight.departure_time}</span> → <span className="schedule-pair">{scheduleDate(flight.arrival_date)} {flight.arrival_time}</span><small>Departs {scheduleDate(flight.departure_date) || 'daily'} · {flight.duration} · {flight.stopover_cities ? 'Via ' + flight.stopover_cities : 'Non-stop'}</small></td><td><strong>{money(flight.price)}</strong></td><td><span className={flight.seats_left < 5 ? 'warning-chip' : 'success-chip'}>{flight.seats_left} left</span></td><td><button className={`approval-toggle ${flight.approved ? 'approved' : 'pending'}`} onClick={() => void toggleApproval(flight)}>{flight.approved ? 'Approved' : 'Pending'}</button></td><td><div className="table-actions"><button onClick={() => { setEditing(flight); setShowForm(true); }}><Pencil size={15} /></button><button onClick={() => void removeFlight(flight.id)}><Trash2 size={15} /></button></div></td></tr>)}</tbody></table></div></section>}{tab === 'bookings' && (
          <section className="panel full-panel">
            <div className="panel-heading">
              <div>
                <span className="eyebrow coral"><span /> Traveller desk</span>
                <h2>All bookings</h2>
                <p>Review, update, and download e-tickets for approved flights.</p>
              </div>
            </div>
            {cardNote && <div className="admin-save-note"><Check size={15} /> {cardNote}</div>}
            <div className="bookings-grid">
              {bookings.map((booking) => (
                <div className="booking-card" key={booking.id}>
                  <span className="avatar">{booking.passenger_name.slice(0, 1).toUpperCase()}</span>
                  <div className="booking-card-main">
                    <span className="route-line">
                      {booking.flights ? `${booking.flights.origin_city} → ${booking.flights.destination_city}` : 'Flight removed'}
                    </span>
                    <span className="ref-line">REF {booking.booking_reference}</span>
                    <span className="pax-name">{booking.passenger_name}</span>
                    <span className="pax-email">{booking.passenger_email}</span>
                    <span className="meta-line">
                      <span className="pax-date">{dateLabel(booking.travel_date)}</span>
                      {booking.payment_method && <span className="meta-method">{paymentLabel(booking.payment_method)}</span>}
                      {Number(booking.mileage_used) > 0 && <span className="meta-mileage">{formatMiles(Number(booking.mileage_used))} redeemed</span>}
                      {booking.checkin_status === 'checked_in' && <span className="meta-checkin">Checked in{booking.seat_number ? ` · ${booking.seat_number}` : ''}</span>}
                    </span>
                  </div>
                  <div className="booking-card-side">
                    <span className="amount">{money(Number(booking.total_amount))}</span>
                    <span className={booking.status === 'confirmed' ? 'paid-chip' : booking.status === 'pending' ? 'warning-chip' : 'danger-chip'}>
                      {booking.status === 'confirmed' ? 'PAID' : booking.status === 'rejected' ? 'Flagged' : booking.status === 'cancelled' ? 'Cancelled' : 'Waiting'}
                    </span>
                    <div className={`card-menu ${cardMenu?.id === booking.id && cardMenu.kind === 'menu' ? 'is-open' : ''}`}>
                      <button
                        className={`card-menu-toggle ${cardMenu?.id === booking.id && cardMenu.kind === 'menu' ? 'is-open' : ''}`}
                        title="Booking actions"
                        aria-label="Booking actions"
                        aria-expanded={cardMenu?.id === booking.id && cardMenu.kind === 'menu'}
                        onClick={(event) => {
                          event.stopPropagation();
                          setCardMenu(cardMenu?.id === booking.id && cardMenu.kind === 'menu' ? null : { id: booking.id, kind: 'menu' });
                        }}
                      >
                        <i className="dot" />
                        <i className="dot" />
                        <i className="dot" />
                      </button>
                      {cardMenu?.id === booking.id && cardMenu.kind === 'menu' && (
                        <div className="card-menu-icons" onMouseDown={(event) => event.stopPropagation()}>
                          <button
                            className={`card-icon ${booking.status === 'confirmed' ? 'is-done' : booking.status === 'pending' ? 'is-waiting' : 'is-no'}`}
                            title="Verify this booking"
                            aria-label="Verify this booking"
                            onClick={(event) => {
                              event.stopPropagation();
                              setCardMenu({ id: booking.id, kind: 'verify' });
                            }}
                          >
                            {booking.status === 'pending' ? <span className="waiting-dot" /> : booking.status === 'confirmed' ? <Check size={16} /> : <X size={16} />}
                          </button>
                          <button
                            className="card-icon"
                            title="Download documents"
                            aria-label="Download documents"
                            onClick={(event) => {
                              event.stopPropagation();
                              setCardMenu({ id: booking.id, kind: 'docs' });
                            }}
                          >
                            <Download size={16} />
                          </button>
                          <button
                            className="card-icon"
                            title="Modify this booking"
                            aria-label="Modify this booking"
                            onClick={(event) => {
                              event.stopPropagation();
                              setCardMenu(null);
                              setEditingBooking(booking);
                            }}
                          >
                            <Pencil size={16} />
                          </button>
                          <button
                            className={`card-icon ${booking.checkin_status === 'checked_in' ? 'is-done' : ''}`}
                            title={booking.checkin_status === 'checked_in' ? 'This traveller is checked in' : 'Check this traveller in'}
                            aria-label="Check this traveller in"
                            onClick={(event) => {
                              event.stopPropagation();
                              void manualCheckIn(booking);
                            }}
                          >
                            <QrCode size={16} />
                          </button>
                          <button
                            className="card-icon danger"
                            title="Delete this booking"
                            aria-label="Delete this booking"
                            onClick={(event) => {
                              event.stopPropagation();
                              setCardMenu({ id: booking.id, kind: 'delete' });
                            }}
                          >
                            <Trash2 size={16} />
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                  {cardMenu?.id === booking.id && cardMenu.kind === 'verify' && (
                    <div className="booking-docs booking-verify" onMouseDown={(event) => event.stopPropagation()}>
                      {booking.payment_txid && (
                        <p className="verify-code">
                          <small>{isGiftCardKind(booking.payment_method) ? 'Gift card code' : 'Payment reference'}</small>
                          <code>{booking.payment_txid}</code>
                        </p>
                      )}
                      {(booking.payment_proof_path ?? '').split(',').filter(Boolean).map((path, index) => (
                        <button
                          key={path}
                          className="verify-proof"
                          onClick={async () => {
                            const url = await paymentProofUrl(path);
                            if (url) window.open(url, '_blank', 'noopener');
                          }}
                        >
                          <ImageIcon size={16} /> {index === 0 ? 'Open card photo' : 'Open receipt'}
                        </button>
                      ))}
                      <p className="verify-hint">Confirm the payment once it has landed. Flag it if the money or the reference does not add up — the traveller is told to try again or open the live chat.</p>
                      <button
                        className="verify-yes"
                        onClick={() => { setCardMenu(null); void updateBooking(booking.id, 'confirmed'); }}
                      >
                        <BadgeCheck size={15} /> Confirm Payment
                      </button>
                      <button
                        className="verify-no"
                        onClick={() => { setCardMenu(null); void updateBooking(booking.id, 'rejected'); }}
                      >
                        <X size={15} /> Flag Payment
                      </button>
                      <button
                        className="verify-cancel"
                        onClick={() => { setCardMenu(null); void updateBooking(booking.id, 'cancelled'); }}
                      >
                        <Ban size={15} /> Cancel booking
                      </button>
                    </div>
                  )}
                  {cardMenu?.id === booking.id && cardMenu.kind === 'delete' && (
                    <div className="booking-docs booking-delete" onMouseDown={(event) => event.stopPropagation()}>
                      <p className="delete-question">Delete this booking?</p>
                      <p className="delete-hint">
                        {booking.passenger_name} · REF {booking.booking_reference} · {booking.flights ? `${booking.flights.origin_city} → ${booking.flights.destination_city}` : 'Flight removed'}.
                        {' '}It leaves the traveller desk and the traveller&apos;s own trips. The record stays in booking history for the Super Admin.
                      </p>
                      <button className="delete-yes" onClick={() => void deleteBooking(booking)}>
                        <Trash2 size={15} /> Delete booking
                      </button>
                      <button className="delete-no" onClick={() => setCardMenu(null)}>Cancel</button>
                    </div>
                  )}
                  {cardMenu?.id === booking.id && cardMenu.kind === 'docs' && (
                    <div className="booking-docs" onMouseDown={(event) => event.stopPropagation()}>
                      <button onClick={() => { setCardMenu(null); void openETicketPdf(booking); }}><FileText size={15} /> E-ticket PDF</button>
                      <button onClick={() => { setCardMenu(null); void openETicket(booking); }}><ImageIcon size={15} /> E-ticket image</button>
                      <button onClick={() => { setCardMenu(null); void openBoardingPassPdf(booking); }}><FileText size={15} /> Boarding pass PDF</button>
                      <button onClick={() => { setCardMenu(null); void openBoardingPassDoc(booking); }}><ImageIcon size={15} /> Boarding pass image</button>
                      <button onClick={() => { setCardMenu(null); void sendBookingEmail({ email: booking.passenger_email, name: booking.passenger_name, reference: booking.booking_reference, origin: booking.flights?.origin_city, destination: booking.flights?.destination_city, travelDate: booking.travel_date, seat: booking.seat_number ?? undefined, total: money(Number(booking.total_amount)) }).then((error) => { setCardNote(error ?? `Ticket ${booking.booking_reference} emailed to ${booking.passenger_email}.`); window.setTimeout(() => setCardNote(''), 5000); }); }}><Send size={15} /> Email to traveller</button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </section>
        )}
        {isSuper(profile) && (
          <section className="panel full-panel">
            <div className="panel-heading">
              <div>
                <span className="eyebrow coral"><span /> History</span>
                <h2>Booking history</h2>
                <p>Every desk action, including bookings that were deleted. The aggregate view is Super Admin only — sub admins never see it.</p>
              </div>
              <button className="outline-button" onClick={() => void loadHistory()}>Refresh</button>
            </div>
            {history.length === 0 ? (
              <p className="empty-small">Nothing recorded yet. Confirming, flagging, checking in, cancelling or deleting a booking writes a line here.</p>
            ) : (
              <div className="history-list">
                {history.map((entry) => (
                  <div className="history-row" key={entry.id}>
                    <span className={`history-action is-${entry.action}`}>{HISTORY_LABELS[entry.action] ?? entry.action}</span>
                    <div className="history-who">
                      <strong>{entry.passenger_name ?? 'Traveller removed'}</strong>
                      <small>
                        REF {entry.booking_reference ?? '—'} · {entry.route ?? 'Flight removed'}
                        {entry.travel_date ? ` · ${dateLabel(entry.travel_date)}` : ''}
                        {entry.total_amount !== null ? ` · ${money(Number(entry.total_amount))}` : ''}
                        {entry.status ? ` · was ${entry.status}` : ''}
                      </small>
                      {entry.note && <small className="history-note">{entry.note}</small>}
                    </div>
                    <div className="history-actor">
                      <strong>{entry.actor_name ?? entry.actor_email ?? 'Unknown admin'}</strong>
                      <small>{new Date(entry.created_at).toLocaleString()}</small>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}
        {tab === 'bookings' && <ManifestManager bookings={bookings} onBookingsChange={onBookingsChange} />}{tab === 'travellers' && <AdminTravellers bookings={bookings} />}{tab === 'site' && isSuper(profile) && <AdminSite />}{tab === 'payments' && isSuper(profile) && <AdminPayments />}{tab === 'notifications' && isSuper(profile) && <AdminNotifications adminId={profile.user_id} />}{tab === 'team' && can(profile, 'team') && <AdminTeam />}{tab === 'security' && <AdminSecurity me={profile} />}{editingBooking && <div className="modal-backdrop" onMouseDown={() => setEditingBooking(null)}><form className="modal" onSubmit={saveBooking} onMouseDown={(event) => event.stopPropagation()}><div className="modal-heading"><div><span className="eyebrow coral"><span /> Booking {editingBooking.booking_reference}</span><h2>Modify booking</h2></div><button type="button" onClick={() => setEditingBooking(null)}><X /></button></div><div className="form-grid"><label>Passenger name<input name="passenger_name" defaultValue={editingBooking.passenger_name} required /></label><label>Email<input type="email" name="passenger_email" defaultValue={editingBooking.passenger_email ?? ''} required /></label><label>Phone<input name="passenger_phone" defaultValue={editingBooking.passenger_phone ?? ''} /></label><label>Departure date<input type="date" name="travel_date" defaultValue={editingBooking.travel_date} required /></label><label>Departure time<input name="departure_time" defaultValue={editingBooking.flights?.departure_time ?? ''} placeholder="e.g. 9:10 AM" /></label><label>Arrival date<input type="date" name="arrival_date" defaultValue={editingBooking.arrival_date ?? ''} /></label><label>Arrival time<input name="arrival_time" defaultValue={editingBooking.flights?.arrival_time ?? ''} placeholder="e.g. 5:05 PM" /></label><label>Gender<select name="passenger_gender" defaultValue={editingBooking.passenger_gender ?? 'Female'}><option>Female</option><option>Male</option><option>Prefer not to say</option></select></label><label>Airline<input name="airline" defaultValue={editingBooking.flights?.airline ?? ''} placeholder="e.g. British Airways" /></label><label>Airline code<input name="airline_code" maxLength={3} defaultValue={editingBooking.flights?.airline_code ?? ''} placeholder="e.g. BA" /></label><label>Seat<input name="seat_number" defaultValue={editingBooking.seat_number ?? ''} /></label><label>Total (USD)<input type="number" step="0.01" name="total_amount" defaultValue={Number(editingBooking.total_amount)} required /></label><label>Status<select name="status" defaultValue={editingBooking.status}><option value="confirmed">Confirmed</option><option value="pending">Pending</option><option value="cancelled">Cancelled</option></select></label></div><button className="primary-button" type="submit">Save changes</button></form></div>}{showForm && <div className="modal-backdrop" onMouseDown={() => setShowForm(false)}><form className="modal" onSubmit={saveFlight} onMouseDown={(event) => event.stopPropagation()}><div className="modal-heading"><div><span className="eyebrow coral"><span /> {editing ? 'Edit route' : 'New route'}</span><h2>{editing ? 'Update flight' : 'Simulate a flight'}</h2></div><button type="button" onClick={() => setShowForm(false)}><X /></button></div><div className="form-grid"><label>Origin city<input name="origin_city" defaultValue={editing?.origin_city} required /></label><label>Origin code<input name="origin_code" defaultValue={editing?.origin_code} maxLength={3} required /></label><label>Destination city<input name="destination_city" defaultValue={editing?.destination_city} required /></label><label>Destination code<input name="destination_code" defaultValue={editing?.destination_code} maxLength={3} required /></label><label>Country<input name="destination_country" defaultValue={editing?.destination_country} required /></label><label>Airline<input name="airline" defaultValue={editing?.airline} required /></label><label>Airline code<input name="airline_code" defaultValue={editing?.airline_code} maxLength={3} required /></label><label>Price (USD)<input type="number" name="price" defaultValue={editing?.price} required /></label><label>Departure date<input type="date" name="departure_date" defaultValue={editing?.departure_date ?? ''} /></label><label>Departure time<input name="departure_time" defaultValue={editing?.departure_time} placeholder="e.g. 9:10 AM" required /></label><label>Arrival date<input type="date" name="arrival_date" defaultValue={editing?.arrival_date ?? ''} /></label><label>Arrival time<input name="arrival_time" defaultValue={editing?.arrival_time} placeholder="e.g. 5:05 PM" required /></label><label>Duration<input name="duration" defaultValue={editing?.duration} required /></label><label>Seats<input type="number" name="seats_left" defaultValue={editing?.seats_left ?? 9} required /></label><label className="wide-field">Stopover cities (comma separated)<input name="stopover_cities" defaultValue={editing?.stopover_cities ?? ''} placeholder="e.g. Cairo, Nairobi - leave empty for non-stop" /></label><label className="wide-field">Destination image URL<input name="image_url" defaultValue={editing?.image_url} placeholder="Paste a landscape image URL" /></label></div><button className="primary-button" type="submit">{editing ? 'Save changes' : 'Create flight'}</button></form></div>}</div>
      </div>
      <FlightFormModal
        open={showForm}
        flight={editing}
        note={formNote}
        onSubmit={saveFlight}
        onClose={() => { setShowForm(false); setEditing(null); setFormNote(''); }}
      />
      <BookingFormModal
        booking={editingBooking}
        note={formNote}
        onSubmit={saveBooking}
        onClose={() => { setEditingBooking(null); setFormNote(''); }}
      />
    </main>; }

function CheckIn({ onBack, onComplete }: { onBack: () => void; onComplete: (booking: Booking) => void }) {
  const [error, setError] = useState('');
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError('');
    const form = new FormData(event.currentTarget);
    const reference = String(form.get('reference')).trim().toUpperCase();
    const email = String(form.get('email')).trim().toLowerCase();
    const { data } = await supabase.from('bookings').select('*, flights(origin_code, destination_code, origin_city, destination_city, airline, airline_code, flight_number, departure_time, arrival_time, duration, stops, stopover_cities, image_url, approved)').eq('booking_reference', reference).ilike('passenger_email', email).maybeSingle();
    if (!data) { setError('We could not find that booking. Check the reference and email, then try again.'); return; }
    if (data.status !== 'confirmed') {
      setError('This booking is still with our team. Check-in opens the moment your flight and payment are confirmed, and we will notify you here and in your profile.');
      return;
    }
    if (data.flights && !data.flights.approved) { setError('This flight has not been approved for check-in yet. Please wait for admin approval.'); return; }
    if (data.checkin_status === 'checked_in') { onComplete(data as Booking); return; }
    const seat = `${Math.floor(Math.random() * 28) + 2}${['A', 'B', 'C', 'D', 'E', 'F'][Math.floor(Math.random() * 6)]}`;
    const boardingGroup = ['A', 'B', 'C'][Math.floor(Math.random() * 3)];
    // The ticket number is issued with the booking and is printed on the documents; check-in must not replace it.
    const ticketNumber = data.ticket_number ?? `FY-${Date.now().toString().slice(-8)}`;
    const { data: updated } = await supabase.from('bookings').update({ checkin_status: 'checked_in', checked_in_at: new Date().toISOString(), seat_number: seat, boarding_group: boardingGroup, ticket_number: ticketNumber }).eq('id', data.id).select('*, flights(origin_code, destination_code, origin_city, destination_city, airline, airline_code, flight_number, departure_time, arrival_time, duration, stops, stopover_cities, image_url)').maybeSingle();
    if (!updated) { setError('Check-in could not be completed. Please try again.'); return; }
    onComplete(updated as Booking);
  };
  return <main className="checkin-page"><button className="back-link" onClick={onBack}>← Back to explore</button><div className="checkin-layout"><section><div className="eyebrow coral"><span /> Online check-in</div><h1>Ready when<br />you are.</h1><p>Check in from anywhere, choose your seat, and keep your boarding pass ready on your phone.</p><form className="checkin-form" onSubmit={submit}><label>Booking reference<input name="reference" placeholder="e.g. FY7K2P9" required /></label><label>Passenger email<input type="email" name="email" placeholder="you@example.com" required /></label>{error && <div className="form-error">{error}</div>}<button className="primary-button" type="submit"><Check size={18} /> Check in now</button><small className="form-hint">Check-in opens 24 hours before departure.</small></form></section><div className="checkin-card"><Ticket size={30} /><h2>Your trip,<br />in your pocket.</h2><p>After checking in, Flyero creates a verified boarding pass with your seat and boarding group.</p><div className="checkin-card-line"><ShieldCheck size={17} /> Secure ticket verification</div><div className="checkin-card-line"><Globe2 size={17} /> Accepted at 60+ global hubs</div></div></div></main>;
}

function BoardingPass({ booking, onBack, onCheckInAgain }: { booking: Booking; onBack: () => void; onCheckInAgain: () => void }) {
  const origin = booking.flights?.origin_city ?? 'Origin';
  const destination = booking.flights?.destination_city ?? 'Destination';
  return <main className="boarding-page"><button className="back-link" onClick={onBack}>← Back to explore</button><div className="boarding-layout"><section><div className="eyebrow coral"><span /> Boarding pass ready</div><h1>You're checked in,<br /><em>traveller.</em></h1><p>Your boarding pass is ready to show at the airport. Print it or keep it on your phone.</p><DocumentDownloads booking={booking} kind="boarding" /><button className="outline-button checkin-again" onClick={onCheckInAgain}>Check another booking</button></section><article className="boarding-pass"><div className="pass-top"><div className="pass-cover" style={{ backgroundImage: `url(${booking.flights?.image_url ?? ''})` }}><div className="pass-cover-inner"><div className="pass-brand">{BRAND_NAME}<span>.</span></div><span className="pass-badge">Verified boarding pass</span></div></div><div className="pass-ribbon"><span>Boarding pass</span><b>REF {booking.booking_reference}</b></div></div><div className="pass-body"><div className="pass-route"><div><small>From</small><strong>{origin.slice(0, 3).toUpperCase()}</strong><span>{origin}</span></div><Plane className="pass-plane" size={23} /><div className="pass-destination"><small>To</small><strong>{destination.slice(0, 3).toUpperCase()}</strong><span>{destination}</span></div></div><div className="pass-dash" /><div className="pass-info"><div><small>Passenger</small><strong>{booking.passenger_name}</strong></div><div><small>Date</small><strong>{dateLabel(booking.travel_date)}</strong></div><div><small>Flight</small><strong>{flightNumber(booking)}</strong></div><div><small>Seat</small><strong>{booking.seat_number ?? '--'}</strong></div><div><small>Boarding</small><strong>Group {booking.boarding_group ?? '--'}</strong></div><div><small>Ticket</small><strong>{booking.ticket_number ?? '--'}</strong></div></div><div className="pass-qr"><TicketQr booking={booking} width={360} className="pass-qr-img" /></div></div><div className="barcode">{Array.from({ length: 24 }, (_, index) => <i key={index} />)}</div><div className="pass-footer"><span>Arrive at the gate 45 minutes before departure.</span><span>Flyero</span></div></article></div></main>;
}

function exportManifest(bookings: Booking[]) { const headers = ['Reference', 'Passenger', 'Email', 'Phone', 'Route', 'Travel date', 'Passengers', 'Total', 'Status', 'Seat']; const rows = bookings.map((booking) => [booking.booking_reference, booking.passenger_name, booking.passenger_email, booking.passenger_phone ?? '', booking.flights ? `${booking.flights.origin_city} to ${booking.flights.destination_city}` : '', booking.travel_date, booking.passengers, booking.total_amount, booking.status, booking.seat_number ?? '']); const csv = [headers, ...rows].map((row) => row.map((value) => `"${String(value).replace(/"/g, '""')}"`).join(',')).join('\n'); const link = document.createElement('a'); link.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' })); link.download = `flyero-manifest-${new Date().toISOString().slice(0, 10)}.csv`; link.click(); URL.revokeObjectURL(link.href); }

function ManifestManager({ bookings, onBookingsChange }: { bookings: Booking[]; onBookingsChange: (bookings: Booking[]) => void }) { const [editing, setEditing] = useState<string | null>(null); const [name, setName] = useState(''); const [email, setEmail] = useState(''); const save = async (booking: Booking) => { const { data } = await supabase.from('bookings').update({ passenger_name: name.trim(), passenger_email: email.trim() }).eq('id', booking.id).select('*, flights(origin_code, destination_code, origin_city, destination_city, airline, airline_code, flight_number, departure_time, arrival_time, duration, stops, stopover_cities, image_url)').maybeSingle(); if (data) onBookingsChange(bookings.map((item) => item.id === booking.id ? data as Booking : item)); setEditing(null); }; return <section className="panel full-panel manifest-panel"><div className="panel-heading"><div><span className="eyebrow coral"><span /> Manifest tools</span><h2>Passenger manifest</h2><p>Review traveller details, make corrections, or download the current manifest.</p></div><button className="outline-button" onClick={() => exportManifest(bookings)}>Export CSV</button></div><div className="manifest-list">{bookings.map((booking) => editing === booking.id ? <div className="manifest-edit" key={booking.id}><input value={name} onChange={(event) => setName(event.target.value)} /><input value={email} onChange={(event) => setEmail(event.target.value)} /><button className="primary-button small-button" onClick={() => void save(booking)}>Save</button><button className="back-link" onClick={() => setEditing(null)}>Cancel</button></div> : <div className="manifest-row" key={booking.id}><div><strong>{booking.passenger_name}</strong><small>{booking.passenger_email} · {booking.passenger_phone ?? 'No phone'}</small></div><span>{booking.seat_number ?? 'Seat pending'}</span><button className="outline-button small-button" onClick={() => { setEditing(booking.id); setName(booking.passenger_name); setEmail(booking.passenger_email); }}>Edit</button></div>)}</div></section>; }

function Metric({ icon, label, value, trend }: { icon: React.ReactNode; label: string; value: string; trend: string }) { return <div className="metric-card"><span className="metric-icon">{icon}</span><small>{label}</small><strong>{value}</strong><span className="metric-trend">{trend}</span></div>; }
function BookingLine({ booking }: { booking: Booking }) { return <div className="booking-line"><span className="avatar">{booking.passenger_name.slice(0, 1).toUpperCase()}</span><div><strong>{booking.passenger_name}</strong><small>{booking.flights ? `${booking.flights.origin_city} → ${booking.flights.destination_city}` : 'Flight booking'}</small></div><b>{money(Number(booking.total_amount))}</b><span className={`status-dot ${booking.status}`}>{booking.status}</span></div>; }

export default App;
