import './App.css';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { GoogleOAuthProvider } from '@react-oauth/google';
import Login from './pages/Login';
import Signup from './pages/Signup';
import Cus_Dashboard from './pages/Customer/Dashboard';
import Ticket from './pages/Customer/My_Tickets';
import Notifications from './pages/Customer/Notifications';
import Profile from './pages/Customer/Profile';
import Setting from './pages/Customer/Setting';
import Services from './pages/Services';
import About from './pages/About';
import Contact from './pages/Contact';
import Admin_Dashboard from './pages/Admin/Ad_dashboard.jsx';
import { Toaster } from 'react-hot-toast';

// A Google Client ID is public (it's visible in the browser), so it's safe in frontend code.
// If you'd rather keep it in config, put REACT_APP_GOOGLE_CLIENT_ID in your .env file
// and use process.env.REACT_APP_GOOGLE_CLIENT_ID here instead.
const GOOGLE_CLIENT_ID =
  '207756376811-de553vo6k3qhd7l25tcvkibgmjsjmiab.apps.googleusercontent.com';

function App() {
  return (
    <GoogleOAuthProvider clientId={GOOGLE_CLIENT_ID}>
      <Toaster position="bottom-right" />
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<Cus_Dashboard />} />
          <Route path="/login" element={<Login />} />
          <Route path="/signup" element={<Signup />} />
          <Route path="/customer/dashboard" element={<Cus_Dashboard />} />
          <Route path="/admin/ad_dashboard" element={<Admin_Dashboard />} />
          <Route path="/customer/tickets" element={<Ticket />} />
          <Route path="/customer/notifications" element={<Notifications />} />
          <Route path="/customer/profile" element={<Profile />} />
          <Route path="/customer/setting" element={<Setting />} />
          <Route path="/customer/settings" element={<Setting />} />
          <Route path="/services" element={<Services />} />
          <Route path="/about" element={<About />} />
          <Route path="/contact" element={<Contact />} />
          <Route path="*" element={<Navigate to="/" />} />
        </Routes>
      </BrowserRouter>
    </GoogleOAuthProvider>
  );
}

export default App;
