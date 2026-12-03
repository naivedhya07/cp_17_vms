import { BrowserRouter, Routes, Route, Link } from "react-router-dom";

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
                    <Route path="/" element={<h2>Events Module (Teammate 2)</h2>} />
                    <Route path="/auth" element={<h2>Auth & Profile Module (Teammate 1)</h2>} />
                    <Route path="/registrations" element={<h2>Registrations Module (Teammate 3)</h2>} />
                    <Route path="/admin" element={<h2>Admin Dashboard (Teammate 4)</h2>} />
                </Routes>
            </div>
        </BrowserRouter>
    );
}

export default App;