import { useState, useEffect } from "react";
import { auth, db } from "../../firebase";
import { collection, addDoc, getDocs, doc, getDoc } from "firebase/firestore";
import { onAuthStateChanged } from "firebase/auth";
import RegisterButton from "../registrations/RegisterButton";

export default function EventsPage() {
  const [events, setEvents] = useState([]);
  const [userRole, setUserRole] = useState(null);
  const [skillFilter, setSkillFilter] = useState("");

  // Form states for NGO Admin
  const [title, setTitle] = useState("");
  const [date, setDate] = useState("");
  const [startTime, setStartTime] = useState("09:00");
  const [endTime, setEndTime] = useState("12:00");
  const [durationHours, setDurationHours] = useState(3);
  const [requiredSkill, setRequiredSkill] = useState("");
  const [location, setLocation] = useState("");
  const [description, setDescription] = useState("");
  const [spotsAvailable, setSpotsAvailable] = useState(10);

  const fetchEvents = async () => {
    const snapshot = await getDocs(collection(db, "events"));
    setEvents(snapshot.docs.map((d) => ({ id: d.id, ...d.data() })));
  };

  useEffect(() => {
    fetchEvents();
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (user) {
        const snap = await getDoc(doc(db, "users", user.uid));
        setUserRole(snap.exists() ? snap.data().role : "volunteer");
      } else {
        setUserRole(null);
      }
    });
    return () => unsubscribe();
  }, []);

  const handleCreateEvent = async (e) => {
    e.preventDefault();
    await addDoc(collection(db, "events"), {
      title,
      date,
      startTime,
      endTime,
      durationHours: Number(durationHours),
      requiredSkill,
      location,
      description,
      spotsAvailable: Number(spotsAvailable),
    });
    setTitle("");
    setDate("");
    setStartTime("09:00");
    setEndTime("12:00");
    setDurationHours(3);
    setRequiredSkill("");
    setLocation("");
    setDescription("");
    setSpotsAvailable(10);
    fetchEvents();
  };

  const filteredEvents = events.filter((ev) =>
    !skillFilter
      ? true
      : (ev.requiredSkill || "").toLowerCase().includes(skillFilter.toLowerCase()) ||
      (ev.title || "").toLowerCase().includes(skillFilter.toLowerCase())
  );

  return (
    <div style={{ display: "grid", gap: "32px" }}>
      {/* Only NGO Admins see the Post Drive form (RBAC) */}
      {userRole === "admin" && (
        <div style={{ maxWidth: "480px", padding: "18px", border: "1px solid #cbd5e1", borderRadius: "8px", background: "#f8fafc" }}>
          <h3 style={{ marginTop: 0 }}>Post a Volunteer Drive (NGO Admin)</h3>
          <form onSubmit={handleCreateEvent} style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
            <input placeholder="Event Title" value={title} onChange={(e) => setTitle(e.target.value)} required style={{ padding: "8px" }} />
            <input type="date" value={date} onChange={(e) => setDate(e.target.value)} required style={{ padding: "8px" }} />

            <div style={{ display: "flex", gap: "10px" }}>
              <label style={{ flex: 1, fontSize: "0.85rem" }}>
                Start Time:
                <input type="time" value={startTime} onChange={(e) => setStartTime(e.target.value)} required style={{ width: "100%", padding: "6px" }} />
              </label>
              <label style={{ flex: 1, fontSize: "0.85rem" }}>
                End Time:
                <input type="time" value={endTime} onChange={(e) => setEndTime(e.target.value)} required style={{ width: "100%", padding: "6px" }} />
              </label>
              <label style={{ flex: 1, fontSize: "0.85rem" }}>
                Service Hours:
                <input type="number" min="1" max="24" value={durationHours} onChange={(e) => setDurationHours(e.target.value)} required style={{ width: "100%", padding: "6px" }} />
              </label>
            </div>

            <input placeholder="Required Skill (e.g., Teaching, First Aid, Any)" value={requiredSkill} onChange={(e) => setRequiredSkill(e.target.value)} required style={{ padding: "8px" }} />
            <input placeholder="Location" value={location} onChange={(e) => setLocation(e.target.value)} required style={{ padding: "8px" }} />
            <textarea placeholder="Description" value={description} onChange={(e) => setDescription(e.target.value)} required style={{ padding: "8px" }} />
            <input type="number" min="1" placeholder="Slots Available" value={spotsAvailable} onChange={(e) => setSpotsAvailable(e.target.value)} required style={{ padding: "8px" }} />
            <button type="submit" style={{ padding: "10px", background: "#059669", color: "#fff", border: "none", borderRadius: "6px", cursor: "pointer" }}>
              Publish Event
            </button>
          </form>
        </div>
      )}

      {/* Upcoming Events Feed + Skill Search */}
      <div>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "12px", marginBottom: "16px" }}>
          <h2 style={{ margin: 0 }}>Upcoming Volunteer Drives</h2>
          <input
            type="text"
            placeholder="Filter by skill or keyword..."
            value={skillFilter}
            onChange={(e) => setSkillFilter(e.target.value)}
            style={{ padding: "8px 12px", borderRadius: "6px", border: "1px solid #cbd5e1", minWidth: "240px" }}
          />
        </div>

        {filteredEvents.length === 0 ? (
          <p>No matching volunteer drives found.</p>
        ) : (
          <div style={{ display: "grid", gap: "16px" }}>
            {filteredEvents.map((ev) => (
              <div key={ev.id} style={{ padding: "16px", border: "1px solid #cbd5e1", borderRadius: "8px" }}>
                <h3 style={{ margin: "0 0 6px" }}>{ev.title}</h3>
                <p style={{ margin: "0 0 8px", color: "#475569" }}>{ev.description}</p>
                <p style={{ margin: "0 0 6px", fontSize: "0.92rem" }}>
                  <strong>Date:</strong> {ev.date} | <strong>Time:</strong> {ev.startTime || "TBD"} – {ev.endTime || "TBD"} ({ev.durationHours || 2} hrs)
                </p>
                <p style={{ margin: "0 0 12px", fontSize: "0.92rem" }}>
                  <strong>Location:</strong> {ev.location} | <strong>Skill:</strong> {ev.requiredSkill || "Any"} | <strong>Spots Left:</strong> {ev.spotsAvailable}
                </p>
                {userRole === "volunteer" && (
                  <RegisterButton event={ev} onRegistered={fetchEvents} />
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}