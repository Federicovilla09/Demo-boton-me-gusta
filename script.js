import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import {
  getDatabase,
  ref,
  onValue,
  get,
  runTransaction,
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js";

// 1. Config del proyecto Firebase.
//    NOTA: databaseURL la tenés que poner manualmente — Firebase no la agrega
//    al config inicial hasta que creás la Realtime Database.
const firebaseConfig = {
  apiKey: "AIzaSyAVbrt0XVMMcjQ4BuPrnbLik4ak1BSHgFw",
  authDomain: "like-button-demo.firebaseapp.com",
  databaseURL: "https://like-button-demo-default-rtdb.firebaseio.com",
  projectId: "like-button-demo",
  storageBucket: "like-button-demo.firebasestorage.app",
  messagingSenderId: "754736321887",
  appId: "1:754736321887:web:9db888caeaebbcfa4f52ea",
  measurementId: "G-EDF5MKE3YH",
};

// 2. ID del botón. Cambialo por botón si en el futuro tenés varios.
const BUTTON_ID = "main";

// ---------- inicialización ----------
const app = initializeApp(firebaseConfig);
const db = getDatabase(app);

const likeBtn = document.getElementById("likeBtn");
const badge = document.getElementById("badge");
const status = document.getElementById("status");

// ---------- identidad anónima del visitante ----------
function getVoterId() {
  const KEY = "voterId";
  let id = localStorage.getItem(KEY);
  if (!id) {
    id = crypto.randomUUID();
    localStorage.setItem(KEY, id);
  }
  return id;
}
const voterId = getVoterId();

// ---------- referencias en la base ----------
//   /likes/{buttonId}
//     count: number
//     voters: { [uuid]: timestamp }
const buttonRef = ref(db, `likes/${BUTTON_ID}`);
const countRef = ref(db, `likes/${BUTTON_ID}/count`);
const voterRef = ref(db, `likes/${BUTTON_ID}/voters/${voterId}`);

// ---------- estado local ----------
let count = 0;
let hasLiked = false;

const render = () => {
  badge.textContent = count;
  badge.classList.toggle("visible", count > 0);
  likeBtn.classList.toggle("liked", hasLiked);
  likeBtn.disabled = hasLiked;
  likeBtn.setAttribute(
    "aria-label",
    hasLiked ? `Ya diste me gusta. Total: ${count}` : `Me gusta. Total: ${count}`,
  );
};

const popBadge = () => {
  badge.classList.remove("pop");
  void badge.offsetWidth;
  badge.classList.add("pop");
};

// ---------- chequear si este visitante ya likeó ----------
async function checkAlreadyLiked() {
  try {
    const snap = await get(voterRef);
    hasLiked = snap.exists();
  } catch (err) {
    console.error(err);
  }
}

// ---------- suscripción en tiempo real al contador ----------
function subscribeCounter() {
  onValue(
    countRef,
    (snap) => {
      const prev = count;
      count = snap.val() || 0;
      render();
      if (count > prev) popBadge();
      status.textContent = "En vivo";
      status.classList.remove("error");
    },
    (err) => {
      console.error(err);
      status.textContent = "Error de conexión";
      status.classList.add("error");
    },
  );
}

// ---------- click: registrar like de forma atómica ----------
async function handleLike() {
  if (hasLiked) return;

  likeBtn.disabled = true;

  try {
    const result = await runTransaction(buttonRef, (current) => {
      const data = current || { count: 0, voters: {} };
      if (data.voters && data.voters[voterId]) return;
      data.voters = data.voters || {};
      data.voters[voterId] = Date.now();
      data.count = (data.count || 0) + 1;
      return data;
    });

    if (result.committed) {
      hasLiked = true;
      render();
    } else {
      hasLiked = true;
      render();
    }
  } catch (err) {
    console.error(err);
    status.textContent = "No se pudo registrar el like";
    status.classList.add("error");
    likeBtn.disabled = hasLiked;
  }
}

// ---------- arranque ----------
(async () => {
  await checkAlreadyLiked();
  subscribeCounter();
  render();
  likeBtn.disabled = false;
})();

likeBtn.addEventListener("click", handleLike);
