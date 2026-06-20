// EchoTime Frontend Creator & Settings Logic
document.addEventListener('DOMContentLoaded', () => {
  const form = document.getElementById('capsuleForm');
  if (!form) return;

  let currentStep = 1;
  const totalSteps = 5;

  const uploadedFiles = [];
  const recipientsList = [];
  const teaserNodes = [];
  const predictionsList = [];

  const prevBtn = document.getElementById('prevBtn');
  const nextBtn = document.getElementById('nextBtn');
  const segmentItems = document.querySelectorAll('.segment-item');

  // Default unlock date (Tomorrow)
  const unlockDateInput = document.getElementById('unlockDate');
  if (unlockDateInput) {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    tomorrow.setMinutes(tomorrow.getMinutes() - tomorrow.getTimezoneOffset());
    unlockDateInput.value = tomorrow.toISOString().slice(0, 16);
  }

  // --- Story Template Presets ---
  const presets = {
    future_self: {
      title: '📜 Letter to My Future Self',
      letter: 'Dear future me,\n\nWhen you open this capsule, I hope you are proud of how far we have come. Remember the goals we set today...',
      soundscape: 'lofi_rain'
    },
    birthday: {
      title: '🎂 Happy Birthday Time Capsule!',
      letter: 'Happy Birthday! Here is a vault of memories locked away just for your special day. Look through the photos and enjoy the music!',
      soundscape: 'starlight'
    },
    love: {
      title: '💖 Our Anniversary Memory Vault',
      letter: 'To my favorite person,\n\nI put together these memories from our journey together. Here are photos, songs, and letters for us to remember forever.',
      soundscape: 'piano'
    },
    graduation: {
      title: '🎓 Graduation Class of 2026 Vault',
      letter: 'To the squad! Here are our favorite moments, inside jokes, and predictions for where we will be in 5 years.',
      soundscape: 'starlight'
    },
    travel: {
      title: '✈️ Tokyo & Beach Adventure Memories',
      letter: 'Unlocking our trip memories! Here is the photo gallery and audio notes from the beach.',
      soundscape: 'vinyl'
    }
  };

  document.querySelectorAll('.preset-chip').forEach(btn => {
    btn.addEventListener('click', () => {
      const presetKey = btn.dataset.preset;
      const data = presets[presetKey];
      if (data) {
        document.getElementById('title').value = data.title;
        document.getElementById('letter').value = data.letter;
        document.getElementById('soundscape').value = data.soundscape;
        alert(`Loaded "${data.title}" template!`);
      }
    });
  });

  // --- Step Segmented Progress Navigation ---
  function showStep(step) {
    currentStep = step;
    document.querySelectorAll('.wizard-pane').forEach(p => p.style.display = 'none');
    const activePane = document.getElementById(`pane${step}`);
    if (activePane) activePane.style.display = 'block';

    segmentItems.forEach((item, index) => {
      item.classList.remove('active', 'completed');
      if (index + 1 === step) item.classList.add('active');
      else if (index + 1 < step) item.classList.add('completed');
    });

    prevBtn.style.visibility = step === 1 ? 'hidden' : 'visible';
    nextBtn.style.display = step === totalSteps ? 'none' : 'inline-flex';
  }

  segmentItems.forEach((item, index) => {
    item.addEventListener('click', () => showStep(index + 1));
  });

  nextBtn.addEventListener('click', () => {
    const currentPane = document.getElementById(`pane${currentStep}`);
    const requiredInputs = currentPane.querySelectorAll('[required]');
    let valid = true;
    requiredInputs.forEach(input => {
      if (!input.value.trim()) {
        input.reportValidity();
        valid = false;
      }
    });

    if (currentStep === 2 && recipientsList.length === 0) {
      alert('Please add at least one recipient!');
      return;
    }

    if (valid && currentStep < totalSteps) {
      showStep(currentStep + 1);
    }
  });

  prevBtn.addEventListener('click', () => {
    if (currentStep > 1) {
      showStep(currentStep - 1);
    }
  });

  // --- Multi-Contact Recipient Builder ---
  const btnAddRecipient = document.getElementById('btnAddRecipient');
  const recipNameInput = document.getElementById('recipNameInput');
  const recipEmailInput = document.getElementById('recipEmailInput');
  const recipPhoneInput = document.getElementById('recipPhoneInput');
  const recipIgInput = document.getElementById('recipIgInput');
  const recipientPillList = document.getElementById('recipientPillList');

  btnAddRecipient.addEventListener('click', () => {
    const name = recipNameInput.value.trim();
    const email = recipEmailInput.value.trim();
    const phone = recipPhoneInput.value.trim();
    const instagram = recipIgInput.value.trim();

    if (!name || (!email && !phone && !instagram)) {
      alert('Please enter a recipient name and at least one contact method.');
      return;
    }

    const channels = [];
    if (email) channels.push('email');
    if (phone) channels.push('whatsapp');
    if (instagram) channels.push('instagram');

    recipientsList.push({ name, email, phone, instagram, channels });
    recipNameInput.value = '';
    recipEmailInput.value = '';
    recipPhoneInput.value = '';
    recipIgInput.value = '';
    renderRecipients();
  });

  function renderRecipients() {
    recipientPillList.innerHTML = '';
    recipientsList.forEach((r, idx) => {
      const pill = document.createElement('div');
      pill.className = 'preset-chip';
      pill.style.cssText = 'display:inline-flex; align-items:center; gap:10px; background:var(--material-thick); color:#fff; border-color:var(--accent-primary);';

      let contactsStr = [];
      if (r.email) contactsStr.push(`📧 ${r.email}`);
      if (r.phone) contactsStr.push(`💬 ${r.phone}`);
      if (r.instagram) contactsStr.push(`📸 ${r.instagram}`);

      pill.innerHTML = `
        <div>
          <strong>${r.name}</strong>
          <div style="font-size:0.75rem; color:var(--label-secondary);">${contactsStr.join(' | ')}</div>
        </div>
        <span style="cursor:pointer; font-weight:bold; color:#ef4444; margin-left:6px;" onclick="removeRecipient(${idx})">✕</span>
      `;
      recipientPillList.appendChild(pill);
    });
  }

  window.removeRecipient = function(index) {
    recipientsList.splice(index, 1);
    renderRecipients();
  };

  recipientsList.push({ name: 'Me (Default)', email: 'creator@email.com', phone: '', instagram: '', channels: ['email'] });
  renderRecipients();

  // --- Future Predictions Builder ---
  const btnAddPrediction = document.getElementById('btnAddPrediction');
  const predQuestion = document.getElementById('predQuestion');
  const predAnswer = document.getElementById('predAnswer');
  const predictionsListContainer = document.getElementById('predictionsList');

  btnAddPrediction.addEventListener('click', () => {
    const q = predQuestion.value.trim();
    const a = predAnswer.value.trim();
    if (!q || !a) {
      alert('Please enter both question and answer.');
      return;
    }

    predictionsList.push({ question: q, answer: a });
    predQuestion.value = '';
    predAnswer.value = '';
    renderPredictions();
  });

  function renderPredictions() {
    predictionsListContainer.innerHTML = '';
    predictionsList.forEach((p, idx) => {
      const item = document.createElement('div');
      item.style.cssText = 'background: rgba(0,0,0,0.4); border: 1px solid var(--border-rim-subtle); border-radius: 12px; padding: 12px 16px; display: flex; justify-content: space-between; align-items: center;';
      item.innerHTML = `
        <div>
          <div style="font-weight: 700; color: var(--accent-primary);">Q: ${p.question}</div>
          <div style="color: var(--label-secondary); font-size: 0.85rem;">Answer: "${p.answer}"</div>
        </div>
        <span style="cursor:pointer; font-weight:bold; color:#ef4444;" onclick="removePrediction(${idx})">✕</span>
      `;
      predictionsListContainer.appendChild(item);
    });
  }

  window.removePrediction = function(idx) {
    predictionsList.splice(idx, 1);
    renderPredictions();
  };

  // --- Dropzone ---
  const dropzone = document.getElementById('dropzone');
  const fileInput = document.getElementById('fileInput');
  const filePreviewGrid = document.getElementById('filePreviewGrid');

  if (dropzone && fileInput) {
    dropzone.addEventListener('click', () => fileInput.click());
    dropzone.addEventListener('dragover', (e) => e.preventDefault());
    dropzone.addEventListener('drop', (e) => {
      e.preventDefault();
      handleFiles(e.dataTransfer.files);
    });
    fileInput.addEventListener('change', (e) => handleFiles(e.target.files));
  }

  function handleFiles(files) {
    Array.from(files).forEach(file => {
      uploadedFiles.push(file);
      renderFilePreview(file, uploadedFiles.length - 1);
    });
  }

  function renderFilePreview(file, index) {
    const item = document.createElement('div');
    item.className = 'file-preview-item';
    let icon = file.type.startsWith('image/') ? '🖼️' : (file.type.startsWith('video/') ? '🎥' : '🎵');

    item.innerHTML = `
      <div style="display:flex; align-items:center; justify-content:center; height:80px; background:rgba(0,0,0,0.5); font-size:2rem; border-radius:6px;">${icon}</div>
      <div style="font-size:0.75rem; color:var(--label-secondary); overflow:hidden; text-overflow:ellipsis; white-space:nowrap; margin-top:4px;">${file.name}</div>
      <button type="button" class="remove-file-btn" onclick="removeFile(${index})">✕</button>
    `;

    if (file.type.startsWith('image/')) {
      const reader = new FileReader();
      reader.onload = (e) => {
        item.querySelector('div').innerHTML = `<img src="${e.target.result}" style="width:100%; height:100%; object-fit:cover; border-radius:6px;">`;
      };
      reader.readAsDataURL(file);
    }

    filePreviewGrid.appendChild(item);
  }

  window.removeFile = function(index) {
    uploadedFiles.splice(index, 1);
    filePreviewGrid.innerHTML = '';
    uploadedFiles.forEach((file, idx) => renderFilePreview(file, idx));
  };

  // --- SEPARATE VISUAL TIMELINE BAR & INPUT CARDS ---
  const btnAddTeaserNode = document.getElementById('btnAddTeaserNode');
  const visualTimelineBar = document.getElementById('visualTimelineBar');
  const teaserCardsList = document.getElementById('teaserCardsList');

  btnAddTeaserNode.addEventListener('click', () => {
    addTeaserNode();
  });

  function addTeaserNode(initialData = null) {
    const nodeIndex = teaserNodes.length;
    const nodeObj = initialData || {
      title: `Teaser Milestone #${nodeIndex + 1}`,
      unlockDate: getTomorrowFormattedOffset(nodeIndex + 1),
      hint: '',
      type: 'photo_clue',
      file: null
    };

    teaserNodes.push(nodeObj);
    renderTeaserCardInput(nodeObj, nodeIndex);
    updateVisualTimelineBarOnly();
  }

  function updateVisualTimelineBarOnly() {
    const startDate = new Date();
    const grandUnlockDateStr = document.getElementById('unlockDate')?.value || getTomorrowFormattedOffset(48);
    const grandDate = new Date(grandUnlockDateStr);
    const totalTimeSpan = Math.max(1, grandDate.getTime() - startDate.getTime());

    let dotsHtml = '';
    teaserNodes.forEach((t) => {
      const tDate = new Date(t.unlockDate);
      const ratio = Math.min(100, Math.max(0, ((tDate.getTime() - startDate.getTime()) / totalTimeSpan) * 100));
      dotsHtml += `
        <div style="position: absolute; left: ${ratio}%; top: 50%; transform: translate(-50%, -50%); width: 16px; height: 16px; border-radius: 50%; background: var(--accent-primary); border: 3px solid #000; box-shadow: 0 0 10px var(--accent-glow);" title="${t.title}"></div>
      `;
    });

    visualTimelineBar.innerHTML = `
      <div style="display: flex; justify-content: space-between; font-size: 0.8rem; color: var(--label-secondary); font-weight: 700;">
        <span>📅 Today (${startDate.toLocaleDateString()})</span>
        <span style="color: var(--accent-primary);">🎉 Grand Unlock (${grandDate.toLocaleDateString()})</span>
      </div>
      <div style="position: relative; height: 8px; background: rgba(255,255,255,0.1); border-radius: 4px; margin: 14px 0;">
        ${dotsHtml}
      </div>
    `;
  }

  function renderTeaserCardInput(nodeObj, nodeIndex) {
    const card = document.createElement('div');
    card.className = 'timeline-event-card';
    card.id = `teaserCard_${nodeIndex}`;

    card.innerHTML = `
      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:12px;">
        <span style="font-family: var(--font-mono); font-size: 0.8rem; font-weight: 700; color: var(--accent-primary); background: rgba(245,158,11,0.15); padding: 4px 12px; border-radius: 20px;">
          Teaser Node #${nodeIndex + 1}
        </span>
        <button type="button" style="background:none; border:none; color:#ef4444; font-weight:bold; cursor:pointer;" onclick="removeTeaserNode(${nodeIndex})">Remove Teaser ✕</button>
      </div>

      <div class="form-row">
        <div class="form-group">
          <label class="form-label">Teaser Title / Label</label>
          <input type="text" class="form-control teaser-title" value="${nodeObj.title}" placeholder="e.g. Clue #1: Sunset Photo">
        </div>
        <div class="form-group">
          <label class="form-label">Teaser Unlock Date</label>
          <input type="datetime-local" class="form-control teaser-date" value="${nodeObj.unlockDate}">
        </div>
      </div>

      <div class="form-group">
        <label class="form-label">Teaser Riddle or Text Clue</label>
        <input type="text" class="form-control teaser-hint" value="${nodeObj.hint}" placeholder="e.g. Do you remember where we took this photo?">
      </div>

      <div class="form-group">
        <label class="form-label">Attach Teaser Photo / Media Clue</label>
        <input type="file" class="form-control teaser-file" accept="image/*,audio/*">
      </div>
    `;

    card.querySelector('.teaser-title').addEventListener('input', (e) => {
      teaserNodes[nodeIndex].title = e.target.value;
      updateVisualTimelineBarOnly();
    });

    card.querySelector('.teaser-date').addEventListener('change', (e) => {
      teaserNodes[nodeIndex].unlockDate = e.target.value;
      updateVisualTimelineBarOnly();
    });

    card.querySelector('.teaser-hint').addEventListener('input', (e) => teaserNodes[nodeIndex].hint = e.target.value);
    card.querySelector('.teaser-file').addEventListener('change', (e) => teaserNodes[nodeIndex].file = e.target.files[0]);

    teaserCardsList.appendChild(card);
  }

  window.removeTeaserNode = function(index) {
    teaserNodes.splice(index, 1);
    teaserCardsList.innerHTML = '';
    const tempNodes = [...teaserNodes];
    teaserNodes.length = 0;
    tempNodes.forEach(n => addTeaserNode(n));
  };

  function getTomorrowFormattedOffset(hoursOffset = 1) {
    const d = new Date();
    d.setHours(d.getHours() + (hoursOffset * 12));
    d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
    return d.toISOString().slice(0, 16);
  }

  addTeaserNode({
    title: 'Clue #1: Memory Teaser',
    unlockDate: getTomorrowFormattedOffset(1),
    hint: 'A secret clue will unlock here before the final memory vault opens!',
    type: 'photo_clue',
    file: null
  });

  document.getElementById('unlockDate')?.addEventListener('change', () => {
    updateVisualTimelineBarOnly();
  });

  // --- Form Submit ---
  form.addEventListener('submit', async (e) => {
    e.preventDefault();

    const formData = new FormData();
    formData.append('title', document.getElementById('title').value);
    formData.append('senderName', document.getElementById('senderName').value);
    formData.append('senderContact', document.getElementById('senderContact').value);
    formData.append('hideSenderUntilUnlock', document.getElementById('hideSenderUntilUnlock').checked);
    formData.append('foreverAnonymous', document.getElementById('foreverAnonymous').checked);
    formData.append('location', document.getElementById('location').value);
    formData.append('soundscape', document.getElementById('soundscape').value);
    formData.append('recipientsJson', JSON.stringify(recipientsList));
    formData.append('predictionsJson', JSON.stringify(predictionsList));
    formData.append('unlockDate', document.getElementById('unlockDate').value);
    formData.append('letter', document.getElementById('letter').value);
    formData.append('spotifyUrl', document.getElementById('spotifyUrl').value);
    formData.append('youtubeUrl', document.getElementById('youtubeUrl').value);
    formData.append('passcode', document.getElementById('passcode').value);
    formData.append('notifyImmediately', document.getElementById('notifyImmediately').checked);

    const cleanTeasers = teaserNodes.map((t, idx) => {
      if (t.file) formData.append(`teaser_file_${idx}`, t.file);
      return {
        title: t.title,
        unlockDate: t.unlockDate,
        hint: t.hint,
        type: t.file ? 'photo_clue' : 'text'
      };
    });
    formData.append('teasersJson', JSON.stringify(cleanTeasers));

    uploadedFiles.forEach(file => formData.append('files', file));

    try {
      const submitBtn = form.querySelector('button[type="submit"]');
      submitBtn.disabled = true;
      submitBtn.innerHTML = '⌛ Sealing Time Capsule...';

      const response = await fetch('/api/capsules', {
        method: 'POST',
        body: formData
      });

      const result = await response.json();

      if (result.success) {
        document.getElementById('resRecipientLink').value = result.recipientLink;
        document.getElementById('resCreatorLink').value = result.creatorLink;
        document.getElementById('btnTestRecipient').href = result.recipientLink;
        document.getElementById('btnTestManager').href = result.creatorLink;

        if (result.emailPreviewUrl) {
          const previewContainer = document.getElementById('mailPreviewContainer');
          if (previewContainer) {
            previewContainer.style.display = 'block';
            document.getElementById('btnMailPreview').href = result.emailPreviewUrl;
          }
        }

        // Save created capsule to local storage history
        try {
          const history = JSON.parse(localStorage.getItem('echotime_capsules') || '[]');
          history.unshift({
            id: result.capsuleId,
            title: document.getElementById('title').value || 'Untitled Capsule',
            unlockDate: document.getElementById('unlockDate').value,
            createdDate: new Date().toISOString(),
            recipientLink: result.recipientLink,
            creatorLink: result.creatorLink
          });
          localStorage.setItem('echotime_capsules', JSON.stringify(history.slice(0, 20)));
        } catch (e) {
          console.warn('Could not save to localStorage:', e);
        }

        document.getElementById('successModal').classList.add('show');
        showToast('🎉 Time Capsule Sealed & Scheduled!');
      } else {
        alert('Error: ' + (result.error || 'Failed to create capsule.'));
        submitBtn.disabled = false;
        submitBtn.innerHTML = '✨ Seal & Launch Time Capsule';
      }
    } catch (err) {
      console.error(err);
      alert('Failed to connect to server.');
    }
  });

  // --- Audition Ambient Soundscape Preview (Web Audio API) ---
  const btnAudition = document.getElementById('btnAuditionSoundscape');
  if (btnAudition) {
    let auditionCtx = null;
    let auditionOsc = null;

    btnAudition.addEventListener('click', () => {
      const type = document.getElementById('soundscape').value;
      if (type === 'none') {
        showToast('🔇 No soundscape selected');
        return;
      }

      if (auditionOsc) {
        try { auditionOsc.stop(); } catch (_) {}
        auditionOsc = null;
        btnAudition.textContent = '▶️ Audition';
        return;
      }

      try {
        auditionCtx = new (window.AudioContext || window.webkitAudioContext)();
        auditionOsc = auditionCtx.createOscillator();
        const gain = auditionCtx.createGain();

        if (type === 'starlight') {
          auditionOsc.type = 'sine';
          auditionOsc.frequency.setValueAtTime(432, auditionCtx.currentTime);
        } else if (type === 'piano') {
          auditionOsc.type = 'triangle';
          auditionOsc.frequency.setValueAtTime(329.63, auditionCtx.currentTime);
        } else {
          auditionOsc.type = 'sine';
          auditionOsc.frequency.setValueAtTime(220, auditionCtx.currentTime);
        }

        gain.gain.setValueAtTime(0.15, auditionCtx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, auditionCtx.currentTime + 3);

        auditionOsc.connect(gain);
        gain.connect(auditionCtx.destination);

        auditionOsc.start();
        btnAudition.textContent = '⏹️ Playing...';
        showToast(`🎵 Auditioning "${type}" soundscape`);

        setTimeout(() => {
          btnAudition.textContent = '▶️ Audition';
          auditionOsc = null;
        }, 3000);
      } catch (err) {
        console.error('Audio audition error:', err);
      }
    });
  }

  // --- Live Preview Modal Handler ---
  const btnLivePreview = document.getElementById('btnLivePreview');
  if (btnLivePreview) {
    btnLivePreview.addEventListener('click', () => {
      const title = document.getElementById('title').value.trim() || 'Untitled Time Capsule';
      const sender = document.getElementById('senderName').value.trim() || 'Anonymous';
      const unlockDate = document.getElementById('unlockDate').value;
      const isAnon = document.getElementById('foreverAnonymous').checked;

      document.getElementById('prevCapsuleTitle').textContent = title;
      document.getElementById('prevCapsuleMeta').textContent = `Creator: ${isAnon ? '🕵️ Anonymous' : sender}`;
      document.getElementById('prevCapsuleDate').textContent = unlockDate ? new Date(unlockDate).toLocaleString() : 'Not Set';
      document.getElementById('prevTeasersSummary').textContent = `Teaser Milestones: ${teaserNodes.length} configured | Predictions: ${predictionsList.length}`;

      document.getElementById('previewModal').classList.add('show');
    });
  }

  // --- My Vaults Drawer Modal Handler ---
  const btnMyVaults = document.getElementById('btnMyVaults');
  if (btnMyVaults) {
    btnMyVaults.addEventListener('click', () => {
      renderMyVaultsList();
      document.getElementById('myVaultsModal').classList.add('show');
    });
  }
});

// Toast Notification Helper
function showToast(message) {
  const container = document.getElementById('toastContainer');
  if (!container) return;

  const toast = document.createElement('div');
  toast.style.cssText = 'background: rgba(18, 22, 38, 0.95); color: #fff; border: 1px solid var(--accent-primary); padding: 10px 18px; border-radius: 30px; font-size: 0.9rem; font-weight: 600; box-shadow: 0 10px 25px rgba(0,0,0,0.5); backdrop-filter: blur(10px); transition: all 0.3s ease; pointer-events: auto;';
  toast.textContent = message;

  container.appendChild(toast);

  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateY(10px)';
    setTimeout(() => toast.remove(), 300);
  }, 2500);
}

function copyInput(id) {
  const el = document.getElementById(id);
  if (!el) return;
  el.select();
  navigator.clipboard.writeText(el.value);
  showToast('📋 Link copied to clipboard!');
}

function closeModal(modalId) {
  const m = document.getElementById(modalId);
  if (m) m.classList.remove('show');
}

function renderMyVaultsList() {
  const container = document.getElementById('myVaultsList');
  if (!container) return;

  try {
    const history = JSON.parse(localStorage.getItem('echotime_capsules') || '[]');
    if (history.length === 0) {
      container.innerHTML = `<p style="color: var(--label-secondary);">No time capsules saved on this device yet.</p>`;
      return;
    }

    let html = '';
    history.forEach(item => {
      html += `
        <div style="background: rgba(0,0,0,0.4); border: 1px solid var(--border-rim-light); border-radius: 12px; padding: 14px;">
          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 6px;">
            <span style="font-weight: 700; color: #fff; font-size: 0.95rem;">${item.title}</span>
            <span style="font-size: 0.75rem; color: var(--accent-primary); font-family: var(--font-mono);">Unlocks ${new Date(item.unlockDate).toLocaleDateString()}</span>
          </div>
          <div style="display: flex; gap: 8px; margin-top: 10px;">
            <a href="${item.recipientLink}" target="_blank" class="btn btn-secondary" style="font-size: 0.75rem; padding: 4px 10px; flex: 1; text-align: center;">🔗 Recipient View</a>
            <a href="${item.creatorLink}" target="_blank" class="btn btn-primary" style="font-size: 0.75rem; padding: 4px 10px; flex: 1; text-align: center;">⚙️ Creator Hub</a>
          </div>
        </div>
      `;
    });

    container.innerHTML = html;
  } catch (e) {
    container.innerHTML = `<p style="color: #ef4444;">Error loading saved vaults.</p>`;
  }
}

function clearVaultHistory() {
  if (confirm('Purge local capsule history from this browser?')) {
    localStorage.removeItem('echotime_capsules');
    renderMyVaultsList();
    showToast('Local history cleared.');
  }
}
