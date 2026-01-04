import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { useState, useEffect } from "react";
import axios from "axios";
import LandingPage from "./pages/LandingPage";
import Login from "./pages/Login";
import Register from "./pages/Register";
import CandidateDashboard from "./pages/CandidateDashboard";
import RecruiterDashboard from "./pages/RecruiterDashboard";
import TestInterface from "./pages/TestInterface";
import TestResults from "./pages/TestResults";
import JobManagement from "./pages/JobManagement";
import CandidateReview from "./pages/CandidateReview";
import { Toaster } from "./components/ui/sonner";

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

function App() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = localStorage.getItem("token");
    if (token) {
      axios.get(`${API}/auth/me`, {
        headers: { Authorization: `Bearer ${token}` }
      })
      .then(res => {
        setUser(res.data);
        setLoading(false);
      })
      .catch(() => {
        localStorage.removeItem("token");
        setLoading(false);
      });
    } else {
      setLoading(false);
    }
  }, []);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-lg">Loading...</div>
      </div>
    );
  }

  return (
    <div className="App">
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<LandingPage user={user} />} />
          <Route path="/login" element={user ? <Navigate to={user.role === "candidate" ? "/candidate" : "/recruiter"} /> : <Login setUser={setUser} />} />
          <Route path="/register" element={user ? <Navigate to={user.role === "candidate" ? "/candidate" : "/recruiter"} /> : <Register setUser={setUser} />} />
          <Route path="/candidate" element={user?.role === "candidate" ? <CandidateDashboard user={user} /> : <Navigate to="/login" />} />
          <Route path="/recruiter" element={user?.role === "recruiter" ? <RecruiterDashboard user={user} /> : <Navigate to="/login" />} />
          <Route path="/test/:sessionId" element={user?.role === "candidate" ? <TestInterface user={user} /> : <Navigate to="/login" />} />
          <Route path="/test-results/:sessionId" element={user?.role === "candidate" ? <TestResults user={user} /> : <Navigate to="/login" />} />
          <Route path="/jobs" element={user?.role === "recruiter" ? <JobManagement user={user} /> : <Navigate to="/login" />} />
          <Route path="/candidates/:jobId" element={user?.role === "recruiter" ? <CandidateReview user={user} /> : <Navigate to="/login" />} />
        </Routes>
      </BrowserRouter>
      <Toaster position="top-right" />
    </div>
  );
}

export default App;