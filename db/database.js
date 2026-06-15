const Database = require('better-sqlite3');
const path = require('path');
const fs = require('fs');

const DB_PATH = path.join(__dirname, 'echotime.db');
const db = new Database(DB_PATH);

// Enable Foreign Keys & WAL Mode for performance and integrity
db.pragma('foreign_keys = ON');
db.pragma('journal_mode = WAL');

// Initialize database tables
function initDb() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT
    );

    CREATE TABLE IF NOT EXISTS capsules (
      id TEXT PRIMARY KEY,
      management_token TEXT NOT NULL,
      created_date TEXT NOT NULL,
      title TEXT NOT NULL,
      theme TEXT DEFAULT 'cosmic',
      sender_name TEXT,
      sender_contact TEXT,
      hide_sender_until_unlock INTEGER DEFAULT 0,
      forever_anonymous INTEGER DEFAULT 0,
      notify_immediately INTEGER DEFAULT 0,
      unlock_date TEXT NOT NULL,
      letter TEXT,
      location TEXT,
      soundscape TEXT DEFAULT 'none',
      spotify_url TEXT,
      youtube_url TEXT,
      passcode TEXT,
      force_unlocked INTEGER DEFAULT 0,
      notified_unlock INTEGER DEFAULT 0,
      sealed_at TEXT DEFAULT NULL,
      scheduled_delete_at TEXT DEFAULT NULL
    );

    CREATE TABLE IF NOT EXISTS recipients (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      capsule_id TEXT NOT NULL,
      name TEXT NOT NULL,
      email TEXT,
      phone TEXT,
      instagram TEXT,
      FOREIGN KEY (capsule_id) REFERENCES capsules(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS teasers (
      id TEXT PRIMARY KEY,
      capsule_id TEXT NOT NULL,
      title TEXT NOT NULL,
      unlock_date TEXT NOT NULL,
      type TEXT DEFAULT 'text',
      hint TEXT,
      media_url TEXT,
      notified INTEGER DEFAULT 0,
      FOREIGN KEY (capsule_id) REFERENCES capsules(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS predictions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      capsule_id TEXT NOT NULL,
      question_index INTEGER NOT NULL,
      question TEXT NOT NULL,
      answer TEXT,
      options TEXT,
      FOREIGN KEY (capsule_id) REFERENCES capsules(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS guesses (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      capsule_id TEXT NOT NULL,
      question_index INTEGER NOT NULL,
      recipient_name TEXT,
      guess_text TEXT NOT NULL,
      submitted_at TEXT NOT NULL,
      FOREIGN KEY (capsule_id) REFERENCES capsules(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS media (
      id TEXT PRIMARY KEY,
      capsule_id TEXT NOT NULL,
      filename TEXT NOT NULL,
      original_name TEXT,
      mimetype TEXT,
      size INTEGER,
      type TEXT,
      url TEXT NOT NULL,
      FOREIGN KEY (capsule_id) REFERENCES capsules(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_recipients_capsule ON recipients(capsule_id);
    CREATE INDEX IF NOT EXISTS idx_teasers_capsule ON teasers(capsule_id);
    CREATE INDEX IF NOT EXISTS idx_predictions_capsule ON predictions(capsule_id);
    CREATE INDEX IF NOT EXISTS idx_guesses_capsule ON guesses(capsule_id);
    CREATE INDEX IF NOT EXISTS idx_media_capsule ON media(capsule_id);
  `);

  migrateOldJsonFiles();
}

// Migrate existing JSON data if present
function migrateOldJsonFiles() {
  const defaultSettings = {
    emailProvider: 'gmail',
    senderEmail: '',
    appPassword: '',
    smtpHost: 'smtp.gmail.com',
    smtpPort: 587,
    instagramHandle: '@echotime_app',
    instagramAccessToken: '',
    whatsappSenderNumber: '',
    whatsappWebhookUrl: ''
  };

  const oldSettingsFile = path.join(__dirname, 'settings.json');
  if (fs.existsSync(oldSettingsFile)) {
    try {
      const data = JSON.parse(fs.readFileSync(oldSettingsFile, 'utf8'));
      for (const [k, v] of Object.entries(data)) {
        saveSetting(k, typeof v === 'object' ? JSON.stringify(v) : String(v));
      }
      fs.renameSync(oldSettingsFile, path.join(__dirname, 'settings.json.bak'));
    } catch (err) {
      console.error('Error migrating settings.json:', err);
    }
  }

  // Ensure default settings exist if missing
  for (const [k, v] of Object.entries(defaultSettings)) {
    if (getSetting(k) === null) {
      saveSetting(k, String(v));
    }
  }

  const oldCapsulesFile = path.join(__dirname, 'capsules.json');
  if (fs.existsSync(oldCapsulesFile)) {
    try {
      const capsules = JSON.parse(fs.readFileSync(oldCapsulesFile, 'utf8') || '[]');
      const oldGuessesFile = path.join(__dirname, 'guesses.json');
      let guessesData = {};
      if (fs.existsSync(oldGuessesFile)) {
        try {
          guessesData = JSON.parse(fs.readFileSync(oldGuessesFile, 'utf8') || '{}');
        } catch (_) {}
      }

      for (const cap of capsules) {
        if (!getCapsuleById(cap.id)) {
          insertCapsule(cap);
          if (guessesData[cap.id]) {
            for (const g of guessesData[cap.id]) {
              insertGuess(cap.id, g.questionIndex, g.recipientName, g.guessText, g.submittedAt);
            }
          }
        }
      }

      fs.renameSync(oldCapsulesFile, path.join(__dirname, 'capsules.json.bak'));
      if (fs.existsSync(oldGuessesFile)) {
        fs.renameSync(oldGuessesFile, path.join(__dirname, 'guesses.json.bak'));
      }
    } catch (err) {
      console.error('Error migrating old JSON capsule data:', err);
    }
  }

  // Remove notifications.json if exists (since logs are no longer saved)
  const oldLogsFile = path.join(__dirname, 'notifications.json');
  if (fs.existsSync(oldLogsFile)) {
    try {
      fs.unlinkSync(oldLogsFile);
    } catch (_) {}
  }
}

// Setting Helper Functions
function getSetting(key) {
  const row = db.prepare('SELECT value FROM settings WHERE key = ?').get(key);
  return row ? row.value : null;
}

function getAllSettings() {
  const rows = db.prepare('SELECT key, value FROM settings').all();
  const settingsObj = {};
  rows.forEach(r => {
    let val = r.value;
    if (val === 'true') val = true;
    else if (val === 'false') val = false;
    else if (!isNaN(val) && val.trim() !== '') val = Number(val);
    settingsObj[r.key] = val;
  });
  return settingsObj;
}

function saveSetting(key, value) {
  const stmt = db.prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value');
  stmt.run(key, String(value));
}

function saveAllSettings(settingsObj) {
  const stmt = db.prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value');
  const transaction = db.transaction((obj) => {
    for (const [k, v] of Object.entries(obj)) {
      stmt.run(k, String(v));
    }
  });
  transaction(settingsObj);
}

// Capsule Helper Functions
function insertCapsule(c) {
  const stmtCapsule = db.prepare(`
    INSERT INTO capsules (
      id, management_token, created_date, title, theme, sender_name, sender_contact,
      hide_sender_until_unlock, forever_anonymous, notify_immediately, unlock_date,
      letter, location, soundscape, spotify_url, youtube_url, passcode, force_unlocked,
      notified_unlock, sealed_at, scheduled_delete_at
    ) VALUES (
      ?, ?, ?, ?, ?, ?, ?,
      ?, ?, ?, ?,
      ?, ?, ?, ?, ?, ?, ?,
      ?, ?, ?
    )
  `);

  const transaction = db.transaction(() => {
    stmtCapsule.run(
      c.id,
      c.managementToken,
      c.createdDate || new Date().toISOString(),
      c.title || 'Untitled Time Capsule',
      c.theme || 'cosmic',
      c.senderName || 'Anonymous',
      c.senderContact || '',
      c.hideSenderUntilUnlock ? 1 : 0,
      c.foreverAnonymous ? 1 : 0,
      c.notifyImmediately ? 1 : 0,
      c.unlockDate,
      c.letter || '',
      c.location || '',
      c.soundscape || 'none',
      c.spotifyUrl || '',
      c.youtubeUrl || '',
      c.passcode || '',
      c.forceUnlocked ? 1 : 0,
      c.notifiedUnlock ? 1 : 0,
      c.sealedAt || null,
      c.scheduledDeleteAt || null
    );

    if (c.recipients && Array.isArray(c.recipients)) {
      const stmtRecip = db.prepare(`INSERT INTO recipients (capsule_id, name, email, phone, instagram) VALUES (?, ?, ?, ?, ?)`);
      for (const r of c.recipients) {
        stmtRecip.run(c.id, r.name, r.email || '', r.phone || '', r.instagram || '');
      }
    }

    if (c.teasers && Array.isArray(c.teasers)) {
      const stmtTeaser = db.prepare(`INSERT INTO teasers (id, capsule_id, title, unlock_date, type, hint, media_url, notified) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`);
      for (const t of c.teasers) {
        stmtTeaser.run(t.id, c.id, t.title, t.unlockDate, t.type || 'text', t.hint || '', t.mediaUrl || null, t.notified ? 1 : 0);
      }
    }

    if (c.predictions && Array.isArray(c.predictions)) {
      const stmtPred = db.prepare(`INSERT INTO predictions (capsule_id, question_index, question, answer, options) VALUES (?, ?, ?, ?, ?)`);
      c.predictions.forEach((p, idx) => {
        const qIndex = p.questionIndex !== undefined ? p.questionIndex : idx;
        stmtPred.run(c.id, qIndex, p.question, p.answer || '', p.options ? JSON.stringify(p.options) : null);
      });
    }

    if (c.media && Array.isArray(c.media)) {
      const stmtMedia = db.prepare(`INSERT INTO media (id, capsule_id, filename, original_name, mimetype, size, type, url) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`);
      for (const m of c.media) {
        stmtMedia.run(m.id, c.id, m.filename, m.originalName || m.filename, m.mimetype || '', m.size || 0, m.type || 'photo', m.url);
      }
    }
  });

  transaction();
}

function getCapsuleById(id) {
  const capRow = db.prepare('SELECT * FROM capsules WHERE id = ?').get(id);
  if (!capRow) return null;

  return buildCapsuleObject(capRow);
}

function getCapsuleByManagementToken(id, token) {
  const capRow = db.prepare('SELECT * FROM capsules WHERE id = ? AND management_token = ?').get(id, token);
  if (!capRow) return null;

  return buildCapsuleObject(capRow);
}

function getAllCapsules() {
  const rows = db.prepare('SELECT * FROM capsules').all();
  return rows.map(buildCapsuleObject);
}

function buildCapsuleObject(row) {
  const recipients = db.prepare('SELECT name, email, phone, instagram FROM recipients WHERE capsule_id = ?').all(row.id);
  const teasers = db.prepare('SELECT id, title, unlock_date as unlockDate, type, hint, media_url as mediaUrl, notified FROM teasers WHERE capsule_id = ?').all(row.id).map(t => ({ ...t, notified: Boolean(t.notified) }));
  const predictions = db.prepare('SELECT question_index as questionIndex, question, answer, options FROM predictions WHERE capsule_id = ? ORDER BY question_index ASC').all(row.id).map(p => ({
    ...p,
    options: p.options ? JSON.parse(p.options) : undefined
  }));
  const media = db.prepare('SELECT id, filename, original_name as originalName, mimetype, size, type, url FROM media WHERE capsule_id = ?').all(row.id);

  return {
    id: row.id,
    managementToken: row.management_token,
    createdDate: row.created_date,
    title: row.title,
    theme: row.theme,
    senderName: row.sender_name,
    senderContact: row.sender_contact,
    hideSenderUntilUnlock: Boolean(row.hide_sender_until_unlock),
    foreverAnonymous: Boolean(row.forever_anonymous),
    notifyImmediately: Boolean(row.notify_immediately),
    unlockDate: row.unlock_date,
    letter: row.letter,
    location: row.location,
    soundscape: row.soundscape,
    spotifyUrl: row.spotify_url,
    youtubeUrl: row.youtube_url,
    passcode: row.passcode,
    forceUnlocked: Boolean(row.force_unlocked),
    notifiedUnlock: Boolean(row.notified_unlock),
    sealedAt: row.sealed_at,
    scheduledDeleteAt: row.scheduled_delete_at,
    recipients,
    teasers,
    predictions,
    media
  };
}

function updateCapsule(c) {
  const transaction = db.transaction(() => {
    db.prepare(`
      UPDATE capsules SET
        title = ?,
        theme = ?,
        sender_name = ?,
        sender_contact = ?,
        hide_sender_until_unlock = ?,
        forever_anonymous = ?,
        unlock_date = ?,
        letter = ?,
        location = ?,
        soundscape = ?,
        spotify_url = ?,
        youtube_url = ?,
        passcode = ?,
        force_unlocked = ?,
        notified_unlock = ?,
        sealed_at = ?,
        scheduled_delete_at = ?
      WHERE id = ?
    `).run(
      c.title,
      c.theme,
      c.senderName,
      c.senderContact,
      c.hideSenderUntilUnlock ? 1 : 0,
      c.foreverAnonymous ? 1 : 0,
      c.unlockDate,
      c.letter,
      c.location,
      c.soundscape,
      c.spotifyUrl,
      c.youtubeUrl,
      c.passcode,
      c.forceUnlocked ? 1 : 0,
      c.notifiedUnlock ? 1 : 0,
      c.sealedAt || null,
      c.scheduledDeleteAt || null,
      c.id
    );

    // Update recipients
    if (c.recipients) {
      db.prepare('DELETE FROM recipients WHERE capsule_id = ?').run(c.id);
      const stmtRecip = db.prepare('INSERT INTO recipients (capsule_id, name, email, phone, instagram) VALUES (?, ?, ?, ?, ?)');
      for (const r of c.recipients) {
        stmtRecip.run(c.id, r.name, r.email || '', r.phone || '', r.instagram || '');
      }
    }

    // Update teasers
    if (c.teasers) {
      db.prepare('DELETE FROM teasers WHERE capsule_id = ?').run(c.id);
      const stmtTeaser = db.prepare('INSERT INTO teasers (id, capsule_id, title, unlock_date, type, hint, media_url, notified) VALUES (?, ?, ?, ?, ?, ?, ?, ?)');
      for (const t of c.teasers) {
        stmtTeaser.run(t.id, c.id, t.title, t.unlockDate, t.type || 'text', t.hint || '', t.mediaUrl || null, t.notified ? 1 : 0);
      }
    }

    // Update predictions
    if (c.predictions) {
      db.prepare('DELETE FROM predictions WHERE capsule_id = ?').run(c.id);
      const stmtPred = db.prepare('INSERT INTO predictions (capsule_id, question_index, question, answer, options) VALUES (?, ?, ?, ?, ?)');
      c.predictions.forEach((p, idx) => {
        const qIndex = p.questionIndex !== undefined ? p.questionIndex : idx;
        stmtPred.run(c.id, qIndex, p.question, p.answer || '', p.options ? JSON.stringify(p.options) : null);
      });
    }

    // Media table management (if media array provided)
    if (c.media) {
      db.prepare('DELETE FROM media WHERE capsule_id = ?').run(c.id);
      const stmtMedia = db.prepare('INSERT INTO media (id, capsule_id, filename, original_name, mimetype, size, type, url) VALUES (?, ?, ?, ?, ?, ?, ?, ?)');
      for (const m of c.media) {
        stmtMedia.run(m.id, c.id, m.filename, m.originalName || m.filename, m.mimetype || '', m.size || 0, m.type || 'photo', m.url);
      }
    }
  });

  transaction();
}

function markTeaserNotified(teaserId) {
  db.prepare('UPDATE teasers SET notified = 1 WHERE id = ?').run(teaserId);
}

function markCapsuleUnlockNotified(capsuleId) {
  db.prepare('UPDATE capsules SET notified_unlock = 1 WHERE id = ?').run(capsuleId);
}

function forceUnlockCapsule(capsuleId) {
  db.prepare('UPDATE capsules SET force_unlocked = 1 WHERE id = ?').run(capsuleId);
}

function sealCapsule(capsuleId, scheduledDeleteAt) {
  db.prepare('UPDATE capsules SET sealed_at = ?, scheduled_delete_at = ? WHERE id = ?').run(
    new Date().toISOString(),
    scheduledDeleteAt,
    capsuleId
  );
}

function deleteCapsule(capsuleId, uploadsDir) {
  const media = db.prepare('SELECT filename FROM media WHERE capsule_id = ?').all(capsuleId);
  const teasers = db.prepare('SELECT media_url FROM teasers WHERE capsule_id = ?').all(capsuleId);

  // Delete media files from filesystem
  if (uploadsDir && fs.existsSync(uploadsDir)) {
    media.forEach(m => {
      if (m.filename) {
        const fPath = path.join(uploadsDir, m.filename);
        if (fs.existsSync(fPath)) {
          try { fs.unlinkSync(fPath); } catch (_) {}
        }
      }
    });

    teasers.forEach(t => {
      if (t.media_url && t.media_url.startsWith('/uploads/')) {
        const fName = t.media_url.replace('/uploads/', '');
        const fPath = path.join(uploadsDir, fName);
        if (fs.existsSync(fPath)) {
          try { fs.unlinkSync(fPath); } catch (_) {}
        }
      }
    });
  }

  // Delete from DB (CASCADE handles recipients, teasers, predictions, guesses, media)
  db.prepare('DELETE FROM capsules WHERE id = ?').run(capsuleId);
}

function deleteMediaById(capsuleId, mediaId, uploadsDir) {
  const m = db.prepare('SELECT filename FROM media WHERE capsule_id = ? AND id = ?').get(capsuleId, mediaId);
  if (m && m.filename && uploadsDir) {
    const fPath = path.join(uploadsDir, m.filename);
    if (fs.existsSync(fPath)) {
      try { fs.unlinkSync(fPath); } catch (_) {}
    }
  }
  db.prepare('DELETE FROM media WHERE capsule_id = ? AND id = ?').run(capsuleId, mediaId);
}

// Guesses Helper Functions
function insertGuess(capsuleId, questionIndex, recipientName, guessText, submittedAt) {
  db.prepare(`
    INSERT INTO guesses (capsule_id, question_index, recipient_name, guess_text, submitted_at)
    VALUES (?, ?, ?, ?, ?)
  `).run(
    capsuleId,
    questionIndex,
    recipientName || 'Friend',
    guessText,
    submittedAt || new Date().toISOString()
  );
}

function getGuessesByCapsuleId(capsuleId) {
  return db.prepare(`
    SELECT question_index as questionIndex, recipient_name as recipientName, guess_text as guessText, submitted_at as submittedAt
    FROM guesses WHERE capsule_id = ? ORDER BY submitted_at ASC
  `).all(capsuleId);
}

// Initialize DB on file import
initDb();

module.exports = {
  db,
  getSetting,
  getAllSettings,
  saveSetting,
  saveAllSettings,
  insertCapsule,
  getCapsuleById,
  getCapsuleByManagementToken,
  getAllCapsules,
  updateCapsule,
  markTeaserNotified,
  markCapsuleUnlockNotified,
  forceUnlockCapsule,
  sealCapsule,
  deleteCapsule,
  deleteMediaById,
  insertGuess,
  getGuessesByCapsuleId
};
