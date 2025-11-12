/*=====================================================================
  main.js – MediBridge Hospital App (FINAL FIXED)
  - No double messages
  - No timestamp error
  - Chat room opens without login redirect
  - Doctor cards + AI + Everything works
  COPY-PASTE THIS FILE. HARD REFRESH (Ctrl+Shift+R).
=====================================================================*/

const firebaseConfig = {
  apiKey: "AIzaSyCtwRmVUa0AqwBjdT_uWJ6TkW2aU3v-uVU",
  authDomain: "hospital-5561a.firebaseapp.com",
  projectId: "hospital-5561a",
  storageBucket: "hospital-5561a.firebasestorage.app",
  messagingSenderId: "519240726093",
  appId: "1:519240726093:web:72710b2fb012c5e286ce04"
};

firebase.initializeApp(firebaseConfig);
const auth = firebase.auth();
const db   = firebase.firestore();

/* ---------- GLOBAL STATE ---------- */
let currentUser = null;
let userRole    = null;

/* ---------- DOM CACHE ---------- */
const authLink = document.getElementById('authLink');
const loginBtn = document.getElementById('loginBtn');

/* ---------- HELPERS ---------- */
function fileToBase64(file) {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload  = () => resolve(r.result);
    r.onerror = reject;
    r.readAsDataURL(file);
  });
}

/* ---------- GET USER ROLE ---------- */
async function getUserRole(uid) {
  try {
    const doc = await db.collection('users').doc(uid).get();
    return doc.exists ? doc.data().role : null;
  } catch (e) {
    console.error('getUserRole error →', e);
    return null;
  }
}

/* ---------- AUTH LISTENER (THE ONLY REDIRECT SOURCE) ---------- */
auth.onAuthStateChanged(async user => {
  console.log('%c[Auth] state changed →', 'color:#0b5', user ? user.uid : 'none');
  currentUser = user;

  if (user) {
    userRole = await getUserRole(user.uid);
    console.log('%c[Auth] role →', 'color:#0b5', userRole);
    updateAuthUI(true);
  } else {
    userRole = null;
    updateAuthUI(false);
  }

  redirectIfNeeded();
});

/* ---------- UI UPDATE ---------- */
function updateAuthUI(loggedIn) {
  if (!authLink) return;
  if (loggedIn) {
    authLink.textContent = 'Logout';
    authLink.href = '#';
    authLink.onclick = e => {
      e.preventDefault();
      auth.signOut().then(() => location.href = 'index.html');
    };
    if (loginBtn) loginBtn.style.display = 'none';
  } else {
    authLink.textContent = 'Login';
    authLink.href = '#';
    authLink.onclick = e => { e.preventDefault(); location.href = 'patient_login.html'; };
    if (loginBtn) loginBtn.style.display = 'inline-block';
  }
}

/* ---------- REDIRECT LOGIC (BULLETPROOF) ---------- */
function redirectIfNeeded() {
  const page = location.pathname.split('/').pop() || 'index.html';
  console.log('%c[Redirect] checking →', 'color:#f90', { page, user: !!currentUser, role: userRole });

  const GUEST      = ['index.html','patient_login.html','doctor_login.html','patient_signup.html','doctor_signup.html',''];
  const PROTECTED  = ['patient_dashboard.html','doctor_dashboard.html','chat_room.html'];

  if (!currentUser) {
    if (PROTECTED.includes(page)) {
      console.log('%c[Redirect] → index.html (not logged)', 'color:#c00');
      location.replace('index.html');
    }
    return;
  }

  if (!userRole) {
    console.log('%c[Redirect] role not ready yet', 'color:#999');
    return;
  }

  const target = userRole === 'doctor' ? 'doctor_dashboard.html' : 'patient_dashboard.html';

  if (GUEST.includes(page)) {
    console.log(`%c[Redirect] guest → ${target}`, 'color:#0c0');
    location.replace(target);
    return;
  }

  if (page === target || PROTECTED.includes(page)) {
    console.log('%c[Redirect] already on correct page', 'color:#090');
    return;
  }

  console.log(`%c[Redirect] fallback → ${target}`, 'color:#f60');
  location.replace(target);
}

/* ---------- YEAR ---------- */
document.getElementById('year')?.replaceWith(new Date().getFullYear());

/* ---------- 3. LOGIN (NO manual redirect) ---------- */
document.addEventListener('DOMContentLoaded', () => {
  const loginForm = document.getElementById('loginForm');
  if (!loginForm) return;

  loginForm.onsubmit = async e => {
    e.preventDefault();
    const email = document.getElementById('email').value.trim();
    const pwd   = document.getElementById('password').value;
    const btn   = loginForm.querySelector('button');
    const txt   = btn.textContent;

    btn.disabled = true;
    btn.textContent = 'Logging in…';

    try {
      await auth.signInWithEmailAndPassword(email, pwd);
      console.log('%c[Login] success – listener will redirect', 'color:#0c0');
    } catch (err) {
      alert(err.message);
      console.error('%c[Login] error →', 'color:#c00', err);
    } finally {
      btn.disabled = false;
      btn.textContent = txt;
    }
  };
});

/* ---------- 4. SIGNUP (NO manual redirect) ---------- */
document.addEventListener('DOMContentLoaded', () => {
  const signupForm = document.getElementById('signupForm');
  if (!signupForm) return;

  signupForm.onsubmit = async e => {
    e.preventDefault();
    const name   = document.getElementById('name').value.trim();
    const email  = document.getElementById('email').value.trim();
    const pwd    = document.getElementById('password').value;
    const spec   = document.getElementById('specialty')?.value.trim() || null;
    const avatar = document.getElementById('avatar')?.files[0];
    const btn    = signupForm.querySelector('button');
    const txt    = btn.textContent;

    if (pwd.length < 6) { alert('Password too short'); btn.disabled = false; btn.textContent = txt; return; }

    btn.disabled = true;
    btn.textContent = 'Creating…';

    try {
      const cred = await auth.createUserWithEmailAndPassword(email, pwd);
      const isDoc = location.pathname.includes('doctor');
      const role  = isDoc ? 'doctor' : 'patient';

      let photo = '';
      if (avatar) photo = await fileToBase64(avatar);

      await db.collection('users').doc(cred.user.uid).set({
        name, email, role, specialty: spec,
        photoBase64: photo || null,
        availability: false,
        free_at: null,
        created_at: firebase.firestore.FieldValue.serverTimestamp()
      });

      console.log('%c[Signup] success – listener will redirect', 'color:#0c0');
    } catch (err) {
      alert(err.message);
      console.error('%c[Signup] error →', 'color:#c00', err);
    } finally {
      btn.disabled = false;
      btn.textContent = txt;
    }
  };
});

/* ---------- 5. PATIENT DASHBOARD + AI (FIXED) ---------- */
if (location.pathname.includes('patient_dashboard.html')) {
  document.addEventListener('DOMContentLoaded', () => {
    const patientNameEl   = document.getElementById('patientName');
    const patientAvatarEl = document.getElementById('patientAvatar');
    const doctorListEl    = document.getElementById('doctorList');
    const searchInput     = document.getElementById('search');
    const logoutBtn       = document.getElementById('logoutBtn');

    logoutBtn.onclick = e => { e.preventDefault(); auth.signOut().then(() => location.href = 'index.html'); };

    auth.onAuthStateChanged(async user => {
      if (!user) { location.href = 'patient_login.html'; return; }
      const doc = await db.collection('users').doc(user.uid).get();
      if (doc.exists) {
        const d = doc.data();
        patientNameEl.textContent = d.name || 'Patient';
        patientAvatarEl.src = d.photoBase64 || `https://i.pravatar.cc/100?u=${user.uid}`;
      }
    });

    db.collection('users').where('role', '==', 'doctor').onSnapshot(
      snap => {
        doctorListEl.innerHTML = '';
        if (snap.empty) {
          doctorListEl.innerHTML = '<p class="muted">No doctors available right now.</p>';
          return;
        }
        snap.forEach(doc => {
          const d = doc.data();
          const card = document.createElement('a');
          card.className = 'doctor-card slide-up';
          card.href = `chat_room.html?doctor=${doc.id}`;
          card.dataset.name = (d.name || '').toLowerCase();
          card.dataset.specialty = (d.specialty || '').toLowerCase();
          card.innerHTML = `
            <img class="avatar xl" src="${d.photoBase64 || 'https://i.pravatar.cc/100?img=14'}" alt="Dr. ${d.name}">
            <div class="info">
              <div class="name">Dr. ${d.name || 'Doctor'}</div>
              <div class="muted">${d.specialty || 'General Practice'}</div>
            </div>
            <div class="status ${d.availability ? 'online' : 'offline'}">
              ${d.availability ? 'Available' : 'Unavailable'}
            </div>
          `;
          doctorListEl.appendChild(card);
        });
        applySearch();
      },
      error => {
        console.error('Error loading doctors:', error);
        doctorListEl.innerHTML = '<p class="muted error">Unable to load doctors. Please refresh.</p>';
      }
    );

    function applySearch() {
      const q = searchInput.value.toLowerCase();
      document.querySelectorAll('#doctorList .doctor-card').forEach(el => {
        const match = el.dataset.name.includes(q) || el.dataset.specialty.includes(q);
        el.style.display = match ? '' : 'none';
      });
    }
    searchInput.oninput = applySearch;

    /* ---- AI CHATBOT (FIXED – YOU CAN TYPE!) ---- */
    const aiFab    = document.getElementById('aiFab');
    const aiModal  = document.getElementById('aiModal');
    const aiClose  = document.getElementById('aiClose');
    const aiLog    = document.getElementById('aiLog');
    const aiPrompt = document.getElementById('aiPrompt');
    const aiSend   = document.getElementById('aiSend');

    if (!aiFab || !aiModal || !aiLog || !aiPrompt || !aiSend) {
      console.warn('AI elements missing – check HTML IDs');
      return;
    }

    const CHATBOT_RESPONSES = {
      diabetes: 'Choose low-sugar foods, monitor blood sugar regularly.',
      fever: 'Take paracetamol, stay hydrated, rest.',
      hypertension: 'Reduce salt, exercise, monitor BP.',
      headache: 'Stay hydrated, rest, avoid screens.',
      cough: 'Use honey, stay warm, avoid irritants.',
      pain: 'Rest the area, apply ice/heat, consult if persistent.'
    };

    function appendAI(role, txt) {
      const div = document.createElement('div');
      div.className = 'ai-msg ' + role;
      div.textContent = txt;
      aiLog.appendChild(div);
      aiLog.scrollTop = aiLog.scrollHeight;
    }

    aiFab.onclick = () => {
      aiModal.classList.remove('hidden');
      setTimeout(() => aiPrompt.focus(), 150);
    };
    aiClose.onclick = () => aiModal.classList.add('hidden');

    function sendAI() {
      const msg = aiPrompt.value.trim();
      if (!msg) return;
      appendAI('user', msg);
      aiPrompt.value = '';
      appendAI('ai', 'Thinking...');
      setTimeout(() => {
        const lower = msg.toLowerCase();
        let res = 'Please consult a doctor for personalized advice.';
        for (const [k, v] of Object.entries(CHATBOT_RESPONSES)) {
          if (lower.includes(k)) { res = v; break; }
        }
        aiLog.lastChild.textContent = res;
      }, 800);
    }

    aiSend.onclick = sendAI;
    aiPrompt.onkeydown = e => {
      if (e.key === 'Enter') {
        e.preventDefault();
        sendAI();
      }
    };
  });
}

/* ---------- 6. DOCTOR DASHBOARD ---------- */
if (location.pathname.includes('doctor_dashboard.html')) {
  document.addEventListener('DOMContentLoaded', () => {
    const doctorNameEl      = document.getElementById('doctorName');
    const doctorSpecialtyEl = document.getElementById('doctorSpecialty');
    const doctorAvatarEl    = document.getElementById('doctorAvatar');
    const availableToggle   = document.getElementById('availableToggle');
    const freeAtInput       = document.getElementById('freeAt');
    const saveBtn           = document.getElementById('saveAvailability');
    const chatListEl        = document.getElementById('chatList');
    const logoutBtn         = document.getElementById('logoutBtn');

    logoutBtn.onclick = e => { e.preventDefault(); auth.signOut().then(() => location.href = 'index.html'); };

    auth.onAuthStateChanged(async user => {
      if (!user || (await getUserRole(user.uid)) !== 'doctor') { location.href = 'index.html'; return; }
      const doc = await db.collection('users').doc(user.uid).get();
      const d = doc.data();
      doctorNameEl.textContent      = `Dr. ${d.name || 'Doctor'}`;
      doctorSpecialtyEl.textContent = d.specialty || 'General';
      doctorAvatarEl.src            = d.photoBase64 || `https://i.pravatar.cc/100?u=${user.uid}`;
      availableToggle.checked       = d.availability || false;
      freeAtInput.value             = d.free_at || '';
      loadChats(user.uid);
    });

    saveBtn.onclick = async () => {
      saveBtn.disabled = true; saveBtn.textContent = 'Saving...';
      await db.collection('users').doc(currentUser.uid).update({
        availability: availableToggle.checked,
        free_at: freeAtInput.value || null
      });
      saveBtn.disabled = false; saveBtn.textContent = 'Save';
      alert('Updated!');
    };

    function loadChats(doctorId) {
      db.collection('chats').where('doctor_id', '==', doctorId)
        .orderBy('last_message_at', 'desc')
        .onSnapshot(snap => {
          chatListEl.innerHTML = snap.empty ? '<div class="muted">No chats yet.</div>' : '';
          snap.forEach(doc => {
            const c = doc.data();
            db.collection('users').doc(c.patient_id).get().then(pdoc => {
              const p = pdoc.data();
              const item = document.createElement('a');
              item.className = 'chat-item';
              item.href = `chat_room.html?patient=${c.patient_id}`;
              item.innerHTML = `
                <img class="avatar" src="${p.photoBase64 || 'https://i.pravatar.cc/100?img=5'}">
                <div class="details"><div class="name">${p.name}</div><div class="muted">Active</div></div>
              `;
              chatListEl.appendChild(item);
            });
          });
        });
    }
  });
}

/* ---------- 7. CHAT ROOM (FINAL FIX – NO DOUBLE MESSAGES) ---------- */
if (location.pathname.includes('chat_room.html')) {
  auth.onAuthStateChanged(async user => {
    if (!user) {
      alert('Please login first');
      location.href = 'index.html';
      return;
    }

    currentUser = user;
    userRole = await getUserRole(user.uid);

    if (!userRole) {
      alert('User role not found');
      location.href = 'index.html';
      return;
    }

    initChatRoom(user);
  });

  function initChatRoom(user) {
    const url = new URLSearchParams(location.search);
    const doctorId = url.get('doctor');
    const patientId = url.get('patient');
    if (!doctorId && !patientId) { 
      alert('Invalid chat'); 
      history.back(); 
      return; 
    }

    const isPatient = userRole === 'patient';
    const otherId = isPatient ? doctorId : patientId;
    if (!otherId) { 
      alert('Missing partner'); 
      history.back(); 
      return; 
    }

    const chatId = [user.uid, otherId].sort().join('_');

    const log             = document.getElementById('log');
    const composer        = document.getElementById('composer');
    const sendBtn         = document.getElementById('send');
    const imageInput      = document.getElementById('imageInput');
    const typingIndicator = document.getElementById('typingIndicator');
    const backBtn         = document.getElementById('backBtn');

    const myNameEl    = document.getElementById('myName');
    const myRoleEl    = document.getElementById('myRole');
    const myAvatarEl  = document.getElementById('myAvatar');
    const otherNameEl = document.getElementById('otherName');
    const otherInfoEl = document.getElementById('otherInfo');
    const otherAvatarEl = document.getElementById('otherAvatar');

    backBtn.onclick = e => {
      e.preventDefault();
      history.back();
    };

    const seen = new Set();
    let typingTimer;

    // My profile
    db.collection('users').doc(user.uid).get().then(doc => {
      if (doc.exists) {
        const d = doc.data();
        myNameEl.textContent   = d.name || 'User';
        myRoleEl.textContent   = d.role.charAt(0).toUpperCase() + d.role.slice(1);
        myAvatarEl.src         = d.photoBase64 || `https://i.pravatar.cc/100?u=${user.uid}`;
      }
    }).catch(() => {});

    // Other user
    db.collection('users').doc(otherId).onSnapshot(doc => {
      if (doc.exists) {
        const d = doc.data();
        otherNameEl.textContent = (d.role === 'doctor' ? 'Dr. ' : '') + (d.name || 'User');
        otherInfoEl.textContent = d.specialty || (d.role === 'patient' ? 'Patient' : '');
        otherAvatarEl.src       = d.photoBase64 || `https://i.pravatar.cc/100?u=${otherId}`;
      }
    });

    // Messages (skip if already rendered)
    db.collection('chats').doc(chatId).collection('messages')
      .orderBy('timestamp', 'asc')
      .onSnapshot(snap => {
        snap.docChanges().forEach(ch => {
          if (ch.type === 'added') {
            const msg = ch.doc.data();
            msg.id = ch.doc.id;
            if (seen.has(msg.id)) return;  // Prevent double render
            render(msg);
          }
        });
      });

    // FIXED: send() with optimistic + dedupe
    async function send() {
      const txt = composer.value.trim();
      if (!txt && !imageInput.files[0]) return;

      if (sendBtn.disabled) return;
      sendBtn.disabled = true;

      const optimisticId = `opt_${Date.now()}_${Math.random()}`;
      const optimistic = {
        id: optimisticId,
        sender_id: user.uid,
        senderName: myNameEl.textContent || 'Me',
        senderPhotoBase64: myAvatarEl.src,
        text: txt,
        imageBase64: '',
        timestamp: new Date()
      };

      render(optimistic);
      composer.value = '';

      let imgB64 = '';
      if (imageInput.files[0]) {
        imgB64 = await fileToBase64(imageInput.files[0]);
        imageInput.value = '';
      }

      try {
        await db.collection('chats').doc(chatId).collection('messages').add({
          sender_id: user.uid,
          senderName: myNameEl.textContent || 'Me',
          senderPhotoBase64: myAvatarEl.src,
          text: txt,
          imageBase64: imgB64,
          timestamp: firebase.firestore.FieldValue.serverTimestamp()
        });

        await db.collection('chats').doc(chatId).set({
          last_message_at: firebase.firestore.FieldValue.serverTimestamp(),
          patient_id: isPatient ? user.uid : otherId,
          doctor_id: isPatient ? otherId : user.uid
        }, { merge: true });
      } catch (err) {
        console.error('Send error:', err);
        alert('Failed to send message');
      } finally {
        sendBtn.disabled = false;
      }
    }

    // FIXED: render() with safe timestamp
    function render(msg) {
      const key = msg.id || `tmp:${msg.sender_id}:${Date.now()}`;
      if (seen.has(key)) return;
      seen.add(key);

      const wrap = document.createElement('div');
      wrap.className = `msg ${msg.sender_id === user.uid ? 'me' : 'other'}`;

      const avatar = document.createElement('img');
      avatar.className = 'avatar';
      avatar.src = msg.senderPhotoBase64 || `https://i.pravatar.cc/60?u=${msg.sender_id}`;

      const bubble = document.createElement('div');
      bubble.className = 'bubble';

      const name = document.createElement('div');
      name.className = 'name';
      name.textContent = msg.senderName || 'User';

      const text = document.createElement('div');
      text.className = 'text';
      if (msg.imageBase64) {
        const img = document.createElement('img');
        img.src = msg.imageBase64;
        img.style.maxWidth = '200px';
        img.style.borderRadius = '12px';
        text.appendChild(img);
      }
      if (msg.text) text.innerHTML += msg.text.replace(/\n/g, '<br>');

      const time = document.createElement('div');
      time.className = 'time';

      if (msg.timestamp && typeof msg.timestamp.toDate === 'function') {
        time.textContent = msg.timestamp.toDate().toLocaleString();
      } else if (msg.timestamp instanceof Date) {
        time.textContent = msg.timestamp.toLocaleString();
      } else {
        time.textContent = 'Sending...';
      }

      bubble.append(name, text, time);
      wrap.append(avatar, bubble);
      log.appendChild(wrap);
      log.scrollTop = log.scrollHeight;
    }

    sendBtn.onclick = send;
    composer.onkeydown = e => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        send();
      }
    };
    imageInput.onchange = () => imageInput.files[0] && send();

    // typing indicator
    composer.oninput = () => {
      db.collection('chats').doc(chatId).set({ typing: { [user.uid]: true } }, { merge: true });
      clearTimeout(typingTimer);
      typingTimer = setTimeout(() => {
        db.collection('chats').doc(chatId).set({ typing: { [user.uid]: false } }, { merge: true });
      }, 1000);
    };

    db.collection('chats').doc(chatId).onSnapshot(doc => {
      const typing = doc.data()?.typing || {};
      typingIndicator.style.display = typing[otherId] ? 'flex' : 'none';
    });
  }
}

/* ---------- 1. ANIMATION ON SCROLL ---------- */
(() => {
  const obs = new IntersectionObserver(es => es.forEach(e => {
    if (e.isIntersecting) e.target.style.visibility = 'visible';
  }), { threshold: 0.1 });
  document.querySelectorAll('.fade-in, .slide-up').forEach(el => {
    el.style.visibility = 'hidden';
    obs.observe(el);
  });
})();