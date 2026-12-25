import { BrowserRouter, Routes, Route, Link } from "react-router-dom";
import AuthPage from "./modules/auth/AuthPage";
import EventsPage from "./modules/events/EventsPage";
import MyEvents from "./modules/registrations/MyEvents";
import AdminDashboard from "./modules/admin/AdminDashboard";

function App() {
    return (
        <BrowserRouter>
            <nav style={{ padding: "15px", background: "#1e293b", color: "#fff", display: "flex", gap: "20px" }}>
                <strong>CommUnity Pulse</strong>
                <Link to="/" style={{ color: "#fff", textDecoration: "none" }}>Events</Link>
                <Link to="/auth" style={{ color: "#fff", textDecoration: "none" }}>Login / Signup</Link>
                <Link to="/registrations" style={{ color: "#fff", textDecoration: "none" }}>My Events</Link>
                <Link to="/admin" style={{ color: "#fff", textDecoration: "none" }}>Admin</Link>
            </nav>

            <div style={{ padding: "24px" }}>
                <Routes>
                    <Route path="/" element={<EventsPage />} />
                    <Route path="/auth" element={<AuthPage />} />
                    <Route path="/registrations" element={<MyEvents />} />
                    <Route path="/admin" element={<AdminDashboard />} />
                </Routes>
            </div>
        </BrowserRouter>
    );
}

export default App;