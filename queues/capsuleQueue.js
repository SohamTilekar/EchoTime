const { Queue, Worker } = require('bullmq');
const Redis = require('ioredis');

const REDIS_HOST = process.env.REDIS_HOST || '127.0.0.1';
const REDIS_PORT = Number(process.env.REDIS_PORT) || 6379;

let connection = null;
let unlockQueue = null;
let worker = null;
let isRedisAvailable = false;

// Fallback in-memory timer registry if Redis is not active
const inMemoryTimers = new Map();

function initQueue(db, sendEmailFunc, uploadsDir, port) {
  if (process.env.USE_REDIS === 'false') {
    console.log('ℹ️ Redis disabled via USE_REDIS=false. Running with fallback event scheduler.');
    return;
  }

  try {
    connection = new Redis({
      host: REDIS_HOST,
      port: REDIS_PORT,
      maxRetriesPerRequest: null,
      enableOfflineQueue: false,
      lazyConnect: true,
      retryStrategy: () => null
    });

    connection.on('error', (err) => {
      if (isRedisAvailable) {
        console.warn('⚠️ BullMQ Redis connection lost. Switched to fallback in-memory scheduler.');
        isRedisAvailable = false;
      }
    });

    connection.connect().then(() => {
      console.log(`🚀 BullMQ Redis connected at ${REDIS_HOST}:${REDIS_PORT}`);
      isRedisAvailable = true;
      unlockQueue = new Queue('capsule-events', { connection });
      worker = new Worker(
        'capsule-events',
        async (job) => {
          const { name, data } = job;

          if (name === 'unlock-capsule') {
            const capsule = db.getCapsuleById(data.capsuleId);
            if (!capsule || capsule.notifiedUnlock) return;

            db.markCapsuleUnlockNotified(data.capsuleId);

            (capsule.recipients || []).forEach(async (r) => {
              if (r.email) {
                const recipientLink = `http://localhost:${port}/capsule.html?id=${capsule.id}`;
                const html = `
                  <div style="font-family: system-ui, sans-serif; background: #0c0e17; color: #fff; padding: 30px; border-radius: 16px;">
                    <h2 style="color: #f59e0b;">🎉 GRAND UNLOCK REACHED!</h2>
                    <p>Hi ${r.name},</p>
                    <p>The time capsule <strong>"${capsule.title}"</strong> is now open and waiting for you to view!</p>
                    <p style="margin-top: 20px;"><a href="${recipientLink}" style="background: #f59e0b; color: #000; padding: 12px 24px; text-decoration: none; font-weight: bold; border-radius: 30px;">Open Memory Vault</a></p>
                  </div>
                `;
                await sendEmailFunc(r.email, `[EchoTime] GRAND UNLOCK: ${capsule.title} is now open!`, html);
              }
            });
          } else if (name === 'teaser-capsule') {
            const capsule = db.getCapsuleById(data.capsuleId);
            if (!capsule) return;
            const teaser = (capsule.teasers || []).find(t => t.id === data.teaserId);
            if (!teaser || teaser.notified) return;

            db.markTeaserNotified(data.teaserId);

            (capsule.recipients || []).forEach(async (r) => {
              if (r.email) {
                const recipientLink = `http://localhost:${port}/capsule.html?id=${capsule.id}`;
                const html = `<p>Hi ${r.name}, a teaser clue unlocked for capsule "${capsule.title}"! <a href="${recipientLink}">View Clue</a></p>`;
                await sendEmailFunc(r.email, `[EchoTime] Teaser Milestone Unlocked: ${teaser.title}`, html);
              }
            });
          } else if (name === 'seal-delete-capsule') {
            console.log(`🗑️ BullMQ executing auto-deletion for sealed capsule (${data.capsuleId}) after 2 days.`);
            db.deleteCapsule(data.capsuleId, uploadsDir);
          }
        },
        { connection }
      );

      worker.on('failed', (job, err) => {
        console.error(`❌ BullMQ Job ${job?.id} failed:`, err.message);
      });
    }).catch(() => {
      console.log('ℹ️ Local Redis is offline. Running with fallback event scheduler.');
      isRedisAvailable = false;
    });
  } catch (err) {
    console.warn('BullMQ initialization fallback to in-memory mode:', err.message);
    isRedisAvailable = false;
  }
}

// Schedule Unlock Job in BullMQ
async function scheduleCapsuleUnlockJob(capsule, port, sendEmailFunc, db) {
  const targetTime = new Date(capsule.unlockDate).getTime();
  const delay = Math.max(0, targetTime - Date.now());
  const jobId = `unlock_${capsule.id}`;

  if (isRedisAvailable && unlockQueue) {
    try {
      // Remove any existing job for this capsule first
      const existingJob = await unlockQueue.getJob(jobId);
      if (existingJob) await existingJob.remove();

      await unlockQueue.add(
        'unlock-capsule',
        { capsuleId: capsule.id },
        { jobId, delay, removeOnComplete: true, removeOnFail: true }
      );
      console.log(`⏰ BullMQ scheduled unlock job for capsule "${capsule.title}" in ${Math.round(delay / 1000)}s`);
      return;
    } catch (err) {
      console.warn('Failed to add BullMQ job, using fallback:', err.message);
    }
  }

  // Fallback in-memory timer
  clearInMemoryTimer(jobId);
  const timer = setTimeout(async () => {
    const c = db.getCapsuleById(capsule.id);
    if (!c || c.notifiedUnlock) return;
    db.markCapsuleUnlockNotified(c.id);

    (c.recipients || []).forEach(async (r) => {
      if (r.email) {
        const recipientLink = `http://localhost:${port}/capsule.html?id=${c.id}`;
        const html = `
          <div style="font-family: system-ui, sans-serif; background: #0c0e17; color: #fff; padding: 30px; border-radius: 16px;">
            <h2 style="color: #f59e0b;">🎉 GRAND UNLOCK REACHED!</h2>
            <p>Hi ${r.name},</p>
            <p>The time capsule <strong>"${c.title}"</strong> is now open and waiting for you to view!</p>
            <p style="margin-top: 20px;"><a href="${recipientLink}" style="background: #f59e0b; color: #000; padding: 12px 24px; text-decoration: none; font-weight: bold; border-radius: 30px;">Open Memory Vault</a></p>
          </div>
        `;
        await sendEmailFunc(r.email, `[EchoTime] GRAND UNLOCK: ${c.title} is now open!`, html);
      }
    });
  }, delay);

  inMemoryTimers.set(jobId, timer);
}

// Schedule Teasers in BullMQ
async function scheduleTeaserJob(capsuleId, teaser, port, sendEmailFunc, db) {
  const targetTime = new Date(teaser.unlockDate).getTime();
  const delay = Math.max(0, targetTime - Date.now());
  const jobId = `teaser_${teaser.id}`;

  if (isRedisAvailable && unlockQueue) {
    try {
      const existingJob = await unlockQueue.getJob(jobId);
      if (existingJob) await existingJob.remove();

      await unlockQueue.add(
        'teaser-capsule',
        { capsuleId, teaserId: teaser.id },
        { jobId, delay, removeOnComplete: true }
      );
      return;
    } catch (_) {}
  }

  // Fallback
  clearInMemoryTimer(jobId);
  const timer = setTimeout(async () => {
    const c = db.getCapsuleById(capsuleId);
    if (!c) return;
    const t = (c.teasers || []).find(x => x.id === teaser.id);
    if (!t || t.notified) return;

    db.markTeaserNotified(t.id);
    (c.recipients || []).forEach(async (r) => {
      if (r.email) {
        const recipientLink = `http://localhost:${port}/capsule.html?id=${c.id}`;
        const html = `<p>Hi ${r.name}, a teaser clue unlocked for capsule "${c.title}"! <a href="${recipientLink}">View Clue</a></p>`;
        await sendEmailFunc(r.email, `[EchoTime] Teaser Milestone Unlocked: ${t.title}`, html);
      }
    });
  }, delay);

  inMemoryTimers.set(jobId, timer);
}

// Schedule 2-Day Auto Deletion Job
async function scheduleCapsuleDeletionJob(capsuleId, scheduledDeleteAt, db, uploadsDir) {
  const targetTime = new Date(scheduledDeleteAt).getTime();
  const delay = Math.max(0, targetTime - Date.now());
  const jobId = `delete_${capsuleId}`;

  if (isRedisAvailable && unlockQueue) {
    try {
      const existingJob = await unlockQueue.getJob(jobId);
      if (existingJob) await existingJob.remove();

      await unlockQueue.add(
        'seal-delete-capsule',
        { capsuleId },
        { jobId, delay, removeOnComplete: true }
      );
      console.log(`🗑️ BullMQ scheduled 2-day deletion job for capsule (${capsuleId})`);
      return;
    } catch (_) {}
  }

  // Fallback
  clearInMemoryTimer(jobId);
  const timer = setTimeout(() => {
    console.log(`🗑️ Executing fallback auto-deletion for sealed capsule (${capsuleId})`);
    db.deleteCapsule(capsuleId, uploadsDir);
  }, delay);

  inMemoryTimers.set(jobId, timer);
}

// Cancel BullMQ Job & In-Memory Timer when Capsule is Terminated / Deleted
async function cancelCapsuleJobs(capsuleId, teaserIds = []) {
  const unlockJobId = `unlock_${capsuleId}`;
  const deleteJobId = `delete_${capsuleId}`;

  clearInMemoryTimer(unlockJobId);
  clearInMemoryTimer(deleteJobId);
  teaserIds.forEach(tId => clearInMemoryTimer(`teaser_${tId}`));

  if (isRedisAvailable && unlockQueue) {
    try {
      const unlockJob = await unlockQueue.getJob(unlockJobId);
      if (unlockJob) {
        await unlockJob.remove();
        console.log(`🚫 BullMQ cancelled unlock job for terminated capsule (${capsuleId})`);
      }

      const deleteJob = await unlockQueue.getJob(deleteJobId);
      if (deleteJob) {
        await deleteJob.remove();
        console.log(`🚫 BullMQ cancelled deletion job for capsule (${capsuleId})`);
      }

      for (const tId of teaserIds) {
        const teaserJob = await unlockQueue.getJob(`teaser_${tId}`);
        if (teaserJob) await teaserJob.remove();
      }
    } catch (err) {
      console.error('Error cancelling BullMQ jobs:', err.message);
    }
  }
}

function clearInMemoryTimer(jobId) {
  if (inMemoryTimers.has(jobId)) {
    clearTimeout(inMemoryTimers.get(jobId));
    inMemoryTimers.delete(jobId);
  }
}

module.exports = {
  initQueue,
  scheduleCapsuleUnlockJob,
  scheduleTeaserJob,
  scheduleCapsuleDeletionJob,
  cancelCapsuleJobs
};
