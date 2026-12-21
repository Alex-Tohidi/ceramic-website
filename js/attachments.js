// Sketches and drawings a visitor attaches to a piece, in the "Your requests"
// box of every product page (js/product-template.js).
//
// The site has no server, and an email link (mailto:) cannot carry files, so
// a sketch stays in this browser: the product page keeps the chosen files,
// the basket keeps them with the piece (in IndexedDB, as they are too big
// for localStorage), and the order request names them and offers them to
// save, so the visitor can attach them to the email before sending.
//
// Files are kept small: photos and scans are shrunk here to at most
// IMAGE_EDGE px on the long side, as JPEG; PDFs must already be small.

export const LIMITS = {
  maxFiles: 3,
  pdfBytes: 1.5 * 1024 * 1024, // largest PDF accepted
  imageInBytes: 25 * 1024 * 1024, // largest picture accepted before shrinking
  imageEdge: 1600, // long side after shrinking
  keepBytes: 400 * 1024, // a small JPG or PNG within imageEdge is kept as it is
};

export const ACCEPT = "image/jpeg,image/png,image/webp,application/pdf,.pdf,.jpg,.jpeg,.png,.webp";

export const kb = (n) => (n < 1024 * 1024 ? `${Math.max(1, Math.round(n / 1024))} KB` : `${(n / 1024 / 1024).toFixed(1)} MB`);

const newId = () => `s${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
const baseName = (name) => name.replace(/\.[^.]*$/, "").replace(/[^\w\- ()]+/g, "-").slice(0, 60) || "sketch";

// ------------------------------------------------------------ preparing

function loadImage(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => { URL.revokeObjectURL(url); resolve(img); };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error("unreadable")); };
    img.src = url;
  });
}

// Shrinks a picture to a web-ready JPEG on a white ground (drawings on a
// transparent PNG would otherwise turn black).
async function shrink(file) {
  const img = await loadImage(file);
  const w0 = img.naturalWidth, h0 = img.naturalHeight;
  if (!w0 || !h0) throw new Error("unreadable");
  const small = Math.max(w0, h0) <= LIMITS.imageEdge;
  if (small && file.size <= LIMITS.keepBytes && /^image\/(jpeg|png)$/.test(file.type)) return file;
  const k = Math.min(1, LIMITS.imageEdge / Math.max(w0, h0));
  const c = document.createElement("canvas");
  c.width = Math.round(w0 * k);
  c.height = Math.round(h0 * k);
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.drawImage(img, 0, 0, c.width, c.height);
  const blob = await new Promise((r) => c.toBlob(r, "image/jpeg", 0.82));
  if (!blob) throw new Error("unreadable");
  return blob;
}

// Checks and prepares one chosen file. Returns { id, name, type, size, blob }
// or throws an Error whose message is shown to the visitor.
export async function prepare(file) {
  const isPdf = file.type === "application/pdf" || /\.pdf$/i.test(file.name);
  if (isPdf) {
    if (file.size > LIMITS.pdfBytes) {
      throw new Error(`${file.name} is ${kb(file.size)}. Please send a PDF under ${kb(LIMITS.pdfBytes)}, or a photo of the drawing instead.`);
    }
    return { id: newId(), name: `${baseName(file.name)}.pdf`, type: "application/pdf", size: file.size, blob: file };
  }
  if (!/^image\//.test(file.type) && !/\.(jpe?g|png|webp)$/i.test(file.name)) {
    throw new Error(`${file.name} is not a picture or a PDF. Please use JPG, PNG or PDF.`);
  }
  if (file.size > LIMITS.imageInBytes) {
    throw new Error(`${file.name} is too large (${kb(file.size)}). Please choose a smaller picture.`);
  }
  let blob;
  try {
    blob = await shrink(file);
  } catch {
    throw new Error(`${file.name} could not be read here. Please save it as JPG or PNG and try again.`);
  }
  const type = blob.type || "image/jpeg";
  const ext = type === "image/png" ? "png" : "jpg";
  return { id: newId(), name: `${baseName(file.name)}.${ext}`, type, size: blob.size, blob };
}

// ------------------------------------------------------------ storage

const DB = "at3d-attachments";
const STORE = "files";
const memory = new Map(); // used when IndexedDB is blocked (private windows)
let dbPromise = null;

function db() {
  if (!dbPromise) {
    dbPromise = new Promise((resolve) => {
      try {
        const req = indexedDB.open(DB, 1);
        req.onupgradeneeded = () => req.result.createObjectStore(STORE, { keyPath: "id" });
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => resolve(null);
        req.onblocked = () => resolve(null);
      } catch {
        resolve(null);
      }
    });
  }
  return dbPromise;
}

async function run(mode, fn) {
  const d = await db();
  if (!d) return null;
  return new Promise((resolve) => {
    try {
      const tx = d.transaction(STORE, mode);
      const req = fn(tx.objectStore(STORE));
      tx.oncomplete = () => resolve(req?.result ?? null);
      tx.onerror = tx.onabort = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function storeFile(f) {
  memory.set(f.id, f);
  await run("readwrite", (s) => s.put({ id: f.id, name: f.name, type: f.type, size: f.size, blob: f.blob }));
}

export async function loadFile(id) {
  return memory.get(id) ?? (await run("readonly", (s) => s.get(id)));
}

// Removes every stored file whose id is not in keep (files picked but never
// put in the basket are forgotten here too).
export async function prune(keep) {
  const keepSet = new Set(keep);
  for (const id of memory.keys()) if (!keepSet.has(id)) memory.delete(id);
  const ids = (await run("readonly", (s) => s.getAllKeys())) ?? [];
  const gone = ids.filter((id) => !keepSet.has(id));
  if (gone.length) await run("readwrite", (s) => { gone.forEach((id) => s.delete(id)); return null; });
}

// --------------------------------------------- the files on this product page

let picked = [];
const pickListeners = new Set();

export const pending = {
  list: () => picked,
  meta: () => picked.map(({ id, name, type, size }) => ({ id, name, type, size })),
  add(f) {
    picked = [...picked, f];
    // stored now, not when the piece goes in the basket, so the file is
    // safely written before the visitor leaves the page
    storeFile(f);
    pickListeners.forEach((fn) => fn(picked));
  },
  remove(id) { picked = picked.filter((f) => f.id !== id); pickListeners.forEach((fn) => fn(picked)); },
  subscribe(fn) { pickListeners.add(fn); fn(picked); },
};

// One line for an order email naming the files to attach.
export function attachLine(list) {
  if (!list?.length) return "";
  return `Sketch${list.length > 1 ? "es" : ""} to attach: ${list.map((f) => f.name).join(", ")}`;
}
