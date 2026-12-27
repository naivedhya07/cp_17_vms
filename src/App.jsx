import { useEffect, useState } from 'react';
import { createUserWithEmailAndPassword, onAuthStateChanged, signInWithEmailAndPassword, signOut } from 'firebase/auth';
import { addDoc, collection, doc, getDocs, increment, onSnapshot, orderBy, query as dbQuery,
  runTransaction, serverTimestamp, setDoc, updateDoc, where, writeBatch } from 'firebase/firestore';
import { auth, db } from './firebase';

const SKILLS = ['Environmental', 'Teaching', 'Tech', 'Logistics', 'Event Mgmt', 'First Aid'];
const tier = (h) => (h >= 25 ? '🏆 Civic Steward' : h >= 12 ? '🌳 Canopy' : h >= 5 ? '🌿 Sapling' : '🌱 Seedling');

const rows = (snap) => snap.docs.map((x) => ({ id: x.id, ...x.data() }));

// Runs a Firebase action and shows any error
async function run(action) {
  try { await action; return true; } catch (e) { alert(e.message); return false; }
}

// Shrinks a photo so that it fits inside a database record
async function shrink(file) {
  const img = await createImageBitmap(file);
  const scale = Math.min(1, 900 / Math.max(img.width, img.height));
  const canvas = document.createElement('canvas');
  canvas.width = img.width * scale;
  canvas.height = img.height * scale;
  canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/jpeg', 0.6);
}

export default function App() {
  const [userId, setUserId] = useState(null);
  const [me, setMe] = useState(null);

  useEffect(() => onAuthStateChanged(auth, (u) => setUserId(u?.uid ?? null)), []);

  useEffect(() => {
    setMe(null);
    if (!userId) return;
    return onSnapshot(doc(db, 'users', userId), (x) => setMe(x.exists() ? { id: userId, ...x.data() } : null));
  }, [userId]);

  if (!userId) return <Auth />;
  return (
    <main className="mx-auto max-w-3xl space-y-4 p-4">
      <header className="flex items-center justify-between">
        <h1 className="text-xl font-bold">SevaSync {me && `· ${me.name}`}</h1>
        <button onClick={() => signOut(auth)}>Log out</button>
      </header>
      {me ? <Home me={me} /> : <p>Loading...</p>}
    </main>
  );
}

function Auth() {
  const [signup, setSignup] = useState(false);
  const [f, setF] = useState({ email: '', password: '', name: '', role: 'volunteer', cause: '', free_hours: '', skills: [] });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    const { email, password, ...info } = f;
    if (!signup) return run(signInWithEmailAndPassword(auth, email, password));
    await run(createUserWithEmailAndPassword(auth, email, password)
      .then(({ user }) => setDoc(doc(db, 'users', user.uid), info)));
  };

  return (
    <form onSubmit={submit} className="card mx-auto mt-10 max-w-sm">
      <h1 className="text-xl font-bold">SevaSync · {signup ? 'Create account' : 'Sign in'}</h1>
      {signup && (
        <>
          <select value={f.role} onChange={set('role')}>
            <option value="volunteer">Volunteer</option>
            <option value="ngo">NGO</option>
          </select>
          <input required placeholder={f.role === 'ngo' ? 'NGO name' : 'Full name'} value={f.name} onChange={set('name')} />
          {f.role === 'ngo' ? (
            <input placeholder="Cause (e.g. Education)" value={f.cause} onChange={set('cause')} />
          ) : (
            <>
              <input placeholder="Free hours (e.g. Sat 9-1)" value={f.free_hours} onChange={set('free_hours')} />
              <Skills value={f.skills} onChange={(skills) => setF({ ...f, skills })} />
            </>
          )}
        </>
      )}
      <input required type="email" placeholder="Email" value={f.email} onChange={set('email')} />
      <input required type="password" minLength={6} placeholder="Password" value={f.password} onChange={set('password')} />
      <button className="w-full">{signup ? 'Create account' : 'Sign in'}</button>
      <p className="cursor-pointer text-sm underline" onClick={() => setSignup(!signup)}>
        {signup ? 'I already have an account' : 'New here? Create an account'}
      </p>
    </form>
  );
}

function Skills({ value, onChange }) {
  return (
    <div className="flex flex-wrap gap-3 text-sm">
      {SKILLS.map((s) => (
        <label key={s} className="flex items-center gap-1">
          <input type="checkbox" className="!w-auto" checked={value.includes(s)}
            onChange={() => onChange(value.includes(s) ? value.filter((x) => x !== s) : [...value, s])} />
          {s}
        </label>
      ))}
    </div>
  );
}

function Home({ me }) {
  const ngo = me.role === 'ngo';
  const [drives, setDrives] = useState([]);
  const [apps, setApps] = useState([]);

  const load = () => run((async () => {
    const d = rows(await getDocs(collection(db, 'drives')));
    const a = rows(await getDocs(dbQuery(collection(db, 'applications'), where(ngo ? 'ngo_id' : 'volunteer_id', '==', me.id))));
    d.sort((x, y) => x.date.localeCompare(y.date));
    setDrives(ngo ? d.filter((x) => x.ngo_id === me.id) : d);
    setApps(a);
  })());
  useEffect(() => { load(); }, []);

  const hours = apps.reduce((sum, a) => sum + Number(a.hours), 0);
  const match = (d) => d.skills.filter((s) => me.skills.includes(s)).length;

  const [tab, setTab] = useState('all');
  const [query, setQuery] = useState('');
  const today = new Date().toLocaleDateString('en-CA');
  const count = (...s) => apps.filter((a) => s.includes(a.status)).length;
  const stats = ngo
    ? [['Drives', drives.length], ['Waiting for you', count('pending', 'submitted')],
       ['Volunteers', new Set(apps.filter((a) => a.status !== 'rejected').map((a) => a.volunteer_id)).size], ['Verified hours', hours]]
    : [['Open drives', drives.filter((d) => d.date >= today).length], ['Registered', count('pending', 'approved', 'submitted', 'verified')],
       ['Verified hours', hours], ['Reward tier', tier(hours)]];
  const shown = [...drives]
    .sort((a, b) => (ngo ? 0 : match(b) - match(a)))
    .filter((d) => `${d.title} ${d.location} ${d.ngo?.name}`.toLowerCase().includes(query.toLowerCase()))
    .filter((d) => tab === 'all' || apps.some((a) => a.drive_id === d.id && (!ngo || ['pending', 'submitted'].includes(a.status))));

  const downloadCSV = () => {
    const rows = [['Drive', 'Date', 'Volunteer', 'Status', 'Hours']];
    apps.forEach((a) => {
      const d = drives.find((x) => x.id === a.drive_id);
      if (d) rows.push([d.title, d.date, a.volunteer?.name ?? me.name, a.status, a.hours]);
    });
    const csv = rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n');
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
    link.download = 'report.csv';
    link.click();
  };

  return (
    <>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {stats.map(([label, value]) => (
          <div key={label} className="rounded-xl border border-zinc-200 bg-white p-4">
            <p className="text-xs uppercase tracking-wide text-zinc-500">{label}</p>
            <p className="mt-1 text-xl font-bold">{value}</p>
          </div>
        ))}
      </div>
      {ngo && <NewDrive me={me} onDone={load} />}
      <div className="flex flex-wrap items-center gap-2 border-b border-zinc-300 pb-3">
        {[['all', 'All drives'], ['mine', ngo ? 'Needs review' : 'My registrations']].map(([key, label]) => (
          <button key={key} onClick={() => setTab(key)} className={tab === key ? '' : '!bg-transparent !text-zinc-600'}>{label}</button>
        ))}
        <div className="ml-auto flex gap-2">
          <button onClick={load}>Refresh</button>
          <button onClick={downloadCSV}>Download report</button>
        </div>
        <input placeholder="Search by drive, place or NGO" value={query} onChange={(e) => setQuery(e.target.value)} />
      </div>
      {shown.map((d) => (
        <Drive key={d.id} d={d} me={me} apps={apps.filter((a) => a.drive_id === d.id)} reload={load} />
      ))}
      {!shown.length && <p className="card text-center text-sm text-zinc-500">Nothing to show here yet.</p>}
    </>
  );
}

function NewDrive({ me, onDone }) {
  const empty = { title: '', location: '', date: '', start_time: '', end_time: '', slots: 10, skills: [], description: '' };
  const [f, setF] = useState(empty);
  const input = (k, type = 'text', placeholder) => (
    <input required type={type} placeholder={placeholder} value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} />
  );
  const submit = async (e) => {
    e.preventDefault();
    if (f.end_time <= f.start_time) return alert('End time must be after start time');
    if (await run(addDoc(collection(db, 'drives'), { ...f, slots: Number(f.slots), taken: 0, ngo_id: me.id, ngo: { name: me.name } }))) { setF(empty); onDone(); }
  };
  return (
    <form onSubmit={submit} className="card">
      <h2 className="font-bold">Publish a drive</h2>
      {input('title', 'text', 'Title')}
      {input('location', 'text', 'Location')}
      <div className="grid grid-cols-2 gap-2">
        {input('date', 'date')} {input('slots', 'number', 'Slots')}
        {input('start_time', 'time')} {input('end_time', 'time')}
      </div>
      <Skills value={f.skills} onChange={(skills) => setF({ ...f, skills })} />
      <textarea placeholder="Description" value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} />
      <button>Publish</button>
    </form>
  );
}

function Drive({ d, me, apps, reload }) {
  const ngo = me.role === 'ngo';
  const mine = !ngo && apps[0];
  const driveRef = doc(db, 'drives', d.id);
  const appRef = (id) => doc(db, 'applications', id);

  const register = async () => {
    const own = rows(await getDocs(dbQuery(collection(db, 'applications'), where('volunteer_id', '==', me.id))));
    if (own.some((a) => a.status !== 'rejected' && a.date === d.date && a.start_time < d.end_time && d.start_time < a.end_time))
      return alert('This overlaps with a drive you already registered for');
    const ok = await run(runTransaction(db, async (t) => {
      const fresh = (await t.get(driveRef)).data();
      if (fresh.taken >= fresh.slots) throw new Error('This drive is full');
      t.set(appRef(`${d.id}_${me.id}`), {
        drive_id: d.id, volunteer_id: me.id, ngo_id: d.ngo_id, volunteer: { name: me.name, skills: me.skills },
        date: d.date, start_time: d.start_time, end_time: d.end_time, status: 'pending', hours: 0,
      });
      t.update(driveRef, { taken: increment(1) });
    }));
    if (ok) reload();
  };

  const decide = async (a, ok) => {
    const batch = writeBatch(db);
    if (a.status === 'pending') {
      batch.update(appRef(a.id), { status: ok ? 'approved' : 'rejected' });
      if (!ok) batch.update(driveRef, { taken: increment(-1) });
    } else {
      const mins = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3));
      const hours = ok ? Math.round((mins(d.end_time) - mins(d.start_time)) / 6) / 10 : 0;
      batch.update(appRef(a.id), { status: ok ? 'verified' : 'approved', hours });
    }
    if (await run(batch.commit())) reload();
  };

  const upload = async (e) => {
    const file = e.target.files[0];
    if (file && await run(shrink(file).then((photo) => updateDoc(appRef(mine.id), { photo, status: 'submitted' })))) reload();
  };

  return (
    <section className="card">
      <div className="flex gap-4">
        <div className="h-fit w-16 shrink-0 rounded-lg bg-zinc-900 py-2 text-center text-white">
          <div className="text-2xl font-bold">{d.date.slice(8)}</div>
          <div className="text-xs uppercase">{new Date(d.date).toLocaleString('en-IN', { month: 'short' })}</div>
        </div>
        <div className="space-y-1">
          <h2 className="font-bold">{d.title}</h2>
          <p className="text-sm text-zinc-500">{d.ngo?.name}</p>
          <p className="text-sm">📍 {d.location} · 🕒 {d.start_time.slice(0, 5)}–{d.end_time.slice(0, 5)} · 👥 {ngo ? `${apps.filter((a) => a.status !== 'rejected').length}/${d.slots} filled` : `${d.slots} slots`}</p>
        </div>
      </div>
      {d.description && <p className="text-sm">{d.description}</p>}
      <div className="flex flex-wrap gap-2">
        {d.skills.map((k) => <span key={k} className="rounded-md bg-zinc-100 px-2 py-1 text-xs font-medium">{k}</span>)}
      </div>

      {!ngo && !mine && <button onClick={register}>Register</button>}
      {mine && <p className="text-sm font-semibold">Your status: {mine.status}</p>}
      {mine?.status === 'approved' && (
        <label className="block text-sm">Upload on-spot photo <input type="file" accept="image/*" onChange={upload} /></label>
      )}

      {ngo && apps.map((a) => (
        <div key={a.id} className="flex flex-wrap items-center gap-2 text-sm">
          <span>{a.volunteer?.name} ({a.volunteer?.skills.join(', ')}) · {a.status}</span>
          {a.photo && <img src={a.photo} alt="Attendance proof" className="order-last w-full max-w-xs rounded-lg" />}
          {['pending', 'submitted'].includes(a.status) && (
            <>
              <button onClick={() => decide(a, true)}>Approve</button>
              <button className="!bg-rose-600" onClick={() => decide(a, false)}>Reject</button>
            </>
          )}
        </div>
      ))}

      {(ngo || (mine && mine.status !== 'rejected')) && <Board driveId={d.id} canPost={ngo} />}
    </section>
  );
}

function Board({ driveId, canPost }) {
  const [notices, setNotices] = useState([]);
  const [text, setText] = useState('');
  const list = collection(db, 'drives', driveId, 'notices');

  // Updates by itself when the NGO posts
  useEffect(() => onSnapshot(dbQuery(list, orderBy('created_at', 'desc')), (snap) => setNotices(rows(snap)), () => {}), [driveId]);

  const post = async (e) => {
    e.preventDefault();
    if (await run(addDoc(list, { message: text, created_at: serverTimestamp() }))) setText('');
  };

  return (
    <div className="space-y-2 rounded-lg bg-amber-50 p-3 text-sm">
      <h3 className="font-bold">📌 Bulletin board</h3>
      {canPost && (
        <form onSubmit={post} className="flex gap-2">
          <input required placeholder="Message to volunteers" value={text} onChange={(e) => setText(e.target.value)} />
          <button>Post</button>
        </form>
      )}
      {notices.map((n) => (
        <p key={n.id}>{n.message} <span className="text-xs text-slate-500">· {n.created_at?.toDate().toLocaleString('en-IN')}</span></p>
      ))}
      {!notices.length && <p className="text-slate-500">No messages yet.</p>}
    </div>
  );
}
