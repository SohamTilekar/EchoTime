if (process.env.NODE_ENV !== 'test') {
  require('dotenv').config();
}

const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const cors = require('cors');
const JSZip = require('jszip');
const crypto = require('crypto');
const nodemailer = require('nodemailer');

const db = require('./db/database');
const capsuleQueue = require('./queues/capsuleQueue');

const app = express();
const PORT = process.env.PORT || 3000;

const UPLOADS_DIR = path.join(__dirname, 'uploads');
if (!fs.existsSync(UPLOADS_DIR)) fs.mkdirSync(UPLOADS_DIR, { recursive: true });

// Server-Sent Events (SSE) Client Connections Map (capsuleId -> Set(res))
const sseClients = new Map();

function broadcastCapsuleEvent(capsuleId, eventType, data = {}) {
  if (sseClients.has(capsuleId)) {
    const payload = `event: ${eventType}\ndata: ${JSON.stringify(data)}\n\n`;
    sseClients.get(capsuleId).forEach(res => {
      try { res.write(payload); } catch (_) {}
    });
  }
}

// Nodemailer Transporter Manager
let mailTransporter = null;
let etherealTestAccount = null;

async function initMailer() {
  try {
    const provider = (process.env.EMAIL_PROVIDER || 'ethereal').toLowerCase();
    if (provider === 'none' || provider === 'disabled') {
      console.log('📧 Email service disabled by configuration.');
      return;
    }
    const senderEmail = (process.env.SENDER_EMAIL || process.env.SMTP_USER || '').trim();
    const appPassword = (process.env.APP_PASSWORD || process.env.SMTP_PASS || '').trim();
    const smtpHost = (process.env.SMTP_HOST || 'smtp.gmail.com').trim();
    const smtpPort = Number(process.env.SMTP_PORT) || 587;

    if (provider === 'gmail' && senderEmail && appPassword) {
      mailTransporter = nodemailer.createTransport({
        service: 'gmail',
        auth: {
          user: senderEmail,
          pass: appPassword.replace(/\s+/g, '')
        }
      });
      console.log(`📧 Gmail Transporter connected for: ${senderEmail}`);
    } else if (provider === 'smtp' && smtpHost && senderEmail && appPassword) {
      mailTransporter = nodemailer.createTransport({
        host: smtpHost,
        port: smtpPort,
        secure: smtpPort === 465,
        auth: {
          user: senderEmail,
          pass: appPassword
        }
      });
      console.log(`📧 Custom SMTP Transporter connected: ${smtpHost}:${smtpPort}`);
    } else {
      if (!etherealTestAccount) {
        etherealTestAccount = await nodemailer.createTestAccount();
      }
      mailTransporter = nodemailer.createTransport({
        host: 'smtp.ethereal.email',
        port: 587,
        secure: false,
        auth: { user: etherealTestAccount.user, pass: etherealTestAccount.pass }
      });
      console.log(`📧 Ethereal Fallback Transporter active (${etherealTestAccount.user})`);
    }
  } catch (err) {
    console.error('Mailer initialization error:', err);
  }
}

initMailer();

async function sendEmail(toEmail, subject, htmlContent) {
  if (!toEmail || !toEmail.includes('@')) return null;
  try {
    const senderEmail = (process.env.SENDER_EMAIL || process.env.SMTP_USER || '').trim();
    const fromAddress = senderEmail ? `"${senderEmail.split('@')[0]}" <${senderEmail}>` : '"EchoTime Capsule" <no-reply@echotime.app>';

    if (!mailTransporter) await initMailer();

    const info = await mailTransporter.sendMail({
      from: fromAddress,
      to: toEmail,
      subject: subject,
      html: htmlContent
    });

    const previewUrl = nodemailer.getTestMessageUrl(info);
    if (previewUrl) {
      console.log(`✉️ Email dispatched to ${toEmail}! Preview URL: ${previewUrl}`);
    } else {
      console.log(`✉️ Real Email delivered to ${toEmail}! MessageId: ${info.messageId}`);
    }
    return { info, previewUrl };
  } catch (err) {
    console.error(`Email delivery error for ${toEmail}:`, err);
    return null;
  }
}

// Initialize BullMQ Queue & Worker
capsuleQueue.initQueue(db, sendEmail, UPLOADS_DIR, PORT);

// Re-sync existing pending capsule jobs into queue on server start
function syncPendingJobs() {
  try {
    const capsules = db.getAllCapsules();
    capsules.forEach(c => {
      if (!c.notifiedUnlock) {
        capsuleQueue.scheduleCapsuleUnlockJob(c, PORT, sendEmail, db);
      }
      (c.teasers || []).forEach(t => {
        if (!t.notified) {
          capsuleQueue.scheduleTeaserJob(c.id, t, PORT, sendEmail, db);
        }
      });
      if (c.scheduledDeleteAt) {
        capsuleQueue.scheduleCapsuleDeletionJob(c.id, c.scheduledDeleteAt, db, UPLOADS_DIR);
      }
    });
  } catch (err) {
    console.error('Error syncing pending BullMQ jobs:', err);
  }
}
setTimeout(syncPendingJobs, 3000);

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, UPLOADS_DIR),
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + crypto.randomBytes(4).toString('hex');
    const ext = path.extname(file.originalname);
    cb(null, `${uniqueSuffix}${ext}`);
  }
});

const upload = multer({ storage, limits: { fileSize: 100 * 1024 * 1024 } });

app.use(cors());
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));
app.use(express.static(path.join(__dirname, 'public')));
app.use('/uploads', express.static(UPLOADS_DIR));

// Production Health Check Endpoint
app.get('/api/health', (req, res) => {
  let dbStatus = 'ok';
  try {
    const raw = db.db || db;
    const check = raw.prepare('SELECT 1').get();
    if (!check) dbStatus = 'error';
  } catch (err) {
    dbStatus = 'unhealthy: ' + err.message;
  }

  const status = dbStatus === 'ok' ? 200 : 503;
  res.status(status).json({
    status: dbStatus === 'ok' ? 'healthy' : 'unhealthy',
    service: 'EchoTime Digital Time Capsule',
    version: require('./package.json').version || '1.0.0',
    uptime: process.uptime(),
    timestamp: new Date().toISOString(),
    database: dbStatus,
    memoryUsage: process.memoryUsage()
  });
});

// Real-Time Server-Sent Events (SSE) Live Reload Endpoint
app.get('/api/capsules/:id/events', (req, res) => {
  const { id } = req.params;

  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders();

  if (!sseClients.has(id)) {
    sseClients.set(id, new Set());
  }
  sseClients.get(id).add(res);

  // Send initial ping connection check
  res.write(`event: connected\ndata: ${JSON.stringify({ capsuleId: id })}\n\n`);

  req.on('close', () => {
    if (sseClients.has(id)) {
      sseClients.get(id).delete(res);
      if (sseClients.get(id).size === 0) sseClients.delete(id);
    }
  });
});

function formatPublicCapsule(capsule) {
  const now = new Date();
  const unlockDate = new Date(capsule.unlockDate);
  const isUnlocked = now >= unlockDate || capsule.forceUnlocked === true;

  let publicSender = capsule.senderName;
  if (capsule.foreverAnonymous) {
    publicSender = '🕵️ Forever Anonymous Sender';
  } else if (capsule.hideSenderUntilUnlock && !isUnlocked) {
    publicSender = '🕵️ Secret Sender (Revealed on Unlock)';
  }

  const teasers = (capsule.teasers || []).map(t => {
    const tUnlockDate = new Date(t.unlockDate);
    const tIsUnlocked = now >= tUnlockDate || isUnlocked;
    return {
      id: t.id,
      title: t.title,
      unlockDate: t.unlockDate,
      isUnlocked: tIsUnlocked,
      hint: t.hint || '',
      type: t.type,
      mediaUrl: tIsUnlocked ? t.mediaUrl : (t.type === 'blur' ? t.mediaUrl : null)
    };
  });

  const allGuesses = db.getGuessesByCapsuleId(capsule.id);

  if (isUnlocked) {
    return {
      id: capsule.id,
      title: capsule.title,
      theme: capsule.theme || 'cosmic',
      senderName: publicSender,
      foreverAnonymous: capsule.foreverAnonymous || false,
      recipients: capsule.recipients || [],
      unlockDate: capsule.unlockDate,
      isUnlocked: true,
      createdDate: capsule.createdDate,
      letter: capsule.letter,
      location: capsule.location || '',
      soundscape: capsule.soundscape || 'none',
      predictions: capsule.predictions || [],
      guesses: allGuesses,
      spotifyUrl: capsule.spotifyUrl,
      youtubeUrl: capsule.youtubeUrl,
      media: capsule.media || [],
      teasers: teasers,
      sealedAt: capsule.sealedAt,
      scheduledDeleteAt: capsule.scheduledDeleteAt
    };
  } else {
    const publicPredictions = (capsule.predictions || []).map((p, idx) => ({
      index: idx,
      question: p.question
    }));

    return {
      id: capsule.id,
      title: capsule.title,
      theme: capsule.theme || 'cosmic',
      senderName: publicSender,
      foreverAnonymous: capsule.foreverAnonymous || false,
      recipients: capsule.recipients || [],
      unlockDate: capsule.unlockDate,
      isUnlocked: false,
      createdDate: capsule.createdDate,
      location: capsule.location || '',
      soundscape: capsule.soundscape || 'none',
      predictions: publicPredictions,
      teasers: teasers,
      mediaCount: capsule.media ? capsule.media.length : 0,
      passcodeProtected: !!capsule.passcode,
      sealedAt: capsule.sealedAt,
      scheduledDeleteAt: capsule.scheduledDeleteAt
    };
  }
}

// 1. Create Capsule API
app.post('/api/capsules', upload.any(), async (req, res) => {
  try {
    const {
      title,
      theme,
      senderName,
      senderContact,
      hideSenderUntilUnlock,
      foreverAnonymous,
      recipientsJson,
      teasersJson,
      predictionsJson,
      location,
      soundscape,
      notifyImmediately,
      unlockDate,
      letter,
      spotifyUrl,
      youtubeUrl,
      passcode
    } = req.body;

    const id = 'cap_' + crypto.randomBytes(6).toString('hex');
    const managementToken = 'mgr_' + crypto.randomBytes(12).toString('hex');

    const recipients = JSON.parse(recipientsJson || '[]');
    const teasersData = JSON.parse(teasersJson || '[]');
    const predictions = JSON.parse(predictionsJson || '[]');

    const files = req.files || [];
    const media = [];
    const teaserMediaMap = {};

    files.forEach(file => {
      if (file.fieldname.startsWith('teaser_file_')) {
        const teaserIdx = file.fieldname.replace('teaser_file_', '');
        teaserMediaMap[teaserIdx] = `/uploads/${file.filename}`;
      } else {
        let fileType = 'photo';
        if (file.mimetype.startsWith('video/')) fileType = 'video';
        else if (file.mimetype.startsWith('audio/')) fileType = 'audio';

        media.push({
          id: 'med_' + crypto.randomBytes(4).toString('hex'),
          filename: file.filename,
          originalName: file.originalname,
          mimetype: file.mimetype,
          size: file.size,
          type: fileType,
          url: `/uploads/${file.filename}`
        });
      }
    });

    const teasers = teasersData.map((t, idx) => ({
      id: 't_' + crypto.randomBytes(4).toString('hex'),
      title: t.title || `Teaser #${idx + 1}`,
      unlockDate: new Date(t.unlockDate).toISOString(),
      type: t.type || 'text',
      hint: t.hint || '',
      mediaUrl: teaserMediaMap[idx] || t.mediaUrl || null
    }));

    const newCapsule = {
      id,
      managementToken,
      createdDate: new Date().toISOString(),
      title: title || 'Untitled Time Capsule',
      theme: theme || 'cosmic',
      senderName: senderName || 'Anonymous',
      senderContact: senderContact || '',
      hideSenderUntilUnlock: hideSenderUntilUnlock === 'true' || hideSenderUntilUnlock === true,
      foreverAnonymous: foreverAnonymous === 'true' || foreverAnonymous === true,
      recipients: recipients,
      notifyImmediately: notifyImmediately === 'true' || notifyImmediately === true,
      unlockDate: new Date(unlockDate).toISOString(),
      letter: letter || '',
      location: location || '',
      soundscape: soundscape || 'none',
      predictions: predictions,
      spotifyUrl: spotifyUrl || '',
      youtubeUrl: youtubeUrl || '',
      passcode: passcode || '',
      teasers: teasers,
      media: media,
      forceUnlocked: false
    };

    db.insertCapsule(newCapsule);

    // Schedule BullMQ Queue Jobs for Unlock & Teasers
    capsuleQueue.scheduleCapsuleUnlockJob(newCapsule, PORT, sendEmail, db);
    teasers.forEach(t => {
      capsuleQueue.scheduleTeaserJob(id, t, PORT, sendEmail, db);
    });

    const recipientLink = `${req.protocol}://${req.get('host')}/capsule.html?id=${id}`;
    const creatorLink = `${req.protocol}://${req.get('host')}/manage.html?id=${id}&token=${managementToken}`;

    let emailPreviewUrl = null;

    if (newCapsule.senderContact && newCapsule.senderContact.includes('@')) {
      const emailHtml = `
        <div style="font-family: system-ui, sans-serif; background: #0c0e17; color: #fff; padding: 30px; border-radius: 16px;">
          <h2 style="color: #f59e0b;">⌛ Time Capsule Sealed!</h2>
          <p>Hi ${newCapsule.senderName},</p>
          <p>Your Time Capsule <strong>"${newCapsule.title}"</strong> has been successfully created and scheduled to unlock on <strong>${new Date(newCapsule.unlockDate).toLocaleString()}</strong>.</p>
          <hr style="border-color: #334155; margin: 20px 0;">
          <p><strong>🔗 Recipient Link:</strong> <a href="${recipientLink}" style="color: #f59e0b;">${recipientLink}</a></p>
          <p><strong>🔑 Creator Secret Control Hub:</strong> <a href="${creatorLink}" style="color: #6366f1;">${creatorLink}</a></p>
        </div>
      `;
      const mailRes = await sendEmail(newCapsule.senderContact, `[EchoTime] Your Capsule "${newCapsule.title}" is Sealed!`, emailHtml);
      if (mailRes && mailRes.previewUrl) emailPreviewUrl = mailRes.previewUrl;
    }

    recipients.forEach(async r => {
      if (r.email && newCapsule.notifyImmediately) {
        const recipEmailHtml = `
          <div style="font-family: system-ui, sans-serif; background: #0c0e17; color: #fff; padding: 30px; border-radius: 16px;">
            <h2 style="color: #f59e0b;">⌛ A Time Capsule Was Created For You!</h2>
            <p>Hi ${r.name},</p>
            <p>A digital time capsule titled <strong>"${newCapsule.title}"</strong> was created for you! It is scheduled to unlock on <strong>${new Date(newCapsule.unlockDate).toLocaleString()}</strong>.</p>
            <p style="margin-top: 20px;"><a href="${recipientLink}" style="background: #f59e0b; color: #000; padding: 12px 24px; text-decoration: none; font-weight: bold; border-radius: 30px;">Watch Countdown & Timeline Clues</a></p>
          </div>
        `;
        await sendEmail(r.email, `[EchoTime] A Time Capsule was created for you!`, recipEmailHtml);
      }
    });

    res.status(201).json({
      success: true,
      id,
      managementToken,
      recipientLink,
      creatorLink,
      emailPreviewUrl,
      message: 'Time Capsule created successfully!'
    });

  } catch (err) {
    console.error('Error creating capsule:', err);
    res.status(500).json({ success: false, error: err.message });
  }
});

// Submit Prediction Guess
app.post('/api/capsules/:id/guess', (req, res) => {
  const { id } = req.params;
  const { questionIndex, recipientName, guessText } = req.body;

  if (!guessText) return res.status(400).json({ success: false, error: 'Guess text cannot be empty.' });

  const capsule = db.getCapsuleById(id);
  if (!capsule) return res.status(404).json({ success: false, error: 'Time Capsule not found.' });

  db.insertGuess(id, questionIndex, recipientName, guessText, new Date().toISOString());
  res.json({ success: true, message: 'Guess submitted successfully!' });
});

// Get Public Capsule Data
app.get('/api/capsules/:id', (req, res) => {
  const { id } = req.params;
  const { passcode } = req.query;

  const capsule = db.getCapsuleById(id);
  if (!capsule) return res.status(404).json({ success: false, error: 'Time Capsule not found.' });

  if (capsule.passcode && capsule.passcode !== passcode) {
    const publicData = formatPublicCapsule(capsule);
    if (publicData.isUnlocked) {
      return res.json({
        success: true,
        isPasscodeRequired: true,
        title: capsule.title,
        senderName: publicData.senderName,
        unlockDate: capsule.unlockDate,
        isUnlocked: true,
        message: 'Passcode required to view memory vault.'
      });
    }
  }

  const publicData = formatPublicCapsule(capsule);
  res.json({ success: true, capsule: publicData });
});

// Get Creator Management Data
app.get('/api/capsules/:id/manage', (req, res) => {
  const { id } = req.params;
  const { token } = req.query;

  const capsule = db.getCapsuleByManagementToken(id, token);
  if (!capsule) return res.status(403).json({ success: false, error: 'Capsule not found or invalid management token.' });

  const recipientLink = `${req.protocol}://${req.get('host')}/capsule.html?id=${id}`;
  const creatorLink = `${req.protocol}://${req.get('host')}/manage.html?id=${id}&token=${token}`;

  res.json({ success: true, capsule, recipientLink, creatorLink });
});

// Update Capsule (Includes full support to edit teasers/timeline & trigger SSE live reload)
app.put('/api/capsules/:id/manage', upload.any(), (req, res) => {
  const { id } = req.params;
  const { token } = req.query;

  const capsule = db.getCapsuleByManagementToken(id, token);
  if (!capsule) return res.status(403).json({ success: false, error: 'Unauthorized or capsule not found.' });

  const {
    title,
    senderName,
    foreverAnonymous,
    hideSenderUntilUnlock,
    recipientsJson,
    teasersJson,
    predictionsJson,
    location,
    soundscape,
    unlockDate,
    letter,
    spotifyUrl,
    youtubeUrl,
    passcode,
    deletedMediaIds
  } = req.body;

  if (title) capsule.title = title;
  if (senderName) capsule.senderName = senderName;
  if (location !== undefined) capsule.location = location;
  if (soundscape !== undefined) capsule.soundscape = soundscape;
  if (recipientsJson) capsule.recipients = JSON.parse(recipientsJson);
  if (predictionsJson) capsule.predictions = JSON.parse(predictionsJson);
  if (unlockDate) capsule.unlockDate = new Date(unlockDate).toISOString();
  if (letter !== undefined) capsule.letter = letter;
  if (spotifyUrl !== undefined) capsule.spotifyUrl = spotifyUrl;
  if (youtubeUrl !== undefined) capsule.youtubeUrl = youtubeUrl;
  if (passcode !== undefined) capsule.passcode = passcode;
  if (hideSenderUntilUnlock !== undefined) capsule.hideSenderUntilUnlock = hideSenderUntilUnlock === 'true' || hideSenderUntilUnlock === true;
  if (foreverAnonymous !== undefined) capsule.foreverAnonymous = foreverAnonymous === 'true' || foreverAnonymous === true;

  if (teasersJson) {
    const updatedTeasers = JSON.parse(teasersJson);
    capsule.teasers = updatedTeasers.map(t => ({
      id: t.id || 't_' + crypto.randomBytes(4).toString('hex'),
      title: t.title || 'Teaser Milestone',
      unlockDate: new Date(t.unlockDate || Date.now()).toISOString(),
      type: t.type || 'text',
      hint: t.hint || '',
      mediaUrl: t.mediaUrl || null,
      notified: Boolean(t.notified)
    }));
  }

  if (deletedMediaIds) {
    const toDelete = JSON.parse(deletedMediaIds || '[]');
    toDelete.forEach(mId => {
      db.deleteMediaById(id, mId, UPLOADS_DIR);
    });
    capsule.media = capsule.media.filter(m => !toDelete.includes(m.id));
  }

  if (req.files && req.files.length > 0) {
    req.files.forEach(file => {
      if (!file.fieldname.startsWith('teaser_file_')) {
        let fileType = 'photo';
        if (file.mimetype.startsWith('video/')) fileType = 'video';
        else if (file.mimetype.startsWith('audio/')) fileType = 'audio';

        capsule.media.push({
          id: 'med_' + crypto.randomBytes(4).toString('hex'),
          filename: file.filename,
          originalName: file.originalname,
          mimetype: file.mimetype,
          size: file.size,
          type: fileType,
          url: `/uploads/${file.filename}`
        });
      }
    });
  }

  db.updateCapsule(capsule);

  // Reschedule BullMQ unlock & teaser jobs with updated parameters
  capsuleQueue.scheduleCapsuleUnlockJob(capsule, PORT, sendEmail, db);
  (capsule.teasers || []).forEach(t => {
    capsuleQueue.scheduleTeaserJob(id, t, PORT, sendEmail, db);
  });

  // Broadcast real-time SSE live reload signal to connected client view
  broadcastCapsuleEvent(id, 'reload', { message: 'Capsule updated by creator' });

  const updatedCap = db.getCapsuleById(id);
  res.json({ success: true, message: 'Capsule updated successfully.', capsule: updatedCap });
});

// Force Unlock
app.post('/api/capsules/:id/force-unlock', (req, res) => {
  const { id } = req.params;
  const { token } = req.query;

  const capsule = db.getCapsuleByManagementToken(id, token);
  if (!capsule) return res.status(403).json({ success: false, error: 'Unauthorized or capsule not found.' });

  db.forceUnlockCapsule(id);
  capsuleQueue.scheduleCapsuleUnlockJob({ ...capsule, unlockDate: new Date().toISOString() }, PORT, sendEmail, db);

  // Broadcast SSE live reload event
  broadcastCapsuleEvent(id, 'reload', { message: 'Capsule force unlocked' });

  res.json({ success: true, message: 'Capsule force unlocked!' });
});

// Seal Capsule API (Schedules 2-Day Deletion & Broadcasts SSE event)
app.post('/api/capsules/:id/seal', (req, res) => {
  const { id } = req.params;
  const capsule = db.getCapsuleById(id);

  if (!capsule) return res.status(404).json({ success: false, error: 'Capsule not found.' });

  if (capsule.sealedAt && capsule.scheduledDeleteAt) {
    return res.json({
      success: true,
      message: 'Capsule is already sealed.',
      sealedAt: capsule.sealedAt,
      scheduledDeleteAt: capsule.scheduledDeleteAt
    });
  }

  const scheduledDeleteAt = new Date(Date.now() + 48 * 60 * 60 * 1000).toISOString();
  db.sealCapsule(id, scheduledDeleteAt);

  capsuleQueue.scheduleCapsuleDeletionJob(id, scheduledDeleteAt, db, UPLOADS_DIR);

  // Broadcast SSE reload event
  broadcastCapsuleEvent(id, 'reload', { message: 'Capsule sealed' });

  res.json({
    success: true,
    message: 'Capsule sealed! Memory vault will be permanently deleted after 2 days.',
    sealedAt: new Date().toISOString(),
    scheduledDeleteAt
  });
});

// Delete Capsule (Cancels all BullMQ Jobs & Permanently Deletes)
app.delete('/api/capsules/:id/manage', async (req, res) => {
  const { id } = req.params;
  const { token } = req.query;

  const capsule = db.getCapsuleByManagementToken(id, token);
  if (!capsule) return res.status(403).json({ success: false, error: 'Unauthorized or capsule not found.' });

  const teaserIds = (capsule.teasers || []).map(t => t.id);

  await capsuleQueue.cancelCapsuleJobs(id, teaserIds);
  db.deleteCapsule(id, UPLOADS_DIR);

  // Broadcast SSE termination reload event
  broadcastCapsuleEvent(id, 'reload', { message: 'Capsule terminated' });

  res.json({ success: true, message: 'Capsule permanently terminated and all scheduled events cancelled.' });
});

// Export ZIP
app.get('/api/capsules/:id/export', async (req, res) => {
  try {
    const { id } = req.params;
    const { passcode } = req.query;

    const capsule = db.getCapsuleById(id);
    if (!capsule) return res.status(404).send('Capsule not found.');

    const now = new Date();
    const isUnlocked = now >= new Date(capsule.unlockDate) || capsule.forceUnlocked;

    if (!isUnlocked) return res.status(403).send('Capsule is still locked!');
    if (capsule.passcode && capsule.passcode !== passcode) return res.status(401).send('Incorrect passcode.');

    const zip = new JSZip();
    const folder = zip.folder(`EchoTime_${capsule.title.replace(/[^a-z0-9]/gi, '_')}`);

    if (capsule.letter) {
      folder.file('Letter_From_The_Past.txt', `--- EchoTime Memory Letter ---\n\nTitle: ${capsule.title}\nFrom: ${capsule.foreverAnonymous ? '🕵️ Forever Anonymous' : capsule.senderName}\nLocation: ${capsule.location || 'N/A'}\n\nMessage:\n${capsule.letter}\n`);
    }

    if (capsule.predictions && capsule.predictions.length > 0) {
      let predText = "--- Future Predictions & Time Capsules Polls ---\n\n";
      capsule.predictions.forEach((p, i) => {
        predText += `${i+1}. Question: ${p.question}\n   Answer: ${p.answer}\n\n`;
      });
      folder.file('Future_Predictions.txt', predText);
    }

    if (capsule.media && capsule.media.length > 0) {
      const mediaFolder = folder.folder('media');
      for (const m of capsule.media) {
        const filePath = path.join(UPLOADS_DIR, m.filename);
        if (fs.existsSync(filePath)) {
          const fileData = fs.readFileSync(filePath);
          mediaFolder.file(m.originalName || m.filename, fileData);
        }
      }
    }

    const content = await zip.generateAsync({ type: 'nodebuffer' });
    res.setHeader('Content-Type', 'application/zip');
    res.setHeader('Content-Disposition', `attachment; filename="EchoTime_${id}.zip"`);
    res.send(content);
  } catch (err) {
    res.status(500).send('Error generating ZIP archive.');
  }
});

app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

let server = null;

if (require.main === module) {
  server = app.listen(PORT, () => {
    console.log(`🚀 EchoTime Advanced Server running at http://localhost:${PORT}`);
  });

  function gracefulShutdown(signal) {
    console.log(`\n⚠️ Received ${signal}. Starting graceful shutdown...`);
    if (server) {
      server.close(() => {
        console.log('🛑 HTTP server closed.');
        try {
          if (db && typeof db.close === 'function') {
            db.close();
            console.log('💾 Database connection closed cleanly.');
          }
        } catch (e) {
          console.error('Error closing database:', e.message);
        }
        process.exit(0);
      });
    }

    setTimeout(() => {
      console.error('⚠️ Forcing process exit after timeout.');
      process.exit(1);
    }, 10000);
  }

  process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
  process.on('SIGINT', () => gracefulShutdown('SIGINT'));
}

module.exports = app;
